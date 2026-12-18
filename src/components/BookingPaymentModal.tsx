import React, { useEffect, useMemo, useState } from 'react';
import { X, Lock, CheckCircle2, CreditCard, Building2, QrCode, ShieldCheck } from 'lucide-react';
import { BookingItem, Hotel, Tour, Train } from '../types/travel';
import { useAuth } from '../contexts/AuthContext';
import { convertUsdToLocal, formatMoney } from '../shared/currencies';

export type BookingTarget =
  | { type: 'tour'; tour: Tour; initialClass?: 'economy' | 'luxury' }
  | { type: 'train'; train: Train; initialClass?: 'economy' | 'luxury' }
  | { type: 'pay_existing'; booking: BookingItem };

interface BookingPaymentModalProps {
  target: BookingTarget | null;
  hotels: Hotel[];
  onClose: () => void;
  onSuccess: () => void;
}

export function BookingPaymentModal({ target, hotels, onClose, onSuccess }: BookingPaymentModalProps) {
  const { profile, activeCurrencyCode, apiFetch, openAuthModal } = useAuth();

  const initialClass =
    target && target.type !== 'pay_existing' ? target.initialClass || 'economy' : 'economy';

  const [step, setStep] = useState<'booking' | 'payment' | 'done'>(
    target?.type === 'pay_existing' ? 'payment' : 'booking'
  );
  const [cabinClass, setCabinClass] = useState<'economy' | 'luxury'>(initialClass);
  const [passengersCount, setPassengersCount] = useState(1);
  const [passengerNames, setPassengerNames] = useState(profile?.fullName || '');
  const [selectedHotelId, setSelectedHotelId] = useState<number | ''>(
    target?.type === 'tour' && target.tour.hotelId ? target.tour.hotelId : ''
  );
  const [travelDate, setTravelDate] = useState(
    target?.type === 'tour'
      ? target.tour.departureDate
      : target?.type === 'train'
      ? target.train.departureDate
      : ''
  );
  const [specialRequests, setSpecialRequests] = useState('');

  const [createdBooking, setCreatedBooking] = useState<BookingItem | null>(
    target?.type === 'pay_existing' ? target.booking : null
  );

  // Payment Gateway state
  const [payMethod, setPayMethod] = useState<'card' | 'sbp' | 'corporate'>('card');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardHolder, setCardHolder] = useState((profile?.fullName || '').toUpperCase());

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receiptTxId, setReceiptTxId] = useState('');

  useEffect(() => {
    if (!profile) return;
    if (profile.fullName) {
      setPassengerNames((prev) => prev || profile.fullName);
      setCardHolder((prev) => prev || profile.fullName.toUpperCase());
    }
  }, [profile]);

  const availableHotels = useMemo(() => {
    if (!target || target.type !== 'tour') return hotels;
    const countryHotels = hotels.filter((h) => h.countryId === target.tour.countryId);
    return countryHotels.length > 0 ? countryHotels : hotels;
  }, [hotels, target]);

  if (!target) return null;

  const unitUsd =
    target.type === 'tour'
      ? cabinClass === 'luxury'
        ? target.tour.luxuryPriceUsd
        : target.tour.economyPriceUsd
      : target.type === 'train'
      ? cabinClass === 'luxury'
        ? target.train.luxuryPriceUsd
        : target.train.economyPriceUsd
      : 0;

  const totalUsd =
    target.type === 'pay_existing' ? target.booking.totalAmountUsd : unitUsd * passengersCount;
  const totalLocal =
    target.type === 'pay_existing'
      ? target.booking.totalAmountLocal
      : convertUsdToLocal(totalUsd, activeCurrencyCode);
  const displayCurrency =
    target.type === 'pay_existing' ? target.booking.currencyCode : activeCurrencyCode;

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!profile) {
      openAuthModal('login');
      return;
    }

    setBusy(true);
    try {
      const payload =
        target.type === 'tour'
          ? {
              bookingType: 'tour',
              tourId: target.tour.id,
              hotelId: selectedHotelId || null,
              cabinClass,
              passengersCount,
              passengerNames,
              travelDate,
              specialRequests,
            }
          : target.type === 'train'
          ? {
              bookingType: 'train',
              trainId: target.train.id,
              cabinClass,
              passengersCount,
              passengerNames,
              travelDate,
              specialRequests,
            }
          : null;

      const res = await apiFetch<{ booking: BookingItem }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setCreatedBooking(res.booking);
      setStep('payment');
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Не удалось оформить бронь.');
    } finally {
      setBusy(false);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdBooking) return;
    setError('');
    setBusy(true);
    try {
      const res = await apiFetch<{ payment: { gatewayTxId: string }; booking: BookingItem }>(
        '/api/payments/checkout',
        {
          method: 'POST',
          body: JSON.stringify({
            bookingId: createdBooking.id,
            method: payMethod,
            cardNumber: payMethod === 'card' ? cardNumber : undefined,
            cardExpiry: payMethod === 'card' ? cardExpiry : undefined,
            cardCvc: payMethod === 'card' ? cardCvc : undefined,
            cardHolder: payMethod === 'card' ? cardHolder : undefined,
          }),
        }
      );
      setReceiptTxId(res.payment.gatewayTxId);
      setCreatedBooking(res.booking);
      setStep('done');
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Оплата отклонена платежным шлюзом.');
    } finally {
      setBusy(false);
    }
  };

  const formatCardInput = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatExpiryInput = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return digits;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {step === 'booking' && 'Оформление путёвки и билетов'}
              {step === 'payment' && 'Безопасный платёжный шлюз'}
              {step === 'done' && 'Путёвка оплачена и подтверждена'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {target.type === 'tour' && target.tour.title}
              {target.type === 'train' && `${target.train.trainName} · ${target.train.trainNumber}`}
              {target.type === 'pay_existing' && `Заказ ${target.booking.bookingCode}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg transition-colors"
            aria-label="Закрыть окно"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 text-sm bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg">
              {error}
            </div>
          )}

          {step === 'booking' && target.type !== 'pay_existing' && (
            <form onSubmit={handleCreateBooking} className="space-y-5">
              <div>
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Выберите класс обслуживания
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setCabinClass('economy')}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      cabinClass === 'economy'
                        ? 'border-sky-600 bg-sky-50/70 dark:bg-sky-950/40 dark:border-sky-500'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Эконом-класс
                      </span>
                      <span className="font-mono-tabular text-sm font-semibold text-sky-700 dark:text-sky-400">
                        {formatMoney(
                          convertUsdToLocal(
                            target.type === 'tour' ? target.tour.economyPriceUsd : target.train.economyPriceUsd,
                            activeCurrencyCode
                          ),
                          activeCurrencyCode
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {target.type === 'tour' ? target.tour.economyPerks : target.train.economyPerks}
                    </p>
                    <div className="mt-2 text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                      Мест свободно: {target.type === 'tour' ? target.tour.economySeats : target.train.economySeats}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCabinClass('luxury')}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      cabinClass === 'luxury'
                        ? 'border-sky-600 bg-sky-50/70 dark:bg-sky-950/40 dark:border-sky-500'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Люкс-класс
                      </span>
                      <span className="font-mono-tabular text-sm font-semibold text-sky-700 dark:text-sky-400">
                        {formatMoney(
                          convertUsdToLocal(
                            target.type === 'tour' ? target.tour.luxuryPriceUsd : target.train.luxuryPriceUsd,
                            activeCurrencyCode
                          ),
                          activeCurrencyCode
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {target.type === 'tour' ? target.tour.luxuryPerks : target.train.luxuryPerks}
                    </p>
                    <div className="mt-2 text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                      Мест свободно: {target.type === 'tour' ? target.tour.luxurySeats : target.train.luxurySeats}
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Дата отправления
                  </label>
                  <input
                    type="date"
                    required
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Количество путешественников
                  </label>
                  <select
                    value={passengersCount}
                    onChange={(e) => setPassengersCount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {[1, 2, 3, 4, 5, 6].map((num) => (
                      <option key={num} value={num}>
                        {num} {num === 1 ? 'пассажир' : num < 5 ? 'пассажира' : 'пассажиров'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {target.type === 'tour' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Отель размещения
                  </label>
                  <select
                    value={selectedHotelId}
                    onChange={(e) => setSelectedHotelId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="">По умолчанию программы тура</option>
                    {availableHotels.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.stars}★ · {h.city})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  ФИО всех пассажиров (как в паспорте)
                </label>
                <input
                  type="text"
                  required
                  value={passengerNames}
                  onChange={(e) => setPassengerNames(e.target.value)}
                  placeholder="Например: Иванов Алексей, Иванова Мария"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Пожелания к поездке (место у окна, трансфер, питание)
                </label>
                <input
                  type="text"
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Место у панорамного окна, безглютеновое меню"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Итого к оплате ({displayCurrency})
                  </div>
                  <div className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {formatMoney(totalLocal, displayCurrency)}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-3 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {!profile
                    ? 'Войти и продолжить'
                    : busy
                    ? 'Оформление...'
                    : 'Перейти к оплате'}
                </button>
              </div>
            </form>
          )}

          {step === 'payment' && createdBooking && (
            <form onSubmit={handlePaymentSubmit} className="space-y-5">
              <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Бронирование <span className="font-mono-tabular font-semibold">{createdBooking.bookingCode}</span>
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                    Класс: {createdBooking.cabinClass === 'luxury' ? 'Люкс' : 'Эконом'} · Пассажиров:{' '}
                    {createdBooking.passengersCount}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500 dark:text-slate-400">К списанию</div>
                  <div className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100">
                    {formatMoney(createdBooking.totalAmountLocal, createdBooking.currencyCode)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setPayMethod('card')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    payMethod === 'card'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Карта</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayMethod('sbp')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    payMethod === 'sbp'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>СБП / QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayMethod('corporate')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    payMethod === 'corporate'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Счёт ЮЛ</span>
                </button>
              </div>

              {payMethod === 'card' && (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Номер карты (МИР / Visa / Mastercard)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setCardNumber('2200 7007 0000 0002');
                          setCardExpiry('09/29');
                          setCardCvc('777');
                          setCardHolder((profile?.fullName || 'ALEXEY IVANOV').toUpperCase());
                          setError('');
                        }}
                        className="text-[11px] font-medium text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
                      >
                        Подставить тестовую карту
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
                      placeholder="2200 7007 0000 0002"
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Срок (ММ/ГГ)
                      </label>
                      <input
                        type="text"
                        required
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value))}
                        placeholder="09/29"
                        className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        CVC / CVV
                      </label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, ''))}
                        placeholder="•••"
                        className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Имя держателя карты
                    </label>
                    <input
                      type="text"
                      required
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                      placeholder="ALEXEY IVANOV"
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              {payMethod === 'sbp' && (
                <div className="p-5 border border-slate-200 dark:border-slate-800 rounded-xl text-center space-y-2">
                  <QrCode className="w-16 h-16 mx-auto text-sky-700 dark:text-sky-400" />
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Мгновенный платёж через Систему Быстрых Платежей
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Без комиссии · Подтверждение транзакции поступает в течение нескольких секунд
                  </p>
                </div>
              )}

              {payMethod === 'corporate' && (
                <div className="p-4 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-700 dark:text-slate-300">
                  Оплата по корпоративному депозиту компании. Электронный акт и маршрут-квитанция будут сформированы автоматически в личном кабинете.
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Токенизация платежного шлюза TLS 1.3</span>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {busy
                    ? 'Проведение оплаты...'
                    : `Оплатить ${formatMoney(createdBooking.totalAmountLocal, createdBooking.currencyCode)}`}
                </button>
              </div>
            </form>
          )}

          {step === 'done' && createdBooking && (
            <div className="py-4 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600 dark:text-emerald-400" />
              <div>
                <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
                  Заказ {createdBooking.bookingCode} успешно оплачен
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Транзакция <span className="font-mono-tabular font-medium">{receiptTxId}</span> подтверждена платёжным шлюзом.
                </p>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-left text-xs space-y-1.5 text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Статус поездки:</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">Подтверждена</span>
                </div>
                <div className="flex justify-between">
                  <span>Оплачено:</span>
                  <span className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100">
                    {formatMoney(createdBooking.totalAmountLocal, createdBooking.currencyCode)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 pt-2 text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Push-уведомление отправлено в ваш личный кабинет</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors"
              >
                Перейти в кабинет
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
