import { describe, it, expect, vi, beforeEach } from 'vitest';
import { processOrderJob } from '../../src/queues/order-worker';

vi.mock('../../src/services/events', () => ({
  broadcastSellerEvent: vi.fn().mockResolvedValue(undefined),
}));

describe('Order Worker Processing Unit Tests', () => {
  const mockDb = {
    select: vi.fn(),
    update: vi.fn(),
    insert: vi.fn(),
  };

  const mockNpService = {
    getSenderProfile: vi.fn(),
    createWaybill: vi.fn(),
  };

  const mockMetaService = {
    sendDirectMessage: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('skips TTN generation if order already has TTN (idempotency)', async () => {
    const existingOrder = {
      id: 'ord_1',
      sellerId: 'sell_1',
      ttnNumber: '20451234567890',
      metadata: { autoCreateTtn: true },
    };

    mockDb.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([existingOrder]),
        }),
      }),
    });

    const result = await processOrderJob(
      { orderId: 'ord_1' },
      { db: mockDb as any, npService: mockNpService as any, metaService: mockMetaService as any }
    );

    expect(result).toEqual({
      ttnNumber: '20451234567890',
      status: 'already_generated',
    });
    expect(mockNpService.createWaybill).not.toHaveBeenCalled();
    expect(mockMetaService.sendDirectMessage).not.toHaveBeenCalled();
  });

  it('sends simple payment confirmation without TTN when autoCreateTtn is false', async () => {
    const orderWithoutTtn = {
      id: 'ord_2',
      sellerId: 'sell_1',
      igRecipientId: 'ig_buyer_1',
      conversationId: 'conv_1',
      amount: 150000,
      description: 'Футболка',
      ttnNumber: null,
      metadata: { autoCreateTtn: false },
    };

    const seller = {
      id: 'sell_1',
      npApiKey: 'np_valid_key',
      igAccessToken: 'ig_token_1',
    };

    let selectCallCount = 0;
    mockDb.select.mockImplementation(() => ({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockImplementation(() => {
            selectCallCount++;
            if (selectCallCount === 1) return Promise.resolve([orderWithoutTtn]);
            if (selectCallCount === 2) return Promise.resolve([seller]);
            return Promise.resolve([]); // existingMsg check
          }),
        }),
      }),
    }));

    mockDb.insert.mockReturnValue({
      values: vi.fn().mockResolvedValue({}),
    });
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue({}),
      }),
    });

    mockMetaService.sendDirectMessage.mockResolvedValue({ messageId: 'mid_meta_1' });

    const result = await processOrderJob(
      { orderId: 'ord_2' },
      { db: mockDb as any, npService: mockNpService as any, metaService: mockMetaService as any }
    );

    expect(result).toEqual({
      ttnNumber: null,
      status: 'payment_confirmed_no_ttn',
    });
    expect(mockNpService.createWaybill).not.toHaveBeenCalled();

    // Перевірка тексту повідомлення: тільки про оплату, без згадки Нової Пошти / ТТН
    expect(mockMetaService.sendDirectMessage).toHaveBeenCalledWith(
      'ig_token_1',
      'ig_buyer_1',
      '🎉 Оплату отримано!'
    );
  });

  it('creates TTN and sends notification with TTN number when autoCreateTtn is true', async () => {
    const orderWithTtn = {
      id: 'ord_3',
      sellerId: 'sell_1',
      igRecipientId: 'ig_buyer_2',
      conversationId: 'conv_2',
      amount: 180000,
      description: 'Куртка',
      deliveryCityRef: 'city-ref-kyiv',
      deliveryWarehouseRef: 'wh-ref-1',
      customerName: 'Іван Петренко',
      customerPhone: '+380501234567',
      ttnNumber: null,
      metadata: { autoCreateTtn: true },
    };

    const seller = {
      id: 'sell_1',
      npApiKey: 'np_valid_key_123',
      npSenderRef: 'sender-ref-1',
      npContactSenderRef: 'contact-ref-1',
      npDefaultCityRef: 'city-ref-kyiv',
      senderWarehouseRef: 'wh-sender-1',
      igAccessToken: 'ig_token_1',
    };

    let selectCallCount = 0;
    mockDb.select.mockImplementation(() => ({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockImplementation(() => {
            selectCallCount++;
            if (selectCallCount === 1) return Promise.resolve([orderWithTtn]);
            if (selectCallCount === 2) return Promise.resolve([seller]);
            return Promise.resolve([]); // existingMsg check
          }),
        }),
      }),
    }));

    mockDb.insert.mockReturnValue({
      values: vi.fn().mockResolvedValue({}),
    });
    mockDb.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue({}),
      }),
    });

    mockNpService.createWaybill.mockResolvedValue({ ttnNumber: '20451234567899' });
    mockMetaService.sendDirectMessage.mockResolvedValue({ messageId: 'mid_meta_2' });

    const result = await processOrderJob(
      { orderId: 'ord_3' },
      { db: mockDb as any, npService: mockNpService as any, metaService: mockMetaService as any }
    );

    expect(result).toEqual({
      ttnNumber: '20451234567899',
      status: 'ttn_created',
    });
    expect(mockNpService.createWaybill).toHaveBeenCalled();
    expect(mockMetaService.sendDirectMessage).toHaveBeenCalledWith(
      'ig_token_1',
      'ig_buyer_2',
      '🎉 Оплату отримано! Ми створили для вас ТТН Нової Пошти: 20451234567899.'
    );
  });

  it('waits for delivery details if autoCreateTtn is true but delivery info is missing', async () => {
    const orderNoDelivery = {
      id: 'ord_4',
      sellerId: 'sell_1',
      deliveryCityRef: null,
      deliveryWarehouseRef: null,
      metadata: { autoCreateTtn: true },
    };

    let selectCallCount = 0;
    mockDb.select.mockImplementation(() => ({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockImplementation(() => {
            selectCallCount++;
            if (selectCallCount === 1) return Promise.resolve([orderNoDelivery]);
            return Promise.resolve([{ id: 'sell_1' }]);
          }),
        }),
      }),
    }));

    const result = await processOrderJob(
      { orderId: 'ord_4' },
      { db: mockDb as any, npService: mockNpService as any, metaService: mockMetaService as any }
    );

    expect(result).toEqual({
      status: 'waiting_delivery_details',
    });
    expect(mockNpService.createWaybill).not.toHaveBeenCalled();
    expect(mockMetaService.sendDirectMessage).not.toHaveBeenCalled();
  });
});
