import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { getDb, sellers, conversations, eq } from '@crm/db';
import { canBotSpeakFor } from '../../src/services/autopilot';
import { reachable } from '../helpers/db-reachable';

describe.skipIf(!(await reachable))('canBotSpeakFor — reads the current rows, writes nothing', () => {
  const db = getDb();
  const stamp = Date.now();
  const shopA = `sell_cbs_a_${stamp}`;
  const shopB = `sell_cbs_b_${stamp}`;
  const convActive = `conv_cbs_active_${stamp}`;
  const convPaused = `conv_cbs_paused_${stamp}`;
  const convOther = `conv_cbs_other_${stamp}`;

  beforeAll(async () => {
    await db.insert(sellers).values([
      { id: shopA, email: `${shopA}@test.ua`, igAccessToken: 'tok', autopilotEnabled: true, autopilotAdmitted: true },
      { id: shopB, email: `${shopB}@test.ua`, igAccessToken: 'tok', autopilotEnabled: true, autopilotAdmitted: true },
    ]);
    await db.insert(conversations).values([
      { id: convActive, sellerId: shopA, customerIgId: 'c1' },
      { id: convPaused, sellerId: shopA, customerIgId: 'c2', pauseReason: 'NEEDS_PERSON', pausedAt: new Date() },
      { id: convOther, sellerId: shopB, customerIgId: 'c3' },
    ]);
  });

  afterAll(async () => {
    await db.delete(sellers).where(eq(sellers.id, shopA));
    await db.delete(sellers).where(eq(sellers.id, shopB));
  });

  it('allows a never-paused conversation of the Shop (AC-03)', async () => {
    expect(await canBotSpeakFor(db, shopA, convActive, 'early_access')).toEqual({ allowed: true });
  });

  it('returns the pause reason of a paused conversation (AC-04)', async () => {
    expect(await canBotSpeakFor(db, shopA, convPaused, 'early_access')).toEqual({
      allowed: false,
      reason: 'paused',
      pauseReason: 'needs_person',
    });
  });

  it('finds no conversation of another Shop', async () => {
    expect(await canBotSpeakFor(db, shopA, convOther, 'early_access')).toEqual({ allowed: false, reason: 'not_found' });
  });

  it('follows the stage it is given (AC-07)', async () => {
    expect(await canBotSpeakFor(db, shopA, convActive, 'off')).toEqual({ allowed: false, reason: 'not_available' });
  });
});
