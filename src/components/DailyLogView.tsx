import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Minus, Plus, Save } from 'lucide-react';
import type { DailyEntryData, Mood, UserSettingsData } from '../types.ts';
import {
  addDays,
  formatShortDate,
  getOutsideFoodCountForMonth,
  parseISODate,
} from '../utils/dateAndStats.ts';
import { loadDailyDraft, saveDailyDraft } from '../hooks/useAppData.ts';
import { OC_SPRING_SNAPPY, TAP_SCALE, TAP_SCALE_SUBTLE } from '../utils/motion.ts';
import { RewardConfetti } from './RewardConfetti.tsx';

interface DailyLogViewProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  today: string;
  entries: DailyEntryData[];
  settings: UserSettingsData;
  onSave: (entry: DailyEntryData) => Promise<{ offlineQueued?: boolean }>;
}

function emptyEntry(date: string, settings: UserSettingsData): DailyEntryData {
  return {
    date,
    studyHours: 0,
    subjectsStudied: [],
    wokeOnTime: false,
    actualWakeTime: settings.targetWakeTime,
    sleptOnTime: false,
    actualSleepTime: settings.targetSleepTime,
    exerciseDone: false,
    ateOutside: false,
    pornFree: true,
    journaled: false,
    meditated: false,
    phoneOutOfBed: false,
    mood: 'yellow',
    notes: '',
    isZeroDay: true,
  };
}

interface RitualSwitchProps {
  active: boolean;
  tone?: 'good' | 'danger';
  label: string;
  detail: string;
  onToggle: () => void;
}

