import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { Queue, Worker } from 'bullmq';
import { orderQueue, CreateTtnJobData } from '../queues/order-queue';
import { createOrderWorker } from '../queues/order-worker';
import { metaQueue } from '../queues/meta-queue';
import { createMetaWorker } from '../queues/meta-worker';
import { NovaPoshtaService } from '../services/nova-poshta';
import { MetaService, MetaWebhookPayload } from '../services/meta';
import { env } from '../config/env';

declare module 'fastify' {
  interface FastifyInstance {
    orderQueue: Queue<CreateTtnJobData>;
    metaQueue: Queue<MetaWebhookPayload>;
  }
}

const queuesPlugin: FastifyPluginAsync = async (fastify) => {
  const npService = new NovaPoshtaService(env.NOVA_POSHTA_API_KEY, fastify.redis);
  const metaService = new MetaService(env.META_APP_SECRET);

  const orderWorker: Worker<CreateTtnJobData> = createOrderWorker(fastify.db, npService, metaService);
  const metaWorker: Worker<MetaWebhookPayload> = createMetaWorker(fastify.db);

  fastify.decorate('orderQueue', orderQueue);
  fastify.decorate('metaQueue', metaQueue);

  fastify.addHook('onClose', async () => {
    await Promise.all([
      orderWorker.close(),
      metaWorker.close(),
      orderQueue.close(),
      metaQueue.close(),
    ]);
  });
};

export default fp(queuesPlugin, {
  name: 'queues-plugin',
  dependencies: ['db-plugin', 'redis-plugin'],
});
