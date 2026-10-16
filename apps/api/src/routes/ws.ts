import { FastifyPluginAsync } from 'fastify';
import { verifyJwt } from '../utils/jwt';
import { registerSellerSocket } from '../services/events';

export const wsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/ws', { websocket: true }, (socket, req) => {
    const query = req.query as { token?: string };
    const token =
      query.token || (req.headers.authorization ? req.headers.authorization.replace(/^Bearer\s+/i, '') : '');

    if (!token) {
      socket.close(4001, 'Unauthorized');
      return;
    }

    const authSeller = verifyJwt(token);
    if (!authSeller) {
      socket.close(4001, 'Invalid token');
      return;
    }

    registerSellerSocket(authSeller.sellerId, socket as any);

    // Initial greeting / handshake
    socket.send(JSON.stringify({ type: 'CONNECTED', sellerId: authSeller.sellerId }));

    socket.on('message', (raw: any) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'PING') {
          socket.send(JSON.stringify({ type: 'PONG' }));
        }
      } catch {
        // ignore
      }
    });
  });
};
