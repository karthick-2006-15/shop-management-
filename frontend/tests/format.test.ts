import { describe, expect, it } from 'vitest';
import { formatDateIN, formatINR, formatMonthIN } from '../src/utils/format';

describe('Indian currency and date formatting', () => {
  it('formats INR with Indian numbering system', () => {
    expect(formatINR(125000)).toBe('₹1,25,000');
    expect(formatINR(250)).toBe('₹250');
    expect(formatINR(1500.5)).toBe('₹1,500.50');
    expect(formatINR(0)).toBe('₹0');
  });

  it('formats YYYY-MM-DD as DD/MM/YYYY and YYYY-MM as Month Year', () => {
    expect(formatDateIN('2026-12-20')).toBe('20/12/2026');
    expect(formatMonthIN('2026-12')).toBe('December 2026');
  });
});
