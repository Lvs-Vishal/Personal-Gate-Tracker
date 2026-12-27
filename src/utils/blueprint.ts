import { addDays, diffDays, formatShortDate } from './dateAndStats.ts';
import type {
  BlueprintStateData,
  DailyEntryData,
  RampStateData,
  SubjectStageStatus,
} from '../types.ts';

export type TechnicalSubjectId =
  | 'network_theory'
  | 'analog_electronics'
  | 'digital_electronics'
  | 'engineering_math'
  | 'control_systems'
  | 'signals_systems'
  | 'emft'
  | 'communication_systems'
  | 'edc';

export interface BlueprintSubjectSpec {
  id: TechnicalSubjectId;
  name: string;
  segment: 1 | 2 | 3;
  rawLectureHours: number;
  rawCompletedHours: number;
  pyqMultiplier: number; // ~0.5 of 2x lecture hours
  testSeriesHours: number; // 12h for first 6 subjects, 0 (deferred) for last 3
  testSeriesDeferred: boolean;
}

export const APTITUDE_RAW_HOURS = 65;
export const APTITUDE_2X_HOURS = APTITUDE_RAW_HOURS / 2; // 32.5h
export const CHOSEN_DAILY_PACE = 6;
export const CONSERVATIVE_DAILY_PACE = 3.5;

export const BLUEPRINT_SUBJECTS: BlueprintSubjectSpec[] = [
  // Segment 1 (~39 days at 6 hrs/day)
  {
    id: 'network_theory',
    name: 'Network Theory',
    segment: 1,
    rawLectureHours: 100,
    rawCompletedHours: 12.5,
    pyqMultiplier: 0.5,
    testSeriesHours: 12,
    testSeriesDeferred: false,
  },
  {
    id: 'analog_electronics',
    name: 'Analog Electronics',
    segment: 1,
    rawLectureHours: 100,
    rawCompletedHours: 0,
    pyqMultiplier: 0.5,
    testSeriesHours: 12,
    testSeriesDeferred: false,
  },
  {
    id: 'digital_electronics',
    name: 'Digital Electronics',
    segment: 1,
    rawLectureHours: 75,
    rawCompletedHours: 0,
    pyqMultiplier: 0.5,
    testSeriesHours: 12,
    testSeriesDeferred: false,
  },
  // Segment 2 (~57 days at 6 hrs/day)
  {
    id: 'engineering_math',
    name: 'Engineering Mathematics',
    segment: 2,
    rawLectureHours: 172,
    rawCompletedHours: 0,
    pyqMultiplier: 0.5,
    testSeriesHours: 12,
    testSeriesDeferred: false,
  },
  {
    id: 'control_systems',
    name: 'Control Systems',
    segment: 2,
    rawLectureHours: 100,
    rawCompletedHours: 0,
    pyqMultiplier: 0.5,
    testSeriesHours: 12,
    testSeriesDeferred: false,
  },
  {
    id: 'signals_systems',
    name: 'Signals & Systems',
    segment: 2,
    rawLectureHours: 135,
    rawCompletedHours: 0,
    pyqMultiplier: 0.5,
    testSeriesHours: 12,
    testSeriesDeferred: false,
  },
  // Segment 3 (~32 days at 6 hrs/day)
  {
    id: 'emft',
    name: 'EMFT',
    segment: 3,
    rawLectureHours: 90,
    rawCompletedHours: 0,
    pyqMultiplier: 0.5,
    testSeriesHours: 0,
    testSeriesDeferred: true,
  },
  {
    id: 'communication_systems',
    name: 'Communication Systems',
    segment: 3,
    rawLectureHours: 100,
    rawCompletedHours: 0,
    pyqMultiplier: 0.5,
    testSeriesHours: 0,
    testSeriesDeferred: true,
  },
  {
    id: 'edc',
    name: 'Electronic Devices & Circuits',
    segment: 3,
    rawLectureHours: 66,
    rawCompletedHours: 0,
    pyqMultiplier: 0.5,
    testSeriesHours: 0,
    testSeriesDeferred: true,
  },
];

export interface SubjectHourBreakdown {
  spec: BlueprintSubjectSpec;
  rawRemaining: number;
  lecture2xHours: number;
  pyqHours: number;
  coreTotalHours: number;
  testSeriesHours: number;
  totalHours: number;
}

