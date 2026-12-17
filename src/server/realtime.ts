import type { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { chatMessages, notifications, users } from '../db/schema.ts';

interface AuthedSocket {
  ws: WebSocket;
  uid: string;
  userId: number;
  fullName: string;
  email: string;
  role: string;
}

const socketsByUid = new Map<string, Set<AuthedSocket>>();
const managerSockets = new Set<AuthedSocket>();

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function pushNotificationToUid(uid: string, notification: unknown) {
  const targets = socketsByUid.get(uid);
  if (!targets) return;
  for (const client of targets) {
    sendJson(client.ws, { type: 'push:notification', notification });
  }
}

export function broadcastBookingUpdateToUid(uid: string, bookingId: number, status: string, paymentStatus?: string) {
  const targets = socketsByUid.get(uid);
  if (targets) {
    for (const client of targets) {
      sendJson(client.ws, { type: 'booking:updated', bookingId, status, paymentStatus });
    }
  }
  for (const mgr of managerSockets) {
    sendJson(mgr.ws, { type: 'booking:updated', bookingId, status, paymentStatus });
  }
}

export function getOnlinePresence() {
  return {
    onlineClientUids: Array.from(socketsByUid.keys()),
    onlineManagersCount: managerSockets.size,
  };
}

function broadcastPresence() {
  const presence = getOnlinePresence();
  for (const mgr of managerSockets) {
    sendJson(mgr.ws, { type: 'presence:update', ...presence });
  }
  for (const set of socketsByUid.values()) {
    for (const client of set) {
      sendJson(client.ws, { type: 'presence:update', onlineManagersCount: presence.onlineManagersCount });
    }
  }
}

export function attachWebSocketServer(httpServer: HttpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    let authedClient: AuthedSocket | null = null;

    const authTimeout = setTimeout(() => {
      if (!authedClient) {
        sendJson(ws, { type: 'error', message: 'Время ожидания авторизации истекло.' });
        ws.close();
      }
    }, 10000);

    ws.on('message', async (raw) => {
      try {
        const data = JSON.parse(raw.toString());

        if (data.type === 'auth') {
          if (typeof data.token !== 'string' || !data.token) {
            sendJson(ws, { type: 'auth:error', message: 'Отсутствует токен.' });
            return;
          }
          const decoded = await adminAuth.verifyIdToken(data.token);
          const dbRows = await db
            .select()
            .from(users)
            .where(eq(users.uid, decoded.uid))
            .limit(1);

          const user = dbRows[0];
          if (!user) {
            sendJson(ws, { type: 'auth:error', message: 'Профиль не найден.' });
            return;
          }

          clearTimeout(authTimeout);
          authedClient = {
            ws,
            uid: user.uid,
            userId: user.id,
            fullName: user.fullName || user.email.split('@')[0],
            email: user.email,
            role: user.role,
          };

          if (!socketsByUid.has(user.uid)) {
            socketsByUid.set(user.uid, new Set());
          }
          socketsByUid.get(user.uid)!.add(authedClient);
          if (user.role === 'manager') {
            managerSockets.add(authedClient);
          }

          sendJson(ws, {
            type: 'auth:ok',
            uid: user.uid,
            role: user.role,
            onlineManagersCount: managerSockets.size,
          });
          broadcastPresence();
          return;
        }

        if (!authedClient) {
          sendJson(ws, { type: 'error', message: 'Сначала выполните авторизацию.' });
          return;
        }

        if (data.type === 'chat:send') {
          const body = typeof data.body === 'string' ? data.body.trim() : '';
          if (!body || body.length > 2000) {
            sendJson(ws, { type: 'error', message: 'Сообщение должно содержать от 1 до 2000 символов.' });
            return;
          }

          const isManager = authedClient.role === 'manager';
          const targetClientUid =
            isManager && typeof data.clientUid === 'string' && data.clientUid
              ? data.clientUid
              : authedClient.uid;

          const senderRole = isManager && targetClientUid !== authedClient.uid ? 'manager' : 'client';

          const inserted = await db
            .insert(chatMessages)
            .values({
              clientUid: targetClientUid,
              senderUid: authedClient.uid,
              senderName: authedClient.fullName || authedClient.email,
              senderRole,
              body,
              isRead: false,
            })
            .returning();

          const savedMessage = inserted[0];
          const eventPayload = { type: 'chat:message', message: savedMessage };

          const clientTargets = socketsByUid.get(targetClientUid);
          if (clientTargets) {
            for (const target of clientTargets) {
              sendJson(target.ws, eventPayload);
            }
          }

          for (const mgr of managerSockets) {
            sendJson(mgr.ws, eventPayload);
          }

          if (senderRole === 'manager') {
            const targetUsers = await db
              .select()
              .from(users)
              .where(eq(users.uid, targetClientUid))
              .limit(1);
            if (targetUsers[0]) {
              const notif = await db
                .insert(notifications)
                .values({
                  userId: targetUsers[0].id,
                  title: 'Ответ менеджера в чате поддержки',
                  message: body.length > 90 ? `${body.slice(0, 90)}…` : body,
                  type: 'chat',
                  isRead: false,
                })
                .returning();
              pushNotificationToUid(targetClientUid, notif[0]);
            }
          }
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
        sendJson(ws, { type: 'error', message: 'Ошибка обработки WebSocket-сообщения.' });
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimeout);
      if (authedClient) {
        const set = socketsByUid.get(authedClient.uid);
        if (set) {
          set.delete(authedClient);
          if (set.size === 0) {
            socketsByUid.delete(authedClient.uid);
          }
        }
        managerSockets.delete(authedClient);
        broadcastPresence();
      }
    });
  });

  return wss;
}
