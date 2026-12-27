import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  commitments,
  confusingTopics,
  dailyEntries,
  seasons,
  stakeLogs,
  tasks,
  userSettings,
  users,
  weeklyReviews,
} from './schema.ts';
import type {
  BlueprintStateData,
  BootstrapPayload,
  DailyEntryData,
  Mood,
  QuestStatusMap,
  SeasonGoals,
  TaskCategory,
  TaskStatus,
  UserSettingsData,
} from '../types.ts';
import { addDays, getLocalTodayISO, SEASON_1_START_DATE } from '../utils/dateAndStats.ts';
import { buildDefaultBlueprintState, BLUEPRINT_SUBJECTS } from '../utils/blueprint.ts';
import {
  DEFAULT_SEASON_1_TASKS,
  DEFAULT_SETTINGS,
  SEASON_1_GOALS,
} from '../utils/defaults.ts';

function normalizeBlueprintState(
  raw: BlueprintStateData | null | undefined,
  fallbackStartDate: string,
): BlueprintStateData {
  const base = buildDefaultBlueprintState(fallbackStartDate);
  if (!raw || typeof raw !== 'object') return base;
  const subjectProgress: BlueprintStateData['subjectProgress'] = { ...base.subjectProgress };
  if (raw.subjectProgress && typeof raw.subjectProgress === 'object') {
    for (const s of BLUEPRINT_SUBJECTS) {
      const existing = raw.subjectProgress[s.id];
      if (existing) {
        subjectProgress[s.id] = {
          lectures: existing.lectures ?? subjectProgress[s.id].lectures,
          pyqs: existing.pyqs ?? subjectProgress[s.id].pyqs,
          testSeries: existing.testSeries ?? subjectProgress[s.id].testSeries,
        };
      }
    }
  }
  return {
    startDate: raw.startDate || base.startDate,
    selectedPace: typeof raw.selectedPace === 'number' && raw.selectedPace >= 0.5 ? raw.selectedPace : base.selectedPace,
    aptitudeHoursLogged: typeof raw.aptitudeHoursLogged === 'number' ? Math.max(0, raw.aptitudeHoursLogged) : 0,
    whyThisMatters: typeof raw.whyThisMatters === 'string' ? raw.whyThisMatters : base.whyThisMatters,
    subjectProgress,
    rampState: raw.rampState && raw.rampState.startedAtDate ? raw.rampState : null,
  };
}

function wrapDbError(error: unknown, label: string): never {
  console.error(`Database error (${label}):`, error);
  throw new Error('Database operation failed. Please try again later.', { cause: error });
}

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return result[0];
  } catch (error) {
    wrapDbError(error, 'getOrCreateUser');
  }
}

export async function ensureUserSeeded(userId: number) {
  try {
    const existingSettings = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId));

    if (existingSettings.length === 0) {
      await db
        .insert(userSettings)
        .values({
          userId,
          gateExamDate: DEFAULT_SETTINGS.gateExamDate,
          dailyStudyTargetHours: DEFAULT_SETTINGS.dailyStudyTargetHours,
          weeklyStudyTargetHours: DEFAULT_SETTINGS.weeklyStudyTargetHours,
          targetWakeTime: DEFAULT_SETTINGS.targetWakeTime,
          targetSleepTime: DEFAULT_SETTINGS.targetSleepTime,
          subjects: DEFAULT_SETTINGS.subjects,
          breakMenu: DEFAULT_SETTINGS.breakMenu,
          monthlyOutsideFoodLimit: DEFAULT_SETTINGS.monthlyOutsideFoodLimit,
          weeklyExerciseTarget: DEFAULT_SETTINGS.weeklyExerciseTarget,
          pomodoroFocusMin: DEFAULT_SETTINGS.pomodoroFocusMin,
          pomodoroBreakMin: DEFAULT_SETTINGS.pomodoroBreakMin,
          blueprintState: buildDefaultBlueprintState(getLocalTodayISO()),
        })
        .onConflictDoNothing();
    }

    const existingSeasons = await db
      .select()
      .from(seasons)
      .where(eq(seasons.userId, userId));

    if (existingSeasons.length === 0) {
      const [createdSeason] = await db
        .insert(seasons)
        .values({
          userId,
          seasonNumber: 1,
          name: 'Season 1 — Foundation Block',
          startDate: SEASON_1_START_DATE,
          endDate: addDays(SEASON_1_START_DATE, 90),
          goals: SEASON_1_GOALS,
          isActive: true,
        })
        .returning();

      if (createdSeason) {
        await db.insert(tasks).values(
          DEFAULT_SEASON_1_TASKS.map((t) => ({
            userId,
            seasonId: createdSeason.id,
            subject: t.subject,
            category: t.category,
            title: t.title,
            estimatedHours: t.estimatedHours,
            status: t.status,
            notes: t.notes,
            sortOrder: t.sortOrder,
          })),
        );
      }
    }
  } catch (error) {
    wrapDbError(error, 'ensureUserSeeded');
  }
}

