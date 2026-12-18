import crypto from 'crypto';
import { adminAuth } from './firebase-admin.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET?.trim() || EPHEMERAL_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, hexHash] = storedHash.split(':');
  if (!salt || !hexHash) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function signSessionToken(uid: string, email: string): string {
  const payload = {
    uid,
    email: email.toLowerCase(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `loc.${encoded}.${sig}`;
}

export interface VerifiedAuthIdentity {
  uid: string;
  email: string;
  name: string;
  provider: 'local' | 'firebase';
}

export async function verifyAuthToken(token: string): Promise<VerifiedAuthIdentity> {
  if (token.startsWith('loc.')) {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Malformed session token');
    }
    const [, encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new Error('Invalid session signature');
    }

    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      uid?: string;
      email?: string;
      exp?: number;
    };
    if (!decoded.uid || !decoded.exp || decoded.exp < Date.now()) {
      throw new Error('Session token expired');
    }
    return {
      uid: decoded.uid,
      email: decoded.email || '',
      name: '',
      provider: 'local',
    };
  }

  const firebaseDecoded = await adminAuth.verifyIdToken(token);
  return {
    uid: firebaseDecoded.uid,
    email: firebaseDecoded.email || '',
    name: firebaseDecoded.name || '',
    provider: 'firebase',
  };
}
