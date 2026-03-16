import type { FastifyInstance } from 'fastify';
import { nanoid } from 'nanoid';
import { eq, and, isNull, asc } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { redis } from '../lib/redis.js';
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

// Rate limit constants
const REGISTER_RATE_LIMIT = 5;     // max 5 registrations
const REGISTER_RATE_WINDOW = 900;  // per 15 minutes
const LOGIN_RATE_LIMIT = 10;       // max 10 login attempts
const LOGIN_RATE_WINDOW = 900;     // per 15 minutes
const LOGIN_FREEZE_THRESHOLD = 5;  // freeze after 5 consecutive fails
const LOGIN_FREEZE_DURATION = 600; // freeze for 10 minutes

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
    // Rate limit: 5 registrations per 15 min per IP
    const ip = req.ip;
    const registerKey = `ratelimit:register:${ip}`;
    const registerCount = await redis.incr(registerKey);
    if (registerCount === 1) await redis.expire(registerKey, REGISTER_RATE_WINDOW);
    if (registerCount > REGISTER_RATE_LIMIT) {
      return reply.status(429).send({ error: 'Too many registration attempts. Try again later.' });
    }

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

    // Atomic creation: user + room + session (all in one transaction)
    const userId = nanoid();
    const roomId = nanoid();
    const sessionId = nanoid();
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const csrfSecret = generateCsrfSecret();

    await db.transaction(async (tx) => {
      await tx.insert(schema.users).values({
        id: userId,
        handle: lowerHandle,
        email: lowerEmail,
        displayName,
        passwordHash,
        avatarJson: DEFAULT_AVATAR,
      });

      await tx.insert(schema.rooms).values({
        id: roomId,
        ownerUserId: userId,
        title: `${displayName}'s Room`,
        draftSnapshotJson: DEFAULT_SNAPSHOT,
        draftRevision: 1,
      });

      await tx.insert(schema.userSessions).values({
        id: sessionId,
        userId,
        tokenHash,
        csrfSecret,
        expiresAt: sessionExpiresAt(),
      });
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
    const ip = req.ip;

    // Rate limit: 10 attempts per 15 min per IP
    const ipKey = `ratelimit:login:ip:${ip}`;
    const ipCount = await redis.incr(ipKey);
    if (ipCount === 1) await redis.expire(ipKey, LOGIN_RATE_WINDOW);
    if (ipCount > LOGIN_RATE_LIMIT) {
      return reply.status(429).send({ error: 'Too many login attempts. Try again later.' });
    }

    // Freeze check: 5 consecutive fails per handle → freeze 10 min
    const freezeKey = `ratelimit:login:freeze:${lowerHandle}`;
    const frozenUntil = await redis.get(freezeKey);
    if (frozenUntil) {
      return reply.status(429).send({ error: 'Account temporarily locked. Try again later.' });
    }

    const failKey = `ratelimit:login:fails:${lowerHandle}`;

    const [user] = await db.select()
      .from(schema.users)
      .where(eq(schema.users.handle, lowerHandle))
      .limit(1);

    if (!user) {
      // Track consecutive failures per handle
      const fails = await redis.incr(failKey);
      if (fails === 1) await redis.expire(failKey, LOGIN_RATE_WINDOW);
      if (fails >= LOGIN_FREEZE_THRESHOLD) {
        await redis.setex(freezeKey, LOGIN_FREEZE_DURATION, '1');
        await redis.del(failKey);
      }
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      // Track consecutive failures per handle
      const fails = await redis.incr(failKey);
      if (fails === 1) await redis.expire(failKey, LOGIN_RATE_WINDOW);
      if (fails >= LOGIN_FREEZE_THRESHOLD) {
        await redis.setex(freezeKey, LOGIN_FREEZE_DURATION, '1');
        await redis.del(failKey);
      }
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    // Success: clear fail counters
    await redis.del(failKey);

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
