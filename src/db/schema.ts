import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const countries = pgTable('countries', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  region: text('region').notNull(),
  currencyCode: text('currency_code').notNull(),
  currencySymbol: text('currency_symbol').notNull(),
  visaInfo: text('visa_info').notNull(),
  climate: text('climate').notNull(),
  description: text('description').notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  countryCode: text('country_code').notNull().default('RU'),
  currencyCode: text('currency_code').notNull().default('RUB'),
  passportNumber: text('passport_number').notNull().default(''),
  passwordHash: text('password_hash').notNull().default(''),
  role: text('role').notNull().default('client'), // 'client' | 'manager'
  registrationCompleted: boolean('registration_completed').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const hotels = pgTable('hotels', {
  id: serial('id').primaryKey(),
  countryId: integer('country_id')
    .references(() => countries.id)
    .notNull(),
  name: text('name').notNull(),
  city: text('city').notNull(),
  stars: integer('stars').notNull().default(5),
  economyRoomName: text('economy_room_name').notNull(),
  luxuryRoomName: text('luxury_room_name').notNull(),
  economyPriceUsd: integer('economy_price_usd').notNull(),
  luxuryPriceUsd: integer('luxury_price_usd').notNull(),
  amenities: text('amenities').notNull(),
  rating: text('rating').notNull().default('4.8'),
  description: text('description').notNull(),
});

export const tours = pgTable('tours', {
  id: serial('id').primaryKey(),
  countryId: integer('country_id')
    .references(() => countries.id)
    .notNull(),
  hotelId: integer('hotel_id').references(() => hotels.id),
  title: text('title').notNull(),
  departureCity: text('departure_city').notNull(),
  destinationCity: text('destination_city').notNull(),
  durationDays: integer('duration_days').notNull(),
  transportType: text('transport_type').notNull().default('flight'), // 'flight' | 'train' | 'combined'
  economyPriceUsd: integer('economy_price_usd').notNull(),
  luxuryPriceUsd: integer('luxury_price_usd').notNull(),
  economySeats: integer('economy_seats').notNull().default(24),
  luxurySeats: integer('luxury_seats').notNull().default(8),
  economyPerks: text('economy_perks').notNull(),
  luxuryPerks: text('luxury_perks').notNull(),
  departureDate: text('departure_date').notNull(),
  returnDate: text('return_date').notNull(),
  imageUrl: text('image_url').notNull(),
  description: text('description').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const trains = pgTable('trains', {
  id: serial('id').primaryKey(),
  countryId: integer('country_id')
    .references(() => countries.id)
    .notNull(),
  trainNumber: text('train_number').notNull(),
  trainName: text('train_name').notNull(),
  departureStation: text('departure_station').notNull(),
  arrivalStation: text('arrival_station').notNull(),
  departureTime: text('departure_time').notNull(),
  arrivalTime: text('arrival_time').notNull(),
  durationText: text('duration_text').notNull(),
  departureDate: text('departure_date').notNull(),
  economyPriceUsd: integer('economy_price_usd').notNull(),
  luxuryPriceUsd: integer('luxury_price_usd').notNull(),
  economySeats: integer('economy_seats').notNull().default(60),
  luxurySeats: integer('luxury_seats').notNull().default(16),
  economyPerks: text('economy_perks').notNull(),
  luxuryPerks: text('luxury_perks').notNull(),
  imageUrl: text('image_url').notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  bookingCode: text('booking_code').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  bookingType: text('booking_type').notNull(), // 'tour' | 'train'
  tourId: integer('tour_id').references(() => tours.id),
  trainId: integer('train_id').references(() => trains.id),
  hotelId: integer('hotel_id').references(() => hotels.id),
  cabinClass: text('cabin_class').notNull(), // 'economy' | 'luxury'
  passengersCount: integer('passengers_count').notNull().default(1),
  passengerNames: text('passenger_names').notNull(),
  travelDate: text('travel_date').notNull(),
  currencyCode: text('currency_code').notNull(),
  totalAmountUsd: integer('total_amount_usd').notNull(),
  totalAmountLocal: integer('total_amount_local').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'confirmed' | 'tickets_issued' | 'in_progress' | 'completed' | 'cancelled'
  paymentStatus: text('payment_status').notNull().default('unpaid'), // 'unpaid' | 'paid' | 'refunded'
  specialRequests: text('special_requests').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .references(() => bookings.id)
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  gatewayTxId: text('gateway_tx_id').notNull().unique(),
  method: text('method').notNull(), // 'card' | 'sbp' | 'corporate'
  cardLast4: text('card_last4').notNull().default(''),
  cardBrand: text('card_brand').notNull().default(''),
  amountLocal: integer('amount_local').notNull(),
  currencyCode: text('currency_code').notNull(),
  status: text('status').notNull(), // 'succeeded' | 'failed' | 'refunded'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  tourId: integer('tour_id').references(() => tours.id),
  trainId: integer('train_id').references(() => trains.id),
  rating: integer('rating').notNull(),
  title: text('title').notNull(),
  comment: text('comment').notNull(),
  tripClass: text('trip_class').notNull().default('economy'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  bookingId: integer('booking_id').references(() => bookings.id),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('trip_status'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  clientUid: text('client_uid').notNull(),
  senderUid: text('sender_uid').notNull(),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').notNull(), // 'client' | 'manager'
  body: text('body').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const countriesRelations = relations(countries, ({ many }) => ({
  hotels: many(hotels),
  tours: many(tours),
  trains: many(trains),
}));

export const usersRelations = relations(users, ({ many }) => ({
  bookings: many(bookings),
  reviews: many(reviews),
  notifications: many(notifications),
}));

export const hotelsRelations = relations(hotels, ({ one, many }) => ({
  country: one(countries, {
    fields: [hotels.countryId],
    references: [countries.id],
  }),
  tours: many(tours),
}));

export const toursRelations = relations(tours, ({ one, many }) => ({
  country: one(countries, {
    fields: [tours.countryId],
    references: [countries.id],
  }),
  hotel: one(hotels, {
    fields: [tours.hotelId],
    references: [hotels.id],
  }),
  reviews: many(reviews),
}));

export const trainsRelations = relations(trains, ({ one, many }) => ({
  country: one(countries, {
    fields: [trains.countryId],
    references: [countries.id],
  }),
  reviews: many(reviews),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  user: one(users, {
    fields: [bookings.userId],
    references: [users.id],
  }),
  tour: one(tours, {
    fields: [bookings.tourId],
    references: [tours.id],
  }),
  train: one(trains, {
    fields: [bookings.trainId],
    references: [trains.id],
  }),
  hotel: one(hotels, {
    fields: [bookings.hotelId],
    references: [hotels.id],
  }),
  payments: many(payments),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  booking: one(bookings, {
    fields: [payments.bookingId],
    references: [bookings.id],
  }),
  user: one(users, {
    fields: [payments.userId],
    references: [users.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  user: one(users, {
    fields: [reviews.userId],
    references: [users.id],
  }),
  tour: one(tours, {
    fields: [reviews.tourId],
    references: [tours.id],
  }),
  train: one(trains, {
    fields: [reviews.trainId],
    references: [trains.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
  booking: one(bookings, {
    fields: [notifications.bookingId],
    references: [bookings.id],
  }),
}));
