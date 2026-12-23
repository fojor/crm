import { describe, it, expect } from 'vitest';
import { formatUkrainianPhone } from '../index';

describe('formatUkrainianPhone', () => {
  it('AC1: formats a normalized Ukrainian number', () => {
    expect(formatUkrainianPhone('+380971234567')).toBe('+380 97 123 45 67');
    expect(formatUkrainianPhone('+380441234567')).toBe('+380 44 123 45 67');
  });

  it('AC2: returns other notations of a Ukrainian number unchanged', () => {
    for (const input of ['0971234567', '380971234567', '+38 (097) 123 45 67']) {
      expect(formatUkrainianPhone(input)).toBe(input);
    }
  });

  it('AC3: returns the display form unchanged', () => {
    expect(formatUkrainianPhone('+380 97 123 45 67')).toBe('+380 97 123 45 67');
    expect(formatUkrainianPhone(formatUkrainianPhone('+380971234567'))).toBe('+380 97 123 45 67');
  });

  it('AC4: returns +380 input with a wrong length or extra characters unchanged', () => {
    for (const input of [
      '+38097123456',
      '+3809712345678',
      ' +380971234567',
      '+380971234567 ',
      '+380971234567\n',
      '+38097123456a',
      '+38097-1234567',
    ]) {
      expect(formatUkrainianPhone(input)).toBe(input);
    }
  });

  it('AC5: returns any other text unchanged', () => {
    for (const input of ['+14155552671', 'Очікує заповнення', '']) {
      expect(formatUkrainianPhone(input)).toBe(input);
    }
  });

  it('AC5, UT1: returns markup unchanged as plain text', () => {
    for (const input of ['<script>alert(1)</script>', '<b>+380971234567</b>']) {
      expect(formatUkrainianPhone(input)).toBe(input);
    }
  });
});
