import { expect, test } from 'bun:test';
import { formatRemaining, remainingMinutes, remainingSeconds } from '../src/features/hatchery/page.tsx';

test('hatchery uses hatch_time when present', () => {
  const now = Date.UTC(2026, 0, 1, 12, 0, 0);
  const hatch = new Date(now + 10 * 60_000).toISOString();
  expect(remainingMinutes({ hatch_time: hatch, remaining_mins: 99 }, now)).toBe(10);
  expect(remainingMinutes({ hatch_time: new Date(now - 60_000).toISOString() }, now)).toBe(0);
});

test('hatchery falls back to remaining_mins', () => {
  expect(remainingMinutes({ remaining_mins: 7 }, null)).toBe(7);
  expect(remainingMinutes({}, null)).toBe(0);
});

test('incubation countdown uses second precision', () => {
  const now = Date.UTC(2026, 0, 1, 12, 0, 0);
  expect(remainingSeconds({ hatch_time: new Date(now + 1500).toISOString() }, now)).toBe(2);
  expect(remainingSeconds({ hatch_time: new Date(now - 1000).toISOString() }, now)).toBe(0);
  expect(remainingSeconds({ remaining_mins: 3 }, null)).toBe(180);
});

test('incubation countdown formats hours, minutes and seconds', () => {
  expect(formatRemaining(0)).toBe('Ready');
  expect(formatRemaining(45)).toBe('45s');
  expect(formatRemaining(125)).toBe('2m 05s');
  expect(formatRemaining(3 * 3600 + 12 * 60)).toBe('3h 12m');
});
