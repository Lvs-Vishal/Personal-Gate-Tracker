import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createConfusingTopic,
  createStakeLog,
  createTask,
  deleteConfusingTopic,
  deleteStakeLog,
  deleteTask,
  getBootstrapForUser,
  getOrCreateUser,
  startNewSeason,
  updateBlueprintState,
  updateConfusingTopic,
  updateSettings,
  updateStakeLog,
  updateTask,
  upsertCommitment,
  upsertDailyEntry,
  upsertWeeklyReview,
} from './src/db/repository.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date');
const moodSchema = z.enum(['green', 'yellow', 'red']);
const taskStatusSchema = z.enum(['not_started', 'in_progress', 'done']);
const taskCategorySchema = z.enum(['lecture', 'pyq', 'revision', 'setup']);

const dailyEntrySchema = z.object({
  date: isoDateSchema,
  studyHours: z.number().min(0).max(24),
  subjectsStudied: z.array(z.string().trim().min(1).max(80)).max(20),
  wokeOnTime: z.boolean(),
  actualWakeTime: z.string().max(16),
  sleptOnTime: z.boolean(),
  actualSleepTime: z.string().max(16),
  exerciseDone: z.boolean(),
  ateOutside: z.boolean(),
  pornFree: z.boolean(),
  journaled: z.boolean(),
  meditated: z.boolean(),
  phoneOutOfBed: z.boolean(),
  mood: moodSchema,
  notes: z.string().max(4000),
});

const createTaskSchema = z.object({
  seasonId: z.number().int().positive(),
  subject: z.string().trim().min(1).max(80).nullable(),
  category: taskCategorySchema,
  title: z.string().trim().min(1).max(200),
  estimatedHours: z.number().min(0).max(500).nullable(),
  notes: z.string().max(2000).default(''),
});

const updateTaskSchema = z.object({
  status: taskStatusSchema.optional(),
  notes: z.string().max(2000).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  estimatedHours: z.number().min(0).max(500).nullable().optional(),
});

const commitmentSchema = z.object({
  date: isoDateSchema,
  plannedTime: z.string().trim().min(1).max(16),
  plannedSubject: z.string().trim().min(1).max(80),
  plannedDurationMin: z.number().int().min(10).max(720),
  notes: z.string().max(1000).default(''),
});

const createStakeSchema = z.object({
  date: isoDateSchema,
  stakeDescription: z.string().trim().min(1).max(400),
  amountInr: z.number().int().min(0).max(1000000).nullable(),
});

const updateStakeSchema = z.object({
  honored: z.boolean().nullable(),
  resolutionNote: z.string().max(1000).default(''),
});

const createConfusingSchema = z.object({
  subject: z.string().trim().min(1).max(80),
  note: z.string().trim().min(1).max(1000),
});

const updateConfusingSchema = z.object({
  resolved: z.boolean(),
});

const weeklyReviewSchema = z.object({
  weekStartDate: isoDateSchema,
  questStatus: z.object({
    gate: moodSchema,
    sleep: moodSchema,
    exercise: moodSchema,
    diet: moodSchema,
    porn: moodSchema,
  }),
  percentKept: z.number().int().min(0).max(100),
  whatSkipped: z.string().max(2000),
  adjustment: z.string().max(2000),
  sentAccountability: z.boolean(),
});

const settingsSchema = z.object({
  gateExamDate: isoDateSchema,
  dailyStudyTargetHours: z.number().min(0.5).max(18),
  weeklyStudyTargetHours: z.number().min(1).max(120),
  targetWakeTime: z.string().max(16),
  targetSleepTime: z.string().max(16),
  subjects: z.array(z.string().trim().min(1).max(80)).min(1).max(30),
  breakMenu: z.array(z.string().trim().min(1).max(160)).min(1).max(40),
  monthlyOutsideFoodLimit: z.number().int().min(0).max(31),
  weeklyExerciseTarget: z.number().int().min(0).max(14),
  pomodoroFocusMin: z.number().int().min(5).max(180),
  pomodoroBreakMin: z.number().int().min(1).max(60),
});

const stageStatusSchema = z.enum(['not_started', 'in_progress', 'done']);

const blueprintStateSchema = z.object({
  startDate: isoDateSchema,
  selectedPace: z.number().min(0.5).max(16),
  aptitudeHoursLogged: z.number().min(0).max(200),
  whyThisMatters: z.string().max(3000),
  subjectProgress: z.record(
    z.string().min(1).max(60),
    z.object({
      lectures: stageStatusSchema,
      pyqs: stageStatusSchema,
      testSeries: stageStatusSchema,
    }),
  ),
  rampState: z
    .object({
      previousHours: z.number().min(0).max(24),
      targetHours: z.number().min(0.5).max(24),
      startedAtDate: isoDateSchema,
    })
    .nullable(),
});

