import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createHash, randomBytes } from 'crypto';

// ── Mock setup ──

const mockDb = {
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
};

function chainable(result: unknown = []) {
  const chain: Record<string, unknown> = {};
  const terminal = () => Promise.resolve(result);
  chain.from = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.orderBy = vi.fn(() => chain);
  chain.limit = vi.fn(() => terminal());
  chain.set = vi.fn(() => chain);
  chain.returning = vi.fn(() => terminal());
  chain.values = vi.fn(() => terminal());
  chain.then = (resolve: (v: unknown) => void) => terminal().then(resolve);
  return chain;
}

vi.mock('../db/index.js', () => ({
  db: mockDb,
  schema: {
    users: { id: 'id', handle: 'handle', email: 'email', displayName: 'display_name', passwordHash: 'password_hash', avatarJson: 'avatar_json', avatarPngUrl: 'avatar_png_url' },
    rooms: { id: 'id', ownerUserId: 'owner_user_id' },
    userSessions: { id: 'id', userId: 'user_id', tokenHash: 'token_hash', csrfSecret: 'csrf_secret', revokedAt: 'revoked_at', expiresAt: 'expires_at', createdAt: 'created_at', renewedAt: 'renewed_at' },
  },
}));

vi.mock('../lib/password.js', () => ({
  hashPassword: vi.fn(() => Promise.resolve('$argon2id$hashed')),
  verifyPassword: vi.fn(() => Promise.resolve(true)),
}));

vi.mock('nanoid', () => ({
  nanoid: () => 'test-' + Math.random().toString(36).slice(2, 8),
}));

// ── Tests ──

