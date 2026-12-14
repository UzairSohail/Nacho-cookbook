import { describe, expect, it } from 'vitest';
import { formatMinutes } from '../minutes';

describe('formatMinutes', () => {
  it('keeps short times in minutes', () => {
    expect(formatMinutes(5)).toBe('5 min');
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(59)).toBe('59 min');
  });
  it('uses hours and minutes from an hour up', () => {
    expect(formatMinutes(60)).toBe('1 hr');
    expect(formatMinutes(90)).toBe('1 hr 30 min');
    expect(formatMinutes(120)).toBe('2 hr');
    expect(formatMinutes(125)).toBe('2 hr 5 min');
    expect(formatMinutes(1440)).toBe('24 hr');
  });
});