export async function getBootstrapForUser(userId: number): Promise<BootstrapPayload> {
  try {
    await ensureUserSeeded(userId);

    const [
      settingsRows,
      seasonRows,
      entryRows,
      taskRows,
      commitmentRows,
      stakeRows,
      topicRows,
      reviewRows,
    ] = await Promise.all([
      db.select().from(userSettings).where(eq(userSettings.userId, userId)),
      db.select().from(seasons).where(eq(seasons.userId, userId)).orderBy(desc(seasons.seasonNumber)),
      db.select().from(dailyEntries).where(eq(dailyEntries.userId, userId)).orderBy(desc(dailyEntries.date)),
      db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(asc(tasks.sortOrder), asc(tasks.id)),
      db.select().from(commitments).where(eq(commitments.userId, userId)).orderBy(desc(commitments.date)),
      db.select().from(stakeLogs).where(eq(stakeLogs.userId, userId)).orderBy(desc(stakeLogs.date), desc(stakeLogs.id)),
      db.select().from(confusingTopics).where(eq(confusingTopics.userId, userId)).orderBy(asc(confusingTopics.resolved), desc(confusingTopics.createdAt)),
      db.select().from(weeklyReviews).where(eq(weeklyReviews.userId, userId)).orderBy(desc(weeklyReviews.weekStartDate)),
    ]);

    const s = settingsRows[0];
    const settings: UserSettingsData = s
      ? {
          gateExamDate: s.gateExamDate,
          dailyStudyTargetHours: s.dailyStudyTargetHours,
          weeklyStudyTargetHours: s.weeklyStudyTargetHours,
          targetWakeTime: s.targetWakeTime,
          targetSleepTime: s.targetSleepTime,
          subjects: s.subjects,
          breakMenu: s.breakMenu,
          monthlyOutsideFoodLimit: s.monthlyOutsideFoodLimit,
          weeklyExerciseTarget: s.weeklyExerciseTarget,
          pomodoroFocusMin: s.pomodoroFocusMin,
          pomodoroBreakMin: s.pomodoroBreakMin,
        }
      : { ...DEFAULT_SETTINGS };

    return {
      settings,
      seasons: seasonRows.map((row) => ({
        id: row.id,
        seasonNumber: row.seasonNumber,
        name: row.name,
        startDate: row.startDate,
        endDate: row.endDate,
        goals: row.goals,
        isActive: row.isActive,
      })),
      dailyEntries: entryRows.map((row) => ({
        id: row.id,
        date: row.date,
        studyHours: row.studyHours,
        subjectsStudied: row.subjectsStudied,
        wokeOnTime: row.wokeOnTime,
        actualWakeTime: row.actualWakeTime,
        sleptOnTime: row.sleptOnTime,
        actualSleepTime: row.actualSleepTime,
        exerciseDone: row.exerciseDone,
        ateOutside: row.ateOutside,
        pornFree: row.pornFree,
        journaled: row.journaled,
        meditated: row.meditated,
        phoneOutOfBed: row.phoneOutOfBed,
        mood: row.mood,
        notes: row.notes,
        isZeroDay: Number(row.studyHours) <= 0,
      })),
      tasks: taskRows.map((row) => ({
        id: row.id,
        seasonId: row.seasonId,
        subject: row.subject,
        category: row.category,
        title: row.title,
        estimatedHours: row.estimatedHours,
        status: row.status,
        notes: row.notes,
        sortOrder: row.sortOrder,
      })),
      commitments: commitmentRows.map((row) => ({
        id: row.id,
        date: row.date,
        plannedTime: row.plannedTime,
        plannedSubject: row.plannedSubject,
        plannedDurationMin: row.plannedDurationMin,
        notes: row.notes,
        madeAt: row.madeAt.toISOString(),
      })),
      stakeLogs: stakeRows.map((row) => ({
        id: row.id,
        date: row.date,
        stakeDescription: row.stakeDescription,
        amountInr: row.amountInr,
        honored: row.honored,
        resolutionNote: row.resolutionNote,
        createdAt: row.createdAt.toISOString(),
      })),
      confusingTopics: topicRows.map((row) => ({
        id: row.id,
        subject: row.subject,
        note: row.note,
        resolved: row.resolved,
        createdAt: row.createdAt.toISOString(),
      })),
      weeklyReviews: reviewRows.map((row) => ({
        id: row.id,
        weekStartDate: row.weekStartDate,
        questStatus: row.questStatus,
        percentKept: row.percentKept,
        whatSkipped: row.whatSkipped,
        adjustment: row.adjustment,
        sentAccountability: row.sentAccountability,
        createdAt: row.createdAt.toISOString(),
      })),
      blueprintState: normalizeBlueprintState(s?.blueprintState ?? null, getLocalTodayISO()),
    };
  } catch (error) {
    wrapDbError(error, 'getBootstrapForUser');
  }
}

