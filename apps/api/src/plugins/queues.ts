import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { Queue, Worker } from 'bullmq';
import { orderQueue, CreateTtnJobData } from '../queues/order-queue';
import { createOrderWorker } from '../queues/order-worker';
import { NovaPoshtaService } from '../services/nova-poshta';
import { env } from '../config/env';

declare module 'fastify' {
  interface FastifyInstance {
    orderQueue: Queue<CreateTtnJobData>;
  }
}

const queuesPlugin: FastifyPluginAsync = async (fastify) => {
  const npService = new NovaPoshtaService(env.NOVA_POSHTA_API_KEY, fastify.redis);
  const worker: Worker<CreateTtnJobData> = createOrderWorker(fastify.db, npService);

  fastify.decorate('orderQueue', orderQueue);

  fastify.addHook('onClose', async () => {
    await worker.close();
    await orderQueue.close();
  });
};

export default fp(queuesPlugin, {
  name: 'queues-plugin',
  dependencies: ['db-plugin', 'redis-plugin'],
});
