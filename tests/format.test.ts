import { describe, expect, it } from 'vitest';
import { formatNumber, formatPaisa, groupLakh, parseToPaisa, toAsciiDigits, toDevanagariDigits } from '../src/core/format';

describe('format', () => {
  it('groups lakh/crore', () => {
    expect(groupLakh(0)).toBe('0');
    expect(groupLakh(999)).toBe('999');
    expect(groupLakh(1000)).toBe('1,000');
    expect(groupLakh(123456)).toBe('1,23,456');
    expect(groupLakh(12345678)).toBe('1,23,45,678');
    expect(groupLakh(-4350)).toBe('-4,350');
  });
  it('Devanagari digits both ways', () => {
    expect(toDevanagariDigits('1,23,456')).toBe('१,२३,४५६');
    expect(toAsciiDigits('४३५०')).toBe('4350');
    expect(formatNumber(123456, 'ne')).toBe('१,२३,४५६');
  });
  it('formats paisa as rupees', () => {
    expect(formatPaisa(435000, 'ne')).toBe('रु ४,३५०');
    expect(formatPaisa(435000, 'en')).toBe('Rs 4,350');
    expect(formatPaisa(50, 'en')).toBe('Rs 0.50');
    expect(formatPaisa(12345605, 'ne')).toBe('रु १,२३,४५६.०५');
    expect(formatPaisa(-20000, 'en')).toBe('−Rs 200');
    expect(formatPaisa(20000, 'en', { sign: true })).toBe('+Rs 200');
    expect(() => formatPaisa(1.5, 'en')).toThrow();
  });
  it('parses keypad input to integer paisa', () => {
    expect(parseToPaisa('500')).toBe(50000);
    expect(parseToPaisa('५००')).toBe(50000);
    expect(parseToPaisa('1,250.5')).toBe(125050);
    expect(parseToPaisa('0.05')).toBe(5);
    expect(parseToPaisa('12.')).toBe(1200);
    expect(parseToPaisa('')).toBeNull();
    expect(parseToPaisa('1.234')).toBeNull();
    expect(parseToPaisa('abc')).toBeNull();
  });
});