export async function upsertDailyEntry(userId: number, payload: DailyEntryData) {
  try {
    const [saved] = await db
      .insert(dailyEntries)
      .values({
        userId,
        date: payload.date,
        studyHours: payload.studyHours,
        subjectsStudied: payload.subjectsStudied,
        wokeOnTime: payload.wokeOnTime,
        actualWakeTime: payload.actualWakeTime,
        sleptOnTime: payload.sleptOnTime,
        actualSleepTime: payload.actualSleepTime,
        exerciseDone: payload.exerciseDone,
        ateOutside: payload.ateOutside,
        pornFree: payload.pornFree,
        journaled: payload.journaled,
        meditated: payload.meditated,
        phoneOutOfBed: payload.phoneOutOfBed,
        mood: payload.mood,
        notes: payload.notes,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [dailyEntries.userId, dailyEntries.date],
        set: {
          studyHours: payload.studyHours,
          subjectsStudied: payload.subjectsStudied,
          wokeOnTime: payload.wokeOnTime,
          actualWakeTime: payload.actualWakeTime,
          sleptOnTime: payload.sleptOnTime,
          actualSleepTime: payload.actualSleepTime,
          exerciseDone: payload.exerciseDone,
          ateOutside: payload.ateOutside,
          pornFree: payload.pornFree,
          journaled: payload.journaled,
          meditated: payload.meditated,
          phoneOutOfBed: payload.phoneOutOfBed,
          mood: payload.mood,
          notes: payload.notes,
          updatedAt: new Date(),
        },
      })
      .returning();

    return {
      ...saved,
      isZeroDay: Number(saved.studyHours) <= 0,
    };
  } catch (error) {
    wrapDbError(error, 'upsertDailyEntry');
  }
}

export async function createTask(
  userId: number,
  input: {
    seasonId: number;
    subject: string | null;
    category: TaskCategory;
    title: string;
    estimatedHours: number | null;
    notes: string;
  },
) {
  try {
    const ownedSeason = await db
      .select({ id: seasons.id })
      .from(seasons)
      .where(and(eq(seasons.id, input.seasonId), eq(seasons.userId, userId)));
    if (!ownedSeason.length) {
      return null;
    }

    const [created] = await db
      .insert(tasks)
      .values({
        userId,
        seasonId: input.seasonId,
        subject: input.subject,
        category: input.category,
        title: input.title,
        estimatedHours: input.estimatedHours,
        status: 'not_started',
        notes: input.notes,
        sortOrder: 100,
      })
      .returning();
    return created;
  } catch (error) {
    wrapDbError(error, 'createTask');
  }
}

export async function updateTask(
  userId: number,
  taskId: number,
  patch: Partial<{ status: TaskStatus; notes: string; title: string; estimatedHours: number | null }>,
) {
  try {
    const [updated] = await db
      .update(tasks)
      .set(patch)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    wrapDbError(error, 'updateTask');
  }
}

