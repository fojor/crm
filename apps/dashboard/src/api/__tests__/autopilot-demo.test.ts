import { describe, it, expect } from 'vitest';
import { isAutopilotDemoEnabled } from '../autopilot-demo';

describe('isAutopilotDemoEnabled', () => {
  it('AC-07: off unless the VITE_AUTOPILOT_DEMO build flag is "true"', () => {
    expect(isAutopilotDemoEnabled()).toBe(false);
  });
});
