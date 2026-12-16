import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import sensible from '@fastify/sensible';
import websocket from '@fastify/websocket';
import dbPlugin from './plugins/db';
import redisPlugin from './plugins/redis';
import queuesPlugin from './plugins/queues';
import { healthRoutes } from './routes/health';
import { deliveryRoutes } from './routes/delivery';
import { webhookRoutes } from './routes/webhooks';
import { checkoutRoutes } from './routes/checkout';
import { conversationRoutes } from './routes/conversations';
import { orderRoutes } from './routes/orders';
import { sellerRoutes } from './routes/seller';
import { authRoutes } from './routes/auth';
import { wsRoutes } from './routes/ws';
import { feedbackRoutes } from './routes/feedback';
import { feedbackSearchRoutes } from './routes/feedback-search';
import { env } from './config/env';

export async function buildServer() {
  const server = Fastify({
    logger: {
      level: env.NODE_ENV === 'development' ? 'info' : 'warn',
      transport:
        env.NODE_ENV === 'development'
          ? {
              target: 'pino-pretty',
              options: {
                translateTime: 'HH:MM:ss Z',
                ignore: 'pid,hostname',
              },
            }
          : undefined,
    },
    trustProxy: true,
  });

  // Raw body parser for webhook cryptographic verification (Monobank X-Sign & Meta HMAC)
  server.addContentTypeParser(
    'application/json',
    { parseAs: 'buffer' },
    (req, body, done) => {
      try {
        (req as any).rawBody = body;
        const str = body.toString('utf8');
        const json = str.length ? JSON.parse(str) : {};
        done(null, json);
      } catch (err) {
        done(err as Error, undefined);
      }
    }
  );

  // Core security & utility plugins
  await server.register(helmet, {
    contentSecurityPolicy: false, // will be fine-tuned per route
  });

  await server.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      const allowed = env.CORS_ORIGINS.split(',').map((o) => o.trim());
      if (
        allowed.includes(origin) ||
        origin.endsWith('.indirect.biz') ||
        origin.endsWith('.pages.dev') ||
        origin.includes('localhost') ||
        origin.includes('127.0.0.1')
      ) {
        return cb(null, true);
      }
      return cb(null, false);
    },
    credentials: true,
  });

  await server.register(sensible);
  await server.register(websocket);

  // Persistence & caching plugins
  await server.register(dbPlugin);
  await server.register(redisPlugin);
  await server.register(queuesPlugin);

  // Routes
  await server.register(healthRoutes, { prefix: '/api' });
  await server.register(deliveryRoutes, { prefix: '/api/delivery' });
  await server.register(webhookRoutes, { prefix: '/api/webhooks' });
  await server.register(checkoutRoutes, { prefix: '/api/checkout' });
  await server.register(conversationRoutes, { prefix: '/api/conversations' });
  await server.register(orderRoutes, { prefix: '/api/orders' });
  await server.register(sellerRoutes, { prefix: '/api/seller' });
  await server.register(authRoutes, { prefix: '/api/auth' });
  await server.register(wsRoutes, { prefix: '/api' });
  await server.register(feedbackRoutes, { prefix: '/api/feedback' });
  await server.register(feedbackSearchRoutes, { prefix: '/api/feedback' });

  return server;
}
