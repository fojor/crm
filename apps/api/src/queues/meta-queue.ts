import { Queue } from 'bullmq';
import { env } from '../config/env';
import { MetaWebhookPayload } from '../services/meta';

const REDIS_CONNECTION = {
  url: env.REDIS_URL,
};

// Черга для асинхронної обробки вхідних вебхуків Meta Direct
export const metaQueue = new Queue<MetaWebhookPayload>('meta-incoming', {
  connection: REDIS_CONNECTION,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: {
      count: 1000,
    },
    removeOnFail: {
      count: 5000,
    },
  },
});

metaQueue.on('error', (err) => {
  if (err?.message?.includes('Connection is closed')) return;
  console.warn('[BullMQ:metaQueue] Redis error:', err.message);
});
