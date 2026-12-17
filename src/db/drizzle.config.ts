import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";

dotenv.config();

const databaseUrl = process.env.DATABASE_URL?.trim();
const sqlHost = process.env.SQL_HOST?.trim();
const sqlDbName = process.env.SQL_DB_NAME?.trim();
const user = (process.env.SQL_ADMIN_USER || process.env.SQL_USER)?.trim();
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;

let dbCredentials: {
  host: string;
  port?: number;
  user?: string;
  password?: string;
  database: string;
  ssl: boolean | { rejectUnauthorized: boolean };
};

const isHostedSslHost = (host: string, rawUrl?: string) => {
  if (process.env.SQL_SSL === 'true') return true;
  if (process.env.SQL_SSL === 'false') return false;
  if (rawUrl && /[?&]sslmode=(require|verify-ca|verify-full)/i.test(rawUrl)) return true;
  return (
    host.endsWith('.render.com') ||
    host.endsWith('.neon.tech') ||
    host.endsWith('.supabase.co') ||
    host.endsWith('.railway.app')
  );
};

if (databaseUrl && !sqlHost) {
  const parsed = new URL(databaseUrl);
  const host = parsed.hostname;
  const sslEnabled = isHostedSslHost(host, databaseUrl);
  dbCredentials = {
    host,
    port: parsed.port ? Number(parsed.port) : 5432,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ''),
    ssl: sslEnabled ? { rejectUnauthorized: false } : false,
  };
} else {
  if (!sqlHost) {
    throw new Error("SQL_HOST or DATABASE_URL must be set in environment variables.");
  }
  if (!sqlDbName) {
    throw new Error("SQL_DB_NAME or DATABASE_URL must be set in environment variables.");
  }
  if (!user) {
    throw new Error("SQL_ADMIN_USER, SQL_USER, or DATABASE_URL must be set in environment variables.");
  }
  if (!password) {
    throw new Error("SQL_ADMIN_PASSWORD, SQL_PASSWORD, or DATABASE_URL must be set in environment variables.");
  }
  const sslEnabled = isHostedSslHost(sqlHost);
  dbCredentials = {
    host: sqlHost,
    port: process.env.SQL_PORT ? Number(process.env.SQL_PORT) : 5432,
    user,
    password,
    database: sqlDbName,
    ssl: sslEnabled ? { rejectUnauthorized: false } : false,
  };
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  schemaFilter: ["public"],
  dbCredentials,
  verbose: true,
});
