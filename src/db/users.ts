import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export const INITIAL_MANAGER_EMAIL = 'radaibragim777@gmail.com';

export function sanitizeUser<T extends { passwordHash?: string }>(user: T): Omit<T, 'passwordHash'> {
  const { passwordHash: _ignored, ...safeUser } = user;
  return safeUser;
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const normalizedEmail = email.toLowerCase();
    const isInitialManager = normalizedEmail === INITIAL_MANAGER_EMAIL;

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const current = existing[0];
      if (isInitialManager && current.role !== 'manager') {
        const updated = await db
          .update(users)
          .set({ role: 'manager', email: normalizedEmail })
          .where(eq(users.uid, uid))
          .returning();
        return sanitizeUser(updated[0]);
      }
      return sanitizeUser(current);
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        fullName: displayName || '',
        role: isInitialManager ? 'manager' : 'client',
        countryCode: 'RU',
        currencyCode: 'RUB',
        registrationCompleted: false,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
        },
      })
      .returning();

    return sanitizeUser(result[0]);
  } catch (error) {
    console.error('Failed to get or create user:', error);
    throw new Error('Ошибка синхронизации профиля пользователя.', { cause: error });
  }
}
