import { buildServer } from './server';
import { env } from './config/env';
import { runMigrations } from '@crm/db';

async function main() {
  try {
    await runMigrations(env.DATABASE_URL);
  } catch (err) {
    console.warn('Database auto-migration warning (skipped or already up-to-date):', err);
  }

  const server = await buildServer();

  try {
    const address = await server.listen({
      port: env.PORT,
      host: env.HOST,
    });
    server.log.info(`API Server running at ${address}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

main();
