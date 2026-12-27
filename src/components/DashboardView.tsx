import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Compass, Play, RefreshCw } from 'lucide-react';
import type { AppView, BootstrapPayload, DailyEntryData } from '../types.ts';
import { computeActiveBlockMetrics, getActiveRampPlan } from '../utils/blueprint.ts';
import {
  addDays,
  computeStreaks,
  diffDays,
  formatShortDate,
  getOutsideFoodCountForMonth,
  getSeasonProgress,
  getWeeklyStats,
  getWeekStartMonday,
} from '../utils/dateAndStats.ts';
import {
  DISTRACTION_TIPS,
  getDailyTipIndex,
  getNextTipIndex,
} from '../utils/distractionTips.ts';
import { OC_EASE, TAP_SCALE } from '../utils/motion.ts';

interface DashboardViewProps {
  data: BootstrapPayload;
  today: string;
  onNavigate: (view: AppView) => void;
  onSelectLogDate: (date: string) => void;
}

const HEATMAP_HABITS: Array<{
  key: 'study' | 'sleep' | 'exercise' | 'pornFree' | 'journaled';
  label: string;
  match: (e: DailyEntryData) => boolean;
}> = [
  { key: 'study', label: 'Study > 0h', match: (e) => Number(e.studyHours) > 0 },
  { key: 'sleep', label: 'Sleep target', match: (e) => e.wokeOnTime && e.sleptOnTime },
  { key: 'exercise', label: 'Exercise', match: (e) => e.exerciseDone },
  { key: 'pornFree', label: 'Porn-free', match: (e) => e.pornFree },
  { key: 'journaled', label: 'Journaled', match: (e) => e.journaled },
];

