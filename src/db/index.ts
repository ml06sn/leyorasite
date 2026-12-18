import path from 'path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { PGlite } from '@electric-sql/pglite';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _pgliteClient: PGlite | undefined;
}

function shouldUseSsl(host?: string, connectionString?: string): boolean {
  if (process.env.SQL_SSL === 'true') return true;
  if (process.env.SQL_SSL === 'false') return false;
  if (connectionString && /[?&]sslmode=(require|verify-ca|verify-full)/i.test(connectionString)) {
    return true;
  }
  if (!host) return false;
  return (
    host.endsWith('.render.com') ||
    host.endsWith('.neon.tech') ||
    host.endsWith('.supabase.co') ||
    host.endsWith('.railway.app')
  );
}

export const isEmbeddedDatabase = (): boolean => {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const sqlHost = process.env.SQL_HOST?.trim();
  return !databaseUrl && !sqlHost;
};

export const getPgliteClient = (): PGlite => {
  if (!global._pgliteClient) {
    const dataDir = path.resolve(process.cwd(), '.leyora-data');
    global._pgliteClient = new PGlite(dataDir);
  }
  return global._pgliteClient;
};

export const createPool = () => {
  if (!global._postgresPool) {
    const databaseUrl = process.env.DATABASE_URL?.trim();
    const sqlHost = process.env.SQL_HOST?.trim();

    if (databaseUrl && !sqlHost) {
      let host = '';
      try {
        host = new URL(databaseUrl).hostname;
      } catch {
        host = '';
      }
      const useSsl = shouldUseSsl(host, databaseUrl);
      global._postgresPool = new Pool({
        connectionString: databaseUrl,
        ssl: useSsl ? { rejectUnauthorized: false } : false,
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    } else {
      const useSsl = shouldUseSsl(sqlHost);
      global._postgresPool = new Pool({
        host: sqlHost,
        port: process.env.SQL_PORT ? Number(process.env.SQL_PORT) : 5432,
        user: process.env.SQL_USER || process.env.SQL_ADMIN_USER,
        password: process.env.SQL_PASSWORD || process.env.SQL_ADMIN_PASSWORD,
        database: process.env.SQL_DB_NAME,
        ssl: useSsl ? { rejectUnauthorized: false } : false,
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

function initDb(): DrizzleDb {
  if (isEmbeddedDatabase()) {
    const client = getPgliteClient();
    return drizzlePglite(client, { schema }) as unknown as DrizzleDb;
  }
  return drizzle(createPool(), { schema });
}

export const db: DrizzleDb = initDb();
