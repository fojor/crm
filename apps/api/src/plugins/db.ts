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
    await db.execute(sql`ALTER TABLE sellers ADD COLUMN IF NOT EXISTS sender_city text;`);
    await db.execute(sql`ALTER TABLE sellers ADD COLUMN IF NOT EXISTS sender_warehouse text;`);
    await db.execute(sql`ALTER TABLE sellers ADD COLUMN IF NOT EXISTS sender_warehouse_ref text;`);
    await db.execute(sql`DO $$ BEGIN
      CREATE TYPE feedback_type AS ENUM ('PRO_WAITLIST', 'FEATURE_REQUEST', 'GENERAL_FEEDBACK');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;`);
    await db.execute(sql`CREATE TABLE IF NOT EXISTS feedback (
      id text PRIMARY KEY,
      type feedback_type NOT NULL,
      contact text NOT NULL,
      shop_url text,
      message text,
      ip_address text,
      created_at timestamp DEFAULT now() NOT NULL
    );`);
  } catch (err) {
    fastify.log.warn(`Could not run schema auto-migration: ${(err as Error).message}`);
  }
  fastify.decorate('db', db);
};

export default fp(dbPlugin, {
  name: 'db-plugin',
});
