import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { SeasonData, TaskCategory, TaskData, TaskStatus } from '../types.ts';

interface TasksViewProps {
  seasons: SeasonData[];
  tasks: TaskData[];
  subjects: string[];
  onAddTask: (input: {
    seasonId: number;
    subject: string | null;
    category: TaskCategory;
    title: string;
    estimatedHours: number | null;
    notes: string;
  }) => Promise<void>;
  onUpdateTask: (
    id: number,
    patch: Partial<{ status: TaskStatus; notes: string; title: string; estimatedHours: number | null }>,
  ) => Promise<void>;
  onDeleteTask: (id: number) => Promise<void>;
}

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: 'in_progress',
  in_progress: 'done',
  done: 'not_started',
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
};

const CATEGORY_LABEL: Record<TaskCategory, string> = {
  lecture: 'Lecture',
  pyq: 'PYQs',
  revision: 'Revision',
  setup: 'Setup',
};

export function TasksView({
  seasons,
  tasks,
  subjects,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
}: TasksViewProps) {
  const activeSeason = seasons.find((s) => s.isActive) ?? seasons[0];
  const [selectedSeasonId, setSelectedSeasonId] = useState<number>(activeSeason?.id ?? 1);
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // New task form
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<string>(subjects[0] ?? 'Network Analysis');
  const [category, setCategory] = useState<TaskCategory>('lecture');
  const [estimatedHours, setEstimatedHours] = useState('');
  const [notes, setNotes] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);

  const seasonTasks = useMemo(
    () => tasks.filter((t) => t.seasonId === selectedSeasonId),
    [tasks, selectedSeasonId],
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return seasonTasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (subjectFilter === 'setup' && t.subject !== null) return false;
      if (subjectFilter !== 'all' && subjectFilter !== 'setup' && t.subject !== subjectFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [seasonTasks, statusFilter, subjectFilter, search]);

  const groups = useMemo(() => {
    const map = new Map<string, TaskData[]>();
    for (const t of filteredTasks) {
      const key = t.subject ?? 'One-time setup';
      const arr = map.get(key) ?? [];
      arr.push(t);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [filteredTasks]);

  const totalHours = seasonTasks.reduce((acc, t) => acc + (t.estimatedHours ?? 0), 0);
  const doneCount = seasonTasks.filter((t) => t.status === 'done').length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormErr('Enter a task title.');
      return;
    }
    setFormErr(null);
    await onAddTask({
      seasonId: selectedSeasonId,
      subject: category === 'setup' ? null : subject,
      category,
      title: title.trim(),
      estimatedHours: estimatedHours.trim() === '' ? null : Math.max(0, Number(estimatedHours)),
      notes: notes.trim(),
    });
    setTitle('');
    setEstimatedHours('');
    setNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Season & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 card-elevated rounded-2xl p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="season-select" className="sr-only">
              Season
            </label>
            <select
              id="season-select"
              value={selectedSeasonId}
              onChange={(e) => setSelectedSeasonId(Number(e.target.value))}
              className="bg-[#151F26] border border-[#283B48] rounded-lg px-3 py-1.5 text-sm font-medium text-[#F4FAFC]"
            >
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.isActive ? '(Active)' : '(Archived)'}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-[#8FA3B2] font-mono tabular-nums">
            {doneCount} / {seasonTasks.length} tasks done · ~{Math.round(totalHours)} estimated hrs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-[#0C1216] p-1 rounded-lg border border-[#1D2B35]">
          {(['all', 'not_started', 'in_progress', 'done'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                statusFilter === st ? 'bg-[#1D2B35] text-[#F4FAFC]' : 'text-[#8FA3B2]'
              }`}
            >
              {st === 'all' ? 'All' : STATUS_LABEL[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Add Task Form */}
      <form
        onSubmit={handleAdd}
        className="card-elevated rounded-2xl p-5 space-y-3"
      >
        <div className="text-sm font-medium text-[#F4FAFC]">Add task</div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            aria-label="Task title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Laplace Transform PYQs (2015–2026)"
            className="md:col-span-5 min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 text-sm text-[#E8EFF4] placeholder:text-[#627482]"
          />
          <select
            aria-label="Task category"
            value={category}
            onChange={(e) => setCategory(e.target.value as TaskCategory)}
            className="md:col-span-2 min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-2.5 text-sm text-[#E8EFF4]"
          >
            <option value="lecture">Lecture</option>
            <option value="pyq">PYQs</option>
            <option value="revision">Revision</option>
            <option value="setup">One-time setup</option>
          </select>
          <select
            aria-label="Task subject"
            disabled={category === 'setup'}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="md:col-span-2 min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-2.5 text-sm text-[#E8EFF4] disabled:opacity-40"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            type="number"
            aria-label="Estimated hours"
            min={0}
            step={0.5}
            value={estimatedHours}
            onChange={(e) => setEstimatedHours(e.target.value)}
            placeholder="Hrs"
            className="md:col-span-1 min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-2.5 font-mono text-sm text-[#E8EFF4] placeholder:text-[#627482]"
          />
          <button
            type="submit"
            className="md:col-span-2 min-h-[42px] px-4 rounded-lg bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
        {formErr && <p className="text-xs text-[#FCA5A5]">{formErr}</p>}
      </form>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tasks or notes…"
          className="flex-1 min-h-[42px] card-elevated rounded-xl px-3.5 text-sm text-[#E8EFF4] placeholder:text-[#627482]"
        />
        <select
          aria-label="Filter by subject"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="min-h-[42px] card-elevated rounded-xl px-3 text-sm text-[#E8EFF4]"
        >
          <option value="all">All subjects</option>
          <option value="setup">One-time setup</option>
          {subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Grouped Task Lists */}
      {groups.length === 0 ? (
        <div className="card-elevated rounded-2xl p-10 text-center text-sm text-[#8FA3B2]">
          No tasks match the current filters.
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map(([groupName, groupTasks]) => {
            const done = groupTasks.filter((t) => t.status === 'done').length;
            const hrs = groupTasks.reduce((a, b) => a + (b.estimatedHours ?? 0), 0);
            return (
              <section key={groupName} className="card-elevated rounded-2xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#1D2B35] flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-[#F4FAFC]">{groupName}</h2>
                  <span className="text-xs font-mono text-[#8FA3B2] tabular-nums">
                    {done}/{groupTasks.length} done{hrs > 0 ? ` · ~${Math.round(hrs)}h` : ''}
                  </span>
                </div>

                <div className="divide-y divide-[#1D2B35]">
                  {groupTasks.map((task) => {
                    const statusStyle =
                      task.status === 'done'
                        ? 'text-[#6EE7B7] border-[#34D399]/40 bg-[#34D399]/10'
                        : task.status === 'in_progress'
                          ? 'text-[#5EEAD4] border-[#14B8A6]/40 bg-[#14B8A6]/12'
                          : 'text-[#95A9B8] border-[#2C4150] bg-[#151F26]';
                    return (
                      <div
                        key={task.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm font-medium ${
                                task.status === 'done' ? 'line-through text-[#6E7887]' : 'text-[#E8EFF4]'
                              }`}
                            >
                              {task.title}
                            </span>
                          </div>
                          <div className="text-xs text-[#7B90A0] flex flex-wrap items-center gap-2">
                            <span>{CATEGORY_LABEL[task.category]}</span>
                            {task.estimatedHours !== null && task.estimatedHours > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">{task.estimatedHours}h est.</span>
                              </>
                            )}
                            {task.notes && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{task.notes}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateTask(task.id, { status: NEXT_STATUS[task.status] })}
                            className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${statusStyle}`}
                          >
                            {STATUS_LABEL[task.status]}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            aria-label={`Delete task: ${task.title}`}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#6E7887] hover:text-[#FCA5A5] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
