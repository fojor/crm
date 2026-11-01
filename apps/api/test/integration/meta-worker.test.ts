import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { getDb, sellers, conversations, eq } from '@crm/db';

const captured: { processor?: (job: any) => Promise<any> } = {};

vi.mock('bullmq', () => ({
  Worker: class {
    constructor(_name: string, processor: (job: any) => Promise<any>) {
      captured.processor = processor;
    }
    on() {}
  },
}));

vi.mock('../../src/services/events', () => ({
  broadcastSellerEvent: vi.fn().mockResolvedValue(undefined),
}));

import { createMetaWorker } from '../../src/queues/meta-worker';
import { reachable } from '../helpers/db-reachable';

describe.skipIf(!(await reachable))('meta-worker — conversations start not paused (AC-03, ADR-0003)', () => {
  const db = getDb();
  const stamp = Date.now();
  const sellerId = `sell_mw_${stamp}`;
  const sellerIgId = `ig_mw_${stamp}`;
  const insertedValues: any[] = [];

  function customerMessage(customerIgId: string, mid: string) {
    return {
      id: `job_${mid}`,
      data: {
        object: 'instagram',
        entry: [
          {
            id: sellerIgId,
            time: stamp,
            messaging: [
              {
                sender: { id: customerIgId },
                recipient: { id: sellerIgId },
                timestamp: Date.now(),
                message: { mid, text: 'Є розмір M?' },
              },
            ],
          },
        ],
      },
    };
  }

  beforeAll(async () => {
    await db.insert(sellers).values({
      id: sellerId,
      email: `${sellerId}@test.ua`,
      igUserId: sellerIgId,
      igAccessToken: 'mock-token',
      autopilotEnabled: true,
      autopilotAdmitted: true,
    });
    const realInsert = db.insert.bind(db);
    vi.spyOn(db, 'insert').mockImplementation(((table: any) => {
      const builder = realInsert(table);
      if (table === conversations) {
        const values = builder.values.bind(builder);
        (builder as any).values = (v: any) => {
          insertedValues.push(v);
          return values(v);
        };
      }
      return builder;
    }) as any);
    createMetaWorker(db);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await db.delete(sellers).where(eq(sellers.id, sellerId));
  });

  it('a first Customer message creates a conversation with no pause reason', async () => {
    await captured.processor!(customerMessage('cust_new_1', `mid_new_${stamp}`));

    const [conv] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, `conv_${sellerId}_cust_new_1`));
    expect(conv).toBeDefined();
    expect(conv.pauseReason).toBeNull();
    expect(conv.pausedAt).toBeNull();
  });

  it('the conversation insert writes neither the old bot flag nor a pause', () => {
    expect(insertedValues.length).toBeGreaterThan(0);
    for (const v of insertedValues) {
      expect(v).not.toHaveProperty('isAutopilotEnabled');
      expect(v).not.toHaveProperty('pauseReason');
      expect(v).not.toHaveProperty('pausedAt');
    }
  });

  it('a message into a conversation paused by the Seller leaves the pause untouched', async () => {
    const pausedAt = new Date('2026-10-31T09:00:00.000Z');
    await db.insert(conversations).values({
      id: `conv_${sellerId}_cust_paused`,
      sellerId,
      customerIgId: 'cust_paused',
      pauseReason: 'SELLER',
      pausedAt,
    });

    await captured.processor!(customerMessage('cust_paused', `mid_paused_${stamp}`));

    const [conv] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, `conv_${sellerId}_cust_paused`));
    expect(conv.lastMessageText).toBe('Є розмір M?');
    expect(conv.pauseReason).toBe('SELLER');
    expect(conv.pausedAt).toEqual(pausedAt);
  });

  it('the worker no longer references isAutopilotEnabled', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../src/queues/meta-worker.ts'), 'utf8');
    expect(src).not.toContain('isAutopilotEnabled');
  });
});
