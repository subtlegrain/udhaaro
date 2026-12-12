import { describe, expect, it } from 'vitest';
import { nepalMobile } from '../src/core/phone';

describe('nepalMobile', () => {
  it.each([
    ['9841000001', '9841000001'], ['+977 984-1000001', '9841000001'], ['९८४१०००००१', '9841000001'],
    ['09801234567', '9801234567'], ['9761234567', '9761234567'],
  ])('%s → %s', (a, b) => expect(nepalMobile(a)).toBe(b));
  it.each(['', '01-6612345', '98410', '12345678901'])('%s is not a mobile', (a) => expect(nepalMobile(a)).toBeNull());
});
