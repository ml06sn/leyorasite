import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X, Minimize2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const QUICK_PROMPTS = [
  'Какие туры и цены сейчас доступны?',
  'Расскажите о поездах и классах',
  'Какие способы оплаты и визовые правила?',
];

export function SupportChatDrawer() {
  const {
    profile,
    openAuthModal,
    wsConnected,
    onlineManagersCount,
    chatMessages,
    sendChatMessage,
    loadChatHistory,
  } = useAuth();

  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && profile) {
      loadChatHistory();
    }
  }, [open, profile, loadChatHistory]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, open]);

  const submitMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || !profile || sending) return;
    setSendError('');
    setSending(true);
    try {
      await sendChatMessage(trimmed);
      setText('');
    } catch (err: any) {
      setSendError(err?.message || 'Не удалось отправить сообщение.');
    } finally {
      setSending(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    submitMessage(text);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 px-4 py-3 text-sm font-semibold text-white bg-slate-900 dark:bg-sky-700 hover:bg-slate-800 dark:hover:bg-sky-600 rounded-xl shadow-lg border border-slate-700/40 transition-transform hover:-translate-y-0.5 whitespace-nowrap"
      >
        <MessageSquare className="w-4 h-4" />
        <span>Чат с менеджером</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 w-[min(390px,calc(100vw-2rem))] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[540px]">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800">
        <div>
          <div className="text-sm font-semibold">Помощник и поддержка LEYORA</div>
          <div className="flex items-center gap-2 text-xs text-slate-300 mt-0.5">
            {profile && (
              <span
                className={`w-2 h-2 rounded-full ${
                  onlineManagersCount > 0 || wsConnected ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
              />
            )}
            <span>
              {!profile
                ? 'Войдите для начала диалога'
                : onlineManagersCount > 0
                ? `Менеджеров в сети: ${onlineManagersCount}`
                : 'Дежурный помощник LEYORA отвечает сразу'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 text-slate-300 hover:text-white rounded-md"
            aria-label="Свернуть чат"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 text-slate-300 hover:text-white rounded-md"
            aria-label="Закрыть чат"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!profile ? (
        <div className="p-6 text-center space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Войдите или зарегистрируйтесь, чтобы задать вопрос менеджеру или умному помощнику LEYORA по турам, поездам, визам и оплате.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="w-full sm:w-auto px-4 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors"
            >
              Войти
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Регистрация
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px] bg-slate-50 dark:bg-slate-950/60">
            {chatMessages.length === 0 ? (
              <div className="py-4 space-y-3">
                <p className="text-center text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Задайте любой вопрос — помощник LEYORA сразу подберёт маршруты и цены из каталога, а дежурный менеджер увидит переписку в панели продаж.
                </p>
                <div className="flex flex-col gap-2 pt-1">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={sending}
                      onClick={() => submitMessage(prompt)}
                      className="text-left px-3 py-2 text-xs font-medium text-sky-800 dark:text-sky-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-sky-500 rounded-lg transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatMessages.map((msg) => {
                const isOwnClient = msg.senderRole === 'client';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isOwnClient ? 'items-end' : 'items-start'}`}
                  >
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1 px-1">
                      {msg.senderRole === 'manager' ? msg.senderName || 'Помощник LEYORA' : 'Вы'}
                    </div>
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 rounded-xl text-sm leading-relaxed ${
                        isOwnClient
                          ? 'bg-sky-700 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {msg.body}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {sendError && (
            <div className="px-3 py-2 text-xs bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-t border-rose-200 dark:border-rose-800">
              {sendError}
            </div>
          )}

          <form
            onSubmit={handleSend}
            className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Спросить о туре, поезде, визе или оплате..."
              className="flex-1 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="p-2.5 bg-sky-700 hover:bg-sky-800 disabled:opacity-40 text-white rounded-lg transition-colors"
              aria-label="Отправить сообщение"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
}
