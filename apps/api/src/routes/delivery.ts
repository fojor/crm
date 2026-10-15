import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { NovaPoshtaService } from '../services/nova-poshta';
import { env } from '../config/env';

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
};