const newSeasonSchema = z.object({
  name: z.string().trim().min(1).max(120),
  startDate: isoDateSchema,
  goals: z.object({
    workMainQuest: z.string().trim().min(1).max(500),
    lifeMainQuest: z.string().trim().min(1).max(500),
    sideQuests: z.array(z.string().trim().min(1).max(200)).max(10),
    maintenanceHabits: z.array(z.string().trim().min(1).max(100)).max(20),
    targetHours: z.number().min(10).max(2000),
  }),
});

function parseIdParam(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

async function resolveDbUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  return getOrCreateUser(uid, email);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveDbUser(req);
      const data = await getBootstrapForUser(user.id);
      res.json(data);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load data.' });
    }
  });

  app.put('/api/daily-entries/:date', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dateParam = req.params.date;
      const parsed = dailyEntrySchema.safeParse({ ...req.body, date: dateParam });
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid daily entry.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const saved = await upsertDailyEntry(user.id, parsed.data);
      res.json({ entry: saved });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save entry.' });
    }
  });

  app.post('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = createTaskSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid task payload.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const created = await createTask(user.id, parsed.data);
      if (!created) {
        res.status(404).json({ error: 'Season not found.' });
        return;
      }
      res.status(201).json({ task: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create task.' });
    }
  });

  app.patch('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid task ID.' });
        return;
      }
      const parsed = updateTaskSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid task update.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const updated = await updateTask(user.id, id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }
      res.json({ task: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update task.' });
    }
  });

  app.delete('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid task ID.' });
        return;
      }
      const user = await resolveDbUser(req);
      const deleted = await deleteTask(user.id, id);
      if (!deleted) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete task.' });
    }
  });

  app.put('/api/commitments/:date', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = commitmentSchema.safeParse({ ...req.body, date: req.params.date });
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid commitment.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const saved = await upsertCommitment(user.id, parsed.data);
      res.json({ commitment: saved });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save commitment.' });
    }
  });

  app.post('/api/stakes', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = createStakeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid stake log.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const created = await createStakeLog(user.id, parsed.data);
      res.status(201).json({ stake: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create stake log.' });
    }
  });

  app.patch('/api/stakes/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid stake ID.' });
        return;
      }
      const parsed = updateStakeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid stake update.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const updated = await updateStakeLog(user.id, id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Stake log not found.' });
        return;
      }
      res.json({ stake: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update stake log.' });
    }
  });

  app.delete('/api/stakes/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid stake ID.' });
        return;
      }
      const user = await resolveDbUser(req);
      const deleted = await deleteStakeLog(user.id, id);
      if (!deleted) {
        res.status(404).json({ error: 'Stake log not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete stake log.' });
    }
  });

  app.post('/api/confusing-topics', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = createConfusingSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid topic note.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const created = await createConfusingTopic(user.id, parsed.data);
      res.status(201).json({ topic: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save doubt.' });
    }
  });

  app.patch('/api/confusing-topics/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid topic ID.' });
        return;
      }
      const parsed = updateConfusingSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid update.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const updated = await updateConfusingTopic(user.id, id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Topic not found.' });
        return;
      }
      res.json({ topic: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update doubt.' });
    }
  });

  app.delete('/api/confusing-topics/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid topic ID.' });
        return;
      }
      const user = await resolveDbUser(req);
      const deleted = await deleteConfusingTopic(user.id, id);
      if (!deleted) {
        res.status(404).json({ error: 'Topic not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete doubt.' });
    }
  });

  app.put('/api/weekly-reviews/:weekStartDate', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = weeklyReviewSchema.safeParse({
        ...req.body,
        weekStartDate: req.params.weekStartDate,
      });
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid weekly review.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const saved = await upsertWeeklyReview(user.id, parsed.data);
      res.json({ review: saved });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save review.' });
    }
  });

  app.put('/api/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = settingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid settings.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const updated = await updateSettings(user.id, parsed.data);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save settings.' });
    }
  });

  app.put('/api/blueprint', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = blueprintStateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid blueprint state.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const saved = await updateBlueprintState(user.id, parsed.data);
      res.json({ blueprintState: saved });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save blueprint.' });
    }
  });

  app.post('/api/seasons', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = newSeasonSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid season details.', details: parsed.error.flatten() });
        return;
      }
      const user = await resolveDbUser(req);
      const created = await startNewSeason(user.id, parsed.data);
      res.status(201).json({ season: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create season.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
