import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { getDb, DbClient, sql } from '@crm/db';
import { env } from '../config/env';

declare module 'fastify' {
  interface FastifyInstance {
    db: DbClient;
  }
}

const dbPlugin: FastifyPluginAsync = async (fastify) => {
  const db = getDb(env.DATABASE_URL);
  try {
    await db.execute(sql`ALTER TABLE conversations ADD COLUMN IF NOT EXISTS customer_avatar text;`);
    await db.execute(sql`ALTER TABLE conversations ADD COLUMN IF NOT EXISTS unread_count integer DEFAULT 0 NOT NULL;`);
    await db.execute(sql`ALTER TABLE messages ADD COLUMN IF NOT EXISTS reaction text;`);
  } catch (err) {
    fastify.log.warn(`Could not run schema auto-migration: ${(err as Error).message}`);
  }
  fastify.decorate('db', db);
};

export default fp(dbPlugin, {
  name: 'db-plugin',
});
