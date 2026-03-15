import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// ── Users ──
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  handle: text('handle').notNull(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  passwordHash: text('password_hash').notNull(),
  avatarJson: jsonb('avatar_json').$type<Record<string, unknown>>().default({
    strokes: [],
    frameSize: { width: 64, height: 64 },
  }),
  avatarPngUrl: text('avatar_png_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex('users_handle_idx').on(t.handle),
  uniqueIndex('users_email_idx').on(t.email),
]);

// ── User Sessions ──
export const userSessions = pgTable('user_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  csrfSecret: text('csrf_secret').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  renewedAt: timestamp('renewed_at', { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('sessions_user_id_idx').on(t.userId),
  uniqueIndex('sessions_token_hash_idx').on(t.tokenHash),
]);

// ── Rooms ──
export const rooms = pgTable('rooms', {
  id: text('id').primaryKey(),
  ownerUserId: text('owner_user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull().default('My Room'),
  description: text('description').default(''),
  backgroundColor: text('background_color').default('#FFF8F0'),
  isPublic: boolean('is_public').default(true).notNull(),
  guestInteractionsEnabled: boolean('guest_interactions_enabled').default(true).notNull(),
  draftSnapshotJson: jsonb('draft_snapshot_json').$type<Record<string, unknown>>(),
  draftRevision: integer('draft_revision').default(0).notNull(),
  publishedVersionNo: integer('published_version_no').default(0).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex('rooms_owner_user_id_idx').on(t.ownerUserId),
]);

// ── Room Versions (immutable published snapshots) ──
export const roomVersions = pgTable('room_versions', {
  id: text('id').primaryKey(),
  roomId: text('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  versionNo: integer('version_no').notNull(),
  snapshotJson: jsonb('snapshot_json').$type<Record<string, unknown>>().notNull(),
  thumbnailUrl: text('thumbnail_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex('room_versions_room_version_idx').on(t.roomId, t.versionNo),
  index('room_versions_room_id_idx').on(t.roomId),
]);

// ── Assets ──
export const assets = pgTable('assets', {
  id: text('id').primaryKey(),
  roomId: text('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  uploadedByUserId: text('uploaded_by_user_id').notNull().references(() => users.id),
  filename: text('filename').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes'),
  status: text('status').notNull().default('pending'), // pending | ready
  s3Key: text('s3_key').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  readyAt: timestamp('ready_at', { withTimezone: true }),
}, (t) => [
  index('assets_room_id_idx').on(t.roomId),
  index('assets_status_idx').on(t.status),
]);

// ── Room-Asset Links ──
export const roomAssetLinks = pgTable('room_asset_links', {
  id: text('id').primaryKey(),
  roomId: text('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  assetId: text('asset_id').notNull().references(() => assets.id, { onDelete: 'cascade' }),
  versionNo: integer('version_no'),
}, (t) => [
  index('room_asset_links_room_id_idx').on(t.roomId),
]);

// ── Room Portals (materialized from published snapshots) ──
export const roomPortals = pgTable('room_portals', {
  id: text('id').primaryKey(),
  sourceRoomId: text('source_room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  targetRoomId: text('target_room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  portalId: text('portal_id').notNull(),
  versionNo: integer('version_no').notNull(),
}, (t) => [
  index('room_portals_source_idx').on(t.sourceRoomId),
  index('room_portals_target_idx').on(t.targetRoomId),
]);