export function DashboardView({
  data,
  today,
  onNavigate,
  onSelectLogDate,
}: DashboardViewProps) {
  const prefersReduced = useReducedMotion();
  const [selectedHabit, setSelectedHabit] = useState<'study' | 'sleep' | 'exercise' | 'pornFree' | 'journaled'>('study');
  const [tipIndex, setTipIndex] = useState(() => getDailyTipIndex(today));

  const activeSeason = data.seasons.find((s) => s.isActive) ?? data.seasons[0];
  const weekStart = getWeekStartMonday(today);
  const weekStats = useMemo(
    () => getWeeklyStats(data.dailyEntries, weekStart),
    [data.dailyEntries, weekStart],
  );
  const streaks = useMemo(
    () => computeStreaks(data.dailyEntries, today),
    [data.dailyEntries, today],
  );
  const outsideFoodThisMonth = useMemo(
    () => getOutsideFoodCountForMonth(data.dailyEntries, today),
    [data.dailyEntries, today],
  );
  const seasonProgress = activeSeason
    ? getSeasonProgress(activeSeason.startDate, activeSeason.endDate, today)
    : { dayNumber: 1, totalDays: 90, daysRemaining: 89, percentComplete: 1 };

  const daysUntilGate = Math.max(0, diffDays(today, data.settings.gateExamDate));
  const todayCommitment = data.commitments.find((c) => c.date === today);
  const todayEntry = data.dailyEntries.find((e) => e.date === today);
  const unresolvedDoubts = data.confusingTopics.filter((t) => !t.resolved).length;
  const currentTip = DISTRACTION_TIPS[tipIndex] ?? DISTRACTION_TIPS[0];
  const blueprintMetrics = useMemo(
    () =>
      computeActiveBlockMetrics(
        data.blueprintState.startDate,
        today,
        data.dailyEntries,
        data.blueprintState.selectedPace,
      ),
    [data.blueprintState.startDate, data.blueprintState.selectedPace, data.dailyEntries, today],
  );
  const activeRamp = useMemo(
    () => getActiveRampPlan(data.settings.dailyStudyTargetHours, data.blueprintState.rampState, today),
    [data.settings.dailyStudyTargetHours, data.blueprintState.rampState, today],
  );

  const moodChartData = useMemo(() => {
    const byDate = new Map(data.dailyEntries.map((e) => [e.date, e]));
    return Array.from({ length: 30 }, (_, idx) => {
      const date = addDays(today, idx - 29);
      const entry = byDate.get(date);
      const score = entry ? (entry.mood === 'green' ? 3 : entry.mood === 'yellow' ? 2 : 1) : null;
      return {
        date,
        label: formatShortDate(date),
        score,
        moodLabel: entry ? entry.mood : 'unlogged',
      };
    });
  }, [data.dailyEntries, today]);

  const heatmapDays = useMemo(() => {
    const byDate = new Map(data.dailyEntries.map((e) => [e.date, e]));
    const startDate = addDays(today, -69);
    const habitDef = HEATMAP_HABITS.find((h) => h.key === selectedHabit) ?? HEATMAP_HABITS[0];

    return Array.from({ length: 70 }, (_, i) => {
      const date = addDays(startDate, i);
      const entry = byDate.get(date);
      let state: 'hit' | 'miss' | 'zero' | 'unlogged' = 'unlogged';
      if (entry) {
        if (selectedHabit === 'study' && Number(entry.studyHours) <= 0) {
          state = 'zero';
        } else if (habitDef.match(entry)) {
          state = 'hit';
        } else {
          state = 'miss';
        }
      }
      return { date, entry, state, col: i % 14 };
    });
  }, [data.dailyEntries, today, selectedHabit]);

  const weeklyTargetPct =
    data.settings.weeklyStudyTargetHours > 0
      ? Math.min(100, Math.round((weekStats.studyHours / data.settings.weeklyStudyTargetHours) * 100))
      : 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Primary Focal Anchor: Today's Commitment */}
      <section className="card-elevated rounded-2xl p-5 sm:p-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#14B8A6]/10 blur-3xl"
        />
        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="space-y-1.5 min-w-0">
            <div className="text-xs text-[#8FA3B2] flex flex-wrap items-center gap-2">
              <span>Today · {formatShortDate(today)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {activeSeason ? `Season ${activeSeason.seasonNumber}, Day ${seasonProgress.dayNumber} of ${seasonProgress.totalDays}` : 'Season 1'}
              </span>
              {todayEntry && Number(todayEntry.studyHours) <= 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F87171] font-medium">Zero day logged</span>
                </>
              )}
            </div>

            {todayCommitment ? (
              <>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4FAFC] tracking-tight">
                  {todayCommitment.plannedSubject}
                </h2>
                <p className="text-sm text-[#95A9B8]">
                  Committed for <span className="font-mono text-[#E8EFF4] tabular-nums">{todayCommitment.plannedTime}</span>
                  {' · '}
                  <span className="font-mono text-[#E8EFF4] tabular-nums">{todayCommitment.plannedDurationMin} min</span>
                  {todayCommitment.notes ? ` · ${todayCommitment.notes}` : ''}
                </p>
              </>
            ) : (
              <>
                <h2 className="font-display text-2xl font-semibold text-[#F4FAFC]">
                  No commitment locked for today
                </h2>
                <p className="text-sm text-[#95A9B8]">
                  Decide once before bed instead of negotiating with yourself at the desk.
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => onNavigate('focus')}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Start Focus</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => {
                onSelectLogDate(today);
                onNavigate('log');
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] text-[#E8EFF4] text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>{todayEntry ? 'Edit Today' : 'Log Today'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </motion.button>
          </div>
        </div>
      </section>

      {/* Non-intrusive Rotating Anti-Distraction Tip */}
      <section className="card-elevated rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-xs text-[#2DD4BF] font-medium mb-1">
            Focus Tip · {currentTip.tag}
          </div>
          <AnimatePresence mode="wait">
            <motion.p
              key={currentTip.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: OC_EASE }}
              className="text-sm text-[#D2DFE8] leading-snug"
            >
              {currentTip.text}
            </motion.p>
          </AnimatePresence>
        </div>
        <motion.button
          type="button"
          whileTap={TAP_SCALE}
          onClick={() => setTipIndex((i) => getNextTipIndex(i))}
          aria-label="Show next anti-distraction tip"
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] text-xs font-medium text-[#9DB1C0] hover:text-[#E8EFF4] flex items-center gap-1.5 shrink-0 self-start sm:self-center cursor-pointer transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Next tip</span>
        </motion.button>
      </section>

      {/* Compact Blueprint & Ramp Status Strip */}
      <button
        type="button"
        onClick={() => onNavigate('blueprint')}
        className="w-full text-left card-elevated rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:border-[#14B8A6]/45 transition-colors cursor-pointer"
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <Compass className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
          <div className="min-w-0 text-xs sm:text-sm text-[#D2DFE8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-medium text-[#F4FAFC]">{blueprintMetrics.block.title}</span>
            <span className="text-[#627482]" aria-hidden="true">·</span>
            <span className="font-mono text-[#9DB1C0] tabular-nums">
              {blueprintMetrics.remainingDays}d left
            </span>
            <span className="text-[#627482]" aria-hidden="true">·</span>
            <span
              className={`font-mono tabular-nums ${
                blueprintMetrics.status === 'behind'
                  ? 'text-[#F87171]'
                  : blueprintMetrics.status === 'ahead'
                    ? 'text-[#34D399]'
                    : 'text-[#F59E0B]'
              }`}
            >
              {blueprintMetrics.status === 'behind'
                ? `Behind (${blueprintMetrics.deltaHours}h)`
                : blueprintMetrics.status === 'ahead'
                  ? `Ahead (+${blueprintMetrics.deltaHours}h)`
                  : 'On pace'}
            </span>
            <span className="text-[#627482]" aria-hidden="true">·</span>
            <span className="font-mono text-[#9DB1C0] tabular-nums">
              Need {blueprintMetrics.requiredDailyAvg}h/day
            </span>
            {activeRamp?.isActive && (
              <>
                <span className="text-[#627482]" aria-hidden="true">·</span>
                <span className="font-mono text-[#FCD34D] tabular-nums">
                  Ramp Week {activeRamp.weekNumber} of 2 · {activeRamp.recommendedDailyHours}h/day
                </span>
              </>
            )}
          </div>
        </div>
        <span className="text-xs font-medium text-[#2DD4BF] flex items-center gap-1 shrink-0">
          <span>Open Blueprint</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      </button>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="card-elevated rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#8FA3B2]">Study Streak</div>
          <div className="font-mono text-3xl font-semibold text-[#F4FAFC] tabular-nums mt-1.5">
            {streaks.currentStreak}d
          </div>
          <div className="text-xs text-[#7B90A0] mt-1 font-mono tabular-nums whitespace-nowrap truncate">
            Best {streaks.longestStreak}d · {streaks.totalZeroDays} zero
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#8FA3B2]">This Week</div>
          <div className="font-mono text-3xl font-semibold text-[#F4FAFC] tabular-nums mt-1.5">
            {weekStats.studyHours}h
          </div>
          <div className="h-1 w-full bg-[#1C2A34] rounded-full overflow-hidden mt-2.5">
            <motion.div
              initial={prefersReduced ? false : { scaleX: 0 }}
              animate={{ scaleX: weeklyTargetPct / 100 }}
              transition={{ duration: 0.5, ease: OC_EASE }}
              style={{ transformOrigin: 'left center' }}
              className="h-full w-full bg-[#14B8A6] rounded-full"
            />
          </div>
          <div className="text-xs text-[#7B90A0] mt-1.5 font-mono tabular-nums whitespace-nowrap truncate">
            Target {data.settings.weeklyStudyTargetHours}h ({weeklyTargetPct}%)
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#8FA3B2]">GATE Countdown</div>
          <div className="font-mono text-3xl font-semibold text-[#F4FAFC] tabular-nums mt-1.5">
            {daysUntilGate}d
          </div>
          <div className="text-xs text-[#7B90A0] mt-1 font-mono tabular-nums whitespace-nowrap truncate">
            {formatShortDate(data.settings.gateExamDate)}, {data.settings.gateExamDate.slice(0, 4)}
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#8FA3B2]">Season Remaining</div>
          <div className="font-mono text-3xl font-semibold text-[#F4FAFC] tabular-nums mt-1.5">
            {seasonProgress.daysRemaining}d
          </div>
          <div className="h-1 w-full bg-[#1C2A34] rounded-full overflow-hidden mt-2.5">
            <motion.div
              initial={prefersReduced ? false : { scaleX: 0 }}
              animate={{ scaleX: seasonProgress.percentComplete / 100 }}
              transition={{ duration: 0.5, delay: 0.08, ease: OC_EASE }}
              style={{ transformOrigin: 'left center' }}
              className="h-full w-full bg-[#38BDF8] rounded-full"
            />
          </div>
          <div className="text-xs text-[#7B90A0] mt-1.5 font-mono tabular-nums whitespace-nowrap truncate">
            Day {seasonProgress.dayNumber}/{seasonProgress.totalDays} · {seasonProgress.percentComplete}%
          </div>
        </div>
      </section>

      {/* Charts Row: Weekly Hours + 30-day Mood Trend */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-elevated rounded-2xl p-5 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F4FAFC]">Weekly Study Hours</h3>
              <p className="text-xs text-[#8FA3B2] mt-0.5">
                {formatShortDate(weekStats.weekStart)} – {formatShortDate(weekStats.weekEnd)} · daily target {data.settings.dailyStudyTargetHours}h
              </p>
            </div>
            <div className="text-xs font-mono text-[#D2DFE8] tabular-nums">
              {weekStats.studyHours}/{data.settings.weeklyStudyTargetHours}h
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekStats.dailyBars} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1D2B35" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#8FA3B2', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={[0, (dataMax: number) => Math.max(6, Math.ceil(dataMax + 1))]}
                  tick={{ fill: '#8FA3B2', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(20,184,166,0.06)' }}
                  contentStyle={{
                    backgroundColor: '#151F26',
                    border: '1px solid #283B48',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#E8EFF4',
                  }}
                  formatter={(value: unknown) => [`${Number(value)} hrs`, 'Study']}
                />
                <ReferenceLine
                  y={data.settings.dailyStudyTargetHours}
                  stroke="#627482"
                  strokeDasharray="4 4"
                />
                <Bar
                  dataKey="hours"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={38}
                  isAnimationActive={!prefersReduced}
                  animationDuration={500}
                  animationEasing="ease-out"
                >
                  {weekStats.dailyBars.map((entry) => (
                    <Cell
                      key={entry.date}
                      fill={entry.hours > 0 ? '#14B8A6' : entry.logged ? '#F87171' : '#22313C'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-5 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F4FAFC]">Mood Trend (30 Days)</h3>
              <p className="text-xs text-[#8FA3B2] mt-0.5">
                3 = Green · 2 = Yellow · 1 = Red
              </p>
            </div>
            <div className="text-xs font-mono text-[#8FA3B2]">
              {unresolvedDoubts} open {unresolvedDoubts === 1 ? 'doubt' : 'doubts'}
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={moodChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1D2B35" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#8FA3B2', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval={6}
                />
                <YAxis
                  domain={[0.8, 3.2]}
                  ticks={[1, 2, 3]}
                  tickFormatter={(v) => (v === 3 ? 'G' : v === 2 ? 'Y' : 'R')}
                  tick={{ fill: '#8FA3B2', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151F26',
                    border: '1px solid #283B48',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#E8EFF4',
                  }}
                  formatter={(_v: unknown, _n: unknown, item: { payload?: { moodLabel?: string } }) => [
                    item.payload?.moodLabel || 'unlogged',
                    'Mood',
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#34D399"
                  strokeWidth={2.2}
                  connectNulls={false}
                  dot={{ r: 3, fill: '#34D399', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#2DD4BF' }}
                  isAnimationActive={!prefersReduced}
                  animationDuration={600}
                  animationEasing="ease-out"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Habit Completion Heatmap + Side Quest Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 card-elevated rounded-2xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F4FAFC]">Habit Heatmap (Last 70 Days)</h3>
              <p className="text-xs text-[#8FA3B2] mt-0.5">Tap any cell to inspect or edit that day.</p>
            </div>
            <div className="flex flex-wrap gap-1 bg-[#0C1216] p-1 rounded-xl border border-[#1D2B35]">
              {HEATMAP_HABITS.map((h) => (
                <button
                  key={h.key}
                  type="button"
                  onClick={() => setSelectedHabit(h.key)}
                  className={`px-2.5 py-1 text-xs rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    selectedHabit === h.key
                      ? 'bg-[#1D2B35] text-[#2DD4BF] font-medium'
                      : 'text-[#8FA3B2] hover:text-[#E8EFF4]'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          <div
            key={selectedHabit}
            data-testid="habit-heatmap"
            className="grid grid-cols-10 sm:grid-cols-14 gap-1.5"
          >
            {heatmapDays.map((cell) => {
              const colorClass =
                cell.state === 'hit'
                  ? selectedHabit === 'study'
                    ? 'bg-[#14B8A6]'
                    : 'bg-[#34D399]'
                  : cell.state === 'zero'
                    ? 'bg-[#F87171]'
                    : cell.state === 'miss'
                      ? 'bg-[#263845]'
                      : 'bg-[#151F26]';
              const label =
                cell.state === 'hit'
                  ? 'completed'
                  : cell.state === 'zero'
                    ? 'zero day'
                    : cell.state === 'miss'
                      ? 'not met'
                      : 'unlogged';
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => {
                    onSelectLogDate(cell.date);
                    onNavigate('log');
                  }}
                  style={{ animationDelay: `${Math.min(cell.col, 13) * 18}ms` }}
                  title={`${cell.date}: ${label}${cell.entry ? ` (${cell.entry.studyHours}h)` : ''}`}
                  aria-label={`${cell.date} ${label}`}
                  className={`oc-heatmap-cell aspect-square w-full min-h-[20px] rounded-[5px] ${colorClass} hover:ring-1 hover:ring-[#E8EFF4]/70 transition-transform cursor-pointer`}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-[#8FA3B2]">
            <span className="flex items-center gap-1.5">
              <span className={`w-3 h-3 rounded-[3px] ${selectedHabit === 'study' ? 'bg-[#14B8A6]' : 'bg-[#34D399]'}`} />
              Kept
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[3px] bg-[#263845]" />
              Missed
            </span>
            {selectedHabit === 'study' && (
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-[3px] bg-[#F87171]" />
                Zero day
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[3px] bg-[#151F26] border border-[#283B48]" />
              Unlogged
            </span>
          </div>
        </div>

        <div className="lg:col-span-4 card-elevated rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#F4FAFC]">Quest Check</h3>
          <div className="divide-y divide-[#1D2B35] text-sm">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#95A9B8]">Season Hours</span>
              <span className="font-mono text-[#E8EFF4] tabular-nums">
                {streaks.totalStudyHours} / {activeSeason?.goals.targetHours ?? 280}h
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#95A9B8]">Sleep Both On Time</span>
              <span className="font-mono text-[#E8EFF4] tabular-nums">{weekStats.sleepOnTimeCount}/7</span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#95A9B8]">Exercise (Week)</span>
              <span className="font-mono text-[#E8EFF4] tabular-nums">
                {weekStats.exerciseCount}/{data.settings.weeklyExerciseTarget}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#95A9B8]">Outside Food (Month)</span>
              <span
                className={`font-mono tabular-nums ${
                  outsideFoodThisMonth > data.settings.monthlyOutsideFoodLimit
                    ? 'text-[#F87171]'
                    : 'text-[#E8EFF4]'
                }`}
              >
                {outsideFoodThisMonth}/{data.settings.monthlyOutsideFoodLimit} max
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#95A9B8]">Porn-free (Week)</span>
              <span className="font-mono text-[#E8EFF4] tabular-nums">{weekStats.pornFreeCount}/7</span>
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={TAP_SCALE}
            onClick={() => onNavigate('review')}
            className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] text-sm font-medium text-[#E8EFF4] transition-colors cursor-pointer"
          >
            Open Weekly Review
          </motion.button>
        </div>
      </section>
    </div>
  );
}
