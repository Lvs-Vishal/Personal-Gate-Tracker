import type {
  BootstrapPayload,
  DailyEntryData,
  SeasonGoals,
  TaskCategory,
  TaskStatus,
  UserSettingsData,
} from '../types.ts';
import { addDays, APP_START_DATE, SEASON_1_START_DATE } from './dateAndStats.ts';
import { buildDefaultBlueprintState } from './blueprint.ts';

export const DEFAULT_SUBJECTS = [
  'Network Analysis',
  'Analog Electronics',
  'Digital Electronics',
];

export const DEFAULT_BREAK_MENU = [
  'Drink a full glass of water',
  '20 pushups or 25 bodyweight squats',
  'Neck, shoulder, and hamstring stretch (5 min)',
  'Tidy desk and clear loose papers',
  '4-7-8 box breathing by the window',
  'Walk around the room without your phone',
];

export const DEFAULT_SETTINGS: UserSettingsData = {
  gateExamDate: '2028-02-05',
  dailyStudyTargetHours: 6,
  weeklyStudyTargetHours: 42,
  targetWakeTime: '06:30',
  targetSleepTime: '23:00',
  subjects: DEFAULT_SUBJECTS,
  breakMenu: DEFAULT_BREAK_MENU,
  monthlyOutsideFoodLimit: 2,
  weeklyExerciseTarget: 3,
  pomodoroFocusMin: 45,
  pomodoroBreakMin: 10,
};

export const SEASON_1_GOALS: SeasonGoals = {
  workMainQuest: 'Complete Network Analysis, Analog Electronics, and Digital Electronics (lectures + PYQs)',
  lifeMainQuest: 'Fix sleep schedule — consistent bedtime/wake time and phone kept out of bed',
  sideQuests: [
    'Exercise (3x/week scaling to 5x/week)',
    'Diet (maximum 2 outside meals per month)',
    'Porn reduction (gradual step-down toward 1x/week)',
  ],
  maintenanceHabits: [
    'Guitar',
    'Reading',
    'Journaling',
    'Meditation',
    'Family time',
    'Room cleanliness',
    'Friendships',
    'Gaming (weekends only)',
  ],
  targetHours: 280,
};

export interface SeedTaskInput {
  subject: string | null;
  category: TaskCategory;
  title: string;
  estimatedHours: number | null;
  status: TaskStatus;
  notes: string;
  sortOrder: number;
}

