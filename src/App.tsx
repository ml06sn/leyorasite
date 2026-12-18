import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Clock,
  Globe2,
  MapPin,
  Moon,
  Search,
  Star,
  Sun,
  Train as TrainIcon,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { BookingItem, Country, Hotel, ReviewItem, Tour, Train } from './types/travel';
import { formatFromUsd, RESIDENCE_COUNTRIES } from './shared/currencies';
import { RegistrationModal } from './components/RegistrationModal';
import { BookingPaymentModal, BookingTarget } from './components/BookingPaymentModal';
import { ClientCabinet } from './components/ClientCabinet';
import { ManagerDashboard } from './components/ManagerDashboard';
import { SupportChatDrawer } from './components/SupportChatDrawer';
import { ReviewModal } from './components/ReviewModal';
import { AuthModal } from './components/AuthModal';
import { BrandLogo } from './components/BrandLogo';

interface CatalogResponse {
  countries: Country[];
  hotels: Hotel[];
  tours: Tour[];
  trains: Train[];
  reviews: ReviewItem[];
}

function SafeImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-900 text-slate-600 dark:text-slate-300 p-6 text-center ${
          className || ''
        }`}
      >
        <MapPin className="w-7 h-7 mb-2 opacity-70" />
        <span className="text-xs font-medium">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function TravelBureauApp() {
  const {
    profile,
    loading: authLoading,
    activeCurrencyCode,
    guestCountryCode,
    setGuestCountryCode,
    theme,
    toggleTheme,
    openAuthModal,
    authError,
    clearAuthError,
    unreadCount,
    latestToast,
    dismissToast,
  } = useAuth();

  const [view, setView] = useState<'explore' | 'cabinet' | 'manager'>('explore');
  const [catalog, setCatalog] = useState<CatalogResponse>({
    countries: [],
    hotels: [],
    tours: [],
    trains: [],
    reviews: [],
  });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountryId, setSelectedCountryId] = useState<string>('all');
  const [transportFilter, setTransportFilter] = useState<'all' | 'tours' | 'trains'>('all');
  const [cabinFocus, setCabinFocus] = useState<'both' | 'economy' | 'luxury'>('both');

  // Modals
  const [bookingTarget, setBookingTarget] = useState<BookingTarget | null>(null);
  const [showRegistration, setShowRegistration] = useState(false);
  const [reviewContext, setReviewContext] = useState<{
    open: boolean;
    tour?: Tour | null;
    train?: Train | null;
    tripClass?: string;
  }>({ open: false });

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError('');
    try {
      const res = await fetch('/api/catalog');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка загрузки каталога.');
      setCatalog(data);
    } catch (err: any) {
      setCatalogError(err.message || 'Не удалось загрузить каталог путешествий.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  // Force registration completion modal when newly authenticated user hasn't picked country yet
  const needsRegistration = Boolean(profile && !profile.registrationCompleted);

  const countryById = useMemo(
    () => new Map(catalog.countries.map((c) => [c.id, c])),
    [catalog.countries]
  );
  const hotelById = useMemo(
    () => new Map(catalog.hotels.map((h) => [h.id, h])),
    [catalog.hotels]
  );

  const filteredTours = useMemo(() => {
    if (transportFilter === 'trains') return [];
    const q = searchQuery.trim().toLowerCase();
    return catalog.tours.filter((tour) => {
      if (selectedCountryId !== 'all' && String(tour.countryId) !== selectedCountryId) {
        return false;
      }
      if (!q) return true;
      const countryName = countryById.get(tour.countryId)?.name.toLowerCase() || '';
      const hotelName = tour.hotelId ? hotelById.get(tour.hotelId)?.name.toLowerCase() || '' : '';
      return (
        tour.title.toLowerCase().includes(q) ||
        tour.destinationCity.toLowerCase().includes(q) ||
        tour.departureCity.toLowerCase().includes(q) ||
        countryName.includes(q) ||
        hotelName.includes(q)
      );
    });
  }, [catalog.tours, countryById, hotelById, searchQuery, selectedCountryId, transportFilter]);

  const filteredTrains = useMemo(() => {
    if (transportFilter === 'tours') return [];
    const q = searchQuery.trim().toLowerCase();
    return catalog.trains.filter((train) => {
      if (selectedCountryId !== 'all' && String(train.countryId) !== selectedCountryId) {
        return false;
      }
      if (!q) return true;
      const countryName = countryById.get(train.countryId)?.name.toLowerCase() || '';
      return (
        train.trainName.toLowerCase().includes(q) ||
        train.trainNumber.toLowerCase().includes(q) ||
        train.departureStation.toLowerCase().includes(q) ||
        train.arrivalStation.toLowerCase().includes(q) ||
        countryName.includes(q)
      );
    });
  }, [catalog.trains, countryById, searchQuery, selectedCountryId, transportFilter]);

  const navigateSection = (sectionId: string) => {
    setView('explore');
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      el?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract: Exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand logo + wordmark */}
          <button
            type="button"
            onClick={() => setView('explore')}
            className="whitespace-nowrap shrink-0 text-left"
          >
            <BrandLogo />
          </button>

          {/* Zone 2: 4-5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => navigateSection('tours-section')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Туры
            </button>
            <button
              type="button"
              onClick={() => navigateSection('trains-section')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Поезда
            </button>
            <button
              type="button"
              onClick={() => navigateSection('countries-section')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Страны и отели
            </button>
            <button
              type="button"
              onClick={() => navigateSection('reviews-section')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Отзывы
            </button>
            {profile?.role === 'manager' && (
              <button
                type="button"
                onClick={() => setView('manager')}
                className={`transition-colors whitespace-nowrap shrink-0 ${
                  view === 'manager'
                    ? 'text-sky-700 dark:text-sky-400 font-semibold'
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Панель продаж
              </button>
            )}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            {authLoading ? (
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Загрузка...
              </span>
            ) : profile ? (
              <button
                type="button"
                onClick={() => setView(view === 'cabinet' ? 'explore' : 'cabinet')}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-sky-700 hover:bg-slate-800 dark:hover:bg-sky-600 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {view === 'cabinet' ? 'К каталогу' : 'Личный кабинет'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Войти / Регистрация
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Live Push Notification Toast */}
      {latestToast && (
        <div className="fixed top-20 right-5 z-50 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                {latestToast.title}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {latestToast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={dismissToast}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Закрыть уведомление"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {authError && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="p-4 text-sm bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-xl flex items-start justify-between gap-4">
              <span>{authError}</span>
              <button
                type="button"
                onClick={clearAuthError}
                className="p-0.5 text-rose-500 hover:text-rose-800 dark:hover:text-rose-200 shrink-0"
                aria-label="Закрыть сообщение об ошибке входа"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        {view === 'cabinet' && profile && (
          <ClientCabinet
            onPayBooking={(booking: BookingItem) =>
              setBookingTarget({ type: 'pay_existing', booking })
            }
            onWriteReview={(opts) =>
              setReviewContext({
                open: true,
                tour: opts.tour,
                train: opts.train,
                tripClass: opts.tripClass,
              })
            }
            onExploreCatalog={() => setView('explore')}
          />
        )}

        {view === 'manager' && profile?.role === 'manager' && (
          <ManagerDashboard
            countries={catalog.countries}
            hotels={catalog.hotels}
            onCatalogUpdated={loadCatalog}
          />
        )}

        {view === 'explore' && (
          <>
            {/* Editorial Hero Section */}
            <section className="relative overflow-hidden bg-slate-900">
              <div className="absolute inset-0">
                <SafeImage
                  src="/src/assets/images/hero_travel_horizon_1796037829712.jpg"
                  alt="Побережье и горный железнодорожный виадук"
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/35" />
              </div>

              <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
                <div className="max-w-3xl space-y-5">
                  <div className="text-xs font-medium text-sky-300 tracking-wide">
                    Информационная система бюро путешествий · Туры, отели и железные дороги
                  </div>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-white leading-[1.08] text-balance">
                    Индивидуальные туры, отели и экспрессы по всему миру
                  </h1>
                  <p className="text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
                    Выбирайте направление, сравнивайте места эконом и люкс класса, оплачивайте путёвки в валюте вашей страны и отслеживайте статус поездки в реальном времени.
                  </p>
                </div>

                {/* Integrated Search & Filter Bar */}
                <div className="mt-10 p-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-xl grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Поиск по стране, городу, вокзалу или отелю
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Например: Швейцария, Киото, Glacier..."
                        className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Страна назначения
                    </label>
                    <select
                      value={selectedCountryId}
                      onChange={(e) => setSelectedCountryId(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    >
                      <option value="all">Все страны ({catalog.countries.length})</option>
                      {catalog.countries.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name} ({c.region})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Формат поездки
                    </label>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setTransportFilter('all')}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                          transportFilter === 'all'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Все
                      </button>
                      <button
                        type="button"
                        onClick={() => setTransportFilter('tours')}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                          transportFilter === 'tours'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Туры
                      </button>
                      <button
                        type="button"
                        onClick={() => setTransportFilter('trains')}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                          transportFilter === 'trains'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Поезда
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Класс мест
                    </label>
                    <select
                      value={cabinFocus}
                      onChange={(e) => setCabinFocus(e.target.value as 'both' | 'economy' | 'luxury')}
                      className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    >
                      <option value="both">Эконом и Люкс</option>
                      <option value="economy">Только Эконом</option>
                      <option value="luxury">Только Люкс</option>
                    </select>
                  </div>
                </div>
              </div>
            </section>

            {/* Workspace Control Strip (Currency / Country, Notifications, Dark/Light Theme) */}
            <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <Globe2 className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                    <span>Ваша страна и валюта:</span>
                    {profile ? (
                      <button
                        type="button"
                        onClick={() => setShowRegistration(true)}
                        className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-700 dark:hover:text-sky-400 underline underline-offset-4"
                      >
                        {RESIDENCE_COUNTRIES.find((c) => c.code === profile.countryCode)?.name ||
                          profile.countryCode}{' '}
                        ({activeCurrencyCode})
                      </button>
                    ) : (
                      <select
                        value={guestCountryCode}
                        onChange={(e) => setGuestCountryCode(e.target.value)}
                        aria-label="Выбор страны и валюты"
                        className="px-2.5 py-1 text-xs font-medium bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
                      >
                        {RESIDENCE_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name} ({c.currencyCode})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {profile && (
                    <button
                      type="button"
                      onClick={() => setView('cabinet')}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>Уведомления ({unreadCount})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                        <span>Светлая тема</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5 text-slate-700" />
                        <span>Тёмная тема</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>

            {catalogError && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
                <div className="p-4 text-sm bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-xl">
                  {catalogError}
                </div>
              </div>
            )}

            {/* Tours Section */}
            {transportFilter !== 'trains' && (
              <section id="tours-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      01. Авторские туристические пакеты и отели
                    </div>
                    <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      Туры и путёвки с выбором класса
                    </h2>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                    Найдено маршрутов: {filteredTours.length}
                  </div>
                </div>

                {catalogLoading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-96 bg-slate-200/70 dark:bg-slate-900 rounded-xl animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredTours.length === 0 ? (
                  <div className="p-10 text-center border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 text-sm text-slate-500 dark:text-slate-400">
                    По вашему запросу туров не найдено. Попробуйте сбросить фильтр страны.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredTours.map((tour) => {
                      const country = countryById.get(tour.countryId);
                      const hotel = tour.hotelId ? hotelById.get(tour.hotelId) : undefined;
                      return (
                        <article
                          key={tour.id}
                          className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                        >
                          <div className="aspect-[4/3] overflow-hidden bg-slate-200 dark:bg-slate-800">
                            <SafeImage
                              src={tour.imageUrl}
                              alt={tour.title}
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                <span>{country?.name}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">{tour.durationDays} дн.</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {tour.transportType === 'train'
                                    ? 'Поезд'
                                    : tour.transportType === 'combined'
                                    ? 'Авиа + Поезд'
                                    : 'Авиа'}
                                </span>
                              </div>

                              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                                {tour.title}
                              </h3>

                              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                                {tour.description}
                              </p>

                              {hotel && (
                                <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                                  Отель: {hotel.name} ({hotel.stars}★)
                                </div>
                              )}
                            </div>

                            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                              {cabinFocus !== 'luxury' && (
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                      Эконом · {tour.economySeats} мест
                                    </div>
                                    <div className="font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100">
                                      {formatFromUsd(tour.economyPriceUsd, activeCurrencyCode)}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBookingTarget({
                                        type: 'tour',
                                        tour,
                                        initialClass: 'economy',
                                      })
                                    }
                                    className="px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                                  >
                                    Оформить Эконом
                                  </button>
                                </div>
                              )}

                              {cabinFocus !== 'economy' && (
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <div className="text-xs font-medium text-sky-700 dark:text-sky-400">
                                      Люкс · {tour.luxurySeats} мест
                                    </div>
                                    <div className="font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100">
                                      {formatFromUsd(tour.luxuryPriceUsd, activeCurrencyCode)}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBookingTarget({
                                        type: 'tour',
                                        tour,
                                        initialClass: 'luxury',
                                      })
                                    }
                                    className="px-3.5 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap"
                                  >
                                    Оформить Люкс
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Trains Section */}
            {transportFilter !== 'tours' && (
              <section
                id="trains-section"
                className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50"
              >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
                  <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        02. Международные и панорамные железнодорожные направления
                      </div>
                      <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                        Поезда в разные направления
                      </h2>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                      Рейсов в расписании: {filteredTrains.length}
                    </div>
                  </div>

                  {filteredTrains.length === 0 ? (
                    <div className="p-10 text-center border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-900 text-sm text-slate-500 dark:text-slate-400">
                      Поезда по выбранному фильтру не найдены.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {filteredTrains.map((train) => {
                        const country = countryById.get(train.countryId);
                        return (
                          <div
                            key={train.id}
                            className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-5"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                  <TrainIcon className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                                    {train.trainNumber}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{country?.name}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-tabular">{train.departureDate}</span>
                                </div>
                                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                                  {train.trainName}
                                </h3>
                                <div className="text-sm text-slate-700 dark:text-slate-300">
                                  {train.departureStation} → {train.arrivalStation}
                                </div>
                              </div>

                              <div className="text-left sm:text-right shrink-0">
                                <div className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-slate-100">
                                  {train.departureTime} — {train.arrivalTime}
                                </div>
                                <div className="flex items-center sm:justify-end gap-1 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  <Clock className="w-3 h-3" />
                                  <span className="font-mono-tabular">{train.durationText}</span>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                              {cabinFocus !== 'luxury' && (
                                <div className="p-3.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg flex flex-col justify-between gap-3">
                                  <div>
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                        Вагон Эконом
                                      </span>
                                      <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100">
                                        {formatFromUsd(train.economyPriceUsd, activeCurrencyCode)}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                      {train.economyPerks}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBookingTarget({
                                        type: 'train',
                                        train,
                                        initialClass: 'economy',
                                      })
                                    }
                                    className="w-full py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors"
                                  >
                                    Билет Эконом ({train.economySeats} мест)
                                  </button>
                                </div>
                              )}

                              {cabinFocus !== 'economy' && (
                                <div className="p-3.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg flex flex-col justify-between gap-3">
                                  <div>
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                                        Вагон Люкс
                                      </span>
                                      <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100">
                                        {formatFromUsd(train.luxuryPriceUsd, activeCurrencyCode)}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                      {train.luxuryPerks}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBookingTarget({
                                        type: 'train',
                                        train,
                                        initialClass: 'luxury',
                                      })
                                    }
                                    className="w-full py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md transition-colors"
                                  >
                                    Билет Люкс ({train.luxurySeats} мест)
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Countries & Hotels Directory */}
            <section
              id="countries-section"
              className="border-t border-slate-200 dark:border-slate-800 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
            >
              <div className="mb-8">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  03. Справочник направлений и партнёрские отели
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                  Страны, визовые правила и отели
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Открытые страны
                  </h3>
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
                    {catalog.countries.map((c) => (
                      <div key={c.id} className="p-4 flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {c.name}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              · {c.region} · Валюта {c.currencyCode}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            {c.description}
                          </p>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Виза: {c.visaInfo}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCountryId(String(c.id));
                            navigateSection('tours-section');
                          }}
                          className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
                        >
                          Выбрать
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Отели размещения (ночь в номере Эконом / Люкс)
                  </h3>
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
                    {catalog.hotels.map((h) => (
                      <div key={h.id} className="p-4 flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {h.name}
                            </span>
                            <span className="font-mono-tabular text-xs text-amber-600 dark:text-amber-400">
                              {h.stars}★ · {h.rating}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {h.city} · {h.amenities}
                          </div>
                        </div>
                        <div className="text-right font-mono-tabular text-xs shrink-0">
                          <div className="text-slate-700 dark:text-slate-300">
                            Эконом: {formatFromUsd(h.economyPriceUsd, activeCurrencyCode)}
                          </div>
                          <div className="font-semibold text-sky-700 dark:text-sky-400 mt-0.5">
                            Люкс: {formatFromUsd(h.luxuryPriceUsd, activeCurrencyCode)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Reviews Section */}
            <section
              id="reviews-section"
              className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      04. Проверенные впечатления клиентов
                    </div>
                    <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      Отзывы путешественников
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReviewContext({ open: true })}
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-sky-700 hover:bg-slate-800 dark:hover:bg-sky-600 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Написать отзыв
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {catalog.reviews.map((r) => (
                    <article
                      key={r.id}
                      className="p-5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-0.5 text-amber-500">
                            {Array.from({ length: r.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                            ))}
                          </span>
                          <span>
                            Класс {r.tripClass === 'luxury' ? 'Люкс' : 'Эконом'}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          {r.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                          {r.comment}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {r.authorName} ({r.authorCountry})
                        </span>
                        <span className="font-mono-tabular">
                          {new Date(r.createdAt).toLocaleDateString('ru-RU')}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <BrandLogo className="scale-90 origin-left" />
            <span>© {new Date().getFullYear()} Бюро путешествий. Все права защищены.</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button type="button" onClick={() => navigateSection('tours-section')} className="hover:underline">
              Туры
            </button>
            <button type="button" onClick={() => navigateSection('trains-section')} className="hover:underline">
              Поезда
            </button>
            <button type="button" onClick={() => navigateSection('countries-section')} className="hover:underline">
              Страны и отели
            </button>
            <button type="button" onClick={() => navigateSection('reviews-section')} className="hover:underline">
              Отзывы
            </button>
            <a href="/api/html-zip/download" download="LEYORA_HTML.zip" className="hover:underline">
              Скачать HTML (ZIP)
            </a>
          </div>
        </div>
      </footer>

      {(needsRegistration || showRegistration) && (
        <RegistrationModal
          isOpen
          forceCompletion={needsRegistration}
          onClose={() => setShowRegistration(false)}
        />
      )}

      {bookingTarget && (
        <BookingPaymentModal
          key={
            bookingTarget.type === 'pay_existing'
              ? `pay-${bookingTarget.booking.id}`
              : bookingTarget.type === 'tour'
              ? `tour-${bookingTarget.tour.id}-${bookingTarget.initialClass || 'economy'}`
              : `train-${bookingTarget.train.id}-${bookingTarget.initialClass || 'economy'}`
          }
          target={bookingTarget}
          hotels={catalog.hotels}
          onClose={() => setBookingTarget(null)}
          onSuccess={() => {
            loadCatalog();
          }}
        />
      )}

      {reviewContext.open && (
        <ReviewModal
          key={`review-${reviewContext.tour?.id || 0}-${reviewContext.train?.id || 0}-${reviewContext.tripClass || 'economy'}`}
          isOpen
          initialTour={reviewContext.tour}
          initialTrain={reviewContext.train}
          initialClass={reviewContext.tripClass}
          tours={catalog.tours}
          trains={catalog.trains}
          onClose={() => setReviewContext({ open: false })}
          onSubmitted={loadCatalog}
        />
      )}

      <AuthModal />
      <SupportChatDrawer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <TravelBureauApp />
    </AuthProvider>
  );
}
