import test from 'node:test';
import assert from 'node:assert/strict';
import { DISTRACTION_TIPS, getDailyTipIndex, getNextTipIndex } from './distractionTips';

test('DISTRACTION_TIPS includes 15-20 practical unique tips', () => {
  assert.ok(DISTRACTION_TIPS.length >= 15 && DISTRACTION_TIPS.length <= 20);
  const texts = new Set(DISTRACTION_TIPS.map((t) => t.text.trim()));
  assert.equal(texts.size, DISTRACTION_TIPS.length);
  for (const tip of DISTRACTION_TIPS) {
    assert.ok(tip.tag.length > 0);
    assert.ok(tip.text.length > 25);
  }
});

test('getDailyTipIndex is deterministic per date and rotates across consecutive days', () => {
  const day1 = getDailyTipIndex('2026-12-27');
  const day1Repeat = getDailyTipIndex('2026-12-27');
  const day2 = getDailyTipIndex('2026-12-28');
  assert.equal(day1, day1Repeat);
  assert.notEqual(day1, day2);
  assert.ok(day1 >= 0 && day1 < DISTRACTION_TIPS.length);
});

test('getNextTipIndex wraps cleanly back to zero', () => {
  const last = DISTRACTION_TIPS.length - 1;
  assert.equal(getNextTipIndex(last), 0);
  assert.equal(getNextTipIndex(2, 10), 3);
});
