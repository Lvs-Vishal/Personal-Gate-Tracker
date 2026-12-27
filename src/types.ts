export type Mood = 'green' | 'yellow' | 'red';
export type TaskStatus = 'not_started' | 'in_progress' | 'done';
export type TaskCategory = 'lecture' | 'pyq' | 'revision' | 'setup';

export interface QuestStatusMap {
  gate: Mood;
  sleep: Mood;
  exercise: Mood;
  diet: Mood;
  porn: Mood;
}

export interface SeasonGoals {
  workMainQuest: string;
  lifeMainQuest: string;
  sideQuests: string[];
  maintenanceHabits: string[];
  targetHours: number;
}

export interface UserSettingsData {
  gateExamDate: string;
  dailyStudyTargetHours: number;
  weeklyStudyTargetHours: number;
  targetWakeTime: string;
  targetSleepTime: string;
  subjects: string[];
  breakMenu: string[];
  monthlyOutsideFoodLimit: number;
  weeklyExerciseTarget: number;
  pomodoroFocusMin: number;
  pomodoroBreakMin: number;
}

export interface SeasonData {
  id: number;
  seasonNumber: number;
  name: string;
  startDate: string;
  endDate: string;
  goals: SeasonGoals;
  isActive: boolean;
}

export interface DailyEntryData {
  id?: number;
  date: string;
  studyHours: number;
  subjectsStudied: string[];
  wokeOnTime: boolean;
  actualWakeTime: string;
  sleptOnTime: boolean;
  actualSleepTime: string;
  exerciseDone: boolean;
  ateOutside: boolean;
  pornFree: boolean;
  journaled: boolean;
  meditated: boolean;
  phoneOutOfBed: boolean;
  mood: Mood;
  notes: string;
  isZeroDay?: boolean;
}

export interface TaskData {
  id: number;
  seasonId: number;
  subject: string | null;
  category: TaskCategory;
  title: string;
  estimatedHours: number | null;
  status: TaskStatus;
  notes: string;
  sortOrder: number;
}

export interface CommitmentData {
  id?: number;
  date: string;
  plannedTime: string;
  plannedSubject: string;
  plannedDurationMin: number;
  notes: string;
  madeAt: string;
}

export interface StakeLogData {
  id: number;
  date: string;
  stakeDescription: string;
  amountInr: number | null;
  honored: boolean | null;
  resolutionNote: string;
  createdAt: string;
}

export interface ConfusingTopicData {
  id: number;
  subject: string;
  note: string;
  resolved: boolean;
  createdAt: string;
}

export interface WeeklyReviewData {
  id?: number;
  weekStartDate: string;
  questStatus: QuestStatusMap;
  percentKept: number;
  whatSkipped: string;
  adjustment: string;
  sentAccountability: boolean;
  createdAt?: string;
}

export type SubjectStageStatus = 'not_started' | 'in_progress' | 'done';

export interface RampStateData {
  previousHours: number;
  targetHours: number;
  startedAtDate: string;
}

export interface SubjectBlueprintProgress {
  lectures: SubjectStageStatus;
  pyqs: SubjectStageStatus;
  testSeries: SubjectStageStatus;
}

export interface BlueprintStateData {
  startDate: string;
  selectedPace: number;
  aptitudeHoursLogged: number;
  whyThisMatters: string;
  subjectProgress: Record<string, SubjectBlueprintProgress>;
  rampState: RampStateData | null;
}

export interface BootstrapPayload {
  settings: UserSettingsData;
  seasons: SeasonData[];
  dailyEntries: DailyEntryData[];
  tasks: TaskData[];
  commitments: CommitmentData[];
  stakeLogs: StakeLogData[];
  confusingTopics: ConfusingTopicData[];
  weeklyReviews: WeeklyReviewData[];
  blueprintState: BlueprintStateData;
}

export type AppView = 'dashboard' | 'blueprint' | 'log' | 'focus' | 'commit' | 'tasks' | 'review' | 'settings';