export const DEFAULT_SEASON_1_TASKS: SeedTaskInput[] = [
  // One-time setup
  { subject: null, category: 'setup', title: 'Block YouTube Shorts and Instagram Reels on phone', estimatedHours: 0.5, status: 'done', notes: 'App timer + grayscale enabled after 10 PM.', sortOrder: 1 },
  { subject: null, category: 'setup', title: 'Confirm accountability friend for weekly summary', estimatedHours: 0.5, status: 'done', notes: 'Agreed on Sunday night check-in in group chat.', sortOrder: 2 },
  { subject: null, category: 'setup', title: 'Move phone charger outside arm’s reach of bed', estimatedHours: 0.2, status: 'in_progress', notes: 'Using desk corner charger.', sortOrder: 3 },
  // Network Analysis
  { subject: 'Network Analysis', category: 'lecture', title: 'Network Theorems (Thevenin, Norton, Superposition)', estimatedHours: 14, status: 'done', notes: 'Completed all standard DC reduction problems.', sortOrder: 10 },
  { subject: 'Network Analysis', category: 'lecture', title: 'Transient Analysis (RL, RC, RLC circuits)', estimatedHours: 18, status: 'in_progress', notes: 'Currently on second-order underdamped response.', sortOrder: 11 },
  { subject: 'Network Analysis', category: 'lecture', title: 'Sinusoidal Steady State & Resonance', estimatedHours: 14, status: 'not_started', notes: '', sortOrder: 12 },
  { subject: 'Network Analysis', category: 'lecture', title: 'Two-Port Networks & Graph Theory', estimatedHours: 16, status: 'not_started', notes: '', sortOrder: 13 },
  { subject: 'Network Analysis', category: 'pyq', title: 'Network Analysis GATE PYQs (2010–2026)', estimatedHours: 24, status: 'in_progress', notes: 'Completed Theorems and KVL/KCL sets.', sortOrder: 14 },
  { subject: 'Network Analysis', category: 'revision', title: 'Revision Pass 1 — Formula Sheet & Error Log', estimatedHours: 10, status: 'not_started', notes: '', sortOrder: 15 },
  // Analog Electronics
  { subject: 'Analog Electronics', category: 'lecture', title: 'Diode Circuits, Clippers & Clampers', estimatedHours: 14, status: 'done', notes: '', sortOrder: 20 },
  { subject: 'Analog Electronics', category: 'lecture', title: 'BJT Biasing & Small-Signal Hybrid-Pi Model', estimatedHours: 22, status: 'in_progress', notes: 'Re-derive r_pi and Early effect notes.', sortOrder: 21 },
  { subject: 'Analog Electronics', category: 'lecture', title: 'MOSFET Amplifiers & Current Mirrors', estimatedHours: 24, status: 'not_started', notes: '', sortOrder: 22 },
  { subject: 'Analog Electronics', category: 'lecture', title: 'Op-Amps, Feedback & Oscillators', estimatedHours: 20, status: 'not_started', notes: '', sortOrder: 23 },
  { subject: 'Analog Electronics', category: 'pyq', title: 'Analog Electronics GATE PYQs (2010–2026)', estimatedHours: 26, status: 'not_started', notes: '', sortOrder: 24 },
  // Digital Electronics
  { subject: 'Digital Electronics', category: 'lecture', title: 'Boolean Algebra & K-Map Simplification', estimatedHours: 10, status: 'done', notes: '', sortOrder: 30 },
  { subject: 'Digital Electronics', category: 'lecture', title: 'Combinational Circuits (MUX, Adders, Decoders)', estimatedHours: 14, status: 'in_progress', notes: '', sortOrder: 31 },
  { subject: 'Digital Electronics', category: 'lecture', title: 'Sequential Circuits, Flip-Flops & Counters', estimatedHours: 18, status: 'not_started', notes: '', sortOrder: 32 },
  { subject: 'Digital Electronics', category: 'lecture', title: 'ADC, DAC & Logic Families', estimatedHours: 12, status: 'not_started', notes: '', sortOrder: 33 },
  { subject: 'Digital Electronics', category: 'pyq', title: 'Digital Electronics GATE PYQs (2010–2026)', estimatedHours: 20, status: 'not_started', notes: '', sortOrder: 34 },
];

