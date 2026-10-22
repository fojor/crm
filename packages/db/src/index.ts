import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export * from './schema';
export { eq, and, or, desc, asc, sql, inArray } from 'drizzle-orm';
export { runMigrations } from './migrate';

let client: postgres.Sql | null = null;

export function getDb(connectionString?: string) {
  const url = connectionString || process.env.DATABASE_URL || 'postgresql://crm_user:crm_password@localhost:5432/crm_db';
  if (!client) {
    client = postgres(url, { max: 10 });
  }
  return drizzle(client, { schema });
}

export type DbClient = ReturnType<typeof getDb>;
