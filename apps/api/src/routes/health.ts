import { FastifyPluginAsync } from 'fastify';

export const healthRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/health', async () => {
    let dbStatus = 'disconnected';
    let redisStatus = 'disconnected';

    try {
      if (fastify.db) {
        dbStatus = 'connected';
      }
    } catch {
      dbStatus = 'error';
    }

    try {
      if (fastify.redis && fastify.redis.status === 'ready') {
        redisStatus = 'connected';
      }
    } catch {
      redisStatus = 'error';
    }

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        database: dbStatus,
        redis: redisStatus,
      },
      uptime: process.uptime(),
    };
  });
};
