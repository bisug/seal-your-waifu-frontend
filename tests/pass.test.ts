import { expect, test } from 'bun:test';
import { rewardLabel } from '../src/features/pass/page.tsx';

test('formats shards and egg rewards', () => {
  expect(rewardLabel({ free: { type: 'shards', amount: 1200 } }, 'free')).toBe('1,200 Coins');
  expect(rewardLabel({ premium: { type: 'egg', tier: 4 }, free: { type: 'shards', amount: 10 } }, 'premium')).toBe('Legendary Egg');
  expect(rewardLabel({ free: { type: 'egg', tier: 2 }, premium_extra_amount: 50 }, 'premium')).toBe('Void Egg + 50 Coins');
  expect(rewardLabel(undefined, 'free')).toBe('None');
});
