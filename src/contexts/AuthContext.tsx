import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { ChatMessageItem, NotificationItem, UserProfile } from '../types/travel';
import { getCurrencyForCountry } from '../shared/currencies';

export interface RegisterEmailPayload {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  countryCode: string;
  passportNumber?: string;
  claimFirstManager?: boolean;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  activeCurrencyCode: string;
  guestCountryCode: string;
  setGuestCountryCode: (code: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  authModalOpen: boolean;
  authModalMode: 'login' | 'register';
  openAuthModal: (mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (payload: RegisterEmailPayload) => Promise<void>;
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
  sendChatMessage: (body: string, clientUid?: string) => Promise<void>;
  loadChatHistory: (clientUid?: string) => Promise<void>;
  bookingVersion: number;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [guestCountryCode, setGuestCountryCode] = useState<string>('RU');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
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

  const localTokenRef = useRef<string | null>(null);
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

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthError(null);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const getFreshToken = useCallback(async () => {
    if (localTokenRef.current) {
      return localTokenRef.current;
    }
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
    if (!localTokenRef.current && !auth.currentUser) return;
    try {
      const data = await apiFetch<{ notifications: NotificationItem[] }>('/api/notifications');
      setNotifications(data.notifications);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  }, [apiFetch]);

  const loadChatHistory = useCallback(
    async (clientUid?: string) => {
      if (!localTokenRef.current && !auth.currentUser) return;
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
    if (!localTokenRef.current && !auth.currentUser) {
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

    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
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
      if (localTokenRef.current || auth.currentUser) {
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
        localTokenRef.current = null;
        try {
          const token = await user.getIdToken();
          idTokenRef.current = token;
          await refreshProfile();
          await loadChatHistory();
          await connectWebSocket();
          setAuthModalOpen(false);
        } catch (err) {
          console.error('Auth state init error:', err);
        }
      } else if (!localTokenRef.current) {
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

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Не удалось выполнить вход.');
      }

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      localTokenRef.current = data.token;
      idTokenRef.current = null;
      setProfile(data.user);
      setAuthModalOpen(false);
      await loadNotifications();
      await loadChatHistory();
      await connectWebSocket();
    },
    [connectWebSocket, loadChatHistory, loadNotifications]
  );

  const registerWithEmail = useCallback(
    async (payload: RegisterEmailPayload) => {
      setAuthError(null);
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Не удалось зарегистрироваться.');
      }

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      localTokenRef.current = data.token;
      idTokenRef.current = null;
      setProfile(data.user);
      setAuthModalOpen(false);
      await loadNotifications();
      await loadChatHistory();
      await connectWebSocket();
    },
    [connectWebSocket, loadChatHistory, loadNotifications]
  );

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      setAuthModalOpen(false);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const msg = `Домен «${window.location.hostname}» не добавлен в Firebase Authorized domains — используйте вход или регистрацию по Email и паролю.`;
        setAuthError(msg);
        throw new Error(msg);
      } else if (code === 'auth/popup-blocked') {
        const msg = 'Браузер заблокировал всплывающее окно Google. Разрешите окна или войдите по Email и паролю.';
        setAuthError(msg);
        throw new Error(msg);
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      } else {
        const msg = err?.message || 'Не удалось выполнить вход через Google. Попробуйте Email и пароль.';
        setAuthError(msg);
        throw new Error(msg);
      }
    }
  }, []);

  const logout = useCallback(async () => {
    localTokenRef.current = null;
    idTokenRef.current = null;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setWsConnected(false);
    await signOut(auth).catch(() => {});
    setProfile(null);
    setNotifications([]);
    setChatMessages([]);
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

  const sendChatMessage = useCallback(
    async (body: string, clientUid?: string) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'chat:send',
            body,
            clientUid,
          })
        );
        return;
      }

      const data = await apiFetch<{ messages: ChatMessageItem[] }>('/api/chat/send', {
        method: 'POST',
        body: JSON.stringify({ body, clientUid }),
      });
      if (Array.isArray(data.messages)) {
        setChatMessages((prev) => {
          const next = [...prev];
          for (const msg of data.messages) {
            if (!next.some((existing) => existing.id === msg.id)) {
              next.push(msg);
            }
          }
          return next;
        });
      }
    },
    [apiFetch]
  );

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
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        loginWithEmail,
        registerWithEmail,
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
