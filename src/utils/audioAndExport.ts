import type { DailyEntryData, UserSettingsData } from '../types.ts';
import { formatShortDate, getWeeklyStats } from './dateAndStats.ts';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playHardStopAlarm(kind: 'focus_done' | 'break_done'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const beeps = kind === 'break_done' ? [0, 0.24, 0.48, 0.85, 1.09, 1.33] : [0, 0.3, 0.6];
  const baseFreq = kind === 'break_done' ? 880 : 620;

  beeps.forEach((offset, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'break_done' ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(kind === 'break_done' ? (idx % 2 === 0 ? 880 : 1046) : baseFreq, now + offset);
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(kind === 'break_done' ? 0.12 : 0.1, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.2);
  });
}

export function generateWeeklySummaryImageDataUrl(
  entries: DailyEntryData[],
  weekStartMonday: string,
  settings: UserSettingsData,
  streak: number,
  longestStreak: number,
  seasonLabel: string,
): string {
  const stats = getWeeklyStats(entries, weekStartMonday);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background
  ctx.fillStyle = '#090D10';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle top rule
  ctx.fillStyle = '#14B8A6';
  ctx.fillRect(64, 56, 72, 4);

  // Header
  ctx.fillStyle = '#E6E9ED';
  ctx.font = '700 40px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText('Operation Comeback', 64, 118);

  ctx.fillStyle = '#8E98A6';
  ctx.font = '500 22px "DM Sans", system-ui, sans-serif';
  const range = `${formatShortDate(stats.weekStart)} – ${formatShortDate(stats.weekEnd)}`;
  ctx.fillText(`${seasonLabel} · Weekly Check-In (${range})`, 64, 156);

  // Top KPI strip
  const kpis = [
    { label: 'Study Hours', value: `${stats.studyHours} / ${settings.weeklyStudyTargetHours}h` },
    { label: 'Current Streak', value: `${streak}d (best ${longestStreak}d)` },
    { label: 'Zero Days', value: `${stats.zeroDays}` },
    { label: 'Sleep Both On Time', value: `${stats.sleepOnTimeCount}/7` },
  ];

  kpis.forEach((k, idx) => {
    const x = 64 + idx * 242;
    ctx.fillStyle = '#12161B';
    ctx.fillRect(x, 198, 224, 112);
    ctx.strokeStyle = '#1F262E';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 198, 224, 112);

    ctx.fillStyle = '#8E98A6';
    ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
    ctx.fillText(k.label, x + 20, 236);

    ctx.fillStyle = k.label === 'Zero Days' && stats.zeroDays > 0 ? '#D9534F' : '#E6E9ED';
    ctx.font = '600 28px "JetBrains Mono", monospace';
    ctx.fillText(k.value, x + 20, 282);
  });

  // Bar chart for daily hours
  ctx.fillStyle = '#12161B';
  ctx.fillRect(64, 342, 620, 240);
  ctx.strokeStyle = '#1F262E';
  ctx.strokeRect(64, 342, 620, 240);

  ctx.fillStyle = '#8E98A6';
  ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Daily Study Hours', 88, 376);

  const maxH = Math.max(settings.dailyStudyTargetHours + 1, ...stats.dailyBars.map((b) => b.hours), 4);
  stats.dailyBars.forEach((bar, i) => {
    const bx = 94 + i * 82;
    const baseBottom = 532;
    const maxBarH = 128;
    const barH = bar.hours > 0 ? Math.max(6, (bar.hours / maxH) * maxBarH) : bar.logged ? 6 : 2;
    ctx.fillStyle = bar.hours > 0 ? '#14B8A6' : bar.logged ? '#F87171' : '#22313C';
    ctx.fillRect(bx, baseBottom - barH, 46, barH);

    ctx.fillStyle = '#E6E9ED';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(bar.logged ? `${bar.hours}h` : '—', bx + 23, baseBottom - barH - 10);

    ctx.fillStyle = '#8E98A6';
    ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
    ctx.fillText(bar.label, bx + 23, 560);
  });
  ctx.textAlign = 'left';

  // Right habits breakdown
  ctx.fillStyle = '#12161B';
  ctx.fillRect(712, 342, 304, 240);
  ctx.strokeStyle = '#1F262E';
  ctx.strokeRect(712, 342, 304, 240);

  ctx.fillStyle = '#8E98A6';
  ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Habits Kept', 736, 376);

  const habits = [
    ['Exercise', `${stats.exerciseCount} / ${settings.weeklyExerciseTarget}`],
    ['Outside food', `${stats.outsideFoodCount} (max ${settings.monthlyOutsideFoodLimit}/mo)`],
    ['Porn-free', `${stats.pornFreeCount} / 7`],
    ['Journaled', `${stats.journaledCount} / 7`],
    ['Phone out of bed', `${stats.phoneOutCount} / 7`],
    ['Mood G/Y/R', `${stats.moodCounts.green} / ${stats.moodCounts.yellow} / ${stats.moodCounts.red}`],
  ];

  habits.forEach(([label, val], idx) => {
    const y = 414 + idx * 28;
    ctx.fillStyle = '#C4CBD4';
    ctx.font = '400 16px "DM Sans", system-ui, sans-serif';
    ctx.fillText(label, 736, y);
    ctx.fillStyle = '#E6E9ED';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(val, 992, y);
    ctx.textAlign = 'left';
  });

  // Footer
  ctx.fillStyle = '#636E7B';
  ctx.font = '400 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Honest data. No soft exits.', 64, 628);

  return canvas.toDataURL('image/png');
}