export async function deleteTask(userId: number, taskId: number) {
  try {
    const [deleted] = await db
      .delete(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .returning({ id: tasks.id });
    return deleted ?? null;
  } catch (error) {
    wrapDbError(error, 'deleteTask');
  }
}

export async function upsertCommitment(
  userId: number,
  input: {
    date: string;
    plannedTime: string;
    plannedSubject: string;
    plannedDurationMin: number;
    notes: string;
  },
) {
  try {
    const [saved] = await db
      .insert(commitments)
      .values({
        userId,
        date: input.date,
        plannedTime: input.plannedTime,
        plannedSubject: input.plannedSubject,
        plannedDurationMin: input.plannedDurationMin,
        notes: input.notes,
        madeAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [commitments.userId, commitments.date],
        set: {
          plannedTime: input.plannedTime,
          plannedSubject: input.plannedSubject,
          plannedDurationMin: input.plannedDurationMin,
          notes: input.notes,
          madeAt: new Date(),
        },
      })
      .returning();
    return {
      ...saved,
      madeAt: saved.madeAt.toISOString(),
    };
  } catch (error) {
    wrapDbError(error, 'upsertCommitment');
  }
}

export async function createStakeLog(
  userId: number,
  input: {
    date: string;
    stakeDescription: string;
    amountInr: number | null;
  },
) {
  try {
    const [created] = await db
      .insert(stakeLogs)
      .values({
        userId,
        date: input.date,
        stakeDescription: input.stakeDescription,
        amountInr: input.amountInr,
        honored: null,
        resolutionNote: '',
      })
      .returning();
    return { ...created, createdAt: created.createdAt.toISOString() };
  } catch (error) {
    wrapDbError(error, 'createStakeLog');
  }
}

export async function updateStakeLog(
  userId: number,
  stakeId: number,
  patch: { honored: boolean | null; resolutionNote: string },
) {
  try {
    const [updated] = await db
      .update(stakeLogs)
      .set(patch)
      .where(and(eq(stakeLogs.id, stakeId), eq(stakeLogs.userId, userId)))
      .returning();
    return updated ? { ...updated, createdAt: updated.createdAt.toISOString() } : null;
  } catch (error) {
    wrapDbError(error, 'updateStakeLog');
  }
}

export async function deleteStakeLog(userId: number, stakeId: number) {
  try {
    const [deleted] = await db
      .delete(stakeLogs)
      .where(and(eq(stakeLogs.id, stakeId), eq(stakeLogs.userId, userId)))
      .returning({ id: stakeLogs.id });
    return deleted ?? null;
  } catch (error) {
    wrapDbError(error, 'deleteStakeLog');
  }
}

export async function createConfusingTopic(
  userId: number,
  input: { subject: string; note: string },
) {
  try {
    const [created] = await db
      .insert(confusingTopics)
      .values({
        userId,
        subject: input.subject,
        note: input.note,
        resolved: false,
      })
      .returning();
    return { ...created, createdAt: created.createdAt.toISOString() };
  } catch (error) {
    wrapDbError(error, 'createConfusingTopic');
  }
}

export async function updateConfusingTopic(
  userId: number,
  topicId: number,
  patch: { resolved: boolean },
) {
  try {
    const [updated] = await db
      .update(confusingTopics)
      .set(patch)
      .where(and(eq(confusingTopics.id, topicId), eq(confusingTopics.userId, userId)))
      .returning();
    return updated ? { ...updated, createdAt: updated.createdAt.toISOString() } : null;
  } catch (error) {
    wrapDbError(error, 'updateConfusingTopic');
  }
}

export async function deleteConfusingTopic(userId: number, topicId: number) {
  try {
    const [deleted] = await db
      .delete(confusingTopics)
      .where(and(eq(confusingTopics.id, topicId), eq(confusingTopics.userId, userId)))
      .returning({ id: confusingTopics.id });
    return deleted ?? null;
  } catch (error) {
    wrapDbError(error, 'deleteConfusingTopic');
  }
}

export async function upsertWeeklyReview(
  userId: number,
  input: {
    weekStartDate: string;
    questStatus: QuestStatusMap;
    percentKept: number;
    whatSkipped: string;
    adjustment: string;
    sentAccountability: boolean;
  },
) {
  try {
    const [saved] = await db
      .insert(weeklyReviews)
      .values({
        userId,
        weekStartDate: input.weekStartDate,
        questStatus: input.questStatus,
        percentKept: input.percentKept,
        whatSkipped: input.whatSkipped,
        adjustment: input.adjustment,
        sentAccountability: input.sentAccountability,
      })
      .onConflictDoUpdate({
        target: [weeklyReviews.userId, weeklyReviews.weekStartDate],
        set: {
          questStatus: input.questStatus,
          percentKept: input.percentKept,
          whatSkipped: input.whatSkipped,
          adjustment: input.adjustment,
          sentAccountability: input.sentAccountability,
        },
      })
      .returning();
    return { ...saved, createdAt: saved.createdAt.toISOString() };
  } catch (error) {
    wrapDbError(error, 'upsertWeeklyReview');
  }
}

export async function updateSettings(
  userId: number,
  input: UserSettingsData,
): Promise<{ settings: UserSettingsData; blueprintState: BlueprintStateData }> {
  try {
    const existingRows = await db
      .select({
        dailyStudyTargetHours: userSettings.dailyStudyTargetHours,
        blueprintState: userSettings.blueprintState,
      })
      .from(userSettings)
      .where(eq(userSettings.userId, userId));

    const prevRow = existingRows[0];
    const prevDailyTarget = prevRow ? Number(prevRow.dailyStudyTargetHours) : DEFAULT_SETTINGS.dailyStudyTargetHours;
    const today = getLocalTodayISO();
    let nextBlueprint = normalizeBlueprintState(prevRow?.blueprintState ?? null, today);

    // Automatically trigger global 2-week ramp-in every time the daily target changes
    if (input.dailyStudyTargetHours !== prevDailyTarget) {
      nextBlueprint = {
        ...nextBlueprint,
        rampState: {
          previousHours: prevDailyTarget,
          targetHours: input.dailyStudyTargetHours,
          startedAtDate: today,
        },
      };
    }

    await db
      .insert(userSettings)
      .values({
        userId,
        gateExamDate: input.gateExamDate,
        dailyStudyTargetHours: input.dailyStudyTargetHours,
        weeklyStudyTargetHours: input.weeklyStudyTargetHours,
        targetWakeTime: input.targetWakeTime,
        targetSleepTime: input.targetSleepTime,
        subjects: input.subjects,
        breakMenu: input.breakMenu,
        monthlyOutsideFoodLimit: input.monthlyOutsideFoodLimit,
        weeklyExerciseTarget: input.weeklyExerciseTarget,
        pomodoroFocusMin: input.pomodoroFocusMin,
        pomodoroBreakMin: input.pomodoroBreakMin,
        blueprintState: nextBlueprint,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: {
          gateExamDate: input.gateExamDate,
          dailyStudyTargetHours: input.dailyStudyTargetHours,
          weeklyStudyTargetHours: input.weeklyStudyTargetHours,
          targetWakeTime: input.targetWakeTime,
          targetSleepTime: input.targetSleepTime,
          subjects: input.subjects,
          breakMenu: input.breakMenu,
          monthlyOutsideFoodLimit: input.monthlyOutsideFoodLimit,
          weeklyExerciseTarget: input.weeklyExerciseTarget,
          pomodoroFocusMin: input.pomodoroFocusMin,
          pomodoroBreakMin: input.pomodoroBreakMin,
          blueprintState: nextBlueprint,
          updatedAt: new Date(),
        },
      });
    return { settings: input, blueprintState: nextBlueprint };
  } catch (error) {
    wrapDbError(error, 'updateSettings');
  }
}

export async function updateBlueprintState(
  userId: number,
  blueprintState: BlueprintStateData,
): Promise<BlueprintStateData> {
  try {
    await ensureUserSeeded(userId);
    const normalized = normalizeBlueprintState(blueprintState, getLocalTodayISO());
    await db
      .update(userSettings)
      .set({
        blueprintState: normalized,
        updatedAt: new Date(),
      })
      .where(eq(userSettings.userId, userId));
    return normalized;
  } catch (error) {
    wrapDbError(error, 'updateBlueprintState');
  }
}

export async function startNewSeason(
  userId: number,
  input: { name: string; startDate: string; goals: SeasonGoals },
) {
  try {
    const existing = await db
      .select()
      .from(seasons)
      .where(eq(seasons.userId, userId))
      .orderBy(desc(seasons.seasonNumber));
    const nextNumber = (existing[0]?.seasonNumber ?? 0) + 1;

    await db.update(seasons).set({ isActive: false }).where(eq(seasons.userId, userId));

    const [created] = await db
      .insert(seasons)
      .values({
        userId,
        seasonNumber: nextNumber,
        name: input.name,
        startDate: input.startDate,
        endDate: addDays(input.startDate, 90),
        goals: input.goals,
        isActive: true,
      })
      .returning();

    return {
      id: created.id,
      seasonNumber: created.seasonNumber,
      name: created.name,
      startDate: created.startDate,
      endDate: created.endDate,
      goals: created.goals,
      isActive: created.isActive,
    };
  } catch (error) {
    wrapDbError(error, 'startNewSeason');
  }
}

export type { Mood };