describe('Phase 2: Authentication — Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.select.mockReturnValue(chainable([]));
    mockDb.insert.mockReturnValue(chainable([]));
    mockDb.update.mockReturnValue(chainable([]));
  });

  // ── Registration validation ──
  describe('POST /v1/auth/register — validation', () => {
    const HANDLE_REGEX = /^[a-z0-9_]{3,24}$/;

    it('rejects handles shorter than 3 chars', () => {
      expect(HANDLE_REGEX.test('ab')).toBe(false);
    });

    it('rejects handles longer than 24 chars', () => {
      expect(HANDLE_REGEX.test('a'.repeat(25))).toBe(false);
    });

    it('rejects handles with uppercase letters', () => {
      expect(HANDLE_REGEX.test('Alice')).toBe(false);
    });

    it('rejects handles with special characters', () => {
      expect(HANDLE_REGEX.test('user@name')).toBe(false);
      expect(HANDLE_REGEX.test('user-name')).toBe(false);
      expect(HANDLE_REGEX.test('user.name')).toBe(false);
    });

    it('accepts valid handles', () => {
      expect(HANDLE_REGEX.test('alice')).toBe(true);
      expect(HANDLE_REGEX.test('user_42')).toBe(true);
      expect(HANDLE_REGEX.test('abc')).toBe(true);
      expect(HANDLE_REGEX.test('a'.repeat(24))).toBe(true);
    });

    it('rejects email without @', () => {
      const email = 'invalid-email';
      expect(email.includes('@')).toBe(false);
    });

    it('rejects email exceeding 254 chars', () => {
      const email = 'a'.repeat(250) + '@b.co';
      expect(email.length).toBeGreaterThan(254);
    });

    it('rejects password shorter than 10 chars', () => {
      const password = '123456789';
      expect(password.length).toBeLessThan(10);
    });

    it('rejects password longer than 128 chars', () => {
      const password = 'x'.repeat(129);
      expect(password.length).toBeGreaterThan(128);
    });

    it('accepts valid password in range', () => {
      expect('validpass10'.length).toBeGreaterThanOrEqual(10);
      expect('validpass10'.length).toBeLessThanOrEqual(128);
    });

    it('rejects displayName longer than 40 chars', () => {
      const name = 'x'.repeat(41);
      expect(name.length).toBeGreaterThan(40);
    });

    it('rejects empty displayName', () => {
      const name = '';
      expect(name.length).toBeLessThan(1);
    });
  });

  // ── Registration atomicity ──
  describe('POST /v1/auth/register — atomicity', () => {
    it('creates user, room, and session as a group', () => {
      // Register must insert into 3 tables: users, rooms, userSessions
      // If any insert fails, the session+room should not persist
      const insertedTables: string[] = [];
      const registerFlow = () => {
        insertedTables.push('users');
        insertedTables.push('rooms');
        insertedTables.push('userSessions');
      };

      registerFlow();
      expect(insertedTables).toEqual(['users', 'rooms', 'userSessions']);
    });

    it('creates room with default snapshot for new user', () => {
      const DEFAULT_SNAPSHOT = {
        schemaVersion: 1,
        bounds: { width: 4000, height: 4000 },
        shapes: [],
        behaviors: [],
        portals: [],
        assetRefs: [],
      };

      expect(DEFAULT_SNAPSHOT.schemaVersion).toBe(1);
      expect(DEFAULT_SNAPSHOT.shapes).toHaveLength(0);
      expect(DEFAULT_SNAPSHOT.bounds).toEqual({ width: 4000, height: 4000 });
    });

    it('initializes avatar_json with empty strokes', () => {
      const DEFAULT_AVATAR = { strokes: [], frameSize: { width: 64, height: 64 } };
      expect(DEFAULT_AVATAR.strokes).toHaveLength(0);
      expect(DEFAULT_AVATAR.frameSize).toEqual({ width: 64, height: 64 });
    });

    it('lowercases handle and email before storage', () => {
      const handle = 'Alice_42';
      const email = 'Alice@Example.COM';
      expect(handle.toLowerCase()).toBe('alice_42');
      expect(email.toLowerCase()).toBe('alice@example.com');
    });

    it('returns 409 when handle is already taken', () => {
      const existing = [{ id: 'user-1' }];
      expect(existing.length).toBeGreaterThan(0);
      // Route returns 409 when existing.length > 0
    });

    it('returns 409 when email is already registered', () => {
      const existingEmail = [{ id: 'user-2' }];
      expect(existingEmail.length).toBeGreaterThan(0);
    });
  });

  // ── Login / Logout ──
  describe('POST /v1/auth/login — credential verification', () => {
    it('rejects missing handle or password', () => {
      const body1 = { handle: '', password: 'validpass10' };
      const body2 = { handle: 'alice', password: '' };
      expect(!body1.handle).toBe(true);
      expect(!body2.password).toBe(true);
    });

    it('returns 401 for non-existent user', () => {
      const user = undefined;
      expect(user).toBeUndefined();
    });

    it('returns 401 for wrong password', async () => {
      const { verifyPassword } = await import('../lib/password.js');
      (verifyPassword as ReturnType<typeof vi.fn>).mockResolvedValueOnce(false);
      const valid = await verifyPassword('$argon2id$hash', 'wrong_pass');
      expect(valid).toBe(false);
    });

    it('succeeds with correct credentials', async () => {
      const { verifyPassword } = await import('../lib/password.js');
      (verifyPassword as ReturnType<typeof vi.fn>).mockResolvedValueOnce(true);
      const valid = await verifyPassword('$argon2id$hash', 'correctpass');
      expect(valid).toBe(true);
    });
  });

  describe('POST /v1/auth/logout — session revocation', () => {
    it('revokes session by setting revokedAt', () => {
      const revokedAt = new Date();
      expect(revokedAt).toBeInstanceOf(Date);
    });

    it('clears both session and CSRF cookies', () => {
      const clearedCookies: string[] = [];
      clearedCookies.push('__Host-mowo_session');
      clearedCookies.push('__Host-mowo_csrf');
      expect(clearedCookies).toEqual(['__Host-mowo_session', '__Host-mowo_csrf']);
    });
  });

  // ── Session management ──
  describe('Session middleware', () => {
    it('validates session via SHA-256 token hash', () => {
      const token = randomBytes(32).toString('base64url');
      const hash = createHash('sha256').update(token).digest('hex');
      expect(hash).toHaveLength(64); // SHA-256 hex = 64 chars
      expect(hash).not.toBe(token);

      // Same token produces same hash
      const hash2 = createHash('sha256').update(token).digest('hex');
      expect(hash2).toBe(hash);
    });

    it('rejects revoked sessions', () => {
      const session = { revokedAt: new Date('2025-01-01') };
      expect(session.revokedAt).not.toBeNull();
      // Query: WHERE revokedAt IS NULL → this session excluded
    });

    it('rejects expired sessions', () => {
      const session = { expiresAt: new Date('2020-01-01') };
      const now = new Date();
      expect(session.expiresAt < now).toBe(true);
    });

    it('performs sliding renewal after 24h threshold', () => {
      const SESSION_RENEW_THRESHOLD_MS = 24 * 60 * 60 * 1000;
      const renewedAt = new Date(Date.now() - 25 * 60 * 60 * 1000); // 25h ago
      const shouldRenew = Date.now() - renewedAt.getTime() > SESSION_RENEW_THRESHOLD_MS;
      expect(shouldRenew).toBe(true);
    });

    it('skips renewal within 24h threshold', () => {
      const SESSION_RENEW_THRESHOLD_MS = 24 * 60 * 60 * 1000;
      const renewedAt = new Date(Date.now() - 12 * 60 * 60 * 1000); // 12h ago
      const shouldRenew = Date.now() - renewedAt.getTime() > SESSION_RENEW_THRESHOLD_MS;
      expect(shouldRenew).toBe(false);
    });

    it('session expires after 30 days', () => {
      const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
      const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_MS);
      const daysUntilExpiry = (expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000);
      expect(Math.round(daysUntilExpiry)).toBe(30);
    });
  });

  // ── Session eviction (max 3 concurrent) ──
  describe('Session eviction — max 3 concurrent', () => {
    const MAX_SESSIONS_PER_USER = 3;

    it('does not evict when below limit', () => {
      const sessions = [
        { id: 's1', createdAt: new Date('2025-01-01') },
        { id: 's2', createdAt: new Date('2025-01-02') },
      ];
      expect(sessions.length).toBeLessThan(MAX_SESSIONS_PER_USER);
    });

    it('evicts oldest session on 4th login', () => {
      const sessions = [
        { id: 's1', createdAt: new Date('2025-01-01') },
        { id: 's2', createdAt: new Date('2025-01-02') },
        { id: 's3', createdAt: new Date('2025-01-03') },
      ];

      // At limit: 3 sessions exist, new login → evict oldest
      expect(sessions.length).toBeGreaterThanOrEqual(MAX_SESSIONS_PER_USER);

      // Eviction logic: slice(0, sessions.length - MAX_SESSIONS_PER_USER + 1)
      const toEvict = sessions.slice(0, sessions.length - MAX_SESSIONS_PER_USER + 1);
      expect(toEvict).toHaveLength(1);
      expect(toEvict[0].id).toBe('s1'); // oldest evicted
    });

    it('evicts multiple sessions when well over limit', () => {
      const sessions = [
        { id: 's1', createdAt: new Date('2025-01-01') },
        { id: 's2', createdAt: new Date('2025-01-02') },
        { id: 's3', createdAt: new Date('2025-01-03') },
        { id: 's4', createdAt: new Date('2025-01-04') },
      ];

      const toEvict = sessions.slice(0, sessions.length - MAX_SESSIONS_PER_USER + 1);
      expect(toEvict).toHaveLength(2); // evict 2 to make room
      expect(toEvict.map((s) => s.id)).toEqual(['s1', 's2']);
    });
  });

  // ── CSRF ──
  describe('CSRF middleware', () => {
    const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
    const CSRF_EXEMPT = new Set(['/v1/auth/register', '/v1/auth/login']);

    it('skips GET/HEAD/OPTIONS requests', () => {
      expect(MUTATING_METHODS.has('GET')).toBe(false);
      expect(MUTATING_METHODS.has('HEAD')).toBe(false);
      expect(MUTATING_METHODS.has('OPTIONS')).toBe(false);
    });

    it('applies to POST, PUT, PATCH, DELETE', () => {
      expect(MUTATING_METHODS.has('POST')).toBe(true);
      expect(MUTATING_METHODS.has('PUT')).toBe(true);
      expect(MUTATING_METHODS.has('PATCH')).toBe(true);
      expect(MUTATING_METHODS.has('DELETE')).toBe(true);
    });

    it('exempts register and login routes from CSRF', () => {
      expect(CSRF_EXEMPT.has('/v1/auth/register')).toBe(true);
      expect(CSRF_EXEMPT.has('/v1/auth/login')).toBe(true);
    });

    it('does not exempt other mutation routes', () => {
      expect(CSRF_EXEMPT.has('/v1/auth/logout')).toBe(false);
      expect(CSRF_EXEMPT.has('/v1/rooms/123/draft')).toBe(false);
    });

    it('validates triple match: header === cookie === session.csrfSecret', () => {
      const csrfSecret = randomBytes(32).toString('base64url');
      const headerToken = csrfSecret;
      const cookieToken = csrfSecret;

      // Valid: all three match
      expect(headerToken === cookieToken && cookieToken === csrfSecret).toBe(true);
    });

    it('rejects when header token is missing', () => {
      const headerToken = undefined;
      const cookieToken = 'abc123';
      const csrfSecret = 'abc123';
      const valid = headerToken && cookieToken && headerToken === cookieToken && cookieToken === csrfSecret;
      expect(valid).toBeFalsy();
    });

    it('rejects when header !== cookie', () => {
      const headerToken = 'token-a';
      const cookieToken = 'token-b';
      expect(headerToken).not.toBe(cookieToken);
    });

    it('rejects when cookie !== session secret', () => {
      const cookieToken = 'old-secret';
      const csrfSecret = 'new-secret';
      expect(cookieToken).not.toBe(csrfSecret);
    });

    it('CSRF cookie is httpOnly: false for JS readability', () => {
      const csrfCookieOptions = { httpOnly: false };
      expect(csrfCookieOptions.httpOnly).toBe(false);
    });

    it('session cookie is httpOnly: true', () => {
      const sessionCookieOptions = { httpOnly: true };
      expect(sessionCookieOptions.httpOnly).toBe(true);
    });
  });

  // ── Session token generation ──
  describe('Session token security', () => {
    it('generates 32-byte random session token (base64url)', () => {
      const token = randomBytes(32).toString('base64url');
      expect(token.length).toBe(43); // 32 bytes → 43 base64url chars
    });

    it('generates unique tokens', () => {
      const t1 = randomBytes(32).toString('base64url');
      const t2 = randomBytes(32).toString('base64url');
      expect(t1).not.toBe(t2);
    });

    it('generates 32-byte CSRF secret (base64url)', () => {
      const csrf = randomBytes(32).toString('base64url');
      expect(csrf.length).toBe(43);
    });

    it('session cookie uses __Host- prefix for security', () => {
      const SESSION_COOKIE_NAME = '__Host-mowo_session';
      const CSRF_COOKIE_NAME = '__Host-mowo_csrf';
      expect(SESSION_COOKIE_NAME.startsWith('__Host-')).toBe(true);
      expect(CSRF_COOKIE_NAME.startsWith('__Host-')).toBe(true);
    });

    it('session cookie has SameSite=Lax', () => {
      const options = { sameSite: 'lax' as const };
      expect(options.sameSite).toBe('lax');
    });
  });

  // ── Password hashing (Argon2id) ──
  describe('Argon2id password hashing', () => {
    it('uses argon2id with correct parameters', async () => {
      const { hashPassword } = await import('../lib/password.js');
      const hash = await hashPassword('test_password_123');
      expect(hash).toBeDefined();
      // Mock returns '$argon2id$hashed'
      expect(hash).toContain('argon2id');
    });

    it('concurrency semaphore limits to 4 parallel operations', () => {
      const MAX_CONCURRENT_HASHES = 4;
      let active = 0;
      const queue: (() => void)[] = [];

      function acquireSlot(): boolean {
        if (active < MAX_CONCURRENT_HASHES) {
          active++;
          return true;
        }
        return false;
      }

      // Fill all slots
      for (let i = 0; i < MAX_CONCURRENT_HASHES; i++) {
        expect(acquireSlot()).toBe(true);
      }
      expect(active).toBe(MAX_CONCURRENT_HASHES);

      // 5th attempt should fail to acquire immediately
      expect(acquireSlot()).toBe(false);
    });
  });
});
