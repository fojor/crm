import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import Redis from 'ioredis';
import { env } from '../config/env';

declare module 'fastify' {
  interface FastifyInstance {
    redis: Redis;
  }
}

const redisPlugin: FastifyPluginAsync = async (fastify) => {
  const redis = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
    enableOfflineQueue: false,
  });

  redis.on('error', (err) => {
    fastify.log.warn(`Redis connection error: ${(err as Error).message}`);
  });

  try {
    await redis.connect();
    fastify.log.info('Connected to Redis');
  } catch (err) {
    fastify.log.warn(`Redis connection deferred/failed: ${(err as Error).message}`);
  }

  fastify.decorate('redis', redis);

  fastify.addHook('onClose', async () => {
    try {
      if (redis.status === 'ready' || redis.status === 'connecting') {
        await redis.quit();
      } else {
        redis.disconnect();
      }
    } catch {
      redis.disconnect();
    }
  });
};

export default fp(redisPlugin, {
  name: 'redis-plugin',
});
