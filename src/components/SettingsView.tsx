import { useState } from 'react';
import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { RampStateData, SeasonData, SeasonGoals, UserSettingsData } from '../types.ts';
import { getActiveRampPlan } from '../utils/blueprint.ts';
import { formatShortDate } from '../utils/dateAndStats.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface SettingsViewProps {
  today: string;
  settings: UserSettingsData;
  seasons: SeasonData[];
  rampState: RampStateData | null;
  isPreview: boolean;
  onSaveSettings: (settings: UserSettingsData) => Promise<void>;
  onStartNewSeason: (input: { name: string; startDate: string; goals: SeasonGoals }) => Promise<void>;
  onResetPreview: () => void;
}

export function SettingsView({
  today,
  settings,
  seasons,
  rampState,
  isPreview,
  onSaveSettings,
  onStartNewSeason,
  onResetPreview,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<UserSettingsData>(settings);
  const [newSubject, setNewSubject] = useState('');
  const [newBreakItem, setNewBreakItem] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // New season form
  const [seasonName, setSeasonName] = useState(`Season ${seasons.length + 1}`);
  const [seasonStart, setSeasonStart] = useState(today);
  const [workQuest, setWorkQuest] = useState('');
  const [lifeQuest, setLifeQuest] = useState('Maintain consistent sleep & phone out of bed');
  const [targetHours, setTargetHours] = useState(280);
  const [seasonMsg, setSeasonMsg] = useState<string | null>(null);
  const [seasonErr, setSeasonErr] = useState<string | null>(null);

  const targetChanged = draft.dailyStudyTargetHours !== settings.dailyStudyTargetHours;
  const activeRamp = getActiveRampPlan(settings.dailyStudyTargetHours, rampState, today);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings(draft);
    setSavedMsg(
      targetChanged
        ? `Settings saved. 2-week ramp-in started: Week 1 ${Math.round(draft.dailyStudyTargetHours * 0.7 * 10) / 10}h/day (70%), Week 2 ${Math.round(draft.dailyStudyTargetHours * 0.85 * 10) / 10}h/day (85%), full ${draft.dailyStudyTargetHours}h/day Week 3+.`
        : 'Settings saved.',
    );
  };

  const addSubject = () => {
    const val = newSubject.trim();
    if (!val || draft.subjects.includes(val)) return;
    setDraft((prev) => ({ ...prev, subjects: [...prev.subjects, val] }));
    setNewSubject('');
  };

  const removeSubject = (name: string) => {
    if (draft.subjects.length <= 1) return;
    setDraft((prev) => ({ ...prev, subjects: prev.subjects.filter((s) => s !== name) }));
  };

  const addBreakItem = () => {
    const val = newBreakItem.trim();
    if (!val || draft.breakMenu.includes(val)) return;
    setDraft((prev) => ({ ...prev, breakMenu: [...prev.breakMenu, val] }));
    setNewBreakItem('');
  };

  const removeBreakItem = (item: string) => {
    if (draft.breakMenu.length <= 1) return;
    setDraft((prev) => ({ ...prev, breakMenu: prev.breakMenu.filter((b) => b !== item) }));
  };

  const handleNewSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seasonName.trim() || !workQuest.trim()) {
      setSeasonErr('Provide a season name and main GATE quest.');
      return;
    }
    setSeasonErr(null);
    await onStartNewSeason({
      name: seasonName.trim(),
      startDate: seasonStart,
      goals: {
        workMainQuest: workQuest.trim(),
        lifeMainQuest: lifeQuest.trim() || 'Protect sleep schedule',
        sideQuests: ['Exercise', 'Diet (max 2 outside meals/month)', 'Porn reduction'],
        maintenanceHabits: ['Guitar', 'Reading', 'Journaling', 'Meditation'],
        targetHours: Math.max(20, Number(targetHours) || 280),
      },
    });
    setSeasonMsg(`Started ${seasonName.trim()} (90 days from ${formatShortDate(seasonStart)}).`);
    setWorkQuest('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={handleSave} className="lg:col-span-7 space-y-5">
        <section className="card-elevated rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F4FAFC]">Targets &amp; Dates</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-gate-date" className="block text-xs text-[#8FA3B2] mb-1">
                GATE exam date (editable)
              </label>
              <input
                id="set-gate-date"
                type="date"
                value={draft.gateExamDate}
                onChange={(e) => setDraft((p) => ({ ...p, gateExamDate: e.target.value }))}
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
            <div>
              <label htmlFor="set-daily-target" className="block text-xs text-[#8FA3B2] mb-1">
                Daily study target (hrs)
              </label>
              <input
                id="set-daily-target"
                type="number"
                step={0.5}
                min={0.5}
                max={18}
                value={draft.dailyStudyTargetHours}
                onChange={(e) => {
                  const daily = Number(e.target.value);
                  setDraft((p) => ({
                    ...p,
                    dailyStudyTargetHours: daily,
                    weeklyStudyTargetHours: Number.isFinite(daily) && daily > 0 ? Math.round(daily * 7 * 10) / 10 : p.weeklyStudyTargetHours,
                  }));
                }}
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
            <div>
              <label htmlFor="set-weekly-target" className="block text-xs text-[#8FA3B2] mb-1">
                Weekly study target (hrs)
              </label>
              <input
                id="set-weekly-target"
                type="number"
                step={1}
                min={1}
                max={120}
                value={draft.weeklyStudyTargetHours}
                onChange={(e) => setDraft((p) => ({ ...p, weeklyStudyTargetHours: Number(e.target.value) }))}
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
            <div>
              <label htmlFor="set-ex-target" className="block text-xs text-[#8FA3B2] mb-1">
                Exercise target (days / week)
              </label>
              <input
                id="set-ex-target"
                type="number"
                min={0}
                max={14}
                value={draft.weeklyExerciseTarget}
                onChange={(e) => setDraft((p) => ({ ...p, weeklyExerciseTarget: Number(e.target.value) }))}
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
            <div>
              <label htmlFor="set-wake" className="block text-xs text-[#8FA3B2] mb-1">
                Target wake time
              </label>
              <input
                id="set-wake"
                type="time"
                value={draft.targetWakeTime}
                onChange={(e) => setDraft((p) => ({ ...p, targetWakeTime: e.target.value }))}
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
            <div>
              <label htmlFor="set-sleep" className="block text-xs text-[#8FA3B2] mb-1">
                Target sleep time
              </label>
              <input
                id="set-sleep"
                type="time"
                value={draft.targetSleepTime}
                onChange={(e) => setDraft((p) => ({ ...p, targetSleepTime: e.target.value }))}
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
            <div>
              <label htmlFor="set-focus" className="block text-xs text-[#8FA3B2] mb-1">
                Default focus (min)
              </label>
              <input
                id="set-focus"
                type="number"
                min={5}
                max={180}
                value={draft.pomodoroFocusMin}
                onChange={(e) => setDraft((p) => ({ ...p, pomodoroFocusMin: Number(e.target.value) }))}
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
            <div>
              <label htmlFor="set-outside" className="block text-xs text-[#8FA3B2] mb-1">
                Max outside meals / month
              </label>
              <input
                id="set-outside"
                type="number"
                min={0}
                max={31}
                value={draft.monthlyOutsideFoodLimit}
                onChange={(e) => setDraft((p) => ({ ...p, monthlyOutsideFoodLimit: Number(e.target.value) }))}
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
          </div>

          {targetChanged && (
            <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/[0.06] p-3.5 text-xs text-[#FDE68A] leading-relaxed">
              Changing daily target from{' '}
              <span className="font-mono tabular-nums">{settings.dailyStudyTargetHours}h</span> to{' '}
              <span className="font-mono tabular-nums">{draft.dailyStudyTargetHours}h</span> (
              <span className="font-mono tabular-nums">{draft.weeklyStudyTargetHours}h/week</span>)
              will automatically start a 2-week ramp-in: Week 1{' '}
              <span className="font-mono tabular-nums font-medium">
                {Math.round(draft.dailyStudyTargetHours * 0.7 * 10) / 10} hrs/day
              </span>{' '}
              (70%) · Week 2{' '}
              <span className="font-mono tabular-nums font-medium">
                {Math.round(draft.dailyStudyTargetHours * 0.85 * 10) / 10} hrs/day
              </span>{' '}
              (85%) · Full{' '}
              <span className="font-mono tabular-nums font-medium">
                {draft.dailyStudyTargetHours} hrs/day
              </span>{' '}
              from Week 3 onward.
            </div>
          )}

          {!targetChanged && activeRamp?.isActive && (
            <div className="rounded-xl border border-[#14B8A6]/30 bg-[#14B8A6]/[0.06] p-3.5 text-xs text-[#B7C6D2] leading-relaxed">
              Ramp Week {activeRamp.weekNumber} of 2 (Day {activeRamp.dayInRamp} of 14): recommended
              target today is{' '}
              <span className="font-mono text-[#2DD4BF] font-medium tabular-nums">
                {activeRamp.recommendedDailyHours} hrs/day
              </span>{' '}
              ({activeRamp.percentOfTarget}% of {activeRamp.targetHours}h). Full target starts{' '}
              <span className="text-[#E8EFF4]">{formatShortDate(activeRamp.fullTargetDate)}</span>.
            </div>
          )}
        </section>

        {/* Editable Subjects */}
        <section className="card-elevated rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#F4FAFC]">Subjects</h2>
          <div className="divide-y divide-[#1D2B35]">
            {draft.subjects.map((subj) => (
              <div key={subj} className="py-2 flex items-center justify-between gap-2">
                <span className="text-sm text-[#E8EFF4]">{subj}</span>
                <button
                  type="button"
                  onClick={() => removeSubject(subj)}
                  disabled={draft.subjects.length <= 1}
                  aria-label={`Remove subject ${subj}`}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[#6E7887] hover:text-[#FCA5A5] disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Add subject for future season (e.g., Control Systems)"
              className="flex-1 min-h-[40px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 text-sm text-[#E8EFF4]"
            />
            <button
              type="button"
              onClick={addSubject}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#151F26] hover:bg-[#1C2A34] border border-[#2C4150] text-xs font-medium text-[#E8EFF4] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </section>

        {/* Editable Break Menu */}
        <section className="card-elevated rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#F4FAFC]">Break Menu</h2>
          <div className="divide-y divide-[#1D2B35]">
            {draft.breakMenu.map((item) => (
              <div key={item} className="py-2 flex items-center justify-between gap-2">
                <span className="text-sm text-[#E8EFF4]">{item}</span>
                <button
                  type="button"
                  onClick={() => removeBreakItem(item)}
                  disabled={draft.breakMenu.length <= 1}
                  aria-label={`Remove break item ${item}`}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[#6E7887] hover:text-[#FCA5A5] disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newBreakItem}
              onChange={(e) => setNewBreakItem(e.target.value)}
              placeholder="Add phone-free break action"
              className="flex-1 min-h-[40px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 text-sm text-[#E8EFF4]"
            />
            <button
              type="button"
              onClick={addBreakItem}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#151F26] hover:bg-[#1C2A34] border border-[#2C4150] text-xs font-medium text-[#E8EFF4] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </section>

        {savedMsg && <div role="status" className="text-sm text-[#6EE7B7]">{savedMsg}</div>}

        <button
          type="submit"
          className="w-full min-h-[46px] rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>Save Settings</span>
        </button>
      </form>

      {/* Season Management */}
      <div className="lg:col-span-5 space-y-5">
        <form
          onSubmit={handleNewSeason}
          className="card-elevated rounded-2xl p-5 space-y-4"
        >
          <div>
            <h2 className="font-display text-base font-semibold text-[#F4FAFC]">Start New 90-Day Season</h2>
            <p className="text-xs text-[#8FA3B2] mt-0.5">
              Archives the current season while keeping all history intact.
            </p>
          </div>
          <div>
            <label htmlFor="new-season-name" className="block text-xs text-[#8FA3B2] mb-1">
              Season name
            </label>
            <input
              id="new-season-name"
              type="text"
              value={seasonName}
              onChange={(e) => setSeasonName(e.target.value)}
              className="w-full min-h-[40px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 text-sm text-[#E8EFF4]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-season-start" className="block text-xs text-[#8FA3B2] mb-1">
                Start date
              </label>
              <input
                id="new-season-start"
                type="date"
                value={seasonStart}
                onChange={(e) => setSeasonStart(e.target.value)}
                className="w-full min-h-[40px] bg-[#0C1216] border border-[#283B48] rounded-lg px-2.5 font-mono text-xs text-[#E8EFF4]"
              />
            </div>
            <div>
              <label htmlFor="new-season-hours" className="block text-xs text-[#8FA3B2] mb-1">
                Target hrs
              </label>
              <input
                id="new-season-hours"
                type="number"
                min={20}
                value={targetHours}
                onChange={(e) => setTargetHours(Number(e.target.value))}
                className="w-full min-h-[40px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
          </div>
          <div>
            <label htmlFor="new-season-work" className="block text-xs text-[#8FA3B2] mb-1">
              Work main quest
            </label>
            <input
              id="new-season-work"
              type="text"
              value={workQuest}
              onChange={(e) => setWorkQuest(e.target.value)}
              placeholder="e.g., Signals & Systems, Control Systems, EMFT"
              className="w-full min-h-[40px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 text-sm text-[#E8EFF4]"
            />
          </div>
          <div>
            <label htmlFor="new-season-life" className="block text-xs text-[#8FA3B2] mb-1">
              Life main quest
            </label>
            <input
              id="new-season-life"
              type="text"
              value={lifeQuest}
              onChange={(e) => setLifeQuest(e.target.value)}
              className="w-full min-h-[40px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 text-sm text-[#E8EFF4]"
            />
          </div>
          {seasonErr && <p className="text-xs text-[#FCA5A5]">{seasonErr}</p>}
          {seasonMsg && <p className="text-xs text-[#6EE7B7]">{seasonMsg}</p>}
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#2C4150] text-sm font-medium text-[#E8EFF4] cursor-pointer"
          >
            Start Season
          </button>
        </form>

        <section className="card-elevated rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#F4FAFC]">Season History</h2>
          <div className="divide-y divide-[#1D2B35]">
            {seasons.map((s) => (
              <div key={s.id} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-[#E8EFF4]">{s.name}</span>
                  <span className={`text-xs ${s.isActive ? 'text-[#2DD4BF]' : 'text-[#7B90A0]'}`}>
                    {s.isActive ? 'Active' : 'Archived'}
                  </span>
                </div>
                <div className="text-xs font-mono text-[#7B90A0]">
                  {formatShortDate(s.startDate)} → {formatShortDate(s.endDate)} · {s.goals.targetHours}h target
                </div>
                <p className="text-xs text-[#95A9B8]">{s.goals.workMainQuest}</p>
              </div>
            ))}
          </div>
        </section>

        <PWAInstallButton variant="card" />

        {isPreview && (
          <button
            type="button"
            onClick={onResetPreview}
            className="w-full min-h-[42px] rounded-xl bg-[#10171C] hover:bg-[#151F26] border border-[#283B48] text-xs text-[#95A9B8] flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset sample preview data</span>
          </button>
        )}
      </div>
    </div>
  );
}
