import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { requireAuth } from '../auth/middleware.js';
import { avatarV1Schema, QUOTAS } from '@mowo/common';
import { generateWiggleFrames } from '../lib/wiggle.js';

export async function avatarRoutes(app: FastifyInstance) {
  // ── PUT /v1/users/me/avatar ──
  app.put('/v1/users/me/avatar', async (req, reply) => {
    if (!requireAuth(req, reply)) return;

    // Payload size check (pre-wiggle)
    const rawBody = JSON.stringify(req.body);
    if (Buffer.byteLength(rawBody, 'utf8') > QUOTAS.MAX_AVATAR_PAYLOAD_BYTES) {
      return reply.status(413).send({ error: `Avatar payload exceeds ${QUOTAS.MAX_AVATAR_PAYLOAD_BYTES} bytes` });
    }

    const parsed = avatarV1Schema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message ?? 'Invalid avatar' });
    }

    const avatar = parsed.data;

    // Enforce frame size
    if (avatar.frameSize.width !== 64 || avatar.frameSize.height !== 64) {
      return reply.status(400).send({ error: 'Avatar frame must be 64×64' });
    }

    // Generate wiggle frames for each stroke (server-side, persisted)
    const wiggleFrames: Record<string, number[][][]> = {};
    for (const stroke of avatar.strokes) {
      wiggleFrames[stroke.id] = generateWiggleFrames(stroke.points);
    }

    const avatarJson = {
      ...avatar,
      wiggleFrames,
    };

    await db.update(schema.users)
      .set({
        avatarJson: avatarJson as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, req.session!.userId));

    return reply.send({ avatar: avatarJson });
  });

  // ── GET /v1/users/:userId/avatar ──
  app.get('/v1/users/:userId/avatar', async (req, reply) => {
    const { userId } = req.params as { userId: string };

    const [user] = await db.select({
      avatarJson: schema.users.avatarJson,
    })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return reply.send({ avatar: user.avatarJson });
  });

  // ── GET /v1/users/me ──
  app.get('/v1/users/me', async (req, reply) => {
    if (!requireAuth(req, reply)) return;

    const [user] = await db.select({
      id: schema.users.id,
      handle: schema.users.handle,
      displayName: schema.users.displayName,
      avatarJson: schema.users.avatarJson,
      avatarPngUrl: schema.users.avatarPngUrl,
    })
      .from(schema.users)
      .where(eq(schema.users.id, req.session!.userId))
      .limit(1);

    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return reply.send({ user });
  });
}
