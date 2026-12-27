import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface QuestStatusMap {
  gate: 'green' | 'yellow' | 'red';
  sleep: 'green' | 'yellow' | 'red';
  exercise: 'green' | 'yellow' | 'red';
  diet: 'green' | 'yellow' | 'red';
  porn: 'green' | 'yellow' | 'red';
}

export interface SeasonGoals {
  workMainQuest: string;
  lifeMainQuest: string;
  sideQuests: string[];
  maintenanceHabits: string[];
  targetHours: number;
}

export interface BlueprintStateColumn {
  startDate: string;
  selectedPace: number;
  aptitudeHoursLogged: number;
  whyThisMatters: string;
  subjectProgress: Record<
    string,
    {
      lectures: 'not_started' | 'in_progress' | 'done';
      pyqs: 'not_started' | 'in_progress' | 'done';
      testSeries: 'not_started' | 'in_progress' | 'done';
    }
  >;
  rampState: {
    previousHours: number;
    targetHours: number;
    startedAtDate: string;
  } | null;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userSettings = pgTable('user_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  gateExamDate: text('gate_exam_date').notNull().default('2028-02-05'),
  dailyStudyTargetHours: real('daily_study_target_hours').notNull().default(4),
  weeklyStudyTargetHours: real('weekly_study_target_hours').notNull().default(24),
  targetWakeTime: text('target_wake_time').notNull().default('06:30'),
  targetSleepTime: text('target_sleep_time').notNull().default('23:00'),
  subjects: jsonb('subjects').$type<string[]>().notNull(),
  breakMenu: jsonb('break_menu').$type<string[]>().notNull(),
  monthlyOutsideFoodLimit: integer('monthly_outside_food_limit').notNull().default(2),
  weeklyExerciseTarget: integer('weekly_exercise_target').notNull().default(3),
  pomodoroFocusMin: integer('pomodoro_focus_min').notNull().default(45),
  pomodoroBreakMin: integer('pomodoro_break_min').notNull().default(10),
  blueprintState: jsonb('blueprint_state').$type<BlueprintStateColumn | null>(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const seasons = pgTable('seasons', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  seasonNumber: integer('season_number').notNull(),
  name: text('name').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  goals: jsonb('goals').$type<SeasonGoals>().notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const dailyEntries = pgTable(
  'daily_entries',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    date: text('date').notNull(),
    studyHours: real('study_hours').notNull().default(0),
    subjectsStudied: jsonb('subjects_studied').$type<string[]>().notNull().default([]),
    wokeOnTime: boolean('woke_on_time').notNull().default(false),
    actualWakeTime: text('actual_wake_time').notNull().default(''),
    sleptOnTime: boolean('slept_on_time').notNull().default(false),
    actualSleepTime: text('actual_sleep_time').notNull().default(''),
    exerciseDone: boolean('exercise_done').notNull().default(false),
    ateOutside: boolean('ate_outside').notNull().default(false),
    pornFree: boolean('porn_free').notNull().default(false),
    journaled: boolean('journaled').notNull().default(false),
    meditated: boolean('meditated').notNull().default(false),
    phoneOutOfBed: boolean('phone_out_of_bed').notNull().default(false),
    mood: text('mood').$type<'green' | 'yellow' | 'red'>().notNull().default('yellow'),
    notes: text('notes').notNull().default(''),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('daily_entries_user_date_idx').on(table.userId, table.date)],
);

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  seasonId: integer('season_id')
    .references(() => seasons.id, { onDelete: 'cascade' })
    .notNull(),
  subject: text('subject'),
  category: text('category')
    .$type<'lecture' | 'pyq' | 'revision' | 'setup'>()
    .notNull()
    .default('lecture'),
  title: text('title').notNull(),
  estimatedHours: real('estimated_hours'),
  status: text('status')
    .$type<'not_started' | 'in_progress' | 'done'>()
    .notNull()
    .default('not_started'),
  notes: text('notes').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const commitments = pgTable(
  'commitments',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    date: text('date').notNull(),
    plannedTime: text('planned_time').notNull(),
    plannedSubject: text('planned_subject').notNull(),
    plannedDurationMin: integer('planned_duration_min').notNull(),
    notes: text('notes').notNull().default(''),
    madeAt: timestamp('made_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('commitments_user_date_idx').on(table.userId, table.date)],
);

export const stakeLogs = pgTable('stake_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  stakeDescription: text('stake_description').notNull(),
  amountInr: integer('amount_inr'),
  honored: boolean('honored'),
  resolutionNote: text('resolution_note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const confusingTopics = pgTable('confusing_topics', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subject: text('subject').notNull(),
  note: text('note').notNull(),
  resolved: boolean('resolved').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weeklyReviews = pgTable(
  'weekly_reviews',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    weekStartDate: text('week_start_date').notNull(),
    questStatus: jsonb('quest_status').$type<QuestStatusMap>().notNull(),
    percentKept: integer('percent_kept').notNull().default(0),
    whatSkipped: text('what_skipped').notNull().default(''),
    adjustment: text('adjustment').notNull().default(''),
    sentAccountability: boolean('sent_accountability').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('weekly_reviews_user_week_idx').on(table.userId, table.weekStartDate)],
);
