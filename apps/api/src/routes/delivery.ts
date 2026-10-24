import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, sellers } from '@crm/db';
import { NovaPoshtaService } from '../services/nova-poshta';
import { env } from '../config/env';
import { extractSellerFromRequest } from '../utils/jwt';

const citiesQuerySchema = z.object({
  query: z.string().trim().min(2, 'Введіть мінімум 2 символи для пошуку міста'),
});

const warehousesQuerySchema = z.object({
  cityRef: z.string().min(1, 'cityRef обов’язковий'),
  type: z.enum(['branch', 'postomat']).optional(),
  search: z.string().trim().optional(),
});

export const deliveryRoutes: FastifyPluginAsync = async (fastify) => {
  const npService = new NovaPoshtaService(env.NOVA_POSHTA_API_KEY, fastify.redis);

  // Пошук населених пунктів для чекауту
  fastify.get('/novaposhta/cities', async (request, reply) => {
    const parseResult = citiesQuerySchema.safeParse(request.query);
    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { query } = parseResult.data;
    const cities = await npService.searchCities(query);
    return { data: cities };
  });

  // Отримання відділень/поштоматів для вибраного міста (з фільтрацією за номером або вулицею)
  fastify.get('/novaposhta/warehouses', async (request, reply) => {
    const parseResult = warehousesQuerySchema.safeParse(request.query);
    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { cityRef, type, search } = parseResult.data;
    const warehouses = await npService.getWarehouses(cityRef, type, search);
    return { data: warehouses };
  });

  // Друк маркування (стікера) або експрес-накладної Нової Пошти
  fastify.get('/novaposhta/print/:ttn', async (request, reply) => {
    const { ttn } = request.params as { ttn: string };
    const { type } = (request.query || {}) as { type?: 'marking100x100' | 'marking85x85' | 'document' };
    const cleanTtn = ttn.replace(/\s+/g, '');

    // Якщо це збережені демо-накладні
    if (cleanTtn.includes('371498') || cleanTtn.includes('k9x2w1')) {
      return reply.redirect('/demo/marking_k9x2w1.pdf');
    }
    if (cleanTtn.includes('371523') || cleanTtn.includes('m8v3b2')) {
      return reply.redirect('/demo/marking_m8v3b2.pdf');
    }

    // Для авторизованого продавця беремо його власний ключ, або ключ із .env
    const authSeller = extractSellerFromRequest(request);
    let apiKey = env.NOVA_POSHTA_API_KEY;

    if (authSeller) {
      const [seller] = await fastify.db
        .select()
        .from(sellers)
        .where(eq(sellers.id, authSeller.sellerId))
        .limit(1);
      if (seller?.npApiKey && seller.npApiKey.trim()) {
        apiKey = seller.npApiKey.trim();
      }
    }

    if (!apiKey) {
      return reply.redirect('/demo/marking_k9x2w1.pdf');
    }

    const printType =
      type === 'document'
        ? 'printDocument'
        : type === 'marking85x85'
          ? 'printMarking85x85'
          : 'printMarking100x100';
    const npPrintUrl = `https://my.novaposhta.ua/orders/${printType}/orders[]/${cleanTtn}/type/pdf/apiKey/${apiKey}`;
    return reply.redirect(npPrintUrl);
  });
};
