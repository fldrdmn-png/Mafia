import crypto from 'node:crypto';
import type { AdminPermission } from '../shared/types.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_SESSION_SECRET;
}

export interface SessionPayload {
  userId: string;
  isAdmin: boolean;
  adminRole: AdminPermission | null;
  exp: number;
}

export function hashSecret(raw: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(raw: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  if (!salt || !hex) return false;
  try {
    const derived = crypto.scryptSync(raw, salt, 64);
    const expected = Buffer.from(hex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>, ttlHours = 72): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + ttlHours * 3600 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  if (!safeEqualString(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.userId || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export interface VerifiedTelegramUser {
  id: string;
  firstName: string;
  lastName?: string;
  username?: string;
  authDate: number;
}

/**
 * Verifies Telegram Mini App initData using the official HMAC-SHA256 algorithm:
 * secretKey = HMAC_SHA256("WebAppData", botToken)
 * hash = HMAC_SHA256(secretKey, dataCheckString)
 */
export function verifyTelegramInitData(
  initDataRaw: string,
  maxAgeSeconds = 86400,
): { ok: true; user: VerifiedTelegramUser } | { ok: false; error: string } {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!botToken) {
    return {
      ok: false,
      error: 'Telegram autentifikatsiyasi hali sozlanmagan (TELEGRAM_BOT_TOKEN kiritilmagan).',
    };
  }
  if (!initDataRaw || typeof initDataRaw !== 'string' || initDataRaw.length > 4096) {
    return { ok: false, error: 'initData formati noto‘g‘ri.' };
  }

  const params = new URLSearchParams(initDataRaw);
  const hash = params.get('hash');
  if (!hash) {
    return { ok: false, error: 'initData imzosi (hash) mavjud emas.' };
  }

  params.delete('hash');
  const entries = Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b));
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  if (!safeEqualString(hash.toLowerCase(), computedHash.toLowerCase())) {
    return { ok: false, error: 'Telegram initData imzosi yaroqsiz.' };
  }

  const authDate = Number(params.get('auth_date') || '0');
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || authDate <= 0 || nowSec - authDate > maxAgeSeconds) {
    return { ok: false, error: 'Telegram sessiya muddati tugagan.' };
  }

  const userJson = params.get('user');
  if (!userJson) {
    return { ok: false, error: 'Telegram foydalanuvchi ma’lumoti topilmadi.' };
  }

  try {
    const parsed = JSON.parse(userJson) as {
      id?: number | string;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
    if (!parsed.id || !parsed.first_name) {
      return { ok: false, error: 'Telegram foydalanuvchi maydonlari to‘liq emas.' };
    }
    return {
      ok: true,
      user: {
        id: String(parsed.id),
        firstName: String(parsed.first_name).slice(0, 48),
        lastName: parsed.last_name ? String(parsed.last_name).slice(0, 48) : undefined,
        username: parsed.username ? String(parsed.username).slice(0, 32) : undefined,
        authDate,
      },
    };
  } catch {
    return { ok: false, error: 'Telegram foydalanuvchi JSON parse xatosi.' };
  }
}

export function sanitizeText(value: unknown, maxLen = 180): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}
