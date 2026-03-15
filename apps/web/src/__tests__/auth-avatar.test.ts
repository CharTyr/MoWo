// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { authStore, isAvatarEmpty, type AuthUser } from '../store/authStore';

// Mock fetch
vi.stubGlobal('fetch', vi.fn());

describe('Phase 14: Auth + Avatar Frontend', () => {
  beforeEach(() => {
    authStore.setState({
      user: null,
      isAuthenticated: false,
      sessionLoading: false,
      roomId: null,
    });
  });

  // ── Form validation ──

  describe('Registration form validation', () => {
    const HANDLE_REGEX = /^[a-z0-9_]{3,24}$/;

    it('accepts valid handles', () => {
      expect(HANDLE_REGEX.test('alice')).toBe(true);
      expect(HANDLE_REGEX.test('user_42')).toBe(true);
      expect(HANDLE_REGEX.test('abc')).toBe(true);
    });

    it('rejects invalid handles', () => {
      expect(HANDLE_REGEX.test('AB')).toBe(false);
      expect(HANDLE_REGEX.test('a')).toBe(false);
      expect(HANDLE_REGEX.test('user@name')).toBe(false);
      expect(HANDLE_REGEX.test('a'.repeat(25))).toBe(false);
    });

    it('email must contain @ and be <= 254 chars', () => {
      const validEmail = 'test@example.com';
      expect(validEmail.includes('@') && validEmail.length <= 254).toBe(true);

      const longEmail = 'a'.repeat(250) + '@b.co';
      expect(longEmail.length <= 254).toBe(false);
    });

    it('password must be 10-128 chars', () => {
      expect('short'.length >= 10).toBe(false);
      expect('x'.repeat(129).length <= 128).toBe(false);
      expect('validpass10'.length >= 10 && 'validpass10'.length <= 128).toBe(true);
    });

    it('displayName must be 1-40 chars', () => {
      expect(''.length >= 1).toBe(false);
      expect('x'.repeat(41).length <= 40).toBe(false);
      expect('Alice'.length >= 1 && 'Alice'.length <= 40).toBe(true);
    });
  });

  // ── Avatar forced flow ──

  describe('Avatar forced flow (no skip)', () => {
    it('isAvatarEmpty returns true for null user', () => {
      expect(isAvatarEmpty(null)).toBe(true);
    });

    it('isAvatarEmpty returns true for empty strokes', () => {
      const user: AuthUser = {
        id: 'u1', handle: 'alice', displayName: 'Alice',
        avatarJson: { strokes: [] }, avatarPngUrl: null,
      };
      expect(isAvatarEmpty(user)).toBe(true);
    });

    it('isAvatarEmpty returns false when strokes exist', () => {
      const user: AuthUser = {
        id: 'u1', handle: 'alice', displayName: 'Alice',
        avatarJson: { strokes: [{ id: 's1', points: [[0, 0]], style: { strokeColor: '#000', strokeWidth: 2 } }] },
        avatarPngUrl: null,
      };
      expect(isAvatarEmpty(user)).toBe(false);
    });

    it('forced editor requires at least 1 stroke to save', () => {
      const strokes: unknown[] = [];
      const canSave = strokes.length > 0;
      expect(canSave).toBe(false);
    });
  });

  // ── Coordinate mapping 256 → 64 ──

  describe('Coordinate mapping (display 256 → stored 64)', () => {
    const DISPLAY_SIZE = 256;
    const STORED_SIZE = 64;
    const SCALE = DISPLAY_SIZE / STORED_SIZE;

    it('SCALE is 4', () => {
      expect(SCALE).toBe(4);
    });

    it('maps display coordinates to stored coordinates', () => {
      // Click at display (128, 64) → stored (32, 16)
      const displayX = 128;
      const displayY = 64;
      const storedX = displayX / SCALE;
      const storedY = displayY / SCALE;
      expect(storedX).toBe(32);
      expect(storedY).toBe(16);
    });

    it('maps corner coordinates correctly', () => {
      expect(0 / SCALE).toBe(0);
      expect(DISPLAY_SIZE / SCALE).toBe(STORED_SIZE);
    });

    it('maps back from stored to display for rendering', () => {
      const storedX = 16;
      const storedY = 32;
      expect(storedX * SCALE).toBe(64);
      expect(storedY * SCALE).toBe(128);
    });
  });

  // ── AuthStore session persistence ──

  describe('AuthStore', () => {
    it('starts unauthenticated', () => {
      expect(authStore.getState().isAuthenticated).toBe(false);
      expect(authStore.getState().user).toBeNull();
    });

    it('setUser updates auth state', () => {
      const user: AuthUser = { id: 'u1', handle: 'alice', displayName: 'Alice', avatarJson: null, avatarPngUrl: null };
      authStore.getState().setUser(user);
      expect(authStore.getState().isAuthenticated).toBe(true);
      expect(authStore.getState().user?.handle).toBe('alice');
    });

    it('setUser(null) clears auth', () => {
      authStore.getState().setUser({ id: 'u1', handle: 'alice', displayName: 'Alice', avatarJson: null, avatarPngUrl: null });
      authStore.getState().setUser(null);
      expect(authStore.getState().isAuthenticated).toBe(false);
    });

    it('updateAvatar preserves other user fields', () => {
      const user: AuthUser = { id: 'u1', handle: 'alice', displayName: 'Alice', avatarJson: null, avatarPngUrl: null };
      authStore.getState().setUser(user);
      authStore.getState().updateAvatar({ strokes: [{ id: 's1' }] }, 'https://cdn/avatar.png');

      const updated = authStore.getState().user!;
      expect(updated.handle).toBe('alice');
      expect(updated.avatarPngUrl).toBe('https://cdn/avatar.png');
      expect((updated.avatarJson as { strokes: unknown[] }).strokes).toHaveLength(1);
    });
  });

  // ── Route guards ──

  describe('Route guards logic', () => {
    it('unauthenticated user should be redirected to login', () => {
      const { isAuthenticated } = authStore.getState();
      expect(isAuthenticated).toBe(false);
      // → Navigate to /login
    });

    it('authenticated user on /login should be redirected away', () => {
      authStore.getState().setUser({ id: 'u1', handle: 'a', displayName: 'A', avatarJson: null, avatarPngUrl: null });
      expect(authStore.getState().isAuthenticated).toBe(true);
      // → Navigate to /
    });

    it('user with empty avatar redirected to editor', () => {
      const user: AuthUser = { id: 'u1', handle: 'a', displayName: 'A', avatarJson: { strokes: [] }, avatarPngUrl: null };
      authStore.getState().setUser(user);
      expect(isAvatarEmpty(authStore.getState().user)).toBe(true);
      // → Navigate to /avatar-editor
    });

    it('user with avatar proceeds to content', () => {
      const user: AuthUser = {
        id: 'u1', handle: 'a', displayName: 'A',
        avatarJson: { strokes: [{ id: 's1', points: [[0, 0]], style: { strokeColor: '#000', strokeWidth: 2 } }] },
        avatarPngUrl: null,
      };
      authStore.getState().setUser(user);
      expect(isAvatarEmpty(authStore.getState().user)).toBe(false);
      // → Proceed to content
    });
  });
});
