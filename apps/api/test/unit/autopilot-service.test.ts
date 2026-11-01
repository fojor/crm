import { describe, it, expect } from 'vitest';
import {
  isAutopilotAvailable,
  canBotSpeak,
  toChatSender,
  toPauseReason,
  AutopilotStage,
} from '../../src/services/autopilot';

const STAGES: AutopilotStage[] = ['off', 'early_access', 'all'];

describe('isAutopilotAvailable (ADR-0005)', () => {
  it.each([
    ['off', false, false],
    ['off', true, false],
    ['early_access', false, false],
    ['early_access', true, true],
    ['all', false, true],
    ['all', true, true],
  ] as const)('stage %s, admitted %s → %s', (stage, admitted, expected) => {
    expect(isAutopilotAvailable(stage, admitted)).toBe(expected);
  });
});

describe('canBotSpeak — the bot-may-speak rule (ADR-0002)', () => {
  const shopOn = { autopilotAdmitted: true, autopilotEnabled: true, igAccessToken: 'tok' };
  const notPaused = { pauseReason: null };

  it('AC-01 / AC-03: Autopilot on, Instagram connected, never-paused conversation → allowed by default', () => {
    expect(canBotSpeak({ stage: 'early_access', shop: shopOn, conversation: notPaused })).toEqual({ allowed: true });
  });

  it('AC-02: Autopilot off → allowed in no conversation', () => {
    for (const pauseReason of [null, 'SELLER', 'NEEDS_PERSON'] as const) {
      expect(
        canBotSpeak({ stage: 'all', shop: { ...shopOn, autopilotEnabled: false }, conversation: { pauseReason } }),
      ).toEqual({ allowed: false, reason: 'autopilot_off' });
    }
  });

  it('AC-04: a paused conversation stays silent with its reason while Autopilot is on', () => {
    expect(canBotSpeak({ stage: 'all', shop: shopOn, conversation: { pauseReason: 'SELLER' } })).toEqual({
      allowed: false,
      reason: 'paused',
      pauseReason: 'seller',
    });
    expect(canBotSpeak({ stage: 'all', shop: shopOn, conversation: { pauseReason: 'NEEDS_PERSON' } })).toEqual({
      allowed: false,
      reason: 'paused',
      pauseReason: 'needs_person',
    });
  });

  it('AC-05b: Instagram disconnected silences the bot; reconnecting restores it with the same switch', () => {
    const disconnected = { ...shopOn, igAccessToken: null };
    expect(canBotSpeak({ stage: 'all', shop: disconnected, conversation: notPaused })).toEqual({
      allowed: false,
      reason: 'instagram_disconnected',
    });
    expect(canBotSpeak({ stage: 'all', shop: { ...disconnected, igAccessToken: 'tok2' }, conversation: notPaused })).toEqual({
      allowed: true,
    });
  });

  it('AC-07: not available (stage off, or early access and not admitted) → not allowed', () => {
    expect(canBotSpeak({ stage: 'off', shop: shopOn, conversation: notPaused })).toEqual({ allowed: false, reason: 'not_available' });
    expect(
      canBotSpeak({ stage: 'early_access', shop: { ...shopOn, autopilotAdmitted: false }, conversation: notPaused }),
    ).toEqual({ allowed: false, reason: 'not_available' });
  });

  it('full truth table: allowed iff available ∧ on ∧ connected ∧ not paused, reasons in the §6 order', () => {
    for (const stage of STAGES)
      for (const autopilotAdmitted of [false, true])
        for (const autopilotEnabled of [false, true])
          for (const igAccessToken of [null, 'tok'])
            for (const pauseReason of [null, 'SELLER', 'NEEDS_PERSON'] as const) {
              const result = canBotSpeak({
                stage,
                shop: { autopilotAdmitted, autopilotEnabled, igAccessToken },
                conversation: { pauseReason },
              });
              const available = stage === 'all' || (stage === 'early_access' && autopilotAdmitted);
              const expectedReason = !available
                ? 'not_available'
                : !autopilotEnabled
                  ? 'autopilot_off'
                  : !igAccessToken
                    ? 'instagram_disconnected'
                    : pauseReason
                      ? 'paused'
                      : undefined;
              expect(result.allowed).toBe(expectedReason === undefined);
              expect(result.allowed ? undefined : (result as any).reason).toBe(expectedReason);
            }
  });
});

describe('toChatSender (ADR-0008)', () => {
  it.each([
    ['CUSTOMER', true, 'customer'],
    ['CUSTOMER', false, 'customer'],
    ['SELLER', true, 'seller'],
    ['SELLER', false, 'seller'],
    ['SYSTEM', true, 'seller'],
    ['SYSTEM', false, 'seller'],
    ['AI_AGENT', true, 'ai'],
    ['AI_AGENT', false, 'seller'],
  ] as const)('%s (available %s) → %s', (senderType, available, expected) => {
    expect(toChatSender(senderType, available)).toBe(expected);
  });
});

describe('toPauseReason (ADR-0003)', () => {
  it.each([
    ['SELLER', 'seller'],
    ['NEEDS_PERSON', 'needs_person'],
    [null, null],
  ] as const)('%s → %s', (value, expected) => {
    expect(toPauseReason(value)).toBe(expected);
  });
});
