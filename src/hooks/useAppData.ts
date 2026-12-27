import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase.ts';
import type {
  BlueprintStateData,
  BootstrapPayload,
  CommitmentData,
  ConfusingTopicData,
  DailyEntryData,
  SeasonGoals,
  StakeLogData,
  TaskCategory,
  TaskData,
  TaskStatus,
  UserSettingsData,
  WeeklyReviewData,
} from '../types.ts';
import { addDays, APP_START_DATE } from '../utils/dateAndStats.ts';
import { buildDefaultBlueprintState } from '../utils/blueprint.ts';
import { buildDemoBootstrapData } from '../utils/defaults.ts';

const DEMO_STORAGE_KEY = 'oc_preview_state_v1';
const DRAFT_PREFIX = 'oc_daily_draft_';
const PENDING_ENTRIES_KEY = 'oc_pending_entries_v1';
const BOOTSTRAP_CACHE_PREFIX = 'oc_bootstrap_cache_v1_';

export type AuthMode = 'checking' | 'signed_in' | 'preview' | 'signed_out';

function loadPreviewData(): BootstrapPayload {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BootstrapPayload;
      if (parsed && parsed.settings && Array.isArray(parsed.dailyEntries)) {
        if (!parsed.blueprintState) {
          parsed.blueprintState = buildDefaultBlueprintState(APP_START_DATE);
        }
        return parsed;
      }
    }
  } catch {
    // ignore corrupted cache
  }
  return buildDemoBootstrapData();
}

