import type { DailyEntryData, Mood, UserSettingsData } from '../types.ts';

export const APP_START_DATE = '2026-12-27';
export const SEASON_1_START_DATE = '2026-11-28';

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function formatISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseISODate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatISODate(dt);
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((parseISODate(toDateStr).getTime() - parseISODate(fromDateStr).getTime()) / msPerDay);
}

export function getWeekStartMonday(dateStr: string): string {
  const dt = parseISODate(dateStr);
  const day = dt.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return formatISODate(dt);
}

export function isZeroDay(entry: Pick<DailyEntryData, 'studyHours'> | undefined): boolean {
  return !entry || Number(entry.studyHours) <= 0;
}

export function computeStreaks(
  entries: DailyEntryData[],
  referenceDate: string,
): { currentStreak: number; longestStreak: number; totalZeroDays: number; totalStudyHours: number } {
  const byDate = new Map<string, DailyEntryData>();
  let totalStudyHours = 0;
  let totalZeroDays = 0;

  for (const e of entries) {
    byDate.set(e.date, e);
    totalStudyHours += Number(e.studyHours) || 0;
    if (Number(e.studyHours) <= 0) {
      totalZeroDays += 1;
    }
  }

  const positiveDates = entries
    .filter((e) => Number(e.studyHours) > 0)
    .map((e) => e.date)
    .sort();

  const uniquePositive = Array.from(new Set(positiveDates));

  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < uniquePositive.length; i++) {
    if (i === 0) {
      run = 1;
    } else if (diffDays(uniquePositive[i - 1], uniquePositive[i]) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
  }

  let currentStreak = 0;
  let cursor = referenceDate;
  const refEntry = byDate.get(referenceDate);
  // If today hasn't been logged yet (no entry), count up to yesterday so morning view doesn't prematurely zero a live streak.
  // If today IS logged with 0 hours, current streak resets to 0 immediately.
  if (!refEntry) {
    cursor = addDays(referenceDate, -1);
  } else if (Number(refEntry.studyHours) <= 0) {
    return {
      currentStreak: 0,
      longestStreak,
      totalZeroDays,
      totalStudyHours: Math.round(totalStudyHours * 10) / 10,
    };
  }

  while (true) {
    const entry = byDate.get(cursor);
    if (entry && Number(entry.studyHours) > 0) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  return {
    currentStreak,
    longestStreak,
    totalZeroDays,
    totalStudyHours: Math.round(totalStudyHours * 10) / 10,
  };
}

export function getSeasonProgress(
  startDate: string,
  endDate: string,
  today: string,
): { dayNumber: number; totalDays: number; daysRemaining: number; percentComplete: number } {
  const totalDays = Math.max(1, diffDays(startDate, endDate));
  const rawDay = diffDays(startDate, today) + 1;
  const dayNumber = Math.max(1, Math.min(totalDays, rawDay));
  const daysRemaining = Math.max(0, diffDays(today, endDate));
  const percentComplete = Math.round((dayNumber / totalDays) * 100);
  return { dayNumber, totalDays, daysRemaining, percentComplete };
}

export function getOutsideFoodCountForMonth(entries: DailyEntryData[], refDate: string): number {
  const prefix = refDate.slice(0, 7);
  return entries.filter((e) => e.date.startsWith(prefix) && e.ateOutside).length;
}

export function getWeekDates(weekStartMonday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStartMonday, i));
}

export function getWeeklyStats(entries: DailyEntryData[], weekStartMonday: string) {
  const dates = getWeekDates(weekStartMonday);
  const byDate = new Map(entries.map((e) => [e.date, e]));

  let studyHours = 0;
  let sleepOnTimeCount = 0;
  let exerciseCount = 0;
  let outsideFoodCount = 0;
  let pornFreeCount = 0;
  let journaledCount = 0;
  let meditatedCount = 0;
  let phoneOutCount = 0;
  let zeroDays = 0;
  let loggedDays = 0;
  const moodCounts: Record<Mood, number> = { green: 0, yellow: 0, red: 0 };

  const dailyBars = dates.map((date) => {
    const e = byDate.get(date);
    const dt = parseISODate(date);
    const dayLabel = dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
    if (e) {
      loggedDays += 1;
      studyHours += Number(e.studyHours) || 0;
      if (Number(e.studyHours) <= 0) zeroDays += 1;
      if (e.sleptOnTime && e.wokeOnTime) sleepOnTimeCount += 1;
      if (e.exerciseDone) exerciseCount += 1;
      if (e.ateOutside) outsideFoodCount += 1;
      if (e.pornFree) pornFreeCount += 1;
      if (e.journaled) journaledCount += 1;
      if (e.meditated) meditatedCount += 1;
      if (e.phoneOutOfBed) phoneOutCount += 1;
      moodCounts[e.mood] += 1;
    }
    return {
      date,
      label: dayLabel,
      shortDate: date.slice(5),
      hours: e ? Number(e.studyHours) : 0,
      isZero: e ? Number(e.studyHours) <= 0 : false,
      logged: Boolean(e),
      mood: e?.mood ?? null,
    };
  });

  return {
    weekStart: weekStartMonday,
    weekEnd: dates[6],
    studyHours: Math.round(studyHours * 10) / 10,
    loggedDays,
    zeroDays,
    sleepOnTimeCount,
    exerciseCount,
    outsideFoodCount,
    pornFreeCount,
    journaledCount,
    meditatedCount,
    phoneOutCount,
    moodCounts,
    dailyBars,
  };
}

export function formatShortDate(dateStr: string): string {
  const dt = parseISODate(dateStr);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function formatWeeklyExportText(
  entries: DailyEntryData[],
  weekStartMonday: string,
  settings: UserSettingsData,
  streak: number,
  seasonLabel: string,
): string {
  const stats = getWeeklyStats(entries, weekStartMonday);
  const pctTarget =
    settings.weeklyStudyTargetHours > 0
      ? Math.round((stats.studyHours / settings.weeklyStudyTargetHours) * 100)
      : 0;
  const range = `${formatShortDate(stats.weekStart)} – ${formatShortDate(stats.weekEnd)}`;

  return [
    `Operation Comeback · Weekly Check-In (${range})`,
    `${seasonLabel}`,
    ``,
    `Study: ${stats.studyHours} / ${settings.weeklyStudyTargetHours} hrs (${pctTarget}%)`,
    `Current streak: ${streak} days | Zero days this week: ${stats.zeroDays}`,
    `Sleep target (both): ${stats.sleepOnTimeCount}/7 days`,
    `Exercise: ${stats.exerciseCount}/${settings.weeklyExerciseTarget} target sessions`,
    `Outside food: ${stats.outsideFoodCount} (max ${settings.monthlyOutsideFoodLimit}/month)`,
    `Porn-free: ${stats.pornFreeCount}/7 | Journaled: ${stats.journaledCount}/7 | Phone out: ${stats.phoneOutCount}/7`,
    `Mood: ${stats.moodCounts.green} green · ${stats.moodCounts.yellow} yellow · ${stats.moodCounts.red} red`,
  ].join('\n');
}

export function pickRandomBreakItem(menu: string[], previous?: string): string {
  if (!menu.length) return 'Stand up, stretch, and drink water';
  if (menu.length === 1) return menu[0];
  const filtered = previous ? menu.filter((item) => item !== previous) : menu;
  const pool = filtered.length ? filtered : menu;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function formatTimerClock(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
