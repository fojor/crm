import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

async function runMigrations() {
  const connectionString =
    process.env.DATABASE_URL || 'postgresql://crm_user:crm_password@localhost:5432/crm_db';

  console.log('Connecting to database for migrations...');
  const sql = postgres(connectionString, { max: 1 });
  const db = drizzle(sql);

  const migrationsFolder = path.resolve(__dirname, '../drizzle');
  console.log(`Applying migrations from: ${migrationsFolder}`);

  try {
    await migrate(db, { migrationsFolder });
    console.log('✓ All migrations applied successfully!');
  } catch (err) {
    console.error('✗ Migration failed:', err);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

runMigrations();
