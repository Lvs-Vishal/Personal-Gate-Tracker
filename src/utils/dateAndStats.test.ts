import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  computeStreaks,
  formatTimerClock,
  formatWeeklyExportText,
  getOutsideFoodCountForMonth,
  getSeasonProgress,
  getWeekStartMonday,
  isZeroDay,
  pickRandomBreakItem,
} from './dateAndStats';
import { DEFAULT_SETTINGS } from './defaults';
import type { DailyEntryData } from '../types';

function makeEntry(date: string, studyHours: number, extra: Partial<DailyEntryData> = {}): DailyEntryData {
  return {
    date,
    studyHours,
    subjectsStudied: studyHours > 0 ? ['Network Analysis'] : [],
    wokeOnTime: true,
    actualWakeTime: '06:30',
    sleptOnTime: true,
    actualSleepTime: '23:00',
    exerciseDone: false,
    ateOutside: false,
    pornFree: true,
    journaled: true,
    meditated: false,
    phoneOutOfBed: true,
    mood: studyHours > 0 ? 'green' : 'red',
    notes: '',
    ...extra,
  };
}

test('computeStreaks resets current streak on zero day while preserving longest streak', () => {
  const entries = [
    makeEntry('2026-12-20', 4),
    makeEntry('2026-12-21', 3),
    makeEntry('2026-12-22', 5),
    makeEntry('2026-12-23', 2),
    makeEntry('2026-12-24', 0),
    makeEntry('2026-12-25', 3),
    makeEntry('2026-12-26', 0),
  ];
  const stats = computeStreaks(entries, '2026-12-26');
  assert.equal(stats.currentStreak, 0);
  assert.equal(stats.longestStreak, 4);
  assert.equal(stats.totalZeroDays, 2);
  assert.equal(stats.totalStudyHours, 17);
});

test('computeStreaks keeps yesterday streak active if today is unlogged', () => {
  const entries = [
    makeEntry('2026-12-24', 3),
    makeEntry('2026-12-25', 4),
    makeEntry('2026-12-26', 2.5),
  ];
  const stats = computeStreaks(entries, '2026-12-27');
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.longestStreak, 3);
});

test('isZeroDay flags missing or 0-hour days accurately', () => {
  assert.equal(isZeroDay(undefined), true);
  assert.equal(isZeroDay({ studyHours: 0 }), true);
  assert.equal(isZeroDay({ studyHours: 0.5 }), false);
});

test('getSeasonProgress calculates day 30 of 90 on Dec 27, 2026', () => {
  const end = addDays('2026-11-28', 90);
  const progress = getSeasonProgress('2026-11-28', end, '2026-12-27');
  assert.equal(progress.dayNumber, 30);
  assert.equal(progress.totalDays, 90);
  assert.equal(progress.daysRemaining, 61);
  assert.equal(progress.percentComplete, 33);
});

test('getWeekStartMonday handles Sunday properly', () => {
  assert.equal(getWeekStartMonday('2026-12-27'), '2026-12-21');
  assert.equal(getWeekStartMonday('2026-12-21'), '2026-12-21');
});

test('getOutsideFoodCountForMonth counts inverse diet events for month only', () => {
  const entries = [
    makeEntry('2026-11-30', 2, { ateOutside: true }),
    makeEntry('2026-12-05', 3, { ateOutside: true }),
    makeEntry('2026-12-18', 0, { ateOutside: true }),
    makeEntry('2026-12-22', 4, { ateOutside: false }),
  ];
  assert.equal(getOutsideFoodCountForMonth(entries, '2026-12-27'), 2);
});

test('formatWeeklyExportText produces concise group-chat summary', () => {
  const entries = [
    makeEntry('2026-12-21', 4, { exerciseDone: true }),
    makeEntry('2026-12-22', 0, { ateOutside: true }),
  ];
  const text = formatWeeklyExportText(entries, '2026-12-21', DEFAULT_SETTINGS, 5, 'Season 1');
  assert.match(text, /4 \/ 42 hrs/);
  assert.match(text, /Zero days this week: 1/);
  assert.match(text, /Outside food: 1/);
});

test('pickRandomBreakItem avoids immediate repeat when multiple items exist', () => {
  const menu = ['Water', 'Stretch'];
  for (let i = 0; i < 10; i++) {
    assert.equal(pickRandomBreakItem(menu, 'Water'), 'Stretch');
  }
});

test('formatTimerClock pads minutes and seconds', () => {
  assert.equal(formatTimerClock(2700), '45:00');
  assert.equal(formatTimerClock(65), '01:05');
  assert.equal(formatTimerClock(-5), '00:00');
});
