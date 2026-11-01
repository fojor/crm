import { FastifyPluginAsync } from 'fastify';
import { sellers, conversations, messages } from '@crm/db';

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

  // Availability probe for the Autopilot settings and chat-history surfaces — ok/fail only, no Shop data
  fastify.get('/health/autopilot', async (_request, reply) => {
    try {
      await fastify.db.select({ id: sellers.id }).from(sellers).limit(1);
      await fastify.db.select({ id: conversations.id }).from(conversations).limit(1);
      await fastify.db.select({ id: messages.id }).from(messages).limit(1);
      return { status: 'ok' };
    } catch {
      return reply.status(503).send({ status: 'fail' });
    }
  });
};
