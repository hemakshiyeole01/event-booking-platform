import { describe, expect, it } from 'vitest';
import { EMPTY_FILTERS, toEventFilters } from '../components/SearchFilters';
import { formatPrice, getEventStatus } from './format';

const now = new Date('2026-12-14T10:00:00Z');
const hoursFromNow = (hours: number) => new Date(now.getTime() + hours * 3_600_000).toISOString();

describe('getEventStatus', () => {
  it('is "started" once the start time has passed', () => {
    expect(getEventStatus({ dateTime: hoursFromNow(-1), availableSeats: 50 }, now)).toBe('started');
  });
  it('is "soldOut" with no seats left', () => {
    expect(getEventStatus({ dateTime: hoursFromNow(5), availableSeats: 0 }, now)).toBe('soldOut');
  });
  it('is "low" at 10 seats or fewer', () => {
    expect(getEventStatus({ dateTime: hoursFromNow(5), availableSeats: 10 }, now)).toBe('low');
  });
  it('is "available" above 10 seats', () => {
    expect(getEventStatus({ dateTime: hoursFromNow(5), availableSeats: 11 }, now)).toBe('available');
  });
});

describe('formatPrice', () => {
  it('shows Free for zero', () => {
    expect(formatPrice(0)).toBe('Free');
  });
  it('formats paise as rupees with Indian digit grouping', () => {
    expect(formatPrice(150000)).toContain('1,500');
    expect(formatPrice(96000000)).toContain('9,60,000');
  });
  it('keeps the paise when the price is not whole rupees', () => {
    expect(formatPrice(49950)).toContain('499.50');
  });
});

describe('toEventFilters', () => {
  it('leaves out empty fields', () => {
    expect(toEventFilters(EMPTY_FILTERS)).toEqual({});
  });
  it('trims text and converts rupees to paise', () => {
    const form = { ...EMPTY_FILTERS, name: '  jazz ', minPrice: '1000', maxPrice: '2500.5' };
    expect(toEventFilters(form)).toEqual({ name: 'jazz', minPrice: 100000, maxPrice: 250050 });
  });
  it('passes category and dates through', () => {
    const form = { ...EMPTY_FILTERS, category: 'theatre' as const, startDate: '2026-12-20', endDate: '2026-12-31' };
    expect(toEventFilters(form)).toEqual({ category: 'theatre', startDate: '2026-12-20', endDate: '2026-12-31' });
  });
});