import { createHash, randomBytes } from 'crypto';

const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const SESSION_RENEW_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24h
const CSRF_TOKEN_BYTES = 32;

export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function generateCsrfSecret(): string {
  return randomBytes(CSRF_TOKEN_BYTES).toString('base64url');
}

export function sessionExpiresAt(): Date {
  return new Date(Date.now() + SESSION_MAX_AGE_MS);
}

export function shouldRenewSession(renewedAt: Date): boolean {
  return Date.now() - renewedAt.getTime() > SESSION_RENEW_THRESHOLD_MS;
}

const isDev = process.env.NODE_ENV === 'development';

export const SESSION_COOKIE_NAME = isDev ? 'mowo_session' : '__Host-mowo_session';
export const CSRF_COOKIE_NAME = isDev ? 'mowo_csrf' : '__Host-mowo_csrf';

export const SESSION_COOKIE_OPTIONS = {
  path: '/',
  httpOnly: true,
  secure: !isDev,
  sameSite: 'lax' as const,
  maxAge: SESSION_MAX_AGE_MS / 1000,
};

export { SESSION_MAX_AGE_MS, SESSION_RENEW_THRESHOLD_MS };
