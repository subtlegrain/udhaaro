import { describe, expect, it } from 'vitest';
import { devanagariToRoman, matches, searchCustomers, skeleton } from '../src/core/translit';

describe('Roman → Devanagari search', () => {
  it('transliterates', () => {
    expect(devanagariToRoman('राम')).toBe('raama');
    expect(devanagariToRoman('लक्ष्मी')).toBe('lakshmii');
    expect(devanagariToRoman('कृष्ण')).toBe('krishna');
  });
  it.each([
    ['राम', 'ram'], ['राम', 'Raam'], ['सीता श्रेष्ठ', 'sita'], ['सीता श्रेष्ठ', 'shrestha'], ['सीता श्रेष्ठ', 'stha'],
    ['लक्ष्मी', 'laxmi'], ['लक्ष्मी', 'lakshmi'], ['कृष्ण बहादुर', 'krishna'], ['कृष्ण बहादुर', 'bahadur'],
    ['विष्णु', 'bishnu'], ['विष्णु', 'vishnu'], ['गीता', 'geeta'], ['फूलमाया', 'phul'], ['फूलमाया', 'fulmaya'],
    ['छिरिङ', 'chiring'],
    ['हरि न्यौपाने', 'neupane'], ['हरि न्यौपाने', 'newpane'], ['गीता पौडेल', 'poudel'], ['गीता पौडेल', 'paudel'],
    ['राम छेत्री', 'chhetri'], ['राम छेत्री', 'chetri'], ['राम क्षेत्री', 'chhetri'], ['राम क्षेत्री', 'chetri'],
    ['ज्ञानेन्द्र', 'gyanendra'], ['सरस्वती', 'sarswoti'], ['सरस्वती', 'saraswati'], ['लक्ष्मी', 'lachhmi'],
    ['Sujan Karki', 'सुजन'], ['बिनोद के.सी.', 'kc'], ['बिनोद केसी', 'KC'], ['Binod KC', 'kc'], ['Binod K.C.', 'kc'], ['राम', 'रा'], ['Ram Thapa', 'राम'], ['Ram Thapa', 'thapa'],
  ])('%s is found by %s', (name, q) => {
    expect(matches(name, q)).toBe(true);
  });
  it.each([['राम', 'sita'], ['गीता', 'ram'], ['हरि', 'hira'], ['केशव', 'kc'], ['Kancha', 'kc']])('%s is not found by %s', (name, q) => {
    expect(matches(name, q)).toBe(false);
  });
  it('skeleton collapses long vowels', () => {
    expect(skeleton('सीता')).toBe(skeleton('Sita'));
  });
  it('searches the list by name or phone digits', () => {
    const list = [
      { name: 'राम थापा', phone: '9841000001' },
      { name: 'सीता', phone: '9803123456' },
    ];
    expect(searchCustomers(list, 'ram').map((c) => c.name)).toEqual(['राम थापा']);
    expect(searchCustomers(list, '१२३४').map((c) => c.name)).toEqual(['सीता']);
    expect(searchCustomers(list, '  ')).toHaveLength(2);
  });
});

import { initialOf } from '../src/core/translit';
describe('avatar initial', () => {
  it('keeps vowel signs, drops a trailing virama, uppercases Latin', () => {
    expect(initialOf('सीता')).toBe('सी');
    expect(initialOf('राम')).toBe('रा');
    expect(initialOf('क्षेत्री')).toBe('क');
    expect(initialOf('ram')).toBe('R');
    expect(initialOf('')).toBe('?');
  });
});
