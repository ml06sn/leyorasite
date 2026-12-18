import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { desc, eq, and, asc, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db, isEmbeddedDatabase } from './src/db/index.ts';
import {
  bookings,
  chatMessages,
  countries,
  hotels,
  notifications,
  payments,
  reviews,
  tours,
  trains,
  users,
} from './src/db/schema.ts';
import { ensureDatabaseSchema } from './src/db/ensureSchema.ts';
import { ensureCatalogSeeded } from './src/db/seed.ts';
import { INITIAL_MANAGER_EMAIL, sanitizeUser } from './src/db/users.ts';
import { hashPassword, signSessionToken, verifyPassword } from './src/lib/session.ts';
import { type AuthRequest, requireAuth, requireManager } from './src/middleware/auth.ts';
import { convertUsdToLocal, getCurrencyForCountry, RESIDENCE_COUNTRIES } from './src/shared/currencies.ts';
import {
  attachWebSocketServer,
  broadcastBookingUpdateToUid,
  getOnlinePresence,
  processIncomingChatMessage,
  pushNotificationToUid,
} from './src/server/realtime.ts';

dotenv.config();

const STATUS_LABELS_RU: Record<string, string> = {
  pending: 'Ожидает подтверждения',
  confirmed: 'Подтверждена',
  tickets_issued: 'Билеты и ваучер готовы',
  in_progress: 'В пути',
  completed: 'Завершена',
  cancelled: 'Отменена',
};