function RitualSwitch({ active, tone = 'good', label, detail, onToggle }: RitualSwitchProps) {
  const trackColor = active
    ? tone === 'danger'
      ? 'bg-[#F87171]'
      : 'bg-[#14B8A6]'
    : 'bg-[#1C2A34]';

  return (
    <motion.button
      type="button"
      whileTap={TAP_SCALE_SUBTLE}
      onClick={onToggle}
      aria-pressed={active}
      className="w-full min-h-[60px] py-3 flex items-center justify-between gap-4 text-left cursor-pointer group"
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-[#E8EFF4] group-hover:text-[#F4FAFC] flex items-center gap-2">
          <span>{label}</span>
          {active && tone === 'good' && (
            <motion.span
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={OC_SPRING_SNAPPY}
              aria-hidden="true"
              className="text-[#2DD4BF] inline-flex"
            >
              <Check className="w-3.5 h-3.5" />
            </motion.span>
          )}
        </div>
        <div className="text-xs text-[#7B90A0] mt-0.5">{detail}</div>
      </div>

      {/* Smooth GPU-accelerated spring toggle switch */}
      <span
        aria-hidden="true"
        className={`relative shrink-0 w-12 h-7 rounded-full p-0.5 transition-colors duration-200 flex items-center ${trackColor}`}
      >
        <motion.span
          layout
          transition={OC_SPRING_SNAPPY}
          style={{ marginLeft: active ? '20px' : '0px' }}
          className="w-6 h-6 rounded-full bg-[#F4FAFC] shadow-sm block"
        />
      </span>
    </motion.button>
  );
}

const HOUR_PRESETS = [0, 1, 2, 3, 4, 5];

export function DailyLogView({
  selectedDate,
  onSelectDate,
  today,
  entries,
  settings,
  onSave,
}: DailyLogViewProps) {
  const existing = useMemo(
    () => entries.find((e) => e.date === selectedDate),
    [entries, selectedDate],
  );

  const [form, setForm] = useState<DailyEntryData>(() => {
    const draft = loadDailyDraft(selectedDate);
    return draft ?? existing ?? emptyEntry(selectedDate, settings);
  });
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    const draft = loadDailyDraft(selectedDate);
    if (draft) {
      setForm(draft);
      setDraftRestored(true);
    } else if (existing) {
      setForm(existing);
      setDraftRestored(false);
    } else {
      setForm(emptyEntry(selectedDate, settings));
      setDraftRestored(false);
    }
    setSaveMessage(null);
    setErrorMsg(null);
  }, [selectedDate, existing, settings]);

  const updateField = <K extends keyof DailyEntryData>(key: K, value: DailyEntryData[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      saveDailyDraft(next);
      return next;
    });
    setSaveMessage(null);
  };

  const toggleSubject = (subject: string) => {
    const current = form.subjectsStudied;
    const next = current.includes(subject)
      ? current.filter((s) => s !== subject)
      : [...current, subject];
    updateField('subjectsStudied', next);
  };

  const adjustHours = (delta: number) => {
    const next = Math.max(0, Math.min(24, Math.round((Number(form.studyHours) + delta) * 2) / 2));
    updateField('studyHours', next);
  };

  const dateScroller = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  }, [today]);

  const isZero = Number(form.studyHours) <= 0;
  const outsideCountThisMonth = getOutsideFoodCountForMonth(
    [...entries.filter((e) => e.date !== form.date), form],
    form.date,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSaveMessage(null);
    try {
      const finalHours = Math.max(0, Number(form.studyHours) || 0);
      const result = await onSave({
        ...form,
        studyHours: finalHours,
        isZeroDay: finalHours <= 0,
      });
      setDraftRestored(false);
      if (finalHours > 0) {
        setBurstKey((k) => k + 1);
      }
      if (result.offlineQueued) {
        setSaveMessage('Saved locally — will sync automatically when you reconnect.');
      } else if (finalHours >= settings.dailyStudyTargetHours) {
        setSaveMessage(`Logged ${finalHours}h — target hit. Lock tomorrow's plan before bed.`);
      } else if (finalHours > 0) {
        setSaveMessage(`Logged ${finalHours}h — streak protected. Showing up beats perfection.`);
      } else {
        setSaveMessage('Logged honestly as a zero day. Tomorrow starts fresh.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  };

  const habitRows: Array<{
    key: 'exerciseDone' | 'pornFree' | 'journaled' | 'meditated' | 'phoneOutOfBed';
    label: string;
    detail: string;
  }> = [
    { key: 'exerciseDone', label: 'Exercise done', detail: `Goal: ${settings.weeklyExerciseTarget}x / week` },
    { key: 'pornFree', label: 'Porn-free', detail: 'Step-down toward 1x/week' },
    { key: 'journaled', label: 'Journaled', detail: 'Maintenance habit' },
    { key: 'meditated', label: 'Meditated', detail: 'Maintenance habit' },
    { key: 'phoneOutOfBed', label: 'Phone out of bed', detail: 'Life main quest' },
  ];

  const moodOptions: Array<{ value: Mood; label: string; dot: string }> = [
    { value: 'green', label: 'Green', dot: 'bg-[#34D399]' },
    { value: 'yellow', label: 'Yellow', dot: 'bg-[#F59E0B]' },
    { value: 'red', label: 'Red', dot: 'bg-[#F87171]' },
  ];

  const recentEntries = useMemo(
    () => [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14),
    [entries],
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <RewardConfetti burstKey={burstKey} onDone={() => setBurstKey(0)} />

      <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
        {/* Horizontal date scroller */}
        <div className="card-elevated rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="log-date-picker" className="text-xs text-[#8FA3B2]">
              Daily check-in ritual
            </label>
            <input
              id="log-date-picker"
              type="date"
              value={selectedDate}
              max={today}
              onChange={(e) => e.target.value && onSelectDate(e.target.value)}
              className="bg-[#151F26] border border-[#283B48] rounded-xl px-2.5 py-1.5 text-xs font-mono text-[#E8EFF4]"
            />
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {dateScroller.map((d) => {
              const dt = parseISODate(d);
              const weekday = dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).slice(0, 1);
              const dayNum = d.slice(8);
              const entry = entries.find((x) => x.date === d);
              const active = d === selectedDate;
              const zero = entry && Number(entry.studyHours) <= 0;
              return (
                <motion.button
                  key={d}
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={() => onSelectDate(d)}
                  className={`min-h-[54px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#14B8A6] text-[#061314]'
                      : zero
                        ? 'bg-[#F87171]/15 text-[#FCA5A5] border border-[#F87171]/35'
                        : 'bg-[#151F26] text-[#D2DFE8] hover:bg-[#1C2A34]'
                  }`}
                >
                  <span className="text-[11px] font-medium opacity-80">{weekday}</span>
                  <span className="font-mono text-sm font-semibold tabular-nums">{dayNum}</span>
                </motion.button>
              );
            })}
          </div>
          {draftRestored && (
            <p className="text-xs text-[#F59E0B]">Restored unsaved local draft for {formatShortDate(selectedDate)}.</p>
          )}
        </div>

        {/* Zero Day Flag */}
        {isZero && (
          <div
            role="status"
            className="bg-[#F87171]/10 border border-[#F87171]/35 rounded-xl px-4 py-3 text-sm text-[#FCA5A5]"
          >
            <span className="font-semibold">Zero day flagged.</span> Study hours are 0 — this stays visible in your history as plain data.
          </div>
        )}

        {/* Study Hours + Quick Presets + Subjects */}
        <div className="card-elevated rounded-2xl p-5 space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="study-hours-input" className="text-sm font-medium text-[#F4FAFC]">
                Study hours
              </label>
              <span className="text-xs text-[#8FA3B2] font-mono tabular-nums">
                Target: {settings.dailyStudyTargetHours}h
              </span>
            </div>
            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                aria-label="Decrease study hours"
                onClick={() => adjustHours(-0.5)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] flex items-center justify-center text-[#E8EFF4] cursor-pointer"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </motion.button>
              <input
                id="study-hours-input"
                type="number"
                step="0.25"
                min="0"
                max="24"
                value={form.studyHours}
                onChange={(e) => updateField('studyHours', e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
                className="flex-1 min-h-[48px] bg-[#0C1216] border border-[#283B48] rounded-xl px-4 text-center font-mono text-2xl font-semibold text-[#F4FAFC] tabular-nums"
              />
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                aria-label="Increase study hours"
                onClick={() => adjustHours(0.5)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] flex items-center justify-center text-[#E8EFF4] cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </motion.button>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {HOUR_PRESETS.map((h) => {
                const active = Number(form.studyHours) === h;
                return (
                  <motion.button
                    key={h}
                    type="button"
                    whileTap={TAP_SCALE}
                    onClick={() => updateField('studyHours', h)}
                    className={`min-h-[38px] rounded-lg text-xs font-mono font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#14B8A6]/18 border-[#14B8A6] text-[#2DD4BF]'
                        : 'bg-[#151F26] border-[#1D2B35] text-[#8FA3B2] hover:text-[#E8EFF4]'
                    }`}
                  >
                    {h}h
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-sm font-medium text-[#F4FAFC]">Subjects studied</div>
            <div className="flex flex-wrap gap-2">
              {settings.subjects.map((subject) => {
                const selected = form.subjectsStudied.includes(subject);
                return (
                  <motion.button
                    key={subject}
                    type="button"
                    whileTap={TAP_SCALE}
                    onClick={() => toggleSubject(subject)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#5EEAD4]'
                        : 'bg-[#151F26] border-[#283B48] text-[#95A9B8] hover:text-[#E8EFF4]'
                    }`}
                  >
                    {subject}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sleep Times */}
        <div className="card-elevated rounded-2xl p-5 space-y-4">
          <div className="text-sm font-medium text-[#F4FAFC]">Sleep</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <RitualSwitch
                active={form.wokeOnTime}
                label={`Woke by ${settings.targetWakeTime}`}
                detail="Actual wake time below"
                onToggle={() => updateField('wokeOnTime', !form.wokeOnTime)}
              />
              <input
                type="time"
                aria-label="Actual wake time"
                value={form.actualWakeTime}
                onChange={(e) => updateField('actualWakeTime', e.target.value)}
                className="w-full min-h-[44px] bg-[#0C1216] border border-[#283B48] rounded-xl px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>

            <div className="space-y-2">
              <RitualSwitch
                active={form.sleptOnTime}
                label={`Asleep by ${settings.targetSleepTime}`}
                detail="Actual sleep time below"
                onToggle={() => updateField('sleptOnTime', !form.sleptOnTime)}
              />
              <input
                type="time"
                aria-label="Actual sleep time"
                value={form.actualSleepTime}
                onChange={(e) => updateField('actualSleepTime', e.target.value)}
                className="w-full min-h-[44px] bg-[#0C1216] border border-[#283B48] rounded-xl px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
          </div>
        </div>

        {/* Habit Toggle Switches */}
        <div className="card-elevated rounded-2xl px-5 py-2 divide-y divide-[#1D2B35]">
          {habitRows.map((row) => (
            <RitualSwitch
              key={row.key}
              active={form[row.key]}
              label={row.label}
              detail={row.detail}
              onToggle={() => updateField(row.key, !form[row.key])}
            />
          ))}

          <RitualSwitch
            active={form.ateOutside}
            tone="danger"
            label="Ate outside food"
            detail={`Counts against diet goal · ${outsideCountThisMonth}/${settings.monthlyOutsideFoodLimit} max this month`}
            onToggle={() => updateField('ateOutside', !form.ateOutside)}
          />
        </div>

        {/* Mood & Notes */}
        <div className="card-elevated rounded-2xl p-5 space-y-4">
          <div className="space-y-2">
            <div className="text-sm font-medium text-[#F4FAFC]">Mood</div>
            <div className="grid grid-cols-3 gap-2">
              {moodOptions.map((m) => {
                const selected = form.mood === m.value;
                return (
                  <motion.button
                    key={m.value}
                    type="button"
                    whileTap={TAP_SCALE}
                    onClick={() => updateField('mood', m.value)}
                    className={`min-h-[46px] px-2 py-2 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#151F26] border-[#14B8A6] text-[#F4FAFC]'
                        : 'bg-[#0C1216] border-[#1D2B35] text-[#8FA3B2] hover:text-[#E8EFF4]'
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${m.dot}`} aria-hidden="true" />
                    <span className="truncate">{m.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="daily-notes" className="text-sm font-medium text-[#F4FAFC]">
              Notes
            </label>
            <textarea
              id="daily-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="What worked today? Where did you get stuck?"
              className="w-full bg-[#0C1216] border border-[#283B48] rounded-xl px-3.5 py-2.5 text-sm text-[#E8EFF4] placeholder:text-[#627482] resize-y"
            />
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="text-sm text-[#FCA5A5] bg-[#F87171]/10 border border-[#F87171]/30 rounded-xl px-4 py-2.5">
            {errorMsg}
          </div>
        )}
        {saveMessage && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            role="status"
            className="text-sm text-[#6EE7B7] bg-[#34D399]/10 border border-[#34D399]/30 rounded-xl px-4 py-3 flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{saveMessage}</span>
          </motion.div>
        )}

        <motion.button
          type="submit"
          whileTap={TAP_SCALE}
          disabled={saving}
          className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] disabled:opacity-60 text-[#061314] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{saving ? 'Saving…' : `Complete ${formatShortDate(selectedDate)} Log`}</span>
        </motion.button>
      </form>

      {/* Recent History Panel */}
      <section className="lg:col-span-5 card-elevated rounded-2xl p-5">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-display text-base font-semibold text-[#F4FAFC]">Recent History</h2>
          <span className="text-xs text-[#7B90A0]">Last 14 logged days</span>
        </div>

        <div className="divide-y divide-[#1D2B35]">
          {recentEntries.length === 0 ? (
            <p className="text-sm text-[#8FA3B2] py-6 text-center">No entries yet. Save your first day on the left.</p>
          ) : (
            recentEntries.map((row) => {
              const zero = Number(row.studyHours) <= 0;
              return (
                <button
                  key={row.date}
                  type="button"
                  onClick={() => onSelectDate(row.date)}
                  className={`w-full py-3 px-2.5 -mx-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    zero ? 'bg-[#F87171]/10 hover:bg-[#F87171]/15' : 'hover:bg-[#151F26]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-mono text-[#E8EFF4] tabular-nums">{formatShortDate(row.date)}</span>
                      {zero && <span className="text-xs font-medium text-[#FCA5A5]">Zero day</span>}
                    </div>
                    <div className="text-xs text-[#8FA3B2] truncate mt-0.5">
                      {row.subjectsStudied.length > 0 ? row.subjectsStudied.join(' · ') : row.notes || 'No subject logged'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`font-mono text-sm font-semibold tabular-nums ${zero ? 'text-[#FCA5A5]' : 'text-[#2DD4BF]'}`}>
                      {row.studyHours}h
                    </div>
                    <div className="text-[11px] text-[#7B90A0] capitalize">{row.mood}</div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
