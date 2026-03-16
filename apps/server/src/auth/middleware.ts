import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, isNull, gt } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import {
  hashSessionToken,
  shouldRenewSession,
  sessionExpiresAt,
  SESSION_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
} from '../lib/session.js';

declare module 'fastify' {
  interface FastifyRequest {
    session?: {
      id: string;
      userId: string;
      csrfSecret: string;
    };
  }
}

export async function sessionMiddleware(app: FastifyInstance) {
  app.decorateRequest('session', undefined);

  app.addHook('onRequest', async (req: FastifyRequest, _reply: FastifyReply) => {
    const token = req.cookies[SESSION_COOKIE_NAME];
    if (!token) return;

    const tokenHash = hashSessionToken(token);
    const [session] = await db.select()
      .from(schema.userSessions)
      .where(and(
        eq(schema.userSessions.tokenHash, tokenHash),
        isNull(schema.userSessions.revokedAt),
        gt(schema.userSessions.expiresAt, new Date()),
      ))
      .limit(1);

    if (!session) return;

    req.session = {
      id: session.id,
      userId: session.userId,
      csrfSecret: session.csrfSecret,
    };

    // Sliding renewal: refresh session expiry and re-send cookies
    if (shouldRenewSession(session.renewedAt)) {
      await db.update(schema.userSessions)
        .set({
          expiresAt: sessionExpiresAt(),
          renewedAt: new Date(),
        })
        .where(eq(schema.userSessions.id, session.id));

      // Re-send cookies with refreshed Max-Age
      const token = req.cookies[SESSION_COOKIE_NAME]!;
      const csrfToken = req.cookies[CSRF_COOKIE_NAME];
      _reply.setCookie(SESSION_COOKIE_NAME, token, SESSION_COOKIE_OPTIONS);
      if (csrfToken) {
        _reply.setCookie(CSRF_COOKIE_NAME, csrfToken, {
          ...SESSION_COOKIE_OPTIONS,
          httpOnly: false,
        });
      }
    }
  });
}

export async function csrfMiddleware(app: FastifyInstance) {
  const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
  const CSRF_EXEMPT = new Set(['/v1/auth/register', '/v1/auth/login']);

  app.addHook('onRequest', async (req: FastifyRequest, reply: FastifyReply) => {
    if (!MUTATING_METHODS.has(req.method)) return;
    if (CSRF_EXEMPT.has(req.url)) return;

    const session = req.session;
    if (!session) return; // unauthenticated requests handled by route guards

    const headerToken = req.headers['x-csrf-token'] as string | undefined;
    const cookieToken = req.cookies[CSRF_COOKIE_NAME];

    if (!headerToken || !cookieToken || headerToken !== cookieToken || cookieToken !== session.csrfSecret) {
      return reply.status(403).send({ error: 'CSRF token mismatch' });
    }
  });
}

export function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  if (!req.session) {
    reply.status(401).send({ error: 'Authentication required' });
    return false;
  }
  return true;
}
