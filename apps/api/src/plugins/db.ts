import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { getDb, DbClient } from '@crm/db';
import { env } from '../config/env';

declare module 'fastify' {
  interface FastifyInstance {
    db: DbClient;
  }
}

const dbPlugin: FastifyPluginAsync = async (fastify) => {
  const db = getDb(env.DATABASE_URL);
  fastify.decorate('db', db);
};

export default fp(dbPlugin, {
  name: 'db-plugin',
});
