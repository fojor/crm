import { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import { feedback } from '@crm/db';
import { createFeedbackSchema } from '@crm/validation';
import { sendFeedbackNotification } from '../services/email';

export const feedbackRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * POST /api/feedback
   * Отримання заявки у лист очікування PRO або пропозиції/зворотного зв'язку
   */
  fastify.post('/', async (request, reply) => {
    // 1. Простий rate limiting на базі Redis (захист від спам-ботів)
    const clientIp = request.ip || '127.0.0.1';
    if (fastify.redis) {
      const rateLimitKey = `rate:feedback:${clientIp}`;
      try {
        const count = await fastify.redis.incr(rateLimitKey);
        if (count === 1) {
          await fastify.redis.expire(rateLimitKey, 600); // 10 хвилин
        }
        if (count > 5) {
          return reply.status(429).send({
            error: 'Too Many Requests',
            message: 'Занадто багато запитів. Будь ласка, зачекайте кілька хвилин перед наступною спробою.',
          });
        }
      } catch (err) {
        fastify.log.warn({ err }, 'Redis rate limit check failed, continuing');
      }
    }

    // 2. Валідація тіла запиту
    const parseResult = createFeedbackSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message || 'Некоректні дані форми');
    }

    const { type, contact, shopUrl, message } = parseResult.data;
    const id = `fb_${crypto.randomUUID().replace(/-/g, '').substring(0, 12)}`;
    const now = new Date();

    // 3. Збереження в базі даних (якщо БД доступна)
    try {
      if (fastify.db) {
        await fastify.db.insert(feedback).values({
          id,
          type,
          contact,
          shopUrl: shopUrl || null,
          message: message || null,
          ipAddress: clientIp,
          createdAt: now,
        });
      }
    } catch (dbErr) {
      fastify.log.error({ err: dbErr }, 'Failed to persist feedback record to database');
    }

    // 4. Відправка сповіщення власнику на пошту / в Telegram (fail-safe)
    sendFeedbackNotification({
      id,
      type,
      contact,
      shopUrl,
      message,
      ipAddress: clientIp,
      createdAt: now,
    }).catch((notifErr) => {
      fastify.log.error({ err: notifErr }, 'Failed to process feedback notification');
    });

    return reply.status(201).send({
      success: true,
      id,
      message:
        type === 'PRO_WAITLIST'
          ? 'Дякуємо! Вас додано до списку очікування PRO-тарифу зі збереженням знижки 50%.'
          : 'Дякуємо за ваш відгук! Ми уважно розглянемо вашу пропозицію.',
    });
  });
};
