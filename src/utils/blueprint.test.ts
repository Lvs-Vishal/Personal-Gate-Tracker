import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBlueprintSchedule,
  computeActiveBlockMetrics,
  getActiveRampPlan,
  getBlueprintTotals,
  getPaceComparison,
} from './blueprint';
import type { DailyEntryData } from '../types';

function makeEntry(date: string, studyHours: number): DailyEntryData {
  return {
    date,
    studyHours,
    subjectsStudied: ['Network Analysis'],
    wokeOnTime: true,
    actualWakeTime: '06:30',
    sleptOnTime: true,
    actualSleepTime: '23:00',
    exerciseDone: false,
    ateOutside: false,
    pornFree: true,
    journaled: false,
    meditated: false,
    phoneOutOfBed: true,
    mood: 'green',
    notes: '',
  };
}

test('grand total blueprint hours match ~800 hrs with exact subject breakdown', () => {
  const totals = getBlueprintTotals();
  assert.equal(totals.subjects.length, 9);
  assert.equal(totals.testSeriesTotal, 72);
  assert.equal(totals.aptitude2xTotal, 32.5);
  assert.ok(totals.grandTotal >= 795 && totals.grandTotal <= 805, `Got ${totals.grandTotal}`);
});

test('schedule at 6 hrs/day yields ~39 / ~57 / ~32 day segments and separate test series blocks', () => {
  const schedule = buildBlueprintSchedule('2026-12-27', 6);
  assert.equal(schedule.segments.length, 3);
  assert.equal(schedule.segments[0].plannedDays, 39);
  assert.equal(schedule.segments[1].plannedDays, 57);
  assert.equal(schedule.segments[2].plannedDays, 32);
  assert.equal(schedule.segments[0].includesTestSeries, true);
  assert.equal(schedule.segments[1].includesTestSeries, true);
  assert.equal(schedule.segments[2].includesTestSeries, false);
  assert.equal(schedule.blocks.filter((b) => b.kind === 'test_series').length, 2);
});

test('getPaceComparison shows both conservative (~3.5h) and ambitious (~6h) finish dates', () => {
  const cmp = getPaceComparison('2026-12-27', '2028-02-05');
  assert.ok(cmp.ambitious.totalDays < cmp.conservative.totalDays);
  assert.ok(cmp.ambitious.revisionMonths >= 8.5);
  assert.ok(cmp.conservative.revisionMonths >= 4.5);
});

test('computeActiveBlockMetrics flags behind pace honestly and increases required daily average', () => {
  const entries = [
    makeEntry('2026-12-27', 2),
    makeEntry('2026-12-28', 1),
    makeEntry('2026-12-29', 0),
    makeEntry('2026-12-30', 2),
  ];
  const metrics = computeActiveBlockMetrics('2026-12-27', '2026-12-30', entries, 6);
  assert.equal(metrics.loggedInBlock, 5);
  assert.equal(metrics.status, 'behind');
  assert.ok(metrics.deltaHours < 0);
  assert.ok(metrics.requiredDailyAvg > 6, `Expected >6 hrs/day, got ${metrics.requiredDailyAvg}`);
  assert.ok(metrics.projectedFinishText !== null);
});

test('computeActiveBlockMetrics flags ahead of pace when logged exceeds target', () => {
  const entries = [
    makeEntry('2026-12-27', 7.5),
    makeEntry('2026-12-28', 7.5),
  ];
  const metrics = computeActiveBlockMetrics('2026-12-27', '2026-12-28', entries, 6);
  assert.equal(metrics.status, 'ahead');
  assert.ok(metrics.requiredDailyAvg < 6);
});

test('getActiveRampPlan recommends 70% week 1, 85% week 2, and full 100% week 3+', () => {
  const ramp = { previousHours: 4, targetHours: 6, startedAtDate: '2026-12-27' };
  const w1 = getActiveRampPlan(6, ramp, '2026-12-27');
  assert.equal(w1?.isActive, true);
  assert.equal(w1?.weekNumber, 1);
  assert.equal(w1?.recommendedDailyHours, 4.2);

  const w2 = getActiveRampPlan(6, ramp, '2027-01-05');
  assert.equal(w2?.isActive, true);
  assert.equal(w2?.weekNumber, 2);
  assert.equal(w2?.recommendedDailyHours, 5.1);

  const w3 = getActiveRampPlan(6, ramp, '2027-01-12');
  assert.equal(w3?.isActive, false);
  assert.equal(w3?.weekNumber, 3);
  assert.equal(w3?.recommendedDailyHours, 6);

  // Uses rampState.targetHours (6) even if current settings target is still 4
  const fromLowerSetting = getActiveRampPlan(4, ramp, '2026-12-27');
  assert.equal(fromLowerSetting?.targetHours, 6);
  assert.equal(fromLowerSetting?.recommendedDailyHours, 4.2);
});

test('computeActiveBlockMetrics does not mark Day 1 morning behind pace before day ends', () => {
  const day1 = computeActiveBlockMetrics('2026-12-27', '2026-12-27', [], 6);
  assert.equal(day1.expectedInBlock, 0);
  assert.equal(day1.status, 'on_pace');
  assert.equal(day1.requiredDailyAvg, 6);
});
