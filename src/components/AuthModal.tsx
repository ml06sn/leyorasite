import React, { useEffect, useState } from 'react';
import { Globe2, KeyRound, Mail, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getCurrencyForCountry, RESIDENCE_COUNTRIES } from '../shared/currencies';

export function AuthModal() {
  const {
    authModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    guestCountryCode,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>(authModalMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState(guestCountryCode || 'RU');
  const [passportNumber, setPassportNumber] = useState('');
  const [claimFirstManager, setClaimFirstManager] = useState(false);
  const [hasManager, setHasManager] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authModalOpen) return;
    setMode(authModalMode);
    setError('');
    setCountryCode(guestCountryCode || 'RU');
    fetch('/api/auth/bootstrap-status')
      .then((r) => r.json())
      .then((data) => {
        if (typeof data?.hasManager === 'boolean') {
          setHasManager(data.hasManager);
        }
      })
      .catch(() => {});
  }, [authModalOpen, authModalMode, guestCountryCode]);

  if (!authModalOpen) return null;

  const selectedCurrency = getCurrencyForCountry(countryCode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail({
          email,
          password,
          fullName,
          phone,
          countryCode,
          passportNumber,
          claimFirstManager,
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Не удалось выполнить операцию.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleClick = async () => {
    setError('');
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setError(err?.message || 'Ошибка входа через Google.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {mode === 'login' ? 'Вход в кабинет' : 'Регистрация в LEYORA'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Бронирование туров, оплата билетов и чат с поддержкой
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg transition-colors"
            aria-label="Закрыть окно входа"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                openAuthModal('login');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Вход по Email
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                openAuthModal('register');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Регистрация
            </button>
          </div>

          {error && (
            <div className="p-3 text-sm bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  ФИО или имя
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Иванов Алексей Сергеевич"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Электронная почта
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="traveler@example.com"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Пароль {mode === 'register' ? '(минимум 6 символов)' : ''}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Страна и валюта
                    </label>
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    >
                      {RESIDENCE_COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.currencyCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Телефон (необязательно)
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+7 (999) 123-45-67"
                      className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between px-3 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg text-xs">
                  <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <Globe2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    Валюта счетов:
                  </span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {selectedCurrency.code} ({selectedCurrency.symbol})
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Загранпаспорт (можно заполнить позже)
                  </label>
                  <input
                    type="text"
                    value={passportNumber}
                    onChange={(e) => setPassportNumber(e.target.value)}
                    placeholder="75 1234567"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>

                {!hasManager && (
                  <label className="flex items-start gap-2.5 p-3 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 cursor-pointer text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={claimFirstManager}
                      onChange={(e) => setClaimFirstManager(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                    />
                    <span>
                      <strong className="block text-slate-900 dark:text-slate-100">
                        Создать первый аккаунт менеджера по продажам
                      </strong>
                      Откроет доступ к «Панели продаж» для управления заказами, каталогом и чатами.
                    </span>
                  </label>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 flex items-center justify-center gap-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              {mode === 'register' && <UserPlus className="w-4 h-4" />}
              <span>
                {busy
                  ? 'Выполняется...'
                  : mode === 'login'
                  ? 'Войти в аккаунт'
                  : 'Зарегистрироваться и войти'}
              </span>
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
            <span className="px-3 text-[11px] text-slate-400 bg-white dark:bg-slate-900 whitespace-nowrap">
              или быстрый вход
            </span>
            <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleClick}
            className="w-full py-2.5 px-4 text-sm font-medium text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
          >
            Войти через Google
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Пароли шифруются (scrypt), данные сохраняются в базе PostgreSQL</span>
          </div>
        </div>
      </div>
    </div>
  );
}
