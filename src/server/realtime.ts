import type { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { asc, eq } from 'drizzle-orm';
import { verifyAuthToken } from '../lib/session.ts';
import { db } from '../db/index.ts';
import { chatMessages, countries, notifications, tours, trains, users } from '../db/schema.ts';
import { convertUsdToLocal, formatMoney } from '../shared/currencies.ts';

interface AuthedSocket {
  ws: WebSocket;
  uid: string;
  userId: number;
  fullName: string;
  email: string;
  role: string;
  currencyCode: string;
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

async function generateAssistantReply(question: string, currencyCode: string): Promise<string> {
  const q = question.toLowerCase();
  const [countryRows, tourRows, trainRows] = await Promise.all([
    db.select().from(countries).orderBy(asc(countries.name)),
    db.select().from(tours).where(eq(tours.isActive, true)).orderBy(asc(tours.id)),
    db.select().from(trains).where(eq(trains.isActive, true)).orderBy(asc(trains.id)),
  ]);

  const countryById = new Map(countryRows.map((c) => [c.id, c]));

  const matchedCountry = countryRows.find((c) => {
    const stem = c.name.toLowerCase().slice(0, Math.max(4, c.name.length - 1));
    return q.includes(c.name.toLowerCase()) || q.includes(stem);
  });

  if (matchedCountry) {
    const cTours = tourRows.filter((t) => t.countryId === matchedCountry.id);
    const cTrains = trainRows.filter((tr) => tr.countryId === matchedCountry.id);
    const lines: string[] = [
      `Направление ${matchedCountry.name} (${matchedCountry.region}): ${matchedCountry.description}`,
      `Виза: ${matchedCountry.visaInfo}. Климат: ${matchedCountry.climate}.`,
    ];
    if (cTours.length > 0) {
      const sample = cTours[0];
      const eco = formatMoney(convertUsdToLocal(sample.economyPriceUsd, currencyCode), currencyCode);
      const lux = formatMoney(convertUsdToLocal(sample.luxuryPriceUsd, currencyCode), currencyCode);
      lines.push(`Тур: «${sample.title}» (${sample.durationDays} дн.) — Эконом от ${eco}, Люкс от ${lux}.`);
    }
    if (cTrains.length > 0) {
      const tr = cTrains[0];
      const eco = formatMoney(convertUsdToLocal(tr.economyPriceUsd, currencyCode), currencyCode);
      lines.push(`Поезд: ${tr.trainName} (${tr.departureStation} → ${tr.arrivalStation}, от ${eco}).`);
    }
    lines.push('Чтобы забронировать, выберите Эконом или Люкс в карточке маршрута и нажмите «Оформить».');
    return lines.join(' ');
  }

  if (q.includes('оплат') || q.includes('карт') || q.includes('сбп') || q.includes('валют') || q.includes('цен')) {
    return 'Оплатить заказ можно банковской картой (МИР, Visa, Mastercard), по СБП / QR или по корпоративному счёту сразу после выбора класса Эконом или Люкс. Сумма автоматически пересчитывается в валюту вашей страны (RUB, KZT, EUR, USD и др.), а в окне карты есть кнопка быстрой подстановки тестовой карты.';
  }

  if (q.includes('виз') || q.includes('паспорт') || q.includes('документ')) {
    return 'Визовые требования зависят от страны: например, в Турцию, ОАЭ, Грузию и Таиланд действует безвизовый въезд или штамп по прилёте, а для Швейцарии, Италии, Франции, Испании и Норвегии мы готовим пакет броней для шенгенской визы. Все детали указаны в разделе «Страны и отели».';
  }

  if (q.includes('поезд') || q.includes('ж/д') || q.includes('билет') || q.includes('экспресс') || q.includes('вагон')) {
    const sampleTrains = trainRows.slice(0, 3).map((tr) => {
      const price = formatMoney(convertUsdToLocal(tr.economyPriceUsd, currencyCode), currencyCode);
      return `${tr.trainName} (${tr.departureStation} — ${tr.arrivalStation}, от ${price})`;
    });
    return `В расписании доступно ${trainRows.length} международных ж/д маршрутов: ${sampleTrains.join('; ')}. Нажмите на любой рейс в разделе «Поезда», чтобы выбрать вагон Эконом или Люкс и сразу оформить билет.`;
  }

  if (q.includes('тур') || q.includes('путёвк') || q.includes('путевк') || q.includes('отел') || q.includes('подобра') || q.includes('люкс') || q.includes('эконом')) {
    const sampleTours = tourRows.slice(0, 3).map((t) => {
      const cName = countryById.get(t.countryId)?.name || '';
      const eco = formatMoney(convertUsdToLocal(t.economyPriceUsd, currencyCode), currencyCode);
      return `«${t.title}» (${cName}, от ${eco})`;
    });
    return `Сейчас доступно ${tourRows.length} туров по ${countryRows.length} странам, например: ${sampleTours.join('; ')}. В каждом туре можно сравнить места Эконом и Люкс, выбрать отель и сразу перейти к оплате.`;
  }

  if (q.includes('брон') || q.includes('заказ') || q.includes('статус') || q.includes('отмен')) {
    return 'Все оформленные путёвки и билеты сохраняются в «Личном кабинете» → «История заказов». Там видны текущий статус поездки, транзакция оплаты, а также можно оплатить неоплаченную бронь или оставить отзыв.';
  }

  return `Здравствуйте! Я дежурный помощник LEYORA. Сейчас на сайте открыто ${tourRows.length} туров и ${trainRows.length} ж/д экспрессов по ${countryRows.length} странам. Спросите меня про конкретную страну (например, Швейцария, Япония, Турция, Италия), поезда, визы или способы оплаты — подскажу цены и маршруты!`;
}

export async function processIncomingChatMessage(params: {
  senderUid: string;
  senderName: string;
  senderRole: string;
  currencyCode?: string;
  body: string;
  clientUid?: string;
}) {
  const cleanBody = params.body.trim();
  if (!cleanBody || cleanBody.length > 2000) {
    throw new Error('Сообщение должно содержать от 1 до 2000 символов.');
  }

  const isManager = params.senderRole === 'manager';
  const targetClientUid =
    isManager && typeof params.clientUid === 'string' && params.clientUid
      ? params.clientUid
      : params.senderUid;

  const senderRole = isManager && targetClientUid !== params.senderUid ? 'manager' : 'client';

  const inserted = await db
    .insert(chatMessages)
    .values({
      clientUid: targetClientUid,
      senderUid: params.senderUid,
      senderName: params.senderName,
      senderRole,
      body: cleanBody,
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

  const createdMessages = [savedMessage];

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
          message: cleanBody.length > 90 ? `${cleanBody.slice(0, 90)}…` : cleanBody,
          type: 'chat',
          isRead: false,
        })
        .returning();
      pushNotificationToUid(targetClientUid, notif[0]);
    }
  } else if (managerSockets.size === 0) {
    const replyText = await generateAssistantReply(cleanBody, params.currencyCode || 'RUB');
    const insertedAssistant = await db
      .insert(chatMessages)
      .values({
        clientUid: targetClientUid,
        senderUid: 'leyora-assistant',
        senderName: 'Помощник LEYORA',
        senderRole: 'manager',
        body: replyText,
        isRead: false,
      })
      .returning();

    const assistantMsg = insertedAssistant[0];
    createdMessages.push(assistantMsg);
    const assistantPayload = { type: 'chat:message', message: assistantMsg };
    if (clientTargets) {
      for (const target of clientTargets) {
        sendJson(target.ws, assistantPayload);
      }
    }
  }

  return createdMessages;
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
          const decoded = await verifyAuthToken(data.token);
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
            currencyCode: user.currencyCode || 'RUB',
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
          const body = typeof data.body === 'string' ? data.body : '';
          await processIncomingChatMessage({
            senderUid: authedClient.uid,
            senderName: authedClient.fullName || authedClient.email,
            senderRole: authedClient.role,
            currencyCode: authedClient.currencyCode,
            body,
            clientUid: typeof data.clientUid === 'string' ? data.clientUid : undefined,
          });
        }
      } catch (err: any) {
        console.error('WebSocket message error:', err);
        sendJson(ws, { type: 'error', message: err?.message || 'Ошибка обработки WebSocket-сообщения.' });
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
