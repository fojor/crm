import * as net from 'net';

/**
 * One quick TCP connect to Postgres plus a Redis PING, each with a short timeout.
 * Integration suites use `describe.skipIf(!reachable)` so a missing DB is reported as skipped.
 */
const TIMEOUT_MS = 1500;

function probe(url: string, defaultPort: number, greeting?: string): Promise<boolean> {
  return new Promise((resolve) => {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return resolve(false);
    }
    const socket = net.connect({ host: parsed.hostname, port: Number(parsed.port) || defaultPort });
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(TIMEOUT_MS, () => done(false));
    socket.on('error', () => done(false));
    if (greeting) {
      // Any reply (+PONG, or -NOAUTH when a password is required) proves Redis is answering.
      socket.on('connect', () => socket.write(greeting));
      socket.on('data', () => done(true));
    } else {
      socket.on('connect', () => done(true));
    }
  });
}

export const reachable: Promise<boolean> = Promise.all([
  probe(process.env.DATABASE_URL ?? 'postgresql://crm_user:crm_password@localhost:5432/crm_db', 5432),
  probe(process.env.REDIS_URL ?? 'redis://localhost:6379', 6379, 'PING\r\n'),
]).then(([pg, redis]) => pg && redis);