export function getSubjectBreakdown(spec: BlueprintSubjectSpec): SubjectHourBreakdown {
  const rawRemaining = Math.max(0, spec.rawLectureHours - spec.rawCompletedHours);
  const lecture2xHours = round1(rawRemaining / 2);
  const pyqHours = round1(lecture2xHours * spec.pyqMultiplier);
  const coreTotalHours = round1(lecture2xHours + pyqHours);
  const testSeriesHours = spec.testSeriesHours;
  return {
    spec,
    rawRemaining,
    lecture2xHours,
    pyqHours,
    coreTotalHours,
    testSeriesHours,
    totalHours: round1(coreTotalHours + testSeriesHours),
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function getBlueprintTotals() {
  const rows = BLUEPRINT_SUBJECTS.map(getSubjectBreakdown);
  const lecture2xTotal = round1(rows.reduce((s, r) => s + r.lecture2xHours, 0));
  const pyqTotal = round1(rows.reduce((s, r) => s + r.pyqHours, 0));
  const testSeriesTotal = round1(rows.reduce((s, r) => s + r.testSeriesHours, 0));
  const technicalTotal = round1(lecture2xTotal + pyqTotal + testSeriesTotal);
  const grandTotal = round1(technicalTotal + APTITUDE_2X_HOURS);
  return {
    subjects: rows,
    lecture2xTotal,
    pyqTotal,
    testSeriesTotal,
    aptitude2xTotal: APTITUDE_2X_HOURS,
    technicalTotal,
    grandTotal,
  };
}

export interface BlueprintBlock {
  id: string;
  segmentNumber: 1 | 2 | 3;
  kind: 'core' | 'test_series';
  title: string;
  subtitle: string;
  hours: number;
  plannedDays: number;
  startDate: string;
  endDate: string;
  cumulativeStartHours: number;
  cumulativeEndHours: number;
}

export function buildBlueprintSchedule(
  startDate: string,
  dailyPace: number = CHOSEN_DAILY_PACE,
): {
  blocks: BlueprintBlock[];
  segments: Array<{
    segmentNumber: 1 | 2 | 3;
    title: string;
    totalHours: number;
    plannedDays: number;
    startDate: string;
    endDate: string;
    subjectNames: string[];
    includesTestSeries: boolean;
  }>;
  technicalEndDate: string;
  totalTechnicalDays: number;
} {
  const pace = Math.max(0.5, dailyPace);
  const totals = getBlueprintTotals();

  const segMeta: Record<1 | 2 | 3, { title: string; subjects: SubjectHourBreakdown[] }> = {
    1: {
      title: 'Segment 1',
      subjects: totals.subjects.filter((r) => r.spec.segment === 1),
    },
    2: {
      title: 'Segment 2',
      subjects: totals.subjects.filter((r) => r.spec.segment === 2),
    },
    3: {
      title: 'Segment 3',
      subjects: totals.subjects.filter((r) => r.spec.segment === 3),
    },
  };

  const blocks: BlueprintBlock[] = [];
  const segments: Array<{
    segmentNumber: 1 | 2 | 3;
    title: string;
    totalHours: number;
    plannedDays: number;
    startDate: string;
    endDate: string;
    subjectNames: string[];
    includesTestSeries: boolean;
  }> = [];

  let cursorDate = startDate;
  let cumHours = 0;

  ([1, 2, 3] as const).forEach((segNum) => {
    const meta = segMeta[segNum];
    const coreHours = round1(meta.subjects.reduce((s, r) => s + r.coreTotalHours, 0));
    const tsHours = round1(meta.subjects.reduce((s, r) => s + r.testSeriesHours, 0));
    const coreDays = Math.max(1, Math.round(coreHours / pace));
    const segStart = cursorDate;

    const coreEnd = addDays(cursorDate, coreDays - 1);
    blocks.push({
      id: `seg-${segNum}-core`,
      segmentNumber: segNum,
      kind: 'core',
      title: `Segment ${segNum} — Lectures & PYQs`,
      subtitle: meta.subjects.map((m) => m.spec.name).join(', '),
      hours: coreHours,
      plannedDays: coreDays,
      startDate: cursorDate,
      endDate: coreEnd,
      cumulativeStartHours: round1(cumHours),
      cumulativeEndHours: round1(cumHours + coreHours),
    });
    cumHours = round1(cumHours + coreHours);
    cursorDate = addDays(coreEnd, 1);

    let segEnd = coreEnd;
    let totalSegDays = coreDays;

    if (tsHours > 0) {
      const tsDays = Math.max(1, Math.round(tsHours / pace));
      const tsEnd = addDays(cursorDate, tsDays - 1);
      blocks.push({
        id: `seg-${segNum}-tests`,
        segmentNumber: segNum,
        kind: 'test_series',
        title: `Segment ${segNum} — Test Series`,
        subtitle: `Subject-wise tests for ${meta.subjects.map((m) => m.spec.name).join(', ')}`,
        hours: tsHours,
        plannedDays: tsDays,
        startDate: cursorDate,
        endDate: tsEnd,
        cumulativeStartHours: round1(cumHours),
        cumulativeEndHours: round1(cumHours + tsHours),
      });
      cumHours = round1(cumHours + tsHours);
      cursorDate = addDays(tsEnd, 1);
      segEnd = tsEnd;
      totalSegDays += tsDays;
    }

    segments.push({
      segmentNumber: segNum,
      title: meta.title,
      totalHours: round1(coreHours + tsHours),
      plannedDays: totalSegDays,
      startDate: segStart,
      endDate: segEnd,
      subjectNames: meta.subjects.map((m) => m.spec.name),
      includesTestSeries: tsHours > 0,
    });
  });

  const technicalEndDate = blocks[blocks.length - 1]?.endDate ?? startDate;
  const totalTechnicalDays = diffDays(startDate, technicalEndDate) + 1;

  return {
    blocks,
    segments,
    technicalEndDate,
    totalTechnicalDays,
  };
}

export function getPaceComparison(startDate: string, gateExamDate: string) {
  const ambitious = buildBlueprintSchedule(startDate, CHOSEN_DAILY_PACE);
  const conservative = buildBlueprintSchedule(startDate, CONSERVATIVE_DAILY_PACE);
  const revEnd = addDays(gateExamDate, -1);

  const ambitiousRevisionDays = Math.max(0, diffDays(ambitious.technicalEndDate, revEnd));
  const conservativeRevisionDays = Math.max(0, diffDays(conservative.technicalEndDate, revEnd));

  return {
    ambitious: {
      dailyPace: CHOSEN_DAILY_PACE,
      totalDays: ambitious.totalTechnicalDays,
      finishDate: ambitious.technicalEndDate,
      revisionMonths: Math.round((ambitiousRevisionDays / 30.4) * 10) / 10,
      revisionDays: ambitiousRevisionDays,
    },
    conservative: {
      dailyPace: CONSERVATIVE_DAILY_PACE,
      totalDays: conservative.totalTechnicalDays,
      finishDate: conservative.technicalEndDate,
      revisionMonths: Math.round((conservativeRevisionDays / 30.4) * 10) / 10,
      revisionDays: conservativeRevisionDays,
    },
  };
}

export type PaceStatus = 'ahead' | 'on_pace' | 'behind';

export interface ActiveBlockMetrics {
  block: BlueprintBlock;
  elapsedDays: number;
  remainingDays: number;
  loggedTotalSinceStart: number;
  loggedInBlock: number;
  expectedInBlock: number;
  deltaHours: number;
  status: PaceStatus;
  requiredDailyAvg: number;
  isAfterAllBlocks: boolean;
  isBeforeStart: boolean;
  projectedFinishText: string | null;
}

export function computeActiveBlockMetrics(
  startDate: string,
  today: string,
  dailyEntries: DailyEntryData[],
  dailyPace: number = CHOSEN_DAILY_PACE,
): ActiveBlockMetrics {
  const schedule = buildBlueprintSchedule(startDate, dailyPace);
  const loggedTotalSinceStart = round1(
    dailyEntries
      .filter((e) => e.date >= startDate && e.date <= today)
      .reduce((acc, e) => acc + (Number(e.studyHours) || 0), 0),
  );

  const firstBlock = schedule.blocks[0];
  const lastBlock = schedule.blocks[schedule.blocks.length - 1];
  const isBeforeStart = today < startDate;
  const isAfterAllBlocks = today > lastBlock.endDate;

  // Choose active block by date (or clamp to first/last)
  const block = isBeforeStart
    ? firstBlock
    : isAfterAllBlocks
      ? lastBlock
      : schedule.blocks.find((b) => today >= b.startDate && today <= b.endDate) ?? lastBlock;

  const elapsedDays = isBeforeStart
    ? 0
    : Math.min(block.plannedDays, Math.max(1, diffDays(block.startDate, today) + 1));
  const remainingDays = isBeforeStart
    ? block.plannedDays
    : Math.max(1, diffDays(today, block.endDate) + 1);

  const loggedInBlock = round1(
    Math.max(0, Math.min(block.hours, loggedTotalSinceStart - block.cumulativeStartHours)),
  );
  const completedDaysInBlock = isBeforeStart ? 0 : Math.max(0, elapsedDays - 1);
  const expectedInBlock = round1((completedDaysInBlock / block.plannedDays) * block.hours);
  const deltaHours = round1(loggedInBlock - expectedInBlock);

  const status: PaceStatus =
    deltaHours >= 0.5 ? 'ahead' : deltaHours <= -0.5 ? 'behind' : 'on_pace';

  const hoursLeftInBlock = Math.max(0, round1(block.hours - loggedInBlock));
  const requiredDailyAvg = round1(hoursLeftInBlock / remainingDays);

  const totalElapsedPlan = Math.max(0, diffDays(startDate, today) + 1);
  let projectedFinishText: string | null = null;
  if (totalElapsedPlan >= 2 && loggedTotalSinceStart > 0) {
    const actualAvg = loggedTotalSinceStart / totalElapsedPlan;
    const totalTechHours = getBlueprintTotals().technicalTotal;
    const remTech = Math.max(0, totalTechHours - loggedTotalSinceStart);
    const daysToFinish = Math.ceil(remTech / actualAvg);
    const finishIso = addDays(today, daysToFinish);
    projectedFinishText = `At your actual ${round1(actualAvg)} hrs/day average, syllabus completes around ${formatShortDate(finishIso)}, ${finishIso.slice(0, 4)}.`;
  }

  return {
    block,
    elapsedDays,
    remainingDays,
    loggedTotalSinceStart,
    loggedInBlock,
    expectedInBlock,
    deltaHours,
    status,
    requiredDailyAvg,
    isAfterAllBlocks,
    isBeforeStart,
    projectedFinishText,
  };
}

export interface ActiveRampPlan {
  isActive: boolean;
  weekNumber: 1 | 2 | 3;
  dayInRamp: number;
  recommendedDailyHours: number;
  targetHours: number;
  percentOfTarget: number;
  startedAtDate: string;
  fullTargetDate: string;
}

export function getActiveRampPlan(
  targetHours: number,
  rampState: RampStateData | null | undefined,
  today: string,
): ActiveRampPlan | null {
  if (!rampState || !rampState.startedAtDate) return null;
  const dayInRamp = diffDays(rampState.startedAtDate, today) + 1;
  if (dayInRamp < 1) return null;

  const effectiveTarget = rampState.targetHours > 0 ? rampState.targetHours : targetHours;
  const fullTargetDate = addDays(rampState.startedAtDate, 14);
  if (dayInRamp > 14) {
    return {
      isActive: false,
      weekNumber: 3,
      dayInRamp,
      recommendedDailyHours: effectiveTarget,
      targetHours: effectiveTarget,
      percentOfTarget: 100,
      startedAtDate: rampState.startedAtDate,
      fullTargetDate,
    };
  }

  const weekNumber: 1 | 2 = dayInRamp <= 7 ? 1 : 2;
  const ratio = weekNumber === 1 ? 0.7 : 0.85;
  return {
    isActive: true,
    weekNumber,
    dayInRamp,
    recommendedDailyHours: round1(effectiveTarget * ratio),
    targetHours: effectiveTarget,
    percentOfTarget: weekNumber === 1 ? 70 : 85,
    startedAtDate: rampState.startedAtDate,
    fullTargetDate,
  };
}

export function buildDefaultBlueprintState(startDate: string): BlueprintStateData {
  const subjectProgress: BlueprintStateData['subjectProgress'] = {};
  for (const s of BLUEPRINT_SUBJECTS) {
    subjectProgress[s.id] = {
      lectures: s.id === 'network_theory' ? 'in_progress' : 'not_started',
      pyqs: 'not_started',
      testSeries: 'not_started',
    };
  }

  return {
    startDate,
    selectedPace: CHOSEN_DAILY_PACE,
    aptitudeHoursLogged: 0,
    whyThisMatters:
      'Financial freedom, a real VLSI career, and getting back to who I was before everything got hard.',
    subjectProgress,
    rampState: {
      previousHours: 4,
      targetHours: CHOSEN_DAILY_PACE,
      startedAtDate: startDate,
    },
  };
}

export const NEXT_STAGE_STATUS: Record<SubjectStageStatus, SubjectStageStatus> = {
  not_started: 'in_progress',
  in_progress: 'done',
  done: 'not_started',
};

export const STAGE_STATUS_LABEL: Record<SubjectStageStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
};
