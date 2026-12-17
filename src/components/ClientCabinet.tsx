import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Check, CreditCard, Globe2, LogOut, Star, Ticket } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BookingItem, Tour, Train } from '../types/travel';
import { formatMoney, RESIDENCE_COUNTRIES } from '../shared/currencies';

const STATUS_LABELS: Record<string, { label: string; colorClass: string }> = {
  pending: { label: 'Ожидает подтверждения', colorClass: 'text-amber-700 dark:text-amber-400' },
  confirmed: { label: 'Подтверждена', colorClass: 'text-sky-700 dark:text-sky-400' },
  tickets_issued: { label: 'Билеты и ваучер готовы', colorClass: 'text-emerald-700 dark:text-emerald-400' },
  in_progress: { label: 'В пути', colorClass: 'text-indigo-700 dark:text-indigo-400' },
  completed: { label: 'Завершена', colorClass: 'text-slate-700 dark:text-slate-300' },
  cancelled: { label: 'Отменена', colorClass: 'text-rose-700 dark:text-rose-400' },
};

interface ClientCabinetProps {
  onPayBooking: (booking: BookingItem) => void;
  onWriteReview: (opts: { tour?: Tour | null; train?: Train | null; tripClass: string }) => void;
  onExploreCatalog: () => void;
}

export function ClientCabinet({ onPayBooking, onWriteReview, onExploreCatalog }: ClientCabinetProps) {
  const {
    profile,
    apiFetch,
    refreshProfile,
    logout,
    notifications,
    unreadCount,
    markNotificationsRead,
    pushPermission,
    requestPushPermission,
    bookingVersion,
  } = useAuth();

  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [tab, setTab] = useState<'orders' | 'notifications' | 'profile'>('orders');

  // Profile form state
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [countryCode, setCountryCode] = useState(profile?.countryCode || 'RU');
  const [passportNumber, setPassportNumber] = useState(profile?.passportNumber || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setPhone(profile.phone);
      setCountryCode(profile.countryCode);
      setPassportNumber(profile.passportNumber);
    }
  }, [profile]);

  const fetchBookings = useCallback(async () => {
    if (!profile) return;
    setLoadingBookings(true);
    try {
      const data = await apiFetch<{ bookings: BookingItem[] }>('/api/bookings');
      setBookings(data.bookings);
    } catch (err) {
      console.error('Failed to fetch user bookings:', err);
    } finally {
      setLoadingBookings(false);
    }
  }, [apiFetch, profile]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings, bookingVersion]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice('');
    try {
      await apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, countryCode, passportNumber }),
      });
      await refreshProfile();
      setProfileNotice('Данные профиля и валюта успешно обновлены.');
    } catch (err: any) {
      setProfileNotice(err.message || 'Ошибка сохранения профиля.');
    } finally {
      setSavingProfile(false);
    }
  };

  if (!profile) return null;

  const countryName = RESIDENCE_COUNTRIES.find((c) => c.code === profile.countryCode)?.name || profile.countryCode;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Личный кабинет путешественника · {countryName} ({profile.currencyCode})
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
            {profile.fullName || profile.email}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={requestPushPermission}
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Включить Push-уведомления</span>
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Выйти</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'orders'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          История заказов ({bookings.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('notifications');
            if (unreadCount > 0) markNotificationsRead();
          }}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'notifications'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Уведомления о поездках {unreadCount > 0 ? `(${unreadCount})` : ''}
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'profile'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Профиль и валюта
        </button>
      </div>

      {tab === 'orders' && (
        <div className="space-y-4">
          {loadingBookings ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
              Загрузка истории путёвок и билетов...
            </div>
          ) : bookings.length === 0 ? (
            <div className="p-10 text-center border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 space-y-3">
              <Ticket className="w-8 h-8 mx-auto text-slate-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                У вас пока нет оформленных путёвок
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Выберите тур, отель или ж/д билет в каталоге — вы сможете выбрать класс Эконом или Люкс и оплатить заказ онлайн.
              </p>
              <button
                type="button"
                onClick={onExploreCatalog}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors"
              >
                Подобрать тур или поезд
              </button>
            </div>
          ) : (
            bookings.map((b) => {
              const st = STATUS_LABELS[b.status] || { label: b.status, colorClass: 'text-slate-600' };
              const title =
                b.bookingType === 'tour'
                  ? b.tour?.title || 'Туристический пакет'
                  : b.train
                  ? `${b.train.trainName} (${b.train.departureStation} — ${b.train.arrivalStation})`
                  : 'Железнодорожный билет';

              return (
                <div
                  key={b.id}
                  className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                        {b.bookingCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{b.bookingType === 'tour' ? 'Турпакет' : 'Ж/д билет'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Класс {b.cabinClass === 'luxury' ? 'Люкс' : 'Эконом'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">Отправление {b.travelDate}</span>
                    </div>

                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h3>

                    <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                      <div>
                        Пассажиры ({b.passengersCount}): {b.passengerNames}
                      </div>
                      {b.hotel && <div>Отель: {b.hotel.name} ({b.hotel.stars}★, {b.hotel.city})</div>}
                      {b.payment && (
                        <div className="font-mono-tabular text-emerald-700 dark:text-emerald-400">
                          Оплачено · {b.payment.cardBrand} {b.payment.cardLast4 ? `•••• ${b.payment.cardLast4}` : ''} · Транзакция {b.payment.gatewayTxId}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0">
                    <div className="lg:text-right">
                      <div className={`text-xs font-semibold ${st.colorClass}`}>{st.label}</div>
                      <div className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                        {formatMoney(b.totalAmountLocal, b.currencyCode)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {b.paymentStatus !== 'paid' && b.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => onPayBooking(b)}
                          className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Оплатить онлайн</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          onWriteReview({
                            tour: b.tour,
                            train: b.train,
                            tripClass: b.cabinClass,
                          })
                        }
                        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Star className="w-3.5 h-3.5" />
                        <span>Оставить отзыв</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Статус браузерных Push-уведомлений:{' '}
              <span className="font-semibold">
                {pushPermission === 'granted'
                  ? 'Активны'
                  : pushPermission === 'denied'
                  ? 'Заблокированы в браузере'
                  : 'Ожидают разрешения'}
              </span>
            </div>
            <button
              type="button"
              onClick={markNotificationsRead}
              className="flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Отметить все прочитанными</span>
            </button>
          </div>
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Пока нет уведомлений о поездках. Они появятся при оформлении путёвки и изменении её статуса менеджером.
            </div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="px-6 py-4 flex items-start justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{n.title}</div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{n.message}</p>
                </div>
                <span className="font-mono-tabular text-xs text-slate-400 whitespace-nowrap shrink-0">
                  {new Date(n.createdAt).toLocaleString('ru-RU', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 pb-2 border-b border-slate-200 dark:border-slate-800">
            <Globe2 className="w-4 h-4 text-sky-700 dark:text-sky-400" />
            <span>Персональные данные и региональная валюта</span>
          </div>

          {profileNotice && (
            <div className="p-3 text-sm bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg">
              {profileNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                ФИО
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Страна проживания (меняет валюту)
              </label>
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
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
                Телефон
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Загранпаспорт
              </label>
              <input
                type="text"
                value={passportNumber}
                onChange={(e) => setPassportNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              {savingProfile ? 'Сохранение...' : 'Сохранить изменения'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
