import type { FastifyInstance } from 'fastify';
import { nanoid } from 'nanoid';
import { eq, and, isNull, asc } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import {
  generateSessionToken,
  hashSessionToken,
  generateCsrfSecret,
  sessionExpiresAt,
  SESSION_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
} from '../lib/session.js';

const HANDLE_REGEX = /^[a-z0-9_]{3,24}$/;
const MAX_SESSIONS_PER_USER = 3;

const DEFAULT_SNAPSHOT = {
  schemaVersion: 1,
  bounds: { width: 4000, height: 4000 },
  shapes: [],
  behaviors: [],
  portals: [],
  assetRefs: [],
};

const DEFAULT_AVATAR = {
  strokes: [],
  frameSize: { width: 64, height: 64 },
};

export async function authRoutes(app: FastifyInstance) {
  // ── POST /v1/auth/register ──
  app.post('/v1/auth/register', async (req, reply) => {
    const { handle, email, password, displayName } = req.body as {
      handle: string;
      email: string;
      password: string;
      displayName: string;
    };

    // Validate
    if (!handle || !HANDLE_REGEX.test(handle)) {
      return reply.status(400).send({ error: 'Handle must be 3-24 lowercase alphanumeric or underscore' });
    }
    if (!email || email.length > 254 || !email.includes('@')) {
      return reply.status(400).send({ error: 'Invalid email address' });
    }
    if (!password || password.length < 10 || password.length > 128) {
      return reply.status(400).send({ error: 'Password must be 10-128 characters' });
    }
    if (!displayName || displayName.length < 1 || displayName.length > 40) {
      return reply.status(400).send({ error: 'Display name must be 1-40 characters' });
    }

    const lowerHandle = handle.toLowerCase();
    const lowerEmail = email.toLowerCase();

    // Check uniqueness
    const existing = await db.select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.handle, lowerHandle))
      .limit(1);
    if (existing.length > 0) {
      return reply.status(409).send({ error: 'Handle already taken' });
    }

    const existingEmail = await db.select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, lowerEmail))
      .limit(1);
    if (existingEmail.length > 0) {
      return reply.status(409).send({ error: 'Email already registered' });
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Atomic creation: user + room + session
    const userId = nanoid();
    const roomId = nanoid();
    const sessionId = nanoid();
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const csrfSecret = generateCsrfSecret();

    await db.insert(schema.users).values({
      id: userId,
      handle: lowerHandle,
      email: lowerEmail,
      displayName,
      passwordHash,
      avatarJson: DEFAULT_AVATAR,
    });

    await db.insert(schema.rooms).values({
      id: roomId,
      ownerUserId: userId,
      title: `${displayName}'s Room`,
      draftSnapshotJson: DEFAULT_SNAPSHOT,
      draftRevision: 1,
    });

    await db.insert(schema.userSessions).values({
      id: sessionId,
      userId,
      tokenHash,
      csrfSecret,
      expiresAt: sessionExpiresAt(),
    });

    setSessionCookies(reply, token, csrfSecret);

    return reply.status(201).send({
      user: { id: userId, handle: lowerHandle, displayName, avatarJson: DEFAULT_AVATAR },
      roomId,
    });
  });

  // ── POST /v1/auth/login ──
  app.post('/v1/auth/login', async (req, reply) => {
    const { handle, password } = req.body as { handle: string; password: string };

    if (!handle || !password) {
      return reply.status(400).send({ error: 'Handle and password required' });
    }

    const lowerHandle = handle.toLowerCase();
    const [user] = await db.select()
      .from(schema.users)
      .where(eq(schema.users.handle, lowerHandle))
      .limit(1);

    if (!user) {
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    // Evict oldest sessions if at limit
    const sessions = await db.select({ id: schema.userSessions.id })
      .from(schema.userSessions)
      .where(and(
        eq(schema.userSessions.userId, user.id),
        isNull(schema.userSessions.revokedAt),
      ))
      .orderBy(asc(schema.userSessions.createdAt));

    if (sessions.length >= MAX_SESSIONS_PER_USER) {
      const toEvict = sessions.slice(0, sessions.length - MAX_SESSIONS_PER_USER + 1);
      for (const s of toEvict) {
        await db.update(schema.userSessions)
          .set({ revokedAt: new Date() })
          .where(eq(schema.userSessions.id, s.id));
      }
    }

    // Create new session
    const sessionId = nanoid();
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const csrfSecret = generateCsrfSecret();

    await db.insert(schema.userSessions).values({
      id: sessionId,
      userId: user.id,
      tokenHash,
      csrfSecret,
      expiresAt: sessionExpiresAt(),
    });

    setSessionCookies(reply, token, csrfSecret);

    return reply.send({
      user: {
        id: user.id,
        handle: user.handle,
        displayName: user.displayName,
        avatarJson: user.avatarJson,
      },
    });
  });

  // ── GET /v1/auth/session ──
  app.get('/v1/auth/session', async (req, reply) => {
    const session = (req as any).session;
    if (!session) {
      return reply.status(401).send({ error: 'Not authenticated' });
    }

    const [user] = await db.select({
      id: schema.users.id,
      handle: schema.users.handle,
      displayName: schema.users.displayName,
      avatarJson: schema.users.avatarJson,
      avatarPngUrl: schema.users.avatarPngUrl,
    })
      .from(schema.users)
      .where(eq(schema.users.id, session.userId))
      .limit(1);

    if (!user) {
      return reply.status(401).send({ error: 'User not found' });
    }

    return reply.send({ user });
  });

  // ── POST /v1/auth/logout ──
  app.post('/v1/auth/logout', async (req, reply) => {
    const session = (req as any).session;
    if (session) {
      await db.update(schema.userSessions)
        .set({ revokedAt: new Date() })
        .where(eq(schema.userSessions.id, session.id));
    }

    reply.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    reply.clearCookie(CSRF_COOKIE_NAME, { path: '/' });
    return reply.send({ ok: true });
  });
}

function setSessionCookies(reply: any, token: string, csrfSecret: string) {
  reply.setCookie(SESSION_COOKIE_NAME, token, SESSION_COOKIE_OPTIONS);
  reply.setCookie(CSRF_COOKIE_NAME, csrfSecret, {
    ...SESSION_COOKIE_OPTIONS,
    httpOnly: false, // CSRF token must be readable by JS for double-submit
  });
}
