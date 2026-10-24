import { Queue } from 'bullmq';
import { env } from '../config/env';

export interface CreateTtnJobData {
  orderId: string;
}

const REDIS_CONNECTION = {
  url: env.REDIS_URL,
};

// Черга замовлень для фонової обробки після оплати
export const orderQueue = new Queue<CreateTtnJobData>('order-processing', {
  connection: REDIS_CONNECTION,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 2000, // 2s, 4s, 8s, 16s, 32s
    },
    removeOnComplete: {
      count: 1000,
    },
    removeOnFail: {
      count: 5000,
    },
  },
});

orderQueue.on('error', (err) => {
  if (err?.message?.includes('Connection is closed')) return;
  console.warn('[BullMQ:orderQueue] Redis error:', err.message);
});
