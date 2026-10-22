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

  let orderWorker: Worker<CreateTtnJobData> | null = null;
  let metaWorker: Worker<MetaWebhookPayload> | null = null;

  if (env.NODE_ENV !== 'test') {
    orderWorker = createOrderWorker(fastify.db, npService, metaService);
    metaWorker = createMetaWorker(fastify.db);
  }

  fastify.decorate('orderQueue', orderQueue);
  fastify.decorate('metaQueue', metaQueue);

  fastify.addHook('onClose', async () => {
    const promises: Promise<void>[] = [];
    if (orderWorker) promises.push(orderWorker.close());
    if (metaWorker) promises.push(metaWorker.close());
    if (env.NODE_ENV !== 'test') {
      promises.push(orderQueue.close());
      promises.push(metaQueue.close());
    }
    await Promise.all(promises);
  });
};

export default fp(queuesPlugin, {
  name: 'queues-plugin',
  dependencies: ['db-plugin', 'redis-plugin'],
});
