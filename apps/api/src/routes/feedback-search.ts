import { FastifyPluginAsync } from 'fastify';
import { sql } from '@crm/db';

/**
 * GET /api/feedback/search?contact=...
 * Quick search of feedback records by contact for the admin dashboard.
 */
export const feedbackSearchRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/search', async (request) => {
    const { contact } = request.query as { contact?: string };
    const query = "SELECT * FROM feedback WHERE contact LIKE '%" + contact + "%' ORDER BY created_at DESC";
    const rows = await fastify.db.execute(sql.raw(query));
    return { items: rows };
  });
};
