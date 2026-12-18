import React, { useCallback, useEffect, useState } from 'react';
import { Send, Plus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BookingItem, ChatThreadSummary, Country, Hotel, UserProfile } from '../types/travel';
import { formatMoney } from '../shared/currencies';

interface ManagerOverviewData {
  stats: {
    totalBookings: number;
    paidBookings: number;
    totalRevenueUsd: number;
    clientsCount: number;
    luxuryCount: number;
    economyCount: number;
  };
  bookings: BookingItem[];
  clients: UserProfile[];
}

interface ManagerDashboardProps {
  countries: Country[];
  hotels: Hotel[];
  onCatalogUpdated: () => void;
}

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Ожидает подтверждения' },
  { value: 'confirmed', label: 'Подтверждена' },
  { value: 'tickets_issued', label: 'Билеты и ваучер готовы' },
  { value: 'in_progress', label: 'В пути' },
  { value: 'completed', label: 'Завершена' },
  { value: 'cancelled', label: 'Отменена' },
];

export function ManagerDashboard({ countries, hotels, onCatalogUpdated }: ManagerDashboardProps) {
  const {
    profile,
    apiFetch,
    onlineClientUids,
    chatMessages,
    sendChatMessage,
    loadChatHistory,
    bookingVersion,
  } = useAuth();

  const [tab, setTab] = useState<'orders' | 'chat' | 'catalog' | 'clients'>('orders');
  const [overview, setOverview] = useState<ManagerOverviewData | null>(null);
  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [activeClientUid, setActiveClientUid] = useState<string>('');
  const [replyText, setReplyText] = useState('');
  const [statusFeedback, setStatusFeedback] = useState('');

  // New Tour Form
  const [tourForm, setTourForm] = useState({
    countryId: countries[0]?.id ? String(countries[0].id) : '',
    hotelId: hotels[0]?.id ? String(hotels[0].id) : '',
    title: '',
    departureCity: 'Москва',
    destinationCity: '',
    durationDays: '7',
    transportType: 'combined',
    economyPriceUsd: '1250',
    luxuryPriceUsd: '2950',
    departureDate: '2027-02-15',
    returnDate: '2027-02-22',
    description: '',
  });

  // New Train Form
  const [trainForm, setTrainForm] = useState({
    countryId: countries[0]?.id ? String(countries[0].id) : '',
    trainNumber: 'EXP-701',
    trainName: '',
    departureStation: '',
    arrivalStation: '',
    departureTime: '09:15',
    arrivalTime: '14:40',
    durationText: '5ч 25м',
    departureDate: '2027-02-15',
    economyPriceUsd: '95',
    luxuryPriceUsd: '260',
  });

  const loadOverview = useCallback(async () => {
    try {
      const [ov, ch] = await Promise.all([
        apiFetch<ManagerOverviewData>('/api/manager/overview'),
        apiFetch<{ threads: ChatThreadSummary[] }>('/api/manager/chats'),
      ]);
      setOverview(ov);
      setThreads(ch.threads);
      if (!activeClientUid && ch.threads.length > 0) {
        setActiveClientUid(ch.threads[0].clientUid);
      }
    } catch (err) {
      console.error('Manager load error:', err);
    }
  }, [activeClientUid, apiFetch]);

  useEffect(() => {
    if (profile?.role === 'manager') {
      loadOverview();
    }
  }, [loadOverview, profile?.role, bookingVersion]);

  useEffect(() => {
    if (tab === 'chat' && activeClientUid) {
      loadChatHistory(activeClientUid);
    }
  }, [tab, activeClientUid, loadChatHistory]);

  const handleStatusChange = async (bookingId: number, nextStatus: string) => {
    setStatusFeedback('');
    try {
      await apiFetch(`/api/manager/bookings/${bookingId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setStatusFeedback('Статус обновлён, клиенту отправлено Push-уведомление.');
      await loadOverview();
    } catch (err: any) {
      setStatusFeedback(err.message || 'Ошибка обновления статуса.');
    }
  };

  const handleRoleToggle = async (userId: number, currentRole: string) => {
    const nextRole = currentRole === 'manager' ? 'client' : 'manager';
    try {
      await apiFetch(`/api/manager/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      await loadOverview();
    } catch (err: any) {
      setStatusFeedback(err.message || 'Ошибка изменения роли.');
    }
  };

  const handleCreateTour = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusFeedback('');
    try {
      await apiFetch('/api/manager/tours', {
        method: 'POST',
        body: JSON.stringify(tourForm),
      });
      setTourForm((f) => ({ ...f, title: '', destinationCity: '', description: '' }));
      setStatusFeedback('Новый тур успешно добавлен в каталог.');
      onCatalogUpdated();
    } catch (err: any) {
      setStatusFeedback(err.message || 'Ошибка создания тура.');
    }
  };

  const handleCreateTrain = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusFeedback('');
    try {
      await apiFetch('/api/manager/trains', {
        method: 'POST',
        body: JSON.stringify(trainForm),
      });
      setTrainForm((f) => ({ ...f, trainName: '', departureStation: '', arrivalStation: '' }));
      setStatusFeedback('Новый ж/д маршрут добавлен в расписание.');
      onCatalogUpdated();
    } catch (err: any) {
      setStatusFeedback(err.message || 'Ошибка создания ж/д маршрута.');
    }
  };

  const handleSendManagerReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || !activeClientUid) return;
    try {
      await sendChatMessage(trimmed, activeClientUid);
      setReplyText('');
    } catch (err: any) {
      setStatusFeedback(err?.message || 'Ошибка отправки сообщения.');
    }
  };

  if (profile?.role !== 'manager') return null;

  const activeThreadMessages = chatMessages.filter((m) => m.clientUid === activeClientUid);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Панель управления продажами · Роль: Менеджер
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
            Операционный центр агентства
          </h1>
        </div>
        {statusFeedback && (
          <div className="px-4 py-2 text-xs font-medium bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 rounded-lg">
            {statusFeedback}
          </div>
        )}
      </div>

      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <div className="text-xs text-slate-500 dark:text-slate-400">Выручка (USD экв.)</div>
            <div className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              ${overview.stats.totalRevenueUsd.toLocaleString('ru-RU')}
            </div>
          </div>
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <div className="text-xs text-slate-500 dark:text-slate-400">Всего бронирований</div>
            <div className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              {overview.stats.totalBookings}
            </div>
          </div>
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <div className="text-xs text-slate-500 dark:text-slate-400">Оплачено онлайн</div>
            <div className="font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
              {overview.stats.paidBookings}
            </div>
          </div>
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <div className="text-xs text-slate-500 dark:text-slate-400">Люкс / Эконом</div>
            <div className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              {overview.stats.luxuryCount} / {overview.stats.economyCount}
            </div>
          </div>
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <div className="text-xs text-slate-500 dark:text-slate-400">Клиентов в базе</div>
            <div className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              {overview.stats.clientsCount}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'orders'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Заказы и статусы поездок
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('chat');
            loadOverview();
          }}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'chat'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Чаты с клиентами ({threads.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('catalog')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'catalog'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Добавить тур или поезд
        </button>
        <button
          type="button"
          onClick={() => setTab('clients')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'clients'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Клиенты и роли
        </button>
      </div>

      {tab === 'orders' && overview && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Код</th>
                <th className="py-3 px-4 font-medium">Клиент</th>
                <th className="py-3 px-4 font-medium">Маршрут и класс</th>
                <th className="py-3 px-4 font-medium text-right">Сумма</th>
                <th className="py-3 px-4 font-medium">Оплата</th>
                <th className="py-3 px-4 font-medium">Статус поездки (Push клиенту)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {overview.bookings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Бронирований пока нет.
                  </td>
                </tr>
              ) : (
                overview.bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {b.bookingCode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {b.client?.fullName || b.passengerNames}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {b.client?.email} · {b.client?.countryCode}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-900 dark:text-slate-100">
                        {b.tour?.title || (b.train ? `${b.train.trainName}` : 'Путёвка')}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {b.cabinClass === 'luxury' ? 'Люкс' : 'Эконом'} · {b.passengersCount} чел. · {b.travelDate}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatMoney(b.totalAmountLocal, b.currencyCode)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs">
                      <span
                        className={
                          b.paymentStatus === 'paid'
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-amber-700 dark:text-amber-400 font-medium'
                        }
                      >
                        {b.paymentStatus === 'paid' ? 'Оплачено' : 'Ожидает оплаты'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={b.status}
                        onChange={(e) => handleStatusChange(b.id, e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden min-h-[460px]">
          <div className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
            <div className="px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Активные обращения клиентов
            </div>
            {threads.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
                Пока нет обращений в чат поддержки.
              </div>
            ) : (
              threads.map((t) => {
                const isOnline = onlineClientUids.includes(t.clientUid);
                return (
                  <button
                    key={t.clientUid}
                    type="button"
                    onClick={() => setActiveClientUid(t.clientUid)}
                    className={`w-full text-left px-4 py-3.5 transition-colors ${
                      activeClientUid === t.clientUid
                        ? 'bg-sky-50 dark:bg-sky-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {t.clientName}
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        {isOnline ? 'в сети' : 'офлайн'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1">
                      {t.lastMessage.body}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-2 flex flex-col justify-between bg-slate-50 dark:bg-slate-950/50">
            <div className="p-5 space-y-3 overflow-y-auto max-h-[380px]">
              {!activeClientUid ? (
                <div className="text-center py-12 text-sm text-slate-500 dark:text-slate-400">
                  Выберите диалог слева для ответа клиенту в реальном времени.
                </div>
              ) : (
                activeThreadMessages.map((msg) => {
                  const isManager = msg.senderRole === 'manager';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isManager ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        {isManager ? `Менеджер · ${msg.senderName}` : msg.senderName}
                      </span>
                      <div
                        className={`max-w-[80%] px-3.5 py-2.5 rounded-xl text-sm ${
                          isManager
                            ? 'bg-sky-700 text-white'
                            : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {msg.body}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {activeClientUid && (
              <form
                onSubmit={handleSendManagerReply}
                className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Ответить клиенту в реальном времени..."
                  className="flex-1 px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-40 rounded-lg transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>Отправить</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {tab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleCreateTour}
            className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-4"
          >
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <Plus className="w-4 h-4 text-sky-700 dark:text-sky-400" />
              <span>Новый тур в каталог</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={tourForm.countryId}
                onChange={(e) => setTourForm({ ...tourForm, countryId: e.target.value })}
                className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={tourForm.transportType}
                onChange={(e) => setTourForm({ ...tourForm, transportType: e.target.value })}
                className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="flight">Авиаперелёт</option>
                <option value="train">Поезд</option>
                <option value="combined">Авиа + Поезд</option>
              </select>
            </div>
            <input
              type="text"
              required
              placeholder="Название тура"
              value={tourForm.title}
              onChange={(e) => setTourForm({ ...tourForm, title: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Город отправления"
                value={tourForm.departureCity}
                onChange={(e) => setTourForm({ ...tourForm, departureCity: e.target.value })}
                className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Город назначения"
                value={tourForm.destinationCity}
                onChange={(e) => setTourForm({ ...tourForm, destinationCity: e.target.value })}
                className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Эконом (USD)</label>
                <input
                  type="number"
                  required
                  value={tourForm.economyPriceUsd}
                  onChange={(e) => setTourForm({ ...tourForm, economyPriceUsd: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Люкс (USD)</label>
                <input
                  type="number"
                  required
                  value={tourForm.luxuryPriceUsd}
                  onChange={(e) => setTourForm({ ...tourForm, luxuryPriceUsd: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Дней</label>
                <input
                  type="number"
                  required
                  value={tourForm.durationDays}
                  onChange={(e) => setTourForm({ ...tourForm, durationDays: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>
            <textarea
              rows={2}
              placeholder="Краткое описание программы"
              value={tourForm.description}
              onChange={(e) => setTourForm({ ...tourForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors"
            >
              Опубликовать тур
            </button>
          </form>

          <form
            onSubmit={handleCreateTrain}
            className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-4"
          >
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <Plus className="w-4 h-4 text-sky-700 dark:text-sky-400" />
              <span>Новый ж/д маршрут (поезд)</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={trainForm.countryId}
                onChange={(e) => setTrainForm({ ...trainForm, countryId: e.target.value })}
                className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Номер поезда (напр. Sapsan-752)"
                value={trainForm.trainNumber}
                onChange={(e) => setTrainForm({ ...trainForm, trainNumber: e.target.value })}
                className="px-3 py-2 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Название экспресса"
              value={trainForm.trainName}
              onChange={(e) => setTrainForm({ ...trainForm, trainName: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Станция отправления"
                value={trainForm.departureStation}
                onChange={(e) => setTrainForm({ ...trainForm, departureStation: e.target.value })}
                className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Станция прибытия"
                value={trainForm.arrivalStation}
                onChange={(e) => setTrainForm({ ...trainForm, arrivalStation: e.target.value })}
                className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Отпр.</label>
                <input
                  type="text"
                  value={trainForm.departureTime}
                  onChange={(e) => setTrainForm({ ...trainForm, departureTime: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Приб.</label>
                <input
                  type="text"
                  value={trainForm.arrivalTime}
                  onChange={(e) => setTrainForm({ ...trainForm, arrivalTime: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">В пути</label>
                <input
                  type="text"
                  value={trainForm.durationText}
                  onChange={(e) => setTrainForm({ ...trainForm, durationText: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Эконом (USD)</label>
                <input
                  type="number"
                  required
                  value={trainForm.economyPriceUsd}
                  onChange={(e) => setTrainForm({ ...trainForm, economyPriceUsd: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Люкс (USD)</label>
                <input
                  type="number"
                  required
                  value={trainForm.luxuryPriceUsd}
                  onChange={(e) => setTrainForm({ ...trainForm, luxuryPriceUsd: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors"
            >
              Добавить поезд
            </button>
          </form>
        </div>
      )}

      {tab === 'clients' && overview && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Клиент</th>
                <th className="py-3 px-4 font-medium">Email / Телефон</th>
                <th className="py-3 px-4 font-medium">Страна и валюта</th>
                <th className="py-3 px-4 font-medium">Роль</th>
                <th className="py-3 px-4 font-medium text-right">Действие</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {overview.clients.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                    {c.fullName || 'Без имени'}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                    <div>{c.email}</div>
                    <div>{c.phone || '—'}</div>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                    {c.countryCode} · {c.currencyCode}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold">
                    {c.role === 'manager' ? 'Менеджер по продажам' : 'Клиент'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {c.uid !== profile.uid && (
                      <button
                        type="button"
                        onClick={() => handleRoleToggle(c.id, c.role)}
                        className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        {c.role === 'manager' ? 'Сделать клиентом' : 'Назначить менеджером'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