function savePreviewData(data: BootstrapPayload): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function loadDailyDraft(date: string): DailyEntryData | null {
  try {
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${date}`);
    return raw ? (JSON.parse(raw) as DailyEntryData) : null;
  } catch {
    return null;
  }
}

export function saveDailyDraft(entry: DailyEntryData): void {
  try {
    localStorage.setItem(`${DRAFT_PREFIX}${entry.date}`, JSON.stringify(entry));
  } catch {
    // ignore
  }
}

export function clearDailyDraft(date: string): void {
  try {
    localStorage.removeItem(`${DRAFT_PREFIX}${date}`);
  } catch {
    // ignore
  }
}

function readPendingQueue(): DailyEntryData[] {
  try {
    const raw = localStorage.getItem(PENDING_ENTRIES_KEY);
    return raw ? (JSON.parse(raw) as DailyEntryData[]) : [];
  } catch {
    return [];
  }
}

function writePendingQueue(entries: DailyEntryData[]): void {
  try {
    localStorage.setItem(PENDING_ENTRIES_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}

function readCachedBootstrap(uid: string): BootstrapPayload | null {
  try {
    const raw = localStorage.getItem(`${BOOTSTRAP_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BootstrapPayload;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.dailyEntries)) return null;
    if (!parsed.blueprintState) {
      parsed.blueprintState = buildDefaultBlueprintState(APP_START_DATE);
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedBootstrap(uid: string, payload: BootstrapPayload): void {
  try {
    localStorage.setItem(`${BOOTSTRAP_CACHE_PREFIX}${uid}`, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

function clearCachedBootstrap(uid: string): void {
  try {
    localStorage.removeItem(`${BOOTSTRAP_CACHE_PREFIX}${uid}`);
  } catch {
    // ignore
  }
}

function mergePendingEntries(base: DailyEntryData[], pending: DailyEntryData[]): DailyEntryData[] {
  if (!pending.length) return base;
  const byDate = new Map(base.map((e) => [e.date, e]));
  for (const item of pending) {
    byDate.set(item.date, item);
  }
  return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
}

export function useAppData() {
  const [authMode, setAuthMode] = useState<AuthMode>('checking');
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => readPendingQueue().length);

  const loadFromServer = useCallback(async (uidOverride?: string) => {
    const activeUid = uidOverride ?? auth.currentUser?.uid ?? null;
    setLoading(true);
    setError(null);

    if (!navigator.onLine && activeUid) {
      const cached = readCachedBootstrap(activeUid);
      if (cached) {
        const pending = readPendingQueue();
        setData({
          ...cached,
          dailyEntries: mergePendingEntries(cached.dailyEntries, pending),
        });
        setLoading(false);
        return;
      }
    }

    try {
      const res = await authFetch('/api/bootstrap');
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Could not load your synced data.');
      }
      const payload = (await res.json()) as BootstrapPayload;
      const pending = readPendingQueue();
      const merged: BootstrapPayload = {
        ...payload,
        dailyEntries: mergePendingEntries(payload.dailyEntries, pending),
      };
      if (activeUid) {
        writeCachedBootstrap(activeUid, merged);
      }
      setData(merged);
    } catch (err) {
      if (activeUid) {
        const cached = readCachedBootstrap(activeUid);
        if (cached) {
          const pending = readPendingQueue();
          setData({
            ...cached,
            dailyEntries: mergePendingEntries(cached.dailyEntries, pending),
          });
          setLoading(false);
          return;
        }
      }
      setError(err instanceof Error ? err.message : 'Network error loading data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const flushPendingQueue = useCallback(async () => {
    if (authMode !== 'signed_in' || !navigator.onLine) return;
    const queue = readPendingQueue();
    if (!queue.length) return;
    const remaining: DailyEntryData[] = [];
    for (const entry of queue) {
      try {
        const res = await authFetch(`/api/daily-entries/${entry.date}`, {
          method: 'PUT',
          body: JSON.stringify(entry),
        });
        if (!res.ok) {
          remaining.push(entry);
        } else {
          clearDailyDraft(entry.date);
        }
      } catch {
        remaining.push(entry);
      }
    }
    writePendingQueue(remaining);
    setPendingSyncCount(remaining.length);
    if (remaining.length < queue.length) {
      await loadFromServer();
    }
  }, [authMode, loadFromServer]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      flushPendingQueue();
    };
    const onOffline = () => setIsOnline(false);
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        flushPendingQueue();
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flushPendingQueue]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setUser(fbUser);
        setAuthMode('signed_in');
        await loadFromServer(fbUser.uid);
      } else if (autostart) {
        setUser(null);
        setAuthMode('preview');
        setData(loadPreviewData());
        setLoading(false);
      } else {
        setUser(null);
        setAuthMode('signed_out');
        setData(null);
        setLoading(false);
      }
    });
    return () => unsub();
  }, [loadFromServer]);

  useEffect(() => {
    if (authMode === 'signed_in' && isOnline) {
      flushPendingQueue();
    }
  }, [authMode, isOnline, flushPendingQueue]);

  const enterPreviewMode = useCallback(() => {
    setError(null);
    setAuthMode('preview');
    setData(loadPreviewData());
    setLoading(false);
  }, []);

  const handleSignIn = useCallback(async () => {
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setError(null);
    const currentUid = user?.uid ?? auth.currentUser?.uid;
    if (currentUid) {
      clearCachedBootstrap(currentUid);
    }
    if (authMode === 'signed_in') {
      await logOut();
    }
    setAuthMode('signed_out');
    setUser(null);
    setData(null);
  }, [authMode, user]);

  const updatePreview = useCallback((updater: (prev: BootstrapPayload) => BootstrapPayload) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      savePreviewData(next);
      return next;
    });
  }, []);

  const saveDailyEntry = useCallback(
    async (entry: DailyEntryData): Promise<{ offlineQueued?: boolean }> => {
      const normalized: DailyEntryData = {
        ...entry,
        isZeroDay: Number(entry.studyHours) <= 0,
      };

      if (authMode === 'preview') {
        updatePreview((prev) => {
          const rest = prev.dailyEntries.filter((e) => e.date !== normalized.date);
          const merged = [...rest, normalized].sort((a, b) => b.date.localeCompare(a.date));
          return { ...prev, dailyEntries: merged };
        });
        clearDailyDraft(normalized.date);
        return {};
      }

      const queueOffline = () => {
        saveDailyDraft(normalized);
        const queue = readPendingQueue().filter((q) => q.date !== normalized.date);
        queue.push(normalized);
        writePendingQueue(queue);
        setPendingSyncCount(queue.length);
        const activeUid = auth.currentUser?.uid;
        setData((prev) => {
          if (!prev) return prev;
          const rest = prev.dailyEntries.filter((e) => e.date !== normalized.date);
          const next: BootstrapPayload = {
            ...prev,
            dailyEntries: [...rest, normalized].sort((a, b) => b.date.localeCompare(a.date)),
          };
          if (activeUid) writeCachedBootstrap(activeUid, next);
          return next;
        });
        return { offlineQueued: true };
      };

      if (!navigator.onLine) {
        return queueOffline();
      }

      let res: Response;
      try {
        res = await authFetch(`/api/daily-entries/${normalized.date}`, {
          method: 'PUT',
          body: JSON.stringify(normalized),
        });
      } catch {
        // Flaky connection / network drop while navigator.onLine was still true
        return queueOffline();
      }

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to save daily entry.');
      }
      const { entry: saved } = (await res.json()) as { entry: DailyEntryData };
      clearDailyDraft(normalized.date);
      const activeUid = auth.currentUser?.uid;
      setData((prev) => {
        if (!prev) return prev;
        const rest = prev.dailyEntries.filter((e) => e.date !== saved.date);
        const next: BootstrapPayload = {
          ...prev,
          dailyEntries: [...rest, saved].sort((a, b) => b.date.localeCompare(a.date)),
        };
        if (activeUid) writeCachedBootstrap(activeUid, next);
        return next;
      });
      return {};
    },
    [authMode, updatePreview],
  );

  const addTask = useCallback(
    async (input: {
      seasonId: number;
      subject: string | null;
      category: TaskCategory;
      title: string;
      estimatedHours: number | null;
      notes: string;
    }) => {
      if (authMode === 'preview') {
        updatePreview((prev) => {
          const nextId = Math.max(0, ...prev.tasks.map((t) => t.id)) + 1;
          const task: TaskData = {
            id: nextId,
            ...input,
            status: 'not_started',
            sortOrder: 100,
          };
          return { ...prev, tasks: [...prev.tasks, task] };
        });
        return;
      }
      const res = await authFetch('/api/tasks', { method: 'POST', body: JSON.stringify(input) });
      if (!res.ok) throw new Error('Failed to add task.');
      const { task } = (await res.json()) as { task: TaskData };
      setData((prev) => (prev ? { ...prev, tasks: [...prev.tasks, task] } : prev));
    },
    [authMode, updatePreview],
  );

  const patchTask = useCallback(
    async (id: number, patch: Partial<{ status: TaskStatus; notes: string; title: string; estimatedHours: number | null }>) => {
      if (authMode === 'preview') {
        updatePreview((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        }));
        return;
      }
      const res = await authFetch(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      if (!res.ok) throw new Error('Failed to update task.');
      const { task } = (await res.json()) as { task: TaskData };
      setData((prev) =>
        prev ? { ...prev, tasks: prev.tasks.map((t) => (t.id === id ? task : t)) } : prev,
      );
    },
    [authMode, updatePreview],
  );

  const removeTask = useCallback(
    async (id: number) => {
      if (authMode === 'preview') {
        updatePreview((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
        return;
      }
      const res = await authFetch(`/api/tasks/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete task.');
      setData((prev) => (prev ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== id) } : prev));
    },
    [authMode, updatePreview],
  );

  const saveCommitment = useCallback(
    async (input: {
      date: string;
      plannedTime: string;
      plannedSubject: string;
      plannedDurationMin: number;
      notes: string;
    }) => {
      if (authMode === 'preview') {
        updatePreview((prev) => {
          const rest = prev.commitments.filter((c) => c.date !== input.date);
          const next: CommitmentData = {
            ...input,
            madeAt: new Date().toISOString(),
          };
          return {
            ...prev,
            commitments: [next, ...rest].sort((a, b) => b.date.localeCompare(a.date)),
          };
        });
        return;
      }
      const res = await authFetch(`/api/commitments/${input.date}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error('Failed to lock commitment.');
      const { commitment } = (await res.json()) as { commitment: CommitmentData };
      setData((prev) => {
        if (!prev) return prev;
        const rest = prev.commitments.filter((c) => c.date !== commitment.date);
        return {
          ...prev,
          commitments: [commitment, ...rest].sort((a, b) => b.date.localeCompare(a.date)),
        };
      });
    },
    [authMode, updatePreview],
  );

  const addStake = useCallback(
    async (input: { date: string; stakeDescription: string; amountInr: number | null }) => {
      if (authMode === 'preview') {
        updatePreview((prev) => {
          const nextId = Math.max(0, ...prev.stakeLogs.map((s) => s.id)) + 1;
          const stake: StakeLogData = {
            id: nextId,
            ...input,
            honored: null,
            resolutionNote: '',
            createdAt: new Date().toISOString(),
          };
          return { ...prev, stakeLogs: [stake, ...prev.stakeLogs] };
        });
        return;
      }
      const res = await authFetch('/api/stakes', { method: 'POST', body: JSON.stringify(input) });
      if (!res.ok) throw new Error('Failed to add stake.');
      const { stake } = (await res.json()) as { stake: StakeLogData };
      setData((prev) => (prev ? { ...prev, stakeLogs: [stake, ...prev.stakeLogs] } : prev));
    },
    [authMode, updatePreview],
  );

  const patchStake = useCallback(
    async (id: number, patch: { honored: boolean | null; resolutionNote: string }) => {
      if (authMode === 'preview') {
        updatePreview((prev) => ({
          ...prev,
          stakeLogs: prev.stakeLogs.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        }));
        return;
      }
      const res = await authFetch(`/api/stakes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Failed to update stake.');
      const { stake } = (await res.json()) as { stake: StakeLogData };
      setData((prev) =>
        prev ? { ...prev, stakeLogs: prev.stakeLogs.map((s) => (s.id === id ? stake : s)) } : prev,
      );
    },
    [authMode, updatePreview],
  );

  const removeStake = useCallback(
    async (id: number) => {
      if (authMode === 'preview') {
        updatePreview((prev) => ({ ...prev, stakeLogs: prev.stakeLogs.filter((s) => s.id !== id) }));
        return;
      }
      const res = await authFetch(`/api/stakes/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete stake.');
      setData((prev) => (prev ? { ...prev, stakeLogs: prev.stakeLogs.filter((s) => s.id !== id) } : prev));
    },
    [authMode, updatePreview],
  );

  const addConfusingTopic = useCallback(
    async (input: { subject: string; note: string }) => {
      if (authMode === 'preview') {
        updatePreview((prev) => {
          const nextId = Math.max(0, ...prev.confusingTopics.map((t) => t.id)) + 1;
          const topic: ConfusingTopicData = {
            id: nextId,
            subject: input.subject,
            note: input.note,
            resolved: false,
            createdAt: new Date().toISOString(),
          };
          return { ...prev, confusingTopics: [topic, ...prev.confusingTopics] };
        });
        return;
      }
      const res = await authFetch('/api/confusing-topics', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error('Failed to save doubt.');
      const { topic } = (await res.json()) as { topic: ConfusingTopicData };
      setData((prev) => (prev ? { ...prev, confusingTopics: [topic, ...prev.confusingTopics] } : prev));
    },
    [authMode, updatePreview],
  );

  const patchConfusingTopic = useCallback(
    async (id: number, resolved: boolean) => {
      if (authMode === 'preview') {
        updatePreview((prev) => ({
          ...prev,
          confusingTopics: prev.confusingTopics.map((t) => (t.id === id ? { ...t, resolved } : t)),
        }));
        return;
      }
      const res = await authFetch(`/api/confusing-topics/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ resolved }),
      });
      if (!res.ok) throw new Error('Failed to update doubt.');
      const { topic } = (await res.json()) as { topic: ConfusingTopicData };
      setData((prev) =>
        prev
          ? { ...prev, confusingTopics: prev.confusingTopics.map((t) => (t.id === id ? topic : t)) }
          : prev,
      );
    },
    [authMode, updatePreview],
  );

  const removeConfusingTopic = useCallback(
    async (id: number) => {
      if (authMode === 'preview') {
        updatePreview((prev) => ({
          ...prev,
          confusingTopics: prev.confusingTopics.filter((t) => t.id !== id),
        }));
        return;
      }
      const res = await authFetch(`/api/confusing-topics/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete doubt.');
      setData((prev) =>
        prev ? { ...prev, confusingTopics: prev.confusingTopics.filter((t) => t.id !== id) } : prev,
      );
    },
    [authMode, updatePreview],
  );

  const saveWeeklyReview = useCallback(
    async (review: WeeklyReviewData) => {
      if (authMode === 'preview') {
        updatePreview((prev) => {
          const rest = prev.weeklyReviews.filter((r) => r.weekStartDate !== review.weekStartDate);
          const next = { ...review, createdAt: new Date().toISOString() };
          return {
            ...prev,
            weeklyReviews: [next, ...rest].sort((a, b) =>
              b.weekStartDate.localeCompare(a.weekStartDate),
            ),
          };
        });
        return;
      }
      const res = await authFetch(`/api/weekly-reviews/${review.weekStartDate}`, {
        method: 'PUT',
        body: JSON.stringify(review),
      });
      if (!res.ok) throw new Error('Failed to save weekly review.');
      const { review: saved } = (await res.json()) as { review: WeeklyReviewData };
      setData((prev) => {
        if (!prev) return prev;
        const rest = prev.weeklyReviews.filter((r) => r.weekStartDate !== saved.weekStartDate);
        return {
          ...prev,
          weeklyReviews: [saved, ...rest].sort((a, b) =>
            b.weekStartDate.localeCompare(a.weekStartDate),
          ),
        };
      });
    },
    [authMode, updatePreview],
  );

  const saveSettings = useCallback(
    async (settings: UserSettingsData) => {
      if (authMode === 'preview') {
        updatePreview((prev) => {
          const changed = settings.dailyStudyTargetHours !== prev.settings.dailyStudyTargetHours;
          const nextBlueprint: BlueprintStateData = changed
            ? {
                ...prev.blueprintState,
                rampState: {
                  previousHours: prev.settings.dailyStudyTargetHours,
                  targetHours: settings.dailyStudyTargetHours,
                  startedAtDate: APP_START_DATE,
                },
              }
            : prev.blueprintState;
          return { ...prev, settings, blueprintState: nextBlueprint };
        });
        return;
      }
      const res = await authFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error('Failed to save settings.');
      const payload = (await res.json()) as {
        settings: UserSettingsData;
        blueprintState?: BlueprintStateData;
      };
      setData((prev) =>
        prev
          ? {
              ...prev,
              settings: payload.settings,
              blueprintState: payload.blueprintState ?? prev.blueprintState,
            }
          : prev,
      );
    },
    [authMode, updatePreview],
  );

  const saveBlueprintState = useCallback(
    async (blueprintState: BlueprintStateData) => {
      if (authMode === 'preview') {
        updatePreview((prev) => ({ ...prev, blueprintState }));
        return;
      }
      const res = await authFetch('/api/blueprint', {
        method: 'PUT',
        body: JSON.stringify(blueprintState),
      });
      if (!res.ok) throw new Error('Failed to save blueprint.');
      const payload = (await res.json()) as { blueprintState: BlueprintStateData };
      setData((prev) => (prev ? { ...prev, blueprintState: payload.blueprintState } : prev));
    },
    [authMode, updatePreview],
  );

  const createSeason = useCallback(
    async (input: { name: string; startDate: string; goals: SeasonGoals }) => {
      if (authMode === 'preview') {
        updatePreview((prev) => {
          const nextId = Math.max(0, ...prev.seasons.map((s) => s.id)) + 1;
          const nextNum = Math.max(0, ...prev.seasons.map((s) => s.seasonNumber)) + 1;
          const archived = prev.seasons.map((s) => ({ ...s, isActive: false }));
          const created = {
            id: nextId,
            seasonNumber: nextNum,
            name: input.name,
            startDate: input.startDate,
            endDate: addDays(input.startDate, 90),
            goals: input.goals,
            isActive: true,
          };
          return { ...prev, seasons: [created, ...archived] };
        });
        return;
      }
      const res = await authFetch('/api/seasons', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error('Failed to start new season.');
      const { season } = await res.json();
      setData((prev) => {
        if (!prev) return prev;
        const archived = prev.seasons.map((s) => ({ ...s, isActive: false }));
        return { ...prev, seasons: [season, ...archived] };
      });
    },
    [authMode, updatePreview],
  );

  const resetPreviewData = useCallback(() => {
    if (authMode !== 'preview') return;
    const fresh = buildDemoBootstrapData();
    savePreviewData(fresh);
    setData(fresh);
  }, [authMode]);

  return {
    authMode,
    user,
    data,
    loading,
    error,
    isOnline,
    pendingSyncCount,
    enterPreviewMode,
    handleSignIn,
    handleSignOut,
    reload: () => loadFromServer(),
    saveDailyEntry,
    addTask,
    patchTask,
    removeTask,
    saveCommitment,
    addStake,
    patchStake,
    removeStake,
    addConfusingTopic,
    patchConfusingTopic,
    removeConfusingTopic,
    saveWeeklyReview,
    saveSettings,
    saveBlueprintState,
    createSeason,
    resetPreviewData,
  };
}
