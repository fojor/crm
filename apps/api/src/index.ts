import { buildServer } from './server';
import { env } from './config/env';

async function main() {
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
