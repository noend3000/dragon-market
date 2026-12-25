import { describe, expect, it } from 'vitest';
import { errorMessage } from '../../src/utils/errors';
import { dateOnly, rupiah } from '../../src/utils/format';

describe('formatting', () => {
  it('writes rupiah the Indonesian way', () => expect(rupiah(1250000)).toBe('Rp1.250.000'));
  it('never shifts a date-only value', () => expect(dateOnly('2026-12-31')).toBe('31 Dec 2026'));
});
describe('error messages', () => {
  it('shows messages written for people', () => expect(errorMessage({ code: 'P0001', message: 'Only 3 in stock.' })).toBe('Only 3 in stock.'));
  it('hides technical details', () => expect(errorMessage({ code: 'XX000', message: 'relation "orders" does not exist' })).toBe('That didn’t work. Try again in a moment.'));
});