function buildSeededEntries(): DailyEntryData[] {
  // Deterministic 29-day history from Nov 28, 2026 through Dec 26, 2026 (Day 30 is Dec 27, left editable)
  const pattern: Array<{
    hours: number;
    subjects: string[];
    woke: boolean;
    wakeTime: string;
    slept: boolean;
    sleepTime: string;
    ex: boolean;
    out: boolean;
    pf: boolean;
    j: boolean;
    m: boolean;
    phone: boolean;
    mood: 'green' | 'yellow' | 'red';
    notes: string;
  }> = [
    { hours: 3.5, subjects: ['Network Analysis'], woke: true, wakeTime: '06:25', slept: true, sleepTime: '22:55', ex: true, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'Season 1 kickoff. Clean start with KVL/KCL.' },
    { hours: 4.0, subjects: ['Network Analysis', 'Digital Electronics'], woke: true, wakeTime: '06:30', slept: true, sleepTime: '23:00', ex: false, out: false, pf: true, j: true, m: false, phone: true, mood: 'green', notes: 'Boolean algebra review clicked quickly.' },
    { hours: 2.5, subjects: ['Network Analysis'], woke: false, wakeTime: '07:20', slept: false, sleepTime: '00:15', ex: false, out: false, pf: true, j: false, m: false, phone: false, mood: 'yellow', notes: 'Late college lab report cut into evening block.' },
    { hours: 0, subjects: [], woke: false, wakeTime: '08:10', slept: false, sleepTime: '01:05', ex: false, out: true, pf: false, j: false, m: false, phone: false, mood: 'red', notes: 'Stuck on Thevenin dependent source question, drifted to YouTube.' },
    { hours: 3.0, subjects: ['Network Analysis'], woke: true, wakeTime: '06:35', slept: true, sleepTime: '23:05', ex: true, out: false, pf: true, j: true, m: true, phone: true, mood: 'yellow', notes: 'Restarted with smaller 45-min block. Recovered.' },
    { hours: 4.5, subjects: ['Network Analysis', 'Analog Electronics'], woke: true, wakeTime: '06:20', slept: true, sleepTime: '22:50', ex: false, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'Diode clippers made sense once sketched by hand.' },
    { hours: 4.0, subjects: ['Analog Electronics'], woke: true, wakeTime: '06:30', slept: true, sleepTime: '23:00', ex: true, out: false, pf: true, j: true, m: false, phone: true, mood: 'green', notes: 'Weekend PYQ sprint finished on time.' },
    { hours: 3.5, subjects: ['Network Analysis', 'Digital Electronics'], woke: true, wakeTime: '06:28', slept: true, sleepTime: '22:58', ex: false, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'Steady morning block before classes.' },
    { hours: 2.0, subjects: ['Analog Electronics'], woke: false, wakeTime: '07:15', slept: false, sleepTime: '23:45', ex: false, out: false, pf: true, j: false, m: false, phone: false, mood: 'yellow', notes: 'Energy dipped; stopped at 2 hrs instead of forcing.' },
    { hours: 4.0, subjects: ['Network Analysis', 'Analog Electronics'], woke: true, wakeTime: '06:30', slept: true, sleepTime: '22:55', ex: true, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'Solved 14 PYQs cleanly.' },
    { hours: 3.5, subjects: ['Digital Electronics'], woke: true, wakeTime: '06:25', slept: true, sleepTime: '23:00', ex: false, out: false, pf: true, j: true, m: false, phone: true, mood: 'green', notes: 'K-maps 4-variable edge cases logged.' },
    { hours: 0, subjects: [], woke: false, wakeTime: '08:00', slept: false, sleepTime: '00:50', ex: false, out: false, pf: true, j: false, m: false, phone: false, mood: 'red', notes: 'Zero day after skipping tomorrow plan the night before.' },
    { hours: 3.0, subjects: ['Network Analysis'], woke: true, wakeTime: '06:30', slept: true, sleepTime: '22:50', ex: true, out: false, pf: true, j: true, m: true, phone: true, mood: 'yellow', notes: 'Used Stuck button once on RLC initial conditions.' },
    { hours: 4.5, subjects: ['Analog Electronics', 'Digital Electronics'], woke: true, wakeTime: '06:20', slept: true, sleepTime: '22:55', ex: false, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'Best Saturday block so far.' },
    { hours: 5.0, subjects: ['Network Analysis', 'Analog Electronics'], woke: true, wakeTime: '06:15', slept: true, sleepTime: '22:45', ex: true, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'Solid deep work; phone stayed in desk corner.' },
    { hours: 3.5, subjects: ['Network Analysis'], woke: true, wakeTime: '06:30', slept: true, sleepTime: '23:00', ex: false, out: false, pf: true, j: false, m: false, phone: true, mood: 'green', notes: 'Transient RC switching examples.' },
    { hours: 2.5, subjects: ['Analog Electronics'], woke: false, wakeTime: '07:05', slept: false, sleepTime: '23:40', ex: false, out: false, pf: true, j: true, m: false, phone: true, mood: 'yellow', notes: 'BJT biasing lecture felt dense; parked two doubts.' },
    { hours: 4.0, subjects: ['Analog Electronics', 'Digital Electronics'], woke: true, wakeTime: '06:28', slept: true, sleepTime: '23:00', ex: true, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'MUX tree design finally intuitive.' },
    { hours: 3.0, subjects: ['Network Analysis'], woke: true, wakeTime: '06:32', slept: true, sleepTime: '23:10', ex: false, out: false, pf: true, j: true, m: false, phone: true, mood: 'yellow', notes: 'Short evening session after college assignment.' },
    { hours: 0, subjects: [], woke: false, wakeTime: '07:50', slept: false, sleepTime: '00:40', ex: false, out: true, pf: false, j: false, m: false, phone: false, mood: 'red', notes: 'Outside dinner turned into late-night scrolling.' },
    { hours: 2.5, subjects: ['Network Analysis'], woke: false, wakeTime: '07:10', slept: true, sleepTime: '23:00', ex: true, out: false, pf: true, j: true, m: true, phone: true, mood: 'yellow', notes: 'Kept it small to rebuild momentum.' },
    { hours: 4.0, subjects: ['Analog Electronics'], woke: true, wakeTime: '06:25', slept: true, sleepTime: '22:55', ex: false, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'Hybrid-pi small-signal derivations.' },
    { hours: 3.5, subjects: ['Network Analysis', 'Digital Electronics'], woke: true, wakeTime: '06:30', slept: true, sleepTime: '22:58', ex: true, out: false, pf: true, j: true, m: false, phone: true, mood: 'green', notes: 'Consistent morning 90 min before campus.' },
    { hours: 4.0, subjects: ['Network Analysis'], woke: true, wakeTime: '06:22', slept: true, sleepTime: '22:50', ex: false, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'RLC transient response step problems.' },
    { hours: 3.0, subjects: ['Analog Electronics'], woke: true, wakeTime: '06:30', slept: true, sleepTime: '23:02', ex: false, out: false, pf: true, j: false, m: false, phone: true, mood: 'yellow', notes: 'Good focus despite hostel noise.' },
    { hours: 4.5, subjects: ['Digital Electronics', 'Analog Electronics'], woke: true, wakeTime: '06:20', slept: true, sleepTime: '22:55', ex: true, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'Two full 45/10 focus cycles + PYQs.' },
    { hours: 3.5, subjects: ['Network Analysis'], woke: true, wakeTime: '06:28', slept: true, sleepTime: '23:00', ex: false, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'Clean block; ready for Sunday review.' },
    { hours: 4.5, subjects: ['Network Analysis', 'Analog Electronics'], woke: true, wakeTime: '06:18', slept: true, sleepTime: '22:50', ex: true, out: false, pf: true, j: true, m: true, phone: true, mood: 'green', notes: 'Closed week strong. Committed tomorrow morning block.' },
    { hours: 4.0, subjects: ['Digital Electronics', 'Network Analysis'], woke: true, wakeTime: '06:25', slept: true, sleepTime: '22:55', ex: false, out: false, pf: true, j: true, m: false, phone: true, mood: 'green', notes: 'Combinational adders + transient PYQ wrap.' },
  ];

  return pattern.map((row, idx) => ({
    id: idx + 1,
    date: addDays(SEASON_1_START_DATE, idx),
    studyHours: row.hours,
    subjectsStudied: row.subjects,
    wokeOnTime: row.woke,
    actualWakeTime: row.wakeTime,
    sleptOnTime: row.slept,
    actualSleepTime: row.sleepTime,
    exerciseDone: row.ex,
    ateOutside: row.out,
    pornFree: row.pf,
    journaled: row.j,
    meditated: row.m,
    phoneOutOfBed: row.phone,
    mood: row.mood,
    notes: row.notes,
    isZeroDay: row.hours <= 0,
  }));
}

