import { lt, and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { deleteObject } from '../lib/s3.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * ONE_DAY_MS;
const ONE_HOUR_MS = 60 * 60 * 1000;

/**
 * 16.1 Delete pending assets older than 24h.
 * Runs daily.
 */
export async function cleanupPendingAssets(): Promise<number> {
  const cutoff = new Date(Date.now() - ONE_DAY_MS);

  const stale = await db.select({ id: schema.assets.id, s3Key: schema.assets.s3Key })
    .from(schema.assets)
    .where(and(
      eq(schema.assets.status, 'pending'),
      lt(schema.assets.createdAt, cutoff),
    ));

  for (const asset of stale) {
    await deleteObject(asset.s3Key).catch(() => {});
    await db.delete(schema.assets).where(eq(schema.assets.id, asset.id));
  }

  return stale.length;
}

/**
 * 16.2 Delete orphan ready assets not referenced by any room_asset_links for 7+ days.
 * Runs daily.
 */
export async function cleanupOrphanAssets(): Promise<number> {
  const cutoff = new Date(Date.now() - SEVEN_DAYS_MS);

  // Find ready assets with no room_asset_links reference
  // Exclude thumbnails (thumb-*.png) as they are referenced by room_versions, not room_asset_links
  const orphans = await db.execute(sql`
    SELECT a.id, a.s3_key
    FROM assets a
    LEFT JOIN room_asset_links ral ON ral.asset_id = a.id
    WHERE a.status = 'ready'
      AND a.ready_at < ${cutoff}
      AND ral.id IS NULL
      AND a.filename NOT LIKE 'thumb-%'
  `) as { id: string; s3_key: string }[];

  for (const asset of orphans) {
    await deleteObject(asset.s3_key).catch(() => {});
    await db.delete(schema.assets).where(eq(schema.assets.id, asset.id));
  }

  return orphans.length;
}

/**
 * 16.3 Delete expired/revoked sessions older than 24h.
 * Runs hourly.
 */
export async function cleanupExpiredSessions(): Promise<number> {
  const cutoff = new Date(Date.now() - ONE_DAY_MS);

  const result = await db.delete(schema.userSessions)
    .where(sql`
      (${schema.userSessions.expiresAt} < ${new Date()} AND ${schema.userSessions.expiresAt} < ${cutoff})
      OR (${schema.userSessions.revokedAt} IS NOT NULL AND ${schema.userSessions.revokedAt} < ${cutoff})
    `)
    .returning({ id: schema.userSessions.id });

  return result.length;
}

/**
 * Start background job scheduler.
 * Returns cleanup function.
 */
export function startBackgroundJobs(): () => void {
  const dailyInterval = setInterval(async () => {
    await cleanupPendingAssets().catch(console.error);
    await cleanupOrphanAssets().catch(console.error);
  }, ONE_DAY_MS);

  const hourlyInterval = setInterval(async () => {
    await cleanupExpiredSessions().catch(console.error);
  }, ONE_HOUR_MS);

  // Run once on startup (after 10s delay to let DB stabilize)
  const startupTimer = setTimeout(async () => {
    await cleanupPendingAssets().catch(console.error);
    await cleanupOrphanAssets().catch(console.error);
    await cleanupExpiredSessions().catch(console.error);
  }, 10_000);

  return () => {
    clearInterval(dailyInterval);
    clearInterval(hourlyInterval);
    clearTimeout(startupTimer);
  };
}
