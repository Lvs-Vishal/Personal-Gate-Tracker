import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Compass, Minus, Plus, RefreshCw, Save, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import type {
  BlueprintStateData,
  DailyEntryData,
  SubjectStageStatus,
  UserSettingsData,
} from '../types.ts';
import {
  APTITUDE_2X_HOURS,
  APTITUDE_RAW_HOURS,
  buildBlueprintSchedule,
  CHOSEN_DAILY_PACE,
  computeActiveBlockMetrics,
  CONSERVATIVE_DAILY_PACE,
  getActiveRampPlan,
  getBlueprintTotals,
  getPaceComparison,
  NEXT_STAGE_STATUS,
  STAGE_STATUS_LABEL,
} from '../utils/blueprint.ts';
import { addDays, diffDays, formatShortDate } from '../utils/dateAndStats.ts';
import { OC_EASE, TAP_SCALE } from '../utils/motion.ts';

interface BlueprintViewProps {
  today: string;
  entries: DailyEntryData[];
  settings: UserSettingsData;
  blueprintState: BlueprintStateData;
  onSaveBlueprint: (next: BlueprintStateData) => Promise<void>;
  onSwitchDailyTarget: (newTargetHours: number) => Promise<void>;
}

const STAGE_STYLE: Record<SubjectStageStatus, string> = {
  not_started: 'bg-[#0C1216] border-[#283B48] text-[#8FA3B2] hover:border-[#3A5568]',
  in_progress: 'bg-[#F59E0B]/12 border-[#F59E0B]/40 text-[#FCD34D] hover:bg-[#F59E0B]/18',
  done: 'bg-[#34D399]/14 border-[#34D399]/40 text-[#6EE7B7] hover:bg-[#34D399]/20',
};