function isValidLuhn(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function detectCardBrand(digits: string): string {
  if (digits.startsWith('220')) return 'МИР';
  if (digits.startsWith('4')) return 'Visa';
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'Mastercard';
  if (digits.startsWith('62')) return 'UnionPay';
  return 'Bank Card';
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));
  attachWebSocketServer(httpServer);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public Catalog (Countries, Hotels, Tours, Trains, Reviews)
  app.get('/api/catalog', async (_req, res) => {
    try {
      await ensureDatabaseSchema();
      await ensureCatalogSeeded();
      const [countryList, hotelList, tourList, trainList, reviewRows] = await Promise.all([
        db.select().from(countries).orderBy(asc(countries.name)),
        db.select().from(hotels).orderBy(desc(hotels.stars), asc(hotels.name)),
        db.select().from(tours).where(eq(tours.isActive, true)).orderBy(asc(tours.id)),
        db.select().from(trains).where(eq(trains.isActive, true)).orderBy(asc(trains.id)),
        db
          .select({
            id: reviews.id,
            tourId: reviews.tourId,
            trainId: reviews.trainId,
            rating: reviews.rating,
            title: reviews.title,
            comment: reviews.comment,
            tripClass: reviews.tripClass,
            createdAt: reviews.createdAt,
            authorName: users.fullName,
            authorCountry: users.countryCode,
          })
          .from(reviews)
          .innerJoin(users, eq(reviews.userId, users.id))
          .orderBy(desc(reviews.createdAt))
          .limit(30),
      ]);

      res.json({
        countries: countryList,
        hotels: hotelList,
        tours: tourList,
        trains: trainList,
        reviews: reviewRows.map((r) => ({
          ...r,
          authorName: r.authorName || 'Путешественник',
        })),
      });
    } catch (error: any) {
      console.error('Catalog error:', error);
      res.status(500).json({ error: error.message || 'Не удалось загрузить каталог.' });
    }
  });

  // Auth & Profile
  app.get('/api/auth/bootstrap-status', async (_req, res) => {
    try {
      await ensureDatabaseSchema();
      const managers = await db
        .select({ uid: users.uid })
        .from(users)
        .where(eq(users.role, 'manager'));
      const hasManager = managers.some((m) => !m.uid.startsWith('seed-'));
      res.json({ hasManager, isEmbeddedDb: isEmbeddedDatabase() });
    } catch (error: any) {
      console.error('Bootstrap status error:', error);
      res.status(500).json({ error: 'Ошибка проверки статуса системы.' });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      await ensureDatabaseSchema();
      const { email, password, fullName, phone, countryCode, passportNumber, claimFirstManager } = req.body ?? {};

      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const rawPassword = typeof password === 'string' ? password : '';
      const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
      const cleanPhone = typeof phone === 'string' ? phone.trim().slice(0, 40) : '';
      const cleanPassport = typeof passportNumber === 'string' ? passportNumber.trim().slice(0, 40) : '';
      const cleanCountry = typeof countryCode === 'string' ? countryCode.trim().toUpperCase() : 'RU';

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Укажите корректный адрес электронной почты.' });
      }
      if (rawPassword.length < 6 || rawPassword.length > 128) {
        return res.status(400).json({ error: 'Пароль должен содержать от 6 до 128 символов.' });
      }
      if (cleanName.length < 2 || cleanName.length > 120) {
        return res.status(400).json({ error: 'Укажите ФИО или имя (от 2 до 120 символов).' });
      }
      if (!RESIDENCE_COUNTRIES.some((c) => c.code === cleanCountry)) {
        return res.status(400).json({ error: 'Выберите поддерживаемую страну проживания.' });
      }

      const currency = getCurrencyForCountry(cleanCountry);
      const passwordHash = hashPassword(rawPassword);

      const createdUser = await db.transaction(async (tx) => {
        const existing = await tx
          .select()
          .from(users)
          .where(eq(users.email, cleanEmail))
          .limit(1);

        if (existing[0]) {
          if (!existing[0].passwordHash) {
            throw Object.assign(new Error('Этот email уже используется для входа через Google. Нажмите «Войти через Google».'), { statusCode: 409 });
          }
          throw Object.assign(new Error('Пользователь с таким email уже зарегистрирован. Войдите в систему.'), { statusCode: 409 });
        }

        const existingManagers = await tx
          .select({ uid: users.uid })
          .from(users)
          .where(eq(users.role, 'manager'));
        const hasManager = existingManagers.some((m) => !m.uid.startsWith('seed-'));

        const isManager =
          cleanEmail === INITIAL_MANAGER_EMAIL || (Boolean(claimFirstManager) && !hasManager);

        const uid = `local-${crypto.randomUUID()}`;
        const inserted = await tx
          .insert(users)
          .values({
            uid,
            email: cleanEmail,
            fullName: cleanName,
            phone: cleanPhone,
            countryCode: cleanCountry,
            currencyCode: currency.code,
            passportNumber: cleanPassport,
            passwordHash,
            role: isManager ? 'manager' : 'client',
            registrationCompleted: true,
          })
          .returning();

        return inserted[0];
      });

      const token = signSessionToken(createdUser.uid, createdUser.email);
      res.status(201).json({ token, user: sanitizeUser(createdUser) });
    } catch (error: any) {
      const status = typeof error?.statusCode === 'number' ? error.statusCode : 500;
      if (status >= 500) {
        console.error('Register error:', error);
      }
      res.status(status).json({ error: error?.message || 'Не удалось завершить регистрацию.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      await ensureDatabaseSchema();
      const { email, password } = req.body ?? {};
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const rawPassword = typeof password === 'string' ? password : '';

      if (!cleanEmail || !rawPassword) {
        return res.status(400).json({ error: 'Введите email и пароль.' });
      }

      const found = await db.select().from(users).where(eq(users.email, cleanEmail)).limit(1);
      const user = found[0];

      if (!user) {
        return res.status(401).json({ error: 'Неверный email или пароль.' });
      }
      if (!user.passwordHash) {
        return res.status(401).json({
          error: 'Этот аккаунт привязан к Google. Используйте кнопку «Войти через Google».',
        });
      }
      if (!verifyPassword(rawPassword, user.passwordHash)) {
        return res.status(401).json({ error: 'Неверный email или пароль.' });
      }

      const token = signSessionToken(user.uid, user.email);
      res.json({ token, user: sanitizeUser(user) });
    } catch (error: any) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Ошибка входа в систему.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const unreadNotifs = await db
        .select({ id: notifications.id })
        .from(notifications)
        .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false)));

      res.json({
        user,
        unreadNotifications: unreadNotifs.length,
        presence: getOnlinePresence(),
      });
    } catch (error: any) {
      console.error('Profile fetch error:', error);
      res.status(500).json({ error: 'Ошибка загрузки профиля.' });
    }
  });

  app.post('/api/auth/register-profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const { fullName, phone, countryCode, passportNumber } = req.body ?? {};

      const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
      const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
      const cleanPassport = typeof passportNumber === 'string' ? passportNumber.trim() : '';
      const cleanCountry = typeof countryCode === 'string' ? countryCode.trim().toUpperCase() : 'RU';

      if (cleanName.length < 2 || cleanName.length > 120) {
        return res.status(400).json({ error: 'Укажите полное имя (от 2 до 120 символов).' });
      }
      if (!RESIDENCE_COUNTRIES.some((c) => c.code === cleanCountry)) {
        return res.status(400).json({ error: 'Выберите поддерживаемую страну проживания.' });
      }

      const currency = getCurrencyForCountry(cleanCountry);

      const updated = await db
        .update(users)
        .set({
          fullName: cleanName,
          phone: cleanPhone,
          countryCode: cleanCountry,
          currencyCode: currency.code,
          passportNumber: cleanPassport,
          registrationCompleted: true,
        })
        .where(eq(users.id, user.id))
        .returning();

      res.json({ user: sanitizeUser(updated[0]) });
    } catch (error: any) {
      console.error('Register profile error:', error);
      res.status(500).json({ error: 'Не удалось сохранить данные регистрации.' });
    }
  });

  app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const { fullName, phone, countryCode, passportNumber } = req.body ?? {};
      const cleanName = typeof fullName === 'string' ? fullName.trim() : user.fullName;
      const cleanPhone = typeof phone === 'string' ? phone.trim() : user.phone;
      const cleanPassport = typeof passportNumber === 'string' ? passportNumber.trim() : user.passportNumber;
      const cleanCountry =
        typeof countryCode === 'string' && RESIDENCE_COUNTRIES.some((c) => c.code === countryCode.toUpperCase())
          ? countryCode.toUpperCase()
          : user.countryCode;

      const currency = getCurrencyForCountry(cleanCountry);

      const updated = await db
        .update(users)
        .set({
          fullName: cleanName,
          phone: cleanPhone,
          countryCode: cleanCountry,
          currencyCode: currency.code,
          passportNumber: cleanPassport,
        })
        .where(eq(users.id, user.id))
        .returning();

      res.json({ user: sanitizeUser(updated[0]) });
    } catch (error: any) {
      console.error('Update profile error:', error);
      res.status(500).json({ error: 'Не удалось обновить профиль.' });
    }
  });

  // Client Bookings
  app.get('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const userBookings = await db
        .select()
        .from(bookings)
        .where(eq(bookings.userId, user.id))
        .orderBy(desc(bookings.createdAt));

      const [allTours, allTrains, allHotels, allPayments] = await Promise.all([
        db.select().from(tours),
        db.select().from(trains),
        db.select().from(hotels),
        db.select().from(payments).where(eq(payments.userId, user.id)),
      ]);

      const tourMap = new Map(allTours.map((t) => [t.id, t]));
      const trainMap = new Map(allTrains.map((t) => [t.id, t]));
      const hotelMap = new Map(allHotels.map((h) => [h.id, h]));
      const paymentByBooking = new Map(allPayments.map((p) => [p.bookingId, p]));

      const enriched = userBookings.map((b) => ({
        ...b,
        tour: b.tourId ? tourMap.get(b.tourId) ?? null : null,
        train: b.trainId ? trainMap.get(b.trainId) ?? null : null,
        hotel: b.hotelId ? hotelMap.get(b.hotelId) ?? null : null,
        payment: paymentByBooking.get(b.id) ?? null,
      }));

      res.json({ bookings: enriched });
    } catch (error: any) {
      console.error('Get bookings error:', error);
      res.status(500).json({ error: 'Не удалось загрузить историю заказов.' });
    }
  });

  app.post('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const {
        bookingType,
        tourId,
        trainId,
        hotelId,
        cabinClass,
        passengersCount,
        passengerNames,
        travelDate,
        specialRequests,
      } = req.body ?? {};

      if (bookingType !== 'tour' && bookingType !== 'train') {
        return res.status(400).json({ error: 'Некорректный тип бронирования.' });
      }
      if (cabinClass !== 'economy' && cabinClass !== 'luxury') {
        return res.status(400).json({ error: 'Выберите класс обслуживания: Эконом или Люкс.' });
      }
      const paxCount = Number(passengersCount);
      if (!Number.isInteger(paxCount) || paxCount < 1 || paxCount > 10) {
        return res.status(400).json({ error: 'Количество пассажиров должно быть от 1 до 10.' });
      }
      const cleanNames = typeof passengerNames === 'string' ? passengerNames.trim() : '';
      if (cleanNames.length < 2) {
        return res.status(400).json({ error: 'Укажите имена пассажиров.' });
      }

      const createdBooking = await db.transaction(async (tx) => {
        let unitUsd = 0;
        let resolvedTravelDate = typeof travelDate === 'string' && travelDate ? travelDate : '';
        let resolvedHotelId: number | null = hotelId ? Number(hotelId) : null;
        let itemTitle = '';

        if (bookingType === 'tour') {
          const tId = Number(tourId);
          const tourRows = await tx.select().from(tours).where(eq(tours.id, tId)).limit(1);
          const tour = tourRows[0];
          if (!tour) throw new Error('Тур не найден.');

          const available = cabinClass === 'luxury' ? tour.luxurySeats : tour.economySeats;
          if (available < paxCount) {
            throw new Error(`Недостаточно мест выбранного класса (доступно: ${available}).`);
          }

          unitUsd = cabinClass === 'luxury' ? tour.luxuryPriceUsd : tour.economyPriceUsd;
          if (!resolvedTravelDate) resolvedTravelDate = tour.departureDate;
          if (!resolvedHotelId && tour.hotelId) resolvedHotelId = tour.hotelId;
          itemTitle = tour.title;

          if (cabinClass === 'luxury') {
            await tx
              .update(tours)
              .set({ luxurySeats: sql`${tours.luxurySeats} - ${paxCount}` })
              .where(eq(tours.id, tour.id));
          } else {
            await tx
              .update(tours)
              .set({ economySeats: sql`${tours.economySeats} - ${paxCount}` })
              .where(eq(tours.id, tour.id));
          }
        } else {
          const trId = Number(trainId);
          const trainRows = await tx.select().from(trains).where(eq(trains.id, trId)).limit(1);
          const train = trainRows[0];
          if (!train) throw new Error('Ж/д маршрут не найден.');

          const available = cabinClass === 'luxury' ? train.luxurySeats : train.economySeats;
          if (available < paxCount) {
            throw new Error(`Недостаточно мест в вагоне выбранного класса (доступно: ${available}).`);
          }

          unitUsd = cabinClass === 'luxury' ? train.luxuryPriceUsd : train.economyPriceUsd;
          if (!resolvedTravelDate) resolvedTravelDate = train.departureDate;
          itemTitle = `${train.trainName} (${train.departureStation} — ${train.arrivalStation})`;

          if (cabinClass === 'luxury') {
            await tx
              .update(trains)
              .set({ luxurySeats: sql`${trains.luxurySeats} - ${paxCount}` })
              .where(eq(trains.id, train.id));
          } else {
            await tx
              .update(trains)
              .set({ economySeats: sql`${trains.economySeats} - ${paxCount}` })
              .where(eq(trains.id, train.id));
          }
        }

        const totalAmountUsd = unitUsd * paxCount;
        const currencyCode = user.currencyCode || 'RUB';
        const totalAmountLocal = convertUsdToLocal(totalAmountUsd, currencyCode);
        const randomNum = crypto.randomInt(1000, 9999);
        const bookingCode = `MRD-${new Date().getFullYear()}-${randomNum}`;

        const inserted = await tx
          .insert(bookings)
          .values({
            bookingCode,
            userId: user.id,
            bookingType,
            tourId: bookingType === 'tour' ? Number(tourId) : null,
            trainId: bookingType === 'train' ? Number(trainId) : null,
            hotelId: resolvedHotelId,
            cabinClass,
            passengersCount: paxCount,
            passengerNames: cleanNames,
            travelDate: resolvedTravelDate,
            currencyCode,
            totalAmountUsd,
            totalAmountLocal,
            status: 'pending',
            paymentStatus: 'unpaid',
            specialRequests: typeof specialRequests === 'string' ? specialRequests.trim().slice(0, 500) : '',
          })
          .returning();

        const booking = inserted[0];

        const notifRows = await tx
          .insert(notifications)
          .values({
            userId: user.id,
            bookingId: booking.id,
            title: `Бронь ${bookingCode} создана`,
            message: `${itemTitle} · Класс: ${cabinClass === 'luxury' ? 'Люкс' : 'Эконом'}. Ожидается оплата через платежный шлюз.`,
            type: 'trip_status',
            isRead: false,
          })
          .returning();

        return { booking, notification: notifRows[0] };
      });

      pushNotificationToUid(user.uid, createdBooking.notification);
      res.status(201).json({ booking: createdBooking.booking });
    } catch (error: any) {
      console.error('Create booking error:', error);
      res.status(400).json({ error: error.message || 'Не удалось оформить путёвку.' });
    }
  });

  // Secure Payment Gateway Checkout
  app.post('/api/payments/checkout', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const { bookingId, method, cardNumber, cardExpiry, cardCvc, cardHolder } = req.body ?? {};
      const bId = Number(bookingId);

      if (!Number.isInteger(bId) || bId <= 0) {
        return res.status(400).json({ error: 'Некорректный идентификатор бронирования.' });
      }
      if (method !== 'card' && method !== 'sbp' && method !== 'corporate') {
        return res.status(400).json({ error: 'Неподдерживаемый метод оплаты.' });
      }

      let cardLast4 = '';
      let cardBrand = '';

      if (method === 'card') {
        const digits = typeof cardNumber === 'string' ? cardNumber.replace(/\D/g, '') : '';
        const expiry = typeof cardExpiry === 'string' ? cardExpiry.trim() : '';
        const cvc = typeof cardCvc === 'string' ? cardCvc.replace(/\D/g, '') : '';
        const holder = typeof cardHolder === 'string' ? cardHolder.trim() : '';

        if (!isValidLuhn(digits)) {
          return res.status(400).json({
            error:
              'Неверный номер банковской карты (проверка алгоритмом Луна). Используйте реальную или тестовую карту, например 2200 7007 0000 0002.',
          });
        }
        if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
          return res.status(400).json({ error: 'Укажите срок действия карты в формате ММ/ГГ (месяц 01–12).' });
        }
        if (cvc.length < 3 || cvc.length > 4) {
          return res.status(400).json({ error: 'Некорректный код CVC/CVV.' });
        }
        if (holder.length < 2) {
          return res.status(400).json({ error: 'Укажите имя держателя карты.' });
        }

        cardLast4 = digits.slice(-4);
        cardBrand = detectCardBrand(digits);
      } else if (method === 'sbp') {
        cardBrand = 'СБП / Быстрый платёж';
      } else {
        cardBrand = 'Корпоративный счёт';
      }

      const txResult = await db.transaction(async (tx) => {
        const bookingRows = await tx
          .select()
          .from(bookings)
          .where(and(eq(bookings.id, bId), eq(bookings.userId, user.id)))
          .limit(1);

        const booking = bookingRows[0];
        if (!booking) {
          throw new Error('Бронирование не найдено.');
        }
        if (booking.paymentStatus === 'paid') {
          throw new Error('Этот заказ уже оплачен.');
        }
        if (booking.status === 'cancelled') {
          throw new Error('Невозможно оплатить отменённый заказ.');
        }

        const gatewayTxId = `GW-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

        const insertedPayment = await tx
          .insert(payments)
          .values({
            bookingId: booking.id,
            userId: user.id,
            gatewayTxId,
            method,
            cardLast4,
            cardBrand,
            amountLocal: booking.totalAmountLocal,
            currencyCode: booking.currencyCode,
            status: 'succeeded',
          })
          .returning();

        const updatedBooking = await tx
          .update(bookings)
          .set({
            paymentStatus: 'paid',
            status: 'confirmed',
            updatedAt: new Date(),
          })
          .where(eq(bookings.id, booking.id))
          .returning();

        const notifRows = await tx
          .insert(notifications)
          .values({
            userId: user.id,
            bookingId: booking.id,
            title: `Оплата по заказу ${booking.bookingCode} прошла успешно`,
            message: `Транзакция ${gatewayTxId} подтверждена. Менеджер приступил к выпуску билетов и ваучера.`,
            type: 'payment',
            isRead: false,
          })
          .returning();

        return {
          payment: insertedPayment[0],
          booking: updatedBooking[0],
          notification: notifRows[0],
        };
      });

      pushNotificationToUid(user.uid, txResult.notification);
      broadcastBookingUpdateToUid(user.uid, txResult.booking.id, txResult.booking.status, txResult.booking.paymentStatus);

      res.json({
        payment: txResult.payment,
        booking: txResult.booking,
      });
    } catch (error: any) {
      console.error('Payment checkout error:', error);
      res.status(400).json({ error: error.message || 'Ошибка проведения платежа.' });
    }
  });

  // Notifications
  app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const rows = await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, user.id))
        .orderBy(desc(notifications.createdAt))
        .limit(40);
      res.json({ notifications: rows });
    } catch (error: any) {
      console.error('Fetch notifications error:', error);
      res.status(500).json({ error: 'Ошибка загрузки уведомлений.' });
    }
  });

  app.post('/api/notifications/read', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.userId, user.id));
      res.json({ ok: true });
    } catch (error: any) {
      console.error('Read notifications error:', error);
      res.status(500).json({ error: 'Не удалось обновить статус уведомлений.' });
    }
  });

  // Reviews
  app.post('/api/reviews', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const { tourId, trainId, rating, title, comment, tripClass } = req.body ?? {};
      const numRating = Number(rating);
      if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
        return res.status(400).json({ error: 'Оценка должна быть от 1 до 5.' });
      }
      const cleanTitle = typeof title === 'string' ? title.trim() : '';
      const cleanComment = typeof comment === 'string' ? comment.trim() : '';
      if (cleanTitle.length < 3 || cleanComment.length < 10) {
        return res.status(400).json({ error: 'Заполните заголовок и текст отзыва (минимум 10 символов).' });
      }

      const inserted = await db
        .insert(reviews)
        .values({
          userId: user.id,
          tourId: tourId ? Number(tourId) : null,
          trainId: trainId ? Number(trainId) : null,
          rating: numRating,
          title: cleanTitle.slice(0, 120),
          comment: cleanComment.slice(0, 1500),
          tripClass: tripClass === 'luxury' ? 'luxury' : 'economy',
        })
        .returning();

      res.status(201).json({
        review: {
          ...inserted[0],
          authorName: user.fullName || user.email.split('@')[0],
          authorCountry: user.countryCode,
        },
      });
    } catch (error: any) {
      console.error('Create review error:', error);
      res.status(500).json({ error: 'Не удалось сохранить отзыв.' });
    }
  });

  // Support Chat History
  app.get('/api/chat/messages', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const requestedClientUid =
        user.role === 'manager' && typeof req.query.clientUid === 'string' && req.query.clientUid
          ? req.query.clientUid
          : user.uid;

      const messages = await db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.clientUid, requestedClientUid))
        .orderBy(asc(chatMessages.createdAt))
        .limit(100);

      res.json({ messages });
    } catch (error: any) {
      console.error('Fetch chat messages error:', error);
      res.status(500).json({ error: 'Не удалось загрузить историю чата.' });
    }
  });

  app.post('/api/chat/send', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const body = typeof req.body?.body === 'string' ? req.body.body : '';
      const clientUid = typeof req.body?.clientUid === 'string' ? req.body.clientUid : undefined;

      const created = await processIncomingChatMessage({
        senderUid: user.uid,
        senderName: user.fullName || user.email.split('@')[0],
        senderRole: user.role,
        currencyCode: user.currencyCode,
        body,
        clientUid,
      });

      res.status(201).json({ messages: created });
    } catch (error: any) {
      console.error('Chat send error:', error);
      res.status(400).json({ error: error?.message || 'Не удалось отправить сообщение.' });
    }
  });

  // Sales Manager Dashboard APIs
  app.get('/api/manager/overview', requireAuth, requireManager, async (_req: AuthRequest, res) => {
    try {
      const [allBookings, allUsers, allPayments, allTours, allTrains, allHotels] = await Promise.all([
        db.select().from(bookings).orderBy(desc(bookings.createdAt)),
        db.select().from(users).orderBy(desc(users.createdAt)),
        db.select().from(payments).orderBy(desc(payments.createdAt)),
        db.select().from(tours),
        db.select().from(trains),
        db.select().from(hotels),
      ]);

      const userMap = new Map(allUsers.map((u) => [u.id, u]));
      const tourMap = new Map(allTours.map((t) => [t.id, t]));
      const trainMap = new Map(allTrains.map((t) => [t.id, t]));
      const hotelMap = new Map(allHotels.map((h) => [h.id, h]));
      const paymentByBooking = new Map(allPayments.map((p) => [p.bookingId, p]));

      const enrichedBookings = allBookings.map((b) => {
        const client = userMap.get(b.userId);
        return {
          ...b,
          client: client
            ? {
                id: client.id,
                uid: client.uid,
                fullName: client.fullName || client.email,
                email: client.email,
                phone: client.phone,
                countryCode: client.countryCode,
              }
            : null,
          tour: b.tourId ? tourMap.get(b.tourId) ?? null : null,
          train: b.trainId ? trainMap.get(b.trainId) ?? null : null,
          hotel: b.hotelId ? hotelMap.get(b.hotelId) ?? null : null,
          payment: paymentByBooking.get(b.id) ?? null,
        };
      });

      const paidBookings = allBookings.filter((b) => b.paymentStatus === 'paid');
      const totalRevenueUsd = paidBookings.reduce((acc, b) => acc + b.totalAmountUsd, 0);
      const luxuryCount = allBookings.filter((b) => b.cabinClass === 'luxury').length;
      const economyCount = allBookings.filter((b) => b.cabinClass === 'economy').length;

      res.json({
        stats: {
          totalBookings: allBookings.length,
          paidBookings: paidBookings.length,
          totalRevenueUsd,
          clientsCount: allUsers.filter((u) => !u.uid.startsWith('seed-')).length,
          luxuryCount,
          economyCount,
        },
        bookings: enrichedBookings,
        clients: allUsers.filter((u) => !u.uid.startsWith('seed-')).map((u) => sanitizeUser(u)),
        payments: allPayments,
        presence: getOnlinePresence(),
      });
    } catch (error: any) {
      console.error('Manager overview error:', error);
      res.status(500).json({ error: 'Ошибка загрузки панели менеджера.' });
    }
  });

  app.patch('/api/manager/bookings/:id/status', requireAuth, requireManager, async (req: AuthRequest, res) => {
    try {
      const bookingId = Number(req.params.id);
      const { status, customMessage } = req.body ?? {};
      if (!STATUS_LABELS_RU[status]) {
        return res.status(400).json({ error: 'Некорректный статус поездки.' });
      }

      const existingRows = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
      const booking = existingRows[0];
      if (!booking) {
        return res.status(404).json({ error: 'Бронирование не найдено.' });
      }

      const updatedRows = await db
        .update(bookings)
        .set({ status, updatedAt: new Date() })
        .where(eq(bookings.id, bookingId))
        .returning();

      const clientRows = await db.select().from(users).where(eq(users.id, booking.userId)).limit(1);
      const client = clientRows[0];

      if (client) {
        const statusLabel = STATUS_LABELS_RU[status];
        const msg =
          typeof customMessage === 'string' && customMessage.trim()
            ? customMessage.trim()
            : `Статус вашей поездки (${booking.bookingCode}) обновлён: «${statusLabel}».`;

        const insertedNotif = await db
          .insert(notifications)
          .values({
            userId: client.id,
            bookingId: booking.id,
            title: `Статус поездки: ${statusLabel}`,
            message: msg,
            type: 'trip_status',
            isRead: false,
          })
          .returning();

        pushNotificationToUid(client.uid, insertedNotif[0]);
        broadcastBookingUpdateToUid(client.uid, booking.id, status, booking.paymentStatus);
      }

      res.json({ booking: updatedRows[0] });
    } catch (error: any) {
      console.error('Update booking status error:', error);
      res.status(500).json({ error: 'Не удалось обновить статус заказа.' });
    }
  });

  app.post('/api/manager/tours', requireAuth, requireManager, async (req: AuthRequest, res) => {
    try {
      const {
        countryId,
        hotelId,
        title,
        departureCity,
        destinationCity,
        durationDays,
        transportType,
        economyPriceUsd,
        luxuryPriceUsd,
        economySeats,
        luxurySeats,
        economyPerks,
        luxuryPerks,
        departureDate,
        returnDate,
        imageUrl,
        description,
      } = req.body ?? {};

      if (!title || !countryId || !departureCity || !destinationCity) {
        return res.status(400).json({ error: 'Заполните обязательные поля тура.' });
      }

      const safeImage =
        typeof imageUrl === 'string' && imageUrl.startsWith('/src/assets/images/')
          ? imageUrl
          : '/src/assets/images/hero_travel_horizon_1796037829712.jpg';

      const inserted = await db
        .insert(tours)
        .values({
          countryId: Number(countryId),
          hotelId: hotelId ? Number(hotelId) : null,
          title: String(title).trim(),
          departureCity: String(departureCity).trim(),
          destinationCity: String(destinationCity).trim(),
          durationDays: Math.max(1, Number(durationDays) || 7),
          transportType: transportType === 'train' || transportType === 'combined' ? transportType : 'flight',
          economyPriceUsd: Math.max(50, Number(economyPriceUsd) || 950),
          luxuryPriceUsd: Math.max(100, Number(luxuryPriceUsd) || 2200),
          economySeats: Math.max(1, Number(economySeats) || 20),
          luxurySeats: Math.max(1, Number(luxurySeats) || 6),
          economyPerks: String(economyPerks || 'Перелёт эконом, проживание, завтраки, страховка'),
          luxuryPerks: String(luxuryPerks || 'Бизнес-класс, люкс-номер 5★, индивидуальный трансфер'),
          departureDate: String(departureDate || '2027-02-10'),
          returnDate: String(returnDate || '2027-02-17'),
          imageUrl: safeImage,
          description: String(description || 'Авторский маршрут от бюро путешествий LEYORA.'),
          isActive: true,
        })
        .returning();

      res.status(201).json({ tour: inserted[0] });
    } catch (error: any) {
      console.error('Create tour error:', error);
      res.status(500).json({ error: 'Не удалось добавить тур.' });
    }
  });

  app.post('/api/manager/trains', requireAuth, requireManager, async (req: AuthRequest, res) => {
    try {
      const {
        countryId,
        trainNumber,
        trainName,
        departureStation,
        arrivalStation,
        departureTime,
        arrivalTime,
        durationText,
        departureDate,
        economyPriceUsd,
        luxuryPriceUsd,
        economySeats,
        luxurySeats,
        economyPerks,
        luxuryPerks,
        imageUrl,
      } = req.body ?? {};

      if (!trainNumber || !trainName || !countryId || !departureStation || !arrivalStation) {
        return res.status(400).json({ error: 'Заполните обязательные поля ж/д маршрута.' });
      }

      const safeImage =
        typeof imageUrl === 'string' && imageUrl.startsWith('/src/assets/images/')
          ? imageUrl
          : '/src/assets/images/tour_swiss_alps_train_1796037829145.jpg';

      const inserted = await db
        .insert(trains)
        .values({
          countryId: Number(countryId),
          trainNumber: String(trainNumber).trim(),
          trainName: String(trainName).trim(),
          departureStation: String(departureStation).trim(),
          arrivalStation: String(arrivalStation).trim(),
          departureTime: String(departureTime || '09:00'),
          arrivalTime: String(arrivalTime || '14:30'),
          durationText: String(durationText || '5ч 30м'),
          departureDate: String(departureDate || '2027-02-12'),
          economyPriceUsd: Math.max(20, Number(economyPriceUsd) || 85),
          luxuryPriceUsd: Math.max(50, Number(luxuryPriceUsd) || 240),
          economySeats: Math.max(1, Number(economySeats) || 50),
          luxurySeats: Math.max(1, Number(luxurySeats) || 12),
          economyPerks: String(economyPerks || '2 класс · Wi-Fi, панорамные окна'),
          luxuryPerks: String(luxuryPerks || '1 класс Люкс · персональное обслуживание, ужин'),
          imageUrl: safeImage,
          isActive: true,
        })
        .returning();

      res.status(201).json({ train: inserted[0] });
    } catch (error: any) {
      console.error('Create train error:', error);
      res.status(500).json({ error: 'Не удалось добавить поезд.' });
    }
  });

  app.post('/api/manager/hotels', requireAuth, requireManager, async (req: AuthRequest, res) => {
    try {
      const {
        countryId,
        name,
        city,
        stars,
        economyRoomName,
        luxuryRoomName,
        economyPriceUsd,
        luxuryPriceUsd,
        amenities,
        description,
      } = req.body ?? {};

      if (!name || !city || !countryId) {
        return res.status(400).json({ error: 'Заполните название, город и страну отеля.' });
      }

      const inserted = await db
        .insert(hotels)
        .values({
          countryId: Number(countryId),
          name: String(name).trim(),
          city: String(city).trim(),
          stars: Math.min(5, Math.max(3, Number(stars) || 5)),
          economyRoomName: String(economyRoomName || 'Standard Room'),
          luxuryRoomName: String(luxuryRoomName || 'Grand Suite'),
          economyPriceUsd: Math.max(40, Number(economyPriceUsd) || 150),
          luxuryPriceUsd: Math.max(100, Number(luxuryPriceUsd) || 420),
          amenities: String(amenities || 'Завтраки, спа-зона, трансфер'),
          rating: '4.8',
          description: String(description || 'Партнёрский отель бюро путешествий LEYORA.'),
        })
        .returning();

      res.status(201).json({ hotel: inserted[0] });
    } catch (error: any) {
      console.error('Create hotel error:', error);
      res.status(500).json({ error: 'Не удалось добавить отель.' });
    }
  });

  app.patch('/api/manager/users/:id/role', requireAuth, requireManager, async (req: AuthRequest, res) => {
    try {
      const targetId = Number(req.params.id);
      const { role } = req.body ?? {};
      if (role !== 'client' && role !== 'manager') {
        return res.status(400).json({ error: 'Недопустимая роль.' });
      }
      const updated = await db
        .update(users)
        .set({ role })
        .where(eq(users.id, targetId))
        .returning();
      if (!updated[0]) {
        return res.status(404).json({ error: 'Пользователь не найден.' });
      }
      res.json({ user: sanitizeUser(updated[0]) });
    } catch (error: any) {
      console.error('Update role error:', error);
      res.status(500).json({ error: 'Ошибка изменения роли.' });
    }
  });

  app.get('/api/manager/chats', requireAuth, requireManager, async (_req: AuthRequest, res) => {
    try {
      const allMsgs = await db
        .select()
        .from(chatMessages)
        .orderBy(desc(chatMessages.createdAt))
        .limit(500);

      const allUsers = await db.select().from(users);
      const userByUid = new Map(allUsers.map((u) => [u.uid, u]));
      const presence = getOnlinePresence();
      const onlineSet = new Set(presence.onlineClientUids);

      const threadMap = new Map<
        string,
        {
          clientUid: string;
          clientName: string;
          clientEmail: string;
          countryCode: string;
          isOnline: boolean;
          lastMessage: typeof allMsgs[number];
          messagesCount: number;
        }
      >();

      for (const msg of allMsgs) {
        const existing = threadMap.get(msg.clientUid);
        if (!existing) {
          const u = userByUid.get(msg.clientUid);
          threadMap.set(msg.clientUid, {
            clientUid: msg.clientUid,
            clientName: u?.fullName || u?.email || msg.senderName,
            clientEmail: u?.email || '',
            countryCode: u?.countryCode || 'RU',
            isOnline: onlineSet.has(msg.clientUid),
            lastMessage: msg,
            messagesCount: 1,
          });
        } else {
          existing.messagesCount += 1;
        }
      }

      res.json({ threads: Array.from(threadMap.values()) });
    } catch (error: any) {
      console.error('Manager chats error:', error);
      res.status(500).json({ error: 'Ошибка загрузки диалогов поддержки.' });
    }
  });

  app.get('/api/presentation/download', async (_req, res) => {
    try {
      const pptxPath = path.resolve(process.cwd(), 'LEYORA_Presentation.pptx');
      if (!fs.existsSync(pptxPath)) {
        const { generatePresentation } = await import('./scripts/generate-presentation.ts');
        await generatePresentation();
      }
      res.download(pptxPath, 'LEYORA_Presentation.pptx');
    } catch (error: any) {
      console.error('Presentation download error:', error);
      res.status(500).json({ error: 'Не удалось сформировать файл презентации.' });
    }
  });

  app.get('/api/coursework/download', async (_req, res) => {
    try {
      const docxPath = path.resolve(process.cwd(), 'LEYORA_Kursovaya.docx');
      if (!fs.existsSync(docxPath)) {
        const { generateCoursework } = await import('./scripts/generate-coursework.ts');
        await generateCoursework();
      }
      res.download(docxPath, 'LEYORA_Kursovaya.docx');
    } catch (error: any) {
      console.error('Coursework download error:', error);
      res.status(500).json({ error: 'Не удалось сформировать файл курсовой работы.' });
    }
  });

  app.get('/api/site-zip/download', (_req, res) => {
    try {
      const zipPath = path.resolve(process.cwd(), 'LEYORA_Site.zip');
      if (!fs.existsSync(zipPath)) {
        return res.status(404).json({ error: 'Архив сайта ещё не создан.' });
      }
      res.download(zipPath, 'LEYORA_Site.zip');
    } catch (error: any) {
      console.error('Site zip download error:', error);
      res.status(500).json({ error: 'Не удалось скачать архив сайта.' });
    }
  });

  app.get('/api/html-site/download', (_req, res) => {
    try {
      const htmlPath = path.resolve(process.cwd(), 'LEYORA_Site.html');
      if (!fs.existsSync(htmlPath)) {
        return res.status(404).json({ error: 'HTML-версия сайта ещё не создана.' });
      }
      res.download(htmlPath, 'LEYORA_Site.html');
    } catch (error: any) {
      console.error('HTML site download error:', error);
      res.status(500).json({ error: 'Не удалось скачать HTML-версию сайта.' });
    }
  });

  app.get('/api/html-zip/download', (_req, res) => {
    try {
      const zipPath = path.resolve(process.cwd(), 'LEYORA_HTML.zip');
      if (!fs.existsSync(zipPath)) {
        return res.status(404).json({ error: 'Архив только из HTML-файлов ещё не создан.' });
      }
      res.download(zipPath, 'LEYORA_HTML.zip');
    } catch (error: any) {
      console.error('HTML zip download error:', error);
      res.status(500).json({ error: 'Не удалось скачать HTML-архив сайта.' });
    }
  });

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    ensureDatabaseSchema()
      .then(() => ensureCatalogSeeded())
      .catch((err) => {
        console.error('Initial DB bootstrap skipped/failed:', err?.message || err);
      });
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