export function buildDemoBootstrapData(): BootstrapPayload {
  return {
    settings: { ...DEFAULT_SETTINGS },
    seasons: [
      {
        id: 1,
        seasonNumber: 1,
        name: 'Season 1 — Foundation Block',
        startDate: SEASON_1_START_DATE,
        endDate: addDays(SEASON_1_START_DATE, 90),
        goals: SEASON_1_GOALS,
        isActive: true,
      },
    ],
    dailyEntries: buildSeededEntries(),
    tasks: DEFAULT_SEASON_1_TASKS.map((t, idx) => ({
      id: idx + 1,
      seasonId: 1,
      ...t,
    })),
    commitments: [
      {
        id: 1,
        date: '2026-12-27',
        plannedTime: '07:00',
        plannedSubject: 'Network Analysis',
        plannedDurationMin: 90,
        notes: 'Finish 2nd-order RLC transient step response lecture + 6 PYQs before checking phone.',
        madeAt: '2026-12-26T22:45:00Z',
      },
      {
        id: 2,
        date: '2026-12-26',
        plannedTime: '07:15',
        plannedSubject: 'Digital Electronics',
        plannedDurationMin: 90,
        notes: 'Look-ahead carry adder + MUX implementation notes.',
        madeAt: '2026-12-25T22:50:00Z',
      },
    ],
    stakeLogs: [
      {
        id: 1,
        date: '2026-12-27',
        stakeDescription: 'UPI ₹100 to Rohan if I skip my 07:00 Network Analysis block',
        amountInr: 100,
        honored: null,
        resolutionNote: '',
        createdAt: '2026-12-26T22:48:00Z',
      },
      {
        id: 2,
        date: '2026-12-20',
        stakeDescription: 'UPI ₹150 to Rohan if I have a zero day this weekend',
        amountInr: 150,
        honored: true,
        resolutionNote: 'Transferred honestly same evening after zero day on Dec 17.',
        createdAt: '2026-12-17T21:15:00Z',
      },
      {
        id: 3,
        date: '2026-12-14',
        stakeDescription: 'Post raw weekly log screenshot in study group chat',
        amountInr: null,
        honored: true,
        resolutionNote: 'Posted Sunday night with 0 edits.',
        createdAt: '2026-12-14T21:00:00Z',
      },
    ],
    confusingTopics: [
      {
        id: 1,
        subject: 'Network Analysis',
        note: 'Finding i_L(0+) vs dv_C/dt(0+) when a dependent source stays active after switching at t = 0.',
        resolved: false,
        createdAt: '2026-12-22T15:10:00Z',
      },
      {
        id: 2,
        subject: 'Analog Electronics',
        note: 'Why Early voltage r_o appears in parallel with R_C in small-signal AC equivalent circuit.',
        resolved: false,
        createdAt: '2026-12-19T18:20:00Z',
      },
      {
        id: 3,
        subject: 'Network Analysis',
        note: 'Condition for max power transfer when load impedance is purely resistive vs complex.',
        resolved: true,
        createdAt: '2026-12-09T11:30:00Z',
      },
    ],
    weeklyReviews: [
      {
        id: 1,
        weekStartDate: '2026-12-14',
        questStatus: {
          gate: 'yellow',
          sleep: 'yellow',
          exercise: 'green',
          diet: 'yellow',
          porn: 'green',
        },
        percentKept: 71,
        whatSkipped: 'Skipped Thursday night plan; ate outside Friday which spiraled into a zero day.',
        adjustment: 'Lock tomorrow’s plan before 22:50 alarm and keep phone charger on desk.',
        sentAccountability: true,
        createdAt: '2026-12-20T20:30:00Z',
      },
      {
        id: 2,
        weekStartDate: '2026-12-07',
        questStatus: {
          gate: 'green',
          sleep: 'green',
          exercise: 'yellow',
          diet: 'green',
          porn: 'green',
        },
        percentKept: 82,
        whatSkipped: 'One late night (inertia after returning from lab).',
        adjustment: 'Start with one 45-min block immediately after morning water.',
        sentAccountability: true,
        createdAt: '2026-12-13T21:10:00Z',
      },
    ],
    blueprintState: buildDefaultBlueprintState(APP_START_DATE),
  };
}
