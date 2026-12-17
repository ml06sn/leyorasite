import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { ChatMessageItem, NotificationItem, UserProfile } from '../types/travel';
import { getCurrencyForCountry } from '../shared/currencies';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  activeCurrencyCode: string;
  guestCountryCode: string;
  setGuestCountryCode: (code: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  loginWithGoogle: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  apiFetch: <T = any>(url: string, options?: RequestInit) => Promise<T>;
  notifications: NotificationItem[];
  unreadCount: number;
  markNotificationsRead: () => Promise<void>;
  latestToast: NotificationItem | null;
  dismissToast: () => void;
  pushPermission: NotificationPermission | 'unsupported';
  requestPushPermission: () => Promise<void>;
  wsConnected: boolean;
  onlineManagersCount: number;
  onlineClientUids: string[];
  chatMessages: ChatMessageItem[];
  sendChatMessage: (body: string, clientUid?: string) => void;
  loadChatHistory: (clientUid?: string) => Promise<void>;
  bookingVersion: number;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [guestCountryCode, setGuestCountryCode] = useState<string>('RU');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem('meridian-theme');
      if (stored === 'dark' || stored === 'light') return stored;
    }
    return 'light';
  });

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [latestToast, setLatestToast] = useState<NotificationItem | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineManagersCount, setOnlineManagersCount] = useState(0);
  const [onlineClientUids, setOnlineClientUids] = useState<string[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [bookingVersion, setBookingVersion] = useState(0);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  const idTokenRef = useRef<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('meridian-theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const getFreshToken = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return null;
    const token = await current.getIdToken();
    idTokenRef.current = token;
    return token;
  }, []);

  const apiFetch = useCallback(
    async <T = any>(url: string, options: RequestInit = {}): Promise<T> => {
      const token = await getFreshToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> | undefined),
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Ошибка запроса (${res.status})`);
      }
      return data as T;
    },
    [getFreshToken]
  );

  const loadNotifications = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const data = await apiFetch<{ notifications: NotificationItem[] }>('/api/notifications');
      setNotifications(data.notifications);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  }, [apiFetch]);

  const loadChatHistory = useCallback(
    async (clientUid?: string) => {
      if (!auth.currentUser) return;
      try {
        const query = clientUid ? `?clientUid=${encodeURIComponent(clientUid)}` : '';
        const data = await apiFetch<{ messages: ChatMessageItem[] }>(`/api/chat/messages${query}`);
        setChatMessages(data.messages);
      } catch (err) {
        console.error('Failed to load chat history:', err);
      }
    },
    [apiFetch]
  );

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setProfile(null);
      return;
    }
    try {
      const data = await apiFetch<{ user: UserProfile }>('/api/auth/me');
      setProfile(data.user);
      setAuthError(null);
      await loadNotifications();
    } catch (err: any) {
      console.error('Failed to refresh profile:', err);
      setAuthError(err?.message || 'Не удалось загрузить профиль пользователя с сервера.');
    }
  }, [apiFetch, loadNotifications]);

  const connectWebSocket = useCallback(async () => {
    const token = await getFreshToken();
    if (!token) return;

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', token }));
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'auth:ok') {
          setWsConnected(true);
          if (typeof payload.onlineManagersCount === 'number') {
            setOnlineManagersCount(payload.onlineManagersCount);
          }
        } else if (payload.type === 'presence:update') {
          if (typeof payload.onlineManagersCount === 'number') {
            setOnlineManagersCount(payload.onlineManagersCount);
          }
          if (Array.isArray(payload.onlineClientUids)) {
            setOnlineClientUids(payload.onlineClientUids);
          }
        } else if (payload.type === 'push:notification' && payload.notification) {
          const notif: NotificationItem = payload.notification;
          setNotifications((prev) => {
            if (prev.some((n) => n.id === notif.id)) return prev;
            return [notif, ...prev];
          });
          setLatestToast(notif);

          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(notif.title, {
              body: notif.message,
              tag: `meridian-notif-${notif.id}`,
            });
          }
        } else if (payload.type === 'chat:message' && payload.message) {
          const msg: ChatMessageItem = payload.message;
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
        } else if (payload.type === 'booking:updated') {
          setBookingVersion((v) => v + 1);
        }
      } catch (err) {
        console.error('WS message parse error:', err);
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
      wsRef.current = null;
      if (auth.currentUser) {
        reconnectTimerRef.current = window.setTimeout(() => {
          connectWebSocket();
        }, 3000);
      }
    };
  }, [getFreshToken]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const token = await user.getIdToken();
          idTokenRef.current = token;
          await refreshProfile();
          await loadChatHistory();
          await connectWebSocket();
        } catch (err) {
          console.error('Auth state init error:', err);
        }
      } else {
        idTokenRef.current = null;
        setProfile(null);
        setNotifications([]);
        setChatMessages([]);
        if (wsRef.current) {
          wsRef.current.close();
          wsRef.current = null;
        }
      }
      setLoading(false);
    });

    return () => {
      unsubscribe();
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connectWebSocket, loadChatHistory, refreshProfile]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Домен «${window.location.hostname}» ещё не добавлен в Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Браузер заблокировал всплывающее окно Google. Разрешите всплывающие окна для этого сайта.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      } else {
        setAuthError(err?.message || 'Не удалось выполнить вход через Google.');
      }
    }
  }, []);

  const logout = useCallback(async () => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    await signOut(auth);
    setProfile(null);
  }, []);

  const markNotificationsRead = useCallback(async () => {
    try {
      await apiFetch('/api/notifications/read', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      console.error('Failed to mark read:', err);
    }
  }, [apiFetch]);

  const requestPushPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushPermission('unsupported');
      return;
    }
    const result = await Notification.requestPermission();
    setPushPermission(result);
  }, []);

  const sendChatMessage = useCallback((body: string, clientUid?: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }
    wsRef.current.send(
      JSON.stringify({
        type: 'chat:send',
        body,
        clientUid,
      })
    );
  }, []);

  const dismissToast = useCallback(() => setLatestToast(null), []);

  const activeCurrencyCode = profile
    ? profile.currencyCode
    : getCurrencyForCountry(guestCountryCode).code;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        activeCurrencyCode,
        guestCountryCode,
        setGuestCountryCode,
        theme,
        toggleTheme,
        loginWithGoogle,
        authError,
        clearAuthError,
        logout,
        refreshProfile,
        apiFetch,
        notifications,
        unreadCount,
        markNotificationsRead,
        latestToast,
        dismissToast,
        pushPermission,
        requestPushPermission,
        wsConnected,
        onlineManagersCount,
        onlineClientUids,
        chatMessages,
        sendChatMessage,
        loadChatHistory,
        bookingVersion,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
