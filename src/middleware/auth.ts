import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { getOrCreateUser, sanitizeUser } from '../db/users.ts';
import { verifyAuthToken, type VerifiedAuthIdentity } from '../lib/session.ts';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  countryCode: string;
  currencyCode: string;
  passportNumber: string;
  role: string;
  registrationCompleted: boolean;
}

export interface AuthRequest extends Request {
  user?: VerifiedAuthIdentity;
  dbUser?: DbUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Требуется авторизация.' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const identity = await verifyAuthToken(token);
    req.user = identity;

    if (identity.provider === 'local') {
      const rows = await db.select().from(users).where(eq(users.uid, identity.uid)).limit(1);
      if (!rows[0]) {
        return res.status(401).json({ error: 'Пользователь не найден. Войдите снова.' });
      }
      req.dbUser = sanitizeUser(rows[0]);
    } else {
      req.dbUser = await getOrCreateUser(identity.uid, identity.email, identity.name);
    }

    next();
  } catch (error) {
    console.error('Error verifying auth token:', error);
    return res.status(401).json({ error: 'Недействительный или истёкший токен сессии.' });
  }
};

export const requireManager = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.dbUser || req.dbUser.role !== 'manager') {
    return res.status(403).json({ error: 'Доступ разрешён только менеджерам по продажам.' });
  }
  next();
};
