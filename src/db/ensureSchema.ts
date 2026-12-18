import { Pool } from 'pg';
import { createPool, getPgliteClient, isEmbeddedDatabase } from './index.ts';

let schemaPromise: Promise<void> | null = null;

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS countries (
    id SERIAL PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    region TEXT NOT NULL,
    currency_code TEXT NOT NULL,
    currency_symbol TEXT NOT NULL,
    visa_info TEXT NOT NULL,
    climate TEXT NOT NULL,
    description TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    uid TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL,
    full_name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    country_code TEXT NOT NULL DEFAULT 'RU',
    currency_code TEXT NOT NULL DEFAULT 'RUB',
    passport_number TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'client',
    registration_completed BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  );

  ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '';

  CREATE TABLE IF NOT EXISTS hotels (
    id SERIAL PRIMARY KEY,
    country_id INTEGER NOT NULL REFERENCES countries(id),
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    stars INTEGER NOT NULL DEFAULT 5,
    economy_room_name TEXT NOT NULL,
    luxury_room_name TEXT NOT NULL,
    economy_price_usd INTEGER NOT NULL,
    luxury_price_usd INTEGER NOT NULL,
    amenities TEXT NOT NULL,
    rating TEXT NOT NULL DEFAULT '4.8',
    description TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tours (
    id SERIAL PRIMARY KEY,
    country_id INTEGER NOT NULL REFERENCES countries(id),
    hotel_id INTEGER REFERENCES hotels(id),
    title TEXT NOT NULL,
    departure_city TEXT NOT NULL,
    destination_city TEXT NOT NULL,
    duration_days INTEGER NOT NULL,
    transport_type TEXT NOT NULL DEFAULT 'flight',
    economy_price_usd INTEGER NOT NULL,
    luxury_price_usd INTEGER NOT NULL,
    economy_seats INTEGER NOT NULL DEFAULT 24,
    luxury_seats INTEGER NOT NULL DEFAULT 8,
    economy_perks TEXT NOT NULL,
    luxury_perks TEXT NOT NULL,
    departure_date TEXT NOT NULL,
    return_date TEXT NOT NULL,
    image_url TEXT NOT NULL,
    description TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS trains (
    id SERIAL PRIMARY KEY,
    country_id INTEGER NOT NULL REFERENCES countries(id),
    train_number TEXT NOT NULL,
    train_name TEXT NOT NULL,
    departure_station TEXT NOT NULL,
    arrival_station TEXT NOT NULL,
    departure_time TEXT NOT NULL,
    arrival_time TEXT NOT NULL,
    duration_text TEXT NOT NULL,
    departure_date TEXT NOT NULL,
    economy_price_usd INTEGER NOT NULL,
    luxury_price_usd INTEGER NOT NULL,
    economy_seats INTEGER NOT NULL DEFAULT 60,
    luxury_seats INTEGER NOT NULL DEFAULT 16,
    economy_perks TEXT NOT NULL,
    luxury_perks TEXT NOT NULL,
    image_url TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    booking_code TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    booking_type TEXT NOT NULL,
    tour_id INTEGER REFERENCES tours(id),
    train_id INTEGER REFERENCES trains(id),
    hotel_id INTEGER REFERENCES hotels(id),
    cabin_class TEXT NOT NULL,
    passengers_count INTEGER NOT NULL DEFAULT 1,
    passenger_names TEXT NOT NULL,
    travel_date TEXT NOT NULL,
    currency_code TEXT NOT NULL,
    total_amount_usd INTEGER NOT NULL,
    total_amount_local INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    special_requests TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    updated_at TIMESTAMP NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    booking_id INTEGER NOT NULL REFERENCES bookings(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    gateway_tx_id TEXT NOT NULL UNIQUE,
    method TEXT NOT NULL,
    card_last4 TEXT NOT NULL DEFAULT '',
    card_brand TEXT NOT NULL DEFAULT '',
    amount_local INTEGER NOT NULL,
    currency_code TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    tour_id INTEGER REFERENCES tours(id),
    train_id INTEGER REFERENCES trains(id),
    rating INTEGER NOT NULL,
    title TEXT NOT NULL,
    comment TEXT NOT NULL,
    trip_class TEXT NOT NULL DEFAULT 'economy',
    created_at TIMESTAMP NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    booking_id INTEGER REFERENCES bookings(id),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'trip_status',
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY,
    client_uid TEXT NOT NULL,
    sender_uid TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    sender_role TEXT NOT NULL,
    body TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP NOT NULL DEFAULT now()
  );
`;

export async function ensureDatabaseSchema(): Promise<void> {
  if (schemaPromise) {
    return schemaPromise;
  }

  schemaPromise = (async () => {
    if (isEmbeddedDatabase()) {
      const pglite = getPgliteClient();
      await pglite.exec(SCHEMA_SQL);
      return;
    }

    const pool = createPool();
    const check = await pool.query(`
      SELECT
        to_regclass('public.countries') AS tbl,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'password_hash'
        ) AS has_pw_col
    `);
    if (check.rows[0]?.tbl && check.rows[0]?.has_pw_col) {
      return;
    }

    const sqlToRun =
      check.rows[0]?.tbl && !check.rows[0]?.has_pw_col
        ? `ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '';`
        : SCHEMA_SQL;

    const adminUser = process.env.SQL_ADMIN_USER?.trim();
    const adminPassword = process.env.SQL_ADMIN_PASSWORD;
    const sqlHost = process.env.SQL_HOST?.trim();

    if (adminUser && adminPassword && sqlHost) {
      const adminPool = new Pool({
        host: sqlHost,
        port: process.env.SQL_PORT ? Number(process.env.SQL_PORT) : 5432,
        user: adminUser,
        password: adminPassword,
        database: process.env.SQL_DB_NAME,
        connectionTimeoutMillis: 15000,
      });
      try {
        await adminPool.query(sqlToRun);
      } finally {
        await adminPool.end();
      }
      return;
    }

    await pool.query(sqlToRun);
  })().catch((err) => {
    schemaPromise = null;
    throw err;
  });

  return schemaPromise;
}