export function BlueprintView({
  today,
  entries,
  settings,
  blueprintState,
  onSaveBlueprint,
  onSwitchDailyTarget,
}: BlueprintViewProps) {
  const prefersReduced = useReducedMotion();
  const [whyDraft, setWhyDraft] = useState(blueprintState.whyThisMatters);
  const [whySaved, setWhySaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [switchingTarget, setSwitchingTarget] = useState(false);
  const [regenMsg, setRegenMsg] = useState<string | null>(null);
  const [aptInput, setAptInput] = useState('');
  const [showAptEdit, setShowAptEdit] = useState(false);

  const selectedPace = blueprintState.selectedPace || CHOSEN_DAILY_PACE;
  const totals = useMemo(() => getBlueprintTotals(), []);
  const schedule = useMemo(
    () => buildBlueprintSchedule(blueprintState.startDate, selectedPace),
    [blueprintState.startDate, selectedPace],
  );
  const paceComparison = useMemo(
    () => getPaceComparison(blueprintState.startDate, settings.gateExamDate),
    [blueprintState.startDate, settings.gateExamDate],
  );
  const metrics = useMemo(
    () => computeActiveBlockMetrics(blueprintState.startDate, today, entries, selectedPace),
    [blueprintState.startDate, today, entries, selectedPace],
  );
  const rampPlan = useMemo(
    () => getActiveRampPlan(settings.dailyStudyTargetHours, blueprintState.rampState, today),
    [settings.dailyStudyTargetHours, blueprintState.rampState, today],
  );

  // Honest zero-day / missed-day tally since blueprint startDate
  const missedSinceStart = useMemo(() => {
    if (today < blueprintState.startDate) return 0;
    const byDate = new Map(entries.map((e) => [e.date, e]));
    const span = Math.max(0, diffDays(blueprintState.startDate, today));
    let count = 0;
    for (let i = 0; i < span; i++) {
      const d = addDays(blueprintState.startDate, i);
      const e = byDate.get(d);
      if (!e || Number(e.studyHours) <= 0) count++;
    }
    return count;
  }, [entries, blueprintState.startDate, today]);

  const blockProgressPct = Math.min(
    100,
    Math.round((metrics.elapsedDays / Math.max(1, metrics.block.plannedDays)) * 100),
  );
  const blockHoursPct = Math.min(
    100,
    Math.round((metrics.loggedInBlock / Math.max(0.1, metrics.block.hours)) * 100),
  );
  const aptPct = Math.min(
    100,
    Math.round((blueprintState.aptitudeHoursLogged / APTITUDE_2X_HOURS) * 100),
  );

  const persist = async (patch: Partial<BlueprintStateData>) => {
    setSaving(true);
    try {
      await onSaveBlueprint({ ...blueprintState, ...patch });
    } finally {
      setSaving(false);
    }
  };

  const handleCycleStage = async (
    subjectId: string,
    stage: 'lectures' | 'pyqs' | 'testSeries',
  ) => {
    const current = blueprintState.subjectProgress[subjectId] ?? {
      lectures: 'not_started',
      pyqs: 'not_started',
      testSeries: 'not_started',
    };
    const nextStatus = NEXT_STAGE_STATUS[current[stage]];
    await persist({
      subjectProgress: {
        ...blueprintState.subjectProgress,
        [subjectId]: {
          ...current,
          [stage]: nextStatus,
        },
      },
    });
  };

  const handleAdjustAptitude = async (deltaHours: number) => {
    const next = Math.max(
      0,
      Math.min(APTITUDE_2X_HOURS + 20, Math.round((blueprintState.aptitudeHoursLogged + deltaHours) * 100) / 100),
    );
    await persist({ aptitudeHoursLogged: next });
  };

  const handleSaveAptitudeManual = async () => {
    const parsed = Number(aptInput);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    await persist({ aptitudeHoursLogged: Math.round(parsed * 100) / 100 });
    setShowAptEdit(false);
    setAptInput('');
  };

  const handleRegenerateFromToday = async () => {
    await persist({
      startDate: today,
      selectedPace: CHOSEN_DAILY_PACE,
    });
    setRegenMsg(`Recalculated all segment dates from ${formatShortDate(today)}, ${today.slice(0, 4)}.`);
  };

  const handleSaveWhy = async () => {
    await persist({ whyThisMatters: whyDraft });
    setWhySaved(true);
    setTimeout(() => setWhySaved(false), 2200);
  };

  const handleActivateTarget6h = async () => {
    setSwitchingTarget(true);
    try {
      await onSwitchDailyTarget(CHOSEN_DAILY_PACE);
    } finally {
      setSwitchingTarget(false);
    }
  };

  const revisionStartDate = addDays(schedule.technicalEndDate, 1);
  const examYear = settings.gateExamDate.slice(0, 4);
  const paceColor =
    metrics.status === 'ahead'
      ? 'text-[#34D399]'
      : metrics.status === 'behind'
        ? 'text-[#F87171]'
        : 'text-[#F59E0B]';
  const paceLabel =
    metrics.status === 'ahead'
      ? 'Ahead of pace'
      : metrics.status === 'behind'
        ? 'Behind pace'
        : 'On pace';

  const completedStagesCount = totals.subjects.reduce((acc, row) => {
    const prog = blueprintState.subjectProgress[row.spec.id];
    if (!prog) return acc;
    let c = 0;
    if (prog.lectures === 'done') c++;
    if (prog.pyqs === 'done') c++;
    if (!row.spec.testSeriesDeferred && prog.testSeries === 'done') c++;
    return acc + c;
  }, 0);
  const totalTrackableStages = 6 * 3 + 3 * 2; // 24 stages before revision

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header / Primary Daily Target Hero */}
      <section className="card-elevated rounded-2xl p-5 sm:p-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-[#14B8A6]/10 blur-3xl"
        />
        <div className="relative space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs text-[#8FA3B2] flex flex-wrap items-center gap-2">
                <Compass className="w-3.5 h-3.5 text-[#2DD4BF]" aria-hidden="true" />
                <span>Full GATE {examYear} Blueprint</span>
                <span aria-hidden="true">·</span>
                <span>Start {formatShortDate(blueprintState.startDate)}, {blueprintState.startDate.slice(0, 4)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">~{totals.grandTotal} hrs remaining</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F4FAFC] tracking-tight tabular-nums">
                Daily Target: ~{CHOSEN_DAILY_PACE} hrs
                <span className="text-lg sm:text-xl font-normal text-[#8FA3B2] ml-2.5">
                  ({CHOSEN_DAILY_PACE * 7} hrs/week)
                </span>
              </h2>
              <p className="text-sm text-[#B7C6D2] leading-relaxed">
                7 days/week locked target post-ramp. Chosen deliberately below max capacity (7-8 hrs
                is possible some days) to protect against burnout and the zero-day collapse pattern
                seen in logged history — 6 hrs/day already produces a massive revision runway,
                pushing higher barely moves the finish date further.
              </p>
            </div>

            <div className="flex flex-wrap lg:flex-col items-stretch gap-2.5 shrink-0">
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                disabled={saving}
                onClick={handleRegenerateFromToday}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] text-xs font-medium text-[#E8EFF4] flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Regenerate from today</span>
              </motion.button>
              {(settings.dailyStudyTargetHours !== CHOSEN_DAILY_PACE ||
                settings.weeklyStudyTargetHours !== CHOSEN_DAILY_PACE * 7) && (
                <motion.button
                  type="button"
                  whileTap={TAP_SCALE}
                  disabled={switchingTarget}
                  onClick={handleActivateTarget6h}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <span>Lock 6h/day (42h/wk)</span>
                </motion.button>
              )}
            </div>
          </div>

          {regenMsg && (
            <div role="status" className="text-xs text-[#6EE7B7]">
              {regenMsg}
            </div>
          )}

          {/* Side-by-side Pace Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => persist({ selectedPace: CHOSEN_DAILY_PACE })}
              className={`text-left rounded-xl p-4 border transition-colors cursor-pointer ${
                selectedPace === CHOSEN_DAILY_PACE
                  ? 'bg-[#14B8A6]/10 border-[#14B8A6]/45'
                  : 'bg-[#0C1216] border-[#1D2B35] hover:border-[#2C4150]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#2DD4BF]">
                  Ambitious · Chosen target
                </span>
                {selectedPace === CHOSEN_DAILY_PACE && (
                  <span className="text-[11px] font-mono text-[#6EE7B7]">Active plan</span>
                )}
              </div>
              <div className="font-mono text-2xl font-semibold text-[#F4FAFC] tabular-nums mt-1">
                ~{paceComparison.ambitious.dailyPace} hrs/day
              </div>
              <p className="text-xs text-[#9DB1C0] mt-1.5 leading-relaxed">
                Finishes syllabus around{' '}
                <span className="text-[#E8EFF4] font-medium">
                  {formatShortDate(paceComparison.ambitious.finishDate)}, {paceComparison.ambitious.finishDate.slice(0, 4)}
                </span>{' '}
                ({paceComparison.ambitious.totalDays} days) · leaves{' '}
                <span className="text-[#E8EFF4] font-medium">
                  ~{Math.round(paceComparison.ambitious.revisionMonths)} full months
                </span>{' '}
                of pure revision &amp; mocks before Feb {examYear}.
              </p>
            </button>

            <button
              type="button"
              onClick={() => persist({ selectedPace: CONSERVATIVE_DAILY_PACE })}
              className={`text-left rounded-xl p-4 border transition-colors cursor-pointer ${
                selectedPace === CONSERVATIVE_DAILY_PACE
                  ? 'bg-[#38BDF8]/10 border-[#38BDF8]/45'
                  : 'bg-[#0C1216] border-[#1D2B35] hover:border-[#2C4150]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#7DD3FC]">
                  Conservative fallback
                </span>
                {selectedPace === CONSERVATIVE_DAILY_PACE && (
                  <span className="text-[11px] font-mono text-[#7DD3FC]">Active plan</span>
                )}
              </div>
              <div className="font-mono text-2xl font-semibold text-[#F4FAFC] tabular-nums mt-1">
                ~{paceComparison.conservative.dailyPace} hrs/day
              </div>
              <p className="text-xs text-[#9DB1C0] mt-1.5 leading-relaxed">
                Finishes syllabus around{' '}
                <span className="text-[#E8EFF4] font-medium">
                  {formatShortDate(paceComparison.conservative.finishDate)}, {paceComparison.conservative.finishDate.slice(0, 4)}
                </span>{' '}
                ({paceComparison.conservative.totalDays} days) · leaves{' '}
                <span className="text-[#E8EFF4] font-medium">
                  ~{Math.round(paceComparison.conservative.revisionMonths)} months
                </span>{' '}
                pure revision before Feb {examYear}.
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* Global 2-Week Ramp-In Recommendation */}
      {rampPlan && rampPlan.isActive && (
        <section className="card-elevated rounded-2xl p-5 border border-[#F59E0B]/30 bg-[#F59E0B]/[0.05]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#FCD34D]">
                Ramp Week {rampPlan.weekNumber} of 2 · Day {rampPlan.dayInRamp} of 14
              </div>
              <h3 className="font-display text-lg font-semibold text-[#F4FAFC]">
                Do not jump straight to {rampPlan.targetHours} hrs/day from day one
              </h3>
              <p className="text-xs text-[#B7C6D2] leading-relaxed">
                Week 1 (days 1–7):{' '}
                <span className="font-mono text-[#F4FAFC] tabular-nums">
                  {Math.round(rampPlan.targetHours * 0.7 * 10) / 10} hrs/day
                </span>{' '}
                (70%) · Week 2 (days 8–14):{' '}
                <span className="font-mono text-[#F4FAFC] tabular-nums">
                  {Math.round(rampPlan.targetHours * 0.85 * 10) / 10} hrs/day
                </span>{' '}
                (85%) · Full{' '}
                <span className="font-mono text-[#F4FAFC] tabular-nums">
                  {rampPlan.targetHours} hrs/day
                </span>{' '}
                starts{' '}
                <span className="text-[#E8EFF4] font-medium">
                  {formatShortDate(rampPlan.fullTargetDate)}
                </span>
                . Any time you change your daily target in Settings, this ramp resets automatically.
              </p>
            </div>
            <div className="shrink-0 md:text-right">
              <div className="text-[11px] text-[#9DB1C0]">Recommended today</div>
              <div className="font-mono text-3xl font-semibold text-[#FCD34D] tabular-nums">
                {rampPlan.recommendedDailyHours}h
              </div>
              <div className="text-[11px] font-mono text-[#9DB1C0] tabular-nums">
                {rampPlan.percentOfTarget}% of {rampPlan.targetHours}h target
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Plan Verification Note */}
      <section className="card-elevated rounded-2xl px-5 py-4 flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <div className="text-xs font-medium text-[#2DD4BF]">Plan Verification</div>
          <p className="text-xs sm:text-sm text-[#B7C6D2] leading-relaxed italic">
            “This timeline was cross-checked against two independent methods — a subject-hour
            breakdown and my coaching institute’s own sequencing plan. Both converge on a similar
            finish window, so the plan itself is solid. The only real variable left is daily
            execution.”
          </p>
        </div>
      </section>

      {/* Current Active Block & Honest Pace Audit */}
      <section className="card-elevated rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs text-[#8FA3B2]">
              Current active block ·{' '}
              {metrics.block.kind === 'test_series' ? 'Dedicated Test Series Stage' : 'Core Study Block'}
              {' · '}
              <span className="font-mono tabular-nums">
                {formatShortDate(metrics.block.startDate)} → {formatShortDate(metrics.block.endDate)}
              </span>
            </div>
            <h3 className="font-display text-2xl font-semibold text-[#F4FAFC]">
              {metrics.block.title}
            </h3>
            <p className="text-sm text-[#95A9B8]">{metrics.block.subtitle}</p>
          </div>
          <div className={`flex items-center gap-1.5 text-sm font-semibold shrink-0 ${paceColor}`}>
            {metrics.status === 'ahead' ? (
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            ) : metrics.status === 'behind' ? (
              <TrendingDown className="w-4 h-4" aria-hidden="true" />
            ) : null}
            <span>{paceLabel}</span>
            <span className="font-mono text-xs tabular-nums">
              ({metrics.deltaHours >= 0 ? '+' : ''}
              {metrics.deltaHours}h)
            </span>
          </div>
        </div>

        {/* Days elapsed / days in phase progress bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#8FA3B2]">Time elapsed in block</span>
            <span className="font-mono text-[#E8EFF4] tabular-nums">
              Day {metrics.elapsedDays} of {metrics.block.plannedDays} ({blockProgressPct}%)
            </span>
          </div>
          <div className="h-2 w-full bg-[#1C2A34] rounded-full overflow-hidden">
            <motion.div
              initial={prefersReduced ? false : { scaleX: 0 }}
              animate={{ scaleX: blockProgressPct / 100 }}
              transition={{ duration: 0.5, ease: OC_EASE }}
              style={{ transformOrigin: 'left center' }}
              className={`h-full w-full rounded-full ${
                metrics.block.kind === 'test_series' ? 'bg-[#38BDF8]' : 'bg-[#14B8A6]'
              }`}
            />
          </div>
        </div>

        {/* Honest 3-column metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="rounded-xl bg-[#0C1216] border border-[#1D2B35] p-4">
            <div className="text-xs text-[#8FA3B2]">Logged vs Expected (Block)</div>
            <div className="font-mono text-2xl font-semibold text-[#F4FAFC] tabular-nums mt-1">
              {metrics.loggedInBlock}h
              <span className="text-sm text-[#7B90A0] font-normal"> / {metrics.expectedInBlock}h expected</span>
            </div>
            <div className="h-1.5 w-full bg-[#1C2A34] rounded-full overflow-hidden mt-2.5">
              <motion.div
                initial={prefersReduced ? false : { scaleX: 0 }}
                animate={{ scaleX: blockHoursPct / 100 }}
                transition={{ duration: 0.45, ease: OC_EASE }}
                style={{ transformOrigin: 'left center' }}
                className={`h-full w-full rounded-full ${
                  metrics.status === 'behind'
                    ? 'bg-[#F87171]'
                    : metrics.status === 'ahead'
                      ? 'bg-[#34D399]'
                      : 'bg-[#F59E0B]'
                }`}
              />
            </div>
            <div className="text-[11px] font-mono text-[#7B90A0] mt-1.5 tabular-nums">
              {metrics.block.hours}h total in this block · {metrics.loggedTotalSinceStart}h logged since start
            </div>
          </div>

          <div className="rounded-xl bg-[#0C1216] border border-[#1D2B35] p-4">
            <div className="text-xs text-[#8FA3B2]">Daily Avg Needed (Live)</div>
            <div className="font-mono text-2xl font-semibold text-[#F4FAFC] tabular-nums mt-1">
              {metrics.requiredDailyAvg} hrs/day
            </div>
            <p className="text-xs text-[#9DB1C0] mt-1.5 leading-snug">
              You need{' '}
              <span className="font-mono text-[#E8EFF4] tabular-nums">{metrics.requiredDailyAvg} hrs/day</span>{' '}
              for the remaining{' '}
              <span className="font-mono text-[#E8EFF4] tabular-nums">{metrics.remainingDays} days</span>{' '}
              to finish this block on time.
            </p>
          </div>

          <div className="rounded-xl bg-[#0C1216] border border-[#1D2B35] p-4">
            <div className="text-xs text-[#8FA3B2]">Honest Accountability</div>
            <div className="font-mono text-2xl font-semibold text-[#F4FAFC] tabular-nums mt-1">
              {missedSinceStart} {missedSinceStart === 1 ? 'zero day' : 'zero days'}
            </div>
            <p className="text-xs text-[#9DB1C0] mt-1.5 leading-snug">
              {metrics.status === 'behind'
                ? `You are ${Math.abs(metrics.deltaHours)}h behind target. Cut escape time before adding hours.`
                : metrics.status === 'ahead'
                  ? `You are ${metrics.deltaHours}h ahead. Do not raise the target impulsively — keep consistency.`
                  : 'Right on target. Protect sleep and tomorrow’s locked block.'}
            </p>
          </div>
        </div>

        {metrics.projectedFinishText && (
          <p className="text-xs font-mono text-[#8FA3B2] pt-1 border-t border-[#1D2B35]">
            {metrics.projectedFinishText}
          </p>
        )}
      </section>

      {/* Continuous Aptitude Progress Bar */}
      <section className="card-elevated rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[#2DD4BF] font-medium">
              Ongoing Habit (Non-blocking) · 15–20 min/day, every day, regardless of segment
            </div>
            <h3 className="font-display text-base font-semibold text-[#F4FAFC] mt-0.5">
              General Aptitude — {APTITUDE_RAW_HOURS} raw ({APTITUDE_2X_HOURS} hrs at 2x)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => handleAdjustAptitude(-0.25)}
              aria-label="Subtract 15 minutes from Aptitude"
              className="min-h-[34px] px-2.5 rounded-lg bg-[#0C1216] border border-[#283B48] text-xs text-[#9DB1C0] hover:text-[#E8EFF4] flex items-center gap-1 cursor-pointer"
            >
              <Minus className="w-3 h-3" aria-hidden="true" />
              <span>15m</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => handleAdjustAptitude(0.25)}
              className="min-h-[34px] px-3 rounded-lg bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] text-xs font-medium text-[#E8EFF4] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>+15m</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => handleAdjustAptitude(1 / 3)}
              className="min-h-[34px] px-3 rounded-lg bg-[#14B8A6]/15 hover:bg-[#14B8A6]/25 border border-[#14B8A6]/35 text-xs font-medium text-[#2DD4BF] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>+20m</span>
            </motion.button>
            <button
              type="button"
              onClick={() => {
                setShowAptEdit((v) => !v);
                setAptInput(String(blueprintState.aptitudeHoursLogged));
              }}
              className="min-h-[34px] px-2.5 rounded-lg text-xs text-[#8FA3B2] hover:text-[#E8EFF4] cursor-pointer"
            >
              Edit
            </button>
          </div>
        </div>

        <div className="h-2 w-full bg-[#1C2A34] rounded-full overflow-hidden">
          <motion.div
            initial={prefersReduced ? false : { scaleX: 0 }}
            animate={{ scaleX: aptPct / 100 }}
            transition={{ duration: 0.45, ease: OC_EASE }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full bg-[#A78BFA] rounded-full"
          />
        </div>
        <div className="flex items-center justify-between text-xs font-mono text-[#8FA3B2] tabular-nums">
          <span>{blueprintState.aptitudeHoursLogged} / {APTITUDE_2X_HOURS} hrs logged ({aptPct}%)</span>
          <span>{Math.max(0, Math.round((APTITUDE_2X_HOURS - blueprintState.aptitudeHoursLogged) * 10) / 10)} hrs left</span>
        </div>

        {showAptEdit && (
          <div className="flex items-center gap-2 pt-1">
            <input
              type="number"
              step={0.25}
              min={0}
              value={aptInput}
              onChange={(e) => setAptInput(e.target.value)}
              placeholder="Total hrs"
              aria-label="Aptitude hours logged"
              className="w-28 min-h-[36px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-xs text-[#E8EFF4]"
            />
            <button
              type="button"
              onClick={handleSaveAptitudeManual}
              className="min-h-[36px] px-3 rounded-lg bg-[#14B8A6] text-[#061314] text-xs font-semibold cursor-pointer"
            >
              Set hours
            </button>
          </div>
        )}
      </section>

      {/* Full Segment & Test Series Roadmap */}
      <section className="card-elevated rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F4FAFC]">
              Full Timeline ({selectedPace} hrs/day pace · ~{schedule.totalTechnicalDays} days / ~{Math.round((schedule.totalTechnicalDays / 30) * 10) / 10} months)
            </h3>
            <p className="text-xs text-[#8FA3B2] mt-0.5">
              Test series blocks are shown separately from core lecture + PYQ stages.
            </p>
          </div>
          <div className="text-xs font-mono text-[#8FA3B2] tabular-nums">
            Tech: {totals.technicalTotal}h · Apt: {totals.aptitude2xTotal}h · Total: ~{totals.grandTotal}h
          </div>
        </div>

        <div className="space-y-2.5">
          {schedule.blocks.map((block) => {
            const isActive = block.id === metrics.block.id && !metrics.isAfterAllBlocks;
            const isDone = today > block.endDate;
            return (
              <div
                key={block.id}
                className={`rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  isActive
                    ? 'bg-[#14B8A6]/10 border-[#14B8A6]/45'
                    : block.kind === 'test_series'
                      ? 'bg-[#0C1216] border-[#284052]'
                      : 'bg-[#0C1216] border-[#1D2B35]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-medium ${
                        block.kind === 'test_series' ? 'text-[#7DD3FC]' : 'text-[#F4FAFC]'
                      }`}
                    >
                      {block.title}
                    </span>
                    {isActive && <span className="text-[11px] font-mono text-[#2DD4BF]">· Current</span>}
                    {isDone && !isActive && <span className="text-[11px] font-mono text-[#6EE7B7]">· Window ended</span>}
                  </div>
                  <p className="text-xs text-[#8FA3B2] mt-0.5 truncate">{block.subtitle}</p>
                </div>
                <div className="text-xs font-mono text-[#D2DFE8] tabular-nums shrink-0 sm:text-right">
                  <div>
                    {formatShortDate(block.startDate)} → {formatShortDate(block.endDate)}
                  </div>
                  <div className="text-[#7B90A0]">
                    {block.plannedDays}d · {block.hours}h
                  </div>
                </div>
              </div>
            );
          })}

          {/* Revision & Mocks Phase */}
          <div className="rounded-xl p-3.5 border border-[#34D399]/25 bg-[#34D399]/[0.04] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-sm font-medium text-[#6EE7B7]">
                Revision, Deferred Tests &amp; Full-Length Mocks
              </div>
              <p className="text-xs text-[#9DB1C0] mt-0.5">
                Full-syllabus revision, PYQ re-practice, subject-wise test series for EMFT / Comm / EDC, and weekly full-length mocks for weak-area hunting.
              </p>
            </div>
            <div className="text-xs font-mono text-[#D2DFE8] tabular-nums shrink-0 sm:text-right">
              <div>
                {formatShortDate(revisionStartDate)}, {revisionStartDate.slice(0, 4)} → Jan {examYear}
              </div>
              <div className="text-[#7B90A0]">
                ~{Math.round(
                  (selectedPace === CONSERVATIVE_DAILY_PACE
                    ? paceComparison.conservative.revisionMonths
                    : paceComparison.ambitious.revisionMonths),
                )}{' '}
                months
              </div>
            </div>
          </div>

          {/* Exam Month */}
          <div className="rounded-xl p-3.5 border border-[#1D2B35] bg-[#0C1216] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-sm font-medium text-[#E8EFF4]">
                Exam Month (Feb {examYear})
              </div>
              <p className="text-xs text-[#8FA3B2] mt-0.5">
                Light revision only, formula sheets &amp; error log, protect sleep.
              </p>
            </div>
            <div className="text-xs font-mono text-[#9DB1C0] tabular-nums shrink-0">
              Exam: {formatShortDate(settings.gateExamDate)}, {examYear}
            </div>
          </div>
        </div>
      </section>

      {/* All 9 Subjects — 3-Stage Tracker */}
      <section className="card-elevated rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F4FAFC]">
              All 9 Technical Subjects — 3 Stages
            </h3>
            <p className="text-xs text-[#8FA3B2] mt-0.5">
              Tap any stage button to cycle: Not started → In progress → Done. Raw hours watched at 2x + 50% PYQs.
            </p>
          </div>
          <div className="text-xs font-mono text-[#2DD4BF] tabular-nums">
            {completedStagesCount}/{totalTrackableStages} stages done
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1D2B35] text-[11px] uppercase tracking-wide text-[#7B90A0]">
                <th className="py-2.5 pr-3 font-medium">Subject</th>
                <th className="py-2.5 px-2 font-medium">Seg</th>
                <th className="py-2.5 px-2 font-medium">Hours (2x + PYQ + TS)</th>
                <th className="py-2.5 px-2 font-medium">Lectures</th>
                <th className="py-2.5 px-2 font-medium">PYQs</th>
                <th className="py-2.5 pl-2 font-medium">Test Series</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2B35] text-sm">
              {totals.subjects.map((row) => {
                const prog = blueprintState.subjectProgress[row.spec.id] ?? {
                  lectures: 'not_started',
                  pyqs: 'not_started',
                  testSeries: 'not_started',
                };
                return (
                  <tr key={row.spec.id}>
                    <td className="py-3 pr-3">
                      <div className="font-medium text-[#E8EFF4]">{row.spec.name}</div>
                      <div className="text-[11px] font-mono text-[#7B90A0] tabular-nums">
                        {row.rawRemaining}h raw rem
                        {row.spec.rawCompletedHours > 0 ? ` (${row.spec.rawCompletedHours}h done)` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-2 font-mono text-xs text-[#9DB1C0] tabular-nums">
                      Seg {row.spec.segment}
                    </td>
                    <td className="py-3 px-2 font-mono text-xs text-[#D2DFE8] tabular-nums">
                      {row.lecture2xHours} + {row.pyqHours}
                      {row.testSeriesHours > 0 ? ` + ${row.testSeriesHours}` : ''} ={' '}
                      <span className="text-[#F4FAFC] font-medium">{row.totalHours}h</span>
                    </td>
                    <td className="py-3 px-2">
                      <button
                        type="button"
                        onClick={() => handleCycleStage(row.spec.id, 'lectures')}
                        className={`min-h-[34px] px-3 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${STAGE_STYLE[prog.lectures]}`}
                      >
                        {STAGE_STATUS_LABEL[prog.lectures]}
                      </button>
                    </td>
                    <td className="py-3 px-2">
                      <button
                        type="button"
                        onClick={() => handleCycleStage(row.spec.id, 'pyqs')}
                        className={`min-h-[34px] px-3 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${STAGE_STYLE[prog.pyqs]}`}
                      >
                        {STAGE_STATUS_LABEL[prog.pyqs]}
                      </button>
                    </td>
                    <td className="py-3 pl-2">
                      {row.spec.testSeriesDeferred ? (
                        <span className="text-xs text-[#8FA3B2]">
                          Deferred to Oct–Jan revision phase
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCycleStage(row.spec.id, 'testSeries')}
                          className={`min-h-[34px] px-3 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${STAGE_STYLE[prog.testSeries]}`}
                        >
                          {STAGE_STATUS_LABEL[prog.testSeries]}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="md:hidden space-y-3">
          {totals.subjects.map((row) => {
            const prog = blueprintState.subjectProgress[row.spec.id] ?? {
              lectures: 'not_started',
              pyqs: 'not_started',
              testSeries: 'not_started',
            };
            return (
              <div
                key={row.spec.id}
                className="rounded-xl bg-[#0C1216] border border-[#1D2B35] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-[#E8EFF4]">{row.spec.name}</div>
                    <div className="text-[11px] font-mono text-[#7B90A0] tabular-nums">
                      Seg {row.spec.segment} · {row.rawRemaining}h raw rem · {row.totalHours}h total
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleCycleStage(row.spec.id, 'lectures')}
                    className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${STAGE_STYLE[prog.lectures]}`}
                  >
                    Lec: {STAGE_STATUS_LABEL[prog.lectures]}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCycleStage(row.spec.id, 'pyqs')}
                    className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${STAGE_STYLE[prog.pyqs]}`}
                  >
                    PYQs: {STAGE_STATUS_LABEL[prog.pyqs]}
                  </button>
                </div>
                {row.spec.testSeriesDeferred ? (
                  <div className="text-xs text-[#8FA3B2] pt-0.5">
                    Test Series: Deferred to Oct–Jan revision phase
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleCycleStage(row.spec.id, 'testSeries')}
                    className={`w-full min-h-[38px] px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${STAGE_STYLE[prog.testSeries]}`}
                  >
                    Test Series: {STAGE_STATUS_LABEL[prog.testSeries]}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Editable "Why this matters" Note */}
      <section className="card-elevated rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F4FAFC]">
              Why this matters
            </h3>
            <p className="text-xs text-[#8FA3B2] mt-0.5">
              Keep this honest and visible for days when you want to negotiate your way out.
            </p>
          </div>
          {whySaved && (
            <span className="flex items-center gap-1 text-xs text-[#6EE7B7]">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Saved
            </span>
          )}
        </div>
        <textarea
          rows={3}
          value={whyDraft}
          onChange={(e) => setWhyDraft(e.target.value)}
          placeholder="Write why this matters to you..."
          className="w-full bg-[#0C1216] border border-[#283B48] rounded-xl px-3.5 py-2.5 text-sm text-[#E8EFF4] leading-relaxed focus:outline-none focus:border-[#14B8A6]"
        />
        <div className="flex justify-end">
          <motion.button
            type="button"
            whileTap={TAP_SCALE}
            disabled={saving}
            onClick={handleSaveWhy}
            className="min-h-[40px] px-4 rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save note</span>
          </motion.button>
        </div>
      </section>
    </div>
  );
}
