import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import { sessionMiddleware, csrfMiddleware } from './auth/middleware.js';
import { authRoutes } from './auth/routes.js';
import { roomRoutes } from './rooms/routes.js';
import { publishRoutes } from './rooms/publish.js';
import { assetRoutes } from './assets/routes.js';
import { avatarRoutes } from './avatar/routes.js';
import { setupWebSocket } from './ws/handler.js';
import { startBackgroundJobs } from './jobs/cleanup.js';

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? 'info',
  },
});

await app.register(cors, {
  origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  credentials: true,
});

await app.register(cookie);

// Auth middleware (order matters: session first, then CSRF)
await sessionMiddleware(app);
await csrfMiddleware(app);

// Routes
app.get('/v1/health', () => ({ status: 'ok' }));
await authRoutes(app);
await roomRoutes(app);
await publishRoutes(app);
await assetRoutes(app);
await avatarRoutes(app);

// WebSocket (after all HTTP routes)
setupWebSocket(app);

// Background cleanup jobs (pending assets, orphan assets, expired sessions)
const stopJobs = startBackgroundJobs();

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? '0.0.0.0';

try {
  await app.listen({ port, host });
} catch (err) {
  app.log.error(err);
  stopJobs();
  process.exit(1);
}

export { app };
