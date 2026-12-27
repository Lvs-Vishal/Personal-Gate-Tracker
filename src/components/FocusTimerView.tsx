import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ConfusingTopicData, UserSettingsData } from '../types.ts';
import { formatTimerClock, pickRandomBreakItem } from '../utils/dateAndStats.ts';
import { playHardStopAlarm } from '../utils/audioAndExport.ts';

interface FocusTimerViewProps {
  settings: UserSettingsData;
  confusingTopics: ConfusingTopicData[];
  onAddConfusingTopic: (input: { subject: string; note: string }) => Promise<void>;
  onToggleTopicResolved: (id: number, resolved: boolean) => Promise<void>;
  onDeleteTopic: (id: number) => Promise<void>;
  onLogSession: (durationMinutes: number, subject: string) => Promise<void>;
}

type TimerPhase = 'focus' | 'break';

export function FocusTimerView({
  settings,
  confusingTopics,
  onAddConfusingTopic,
  onToggleTopicResolved,
  onDeleteTopic,
  onLogSession,
}: FocusTimerViewProps) {
  const [focusMin, setFocusMin] = useState(settings.pomodoroFocusMin);
  const [breakMin, setBreakMin] = useState(settings.pomodoroBreakMin);
  const [subject, setSubject] = useState(settings.subjects[0] ?? 'Network Analysis');
  const [phase, setPhase] = useState<TimerPhase>('focus');
  const [secondsLeft, setSecondsLeft] = useState(settings.pomodoroFocusMin * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeBreakPick, setActiveBreakPick] = useState(() =>
    pickRandomBreakItem(settings.breakMenu),
  );
  const [alarmNotice, setAlarmNotice] = useState<string | null>(null);
  const [logPromptMinutes, setLogPromptMinutes] = useState<number | null>(null);
  const [sessionLoggedMsg, setSessionLoggedMsg] = useState<string | null>(null);

  // "I'm stuck" dialog state
  const [stuckOpen, setStuckOpen] = useState(false);
  const [doubtInput, setDoubtInput] = useState('');
  const [doubtSaved, setDoubtSaved] = useState(false);
  const [doubtError, setDoubtError] = useState<string | null>(null);
  const [savingDoubt, setSavingDoubt] = useState(false);
  const [switchingSubject, setSwitchingSubject] = useState(false);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setIsRunning(false);
          if (phaseRef.current === 'focus') {
            if (soundEnabled) playHardStopAlarm('focus_done');
            setAlarmNotice('Focus block finished. Log your session and take a structured break.');
            setLogPromptMinutes(focusMin);
          } else {
            if (soundEnabled) playHardStopAlarm('break_done');
            setAlarmNotice('Break is OVER. Close distractions and start your next focus block.');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, focusMin, soundEnabled]);

  const totalForPhase = (phase === 'focus' ? focusMin : breakMin) * 60;
  const pct = totalForPhase > 0 ? Math.min(100, Math.round(((totalForPhase - secondsLeft) / totalForPhase) * 100)) : 0;

  const switchToBreak = () => {
    setIsRunning(false);
    setPhase('break');
    setSecondsLeft(breakMin * 60);
    setActiveBreakPick((prev) => pickRandomBreakItem(settings.breakMenu, prev));
    setAlarmNotice(null);
  };

  const switchToFocus = (overrideMin?: number) => {
    const mins = overrideMin ?? focusMin;
    setIsRunning(false);
    setPhase('focus');
    setSecondsLeft(mins * 60);
    setAlarmNotice(null);
  };

  const openStuckModal = () => {
    setIsRunning(false);
    setDoubtInput('');
    setDoubtSaved(false);
    setDoubtError(null);
    setSwitchingSubject(false);
    setStuckOpen(true);
  };

  const handleSaveDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = doubtInput.trim();
    if (!cleaned) {
      setDoubtError('Write one clear line describing what feels confusing before continuing.');
      return;
    }
    setSavingDoubt(true);
    setDoubtError(null);
    try {
      await onAddConfusingTopic({ subject, note: cleaned });
      setDoubtSaved(true);
    } catch (err) {
      setDoubtError(err instanceof Error ? err.message : 'Could not save doubt.');
    } finally {
      setSavingDoubt(false);
    }
  };

  const handleTryTwoMoreMinutes = () => {
    setStuckOpen(false);
    setPhase('focus');
    setSecondsLeft(120);
    setAlarmNotice(null);
    setIsRunning(true);
  };

  const handleSwitchTopic = (nextSubject: string) => {
    setSubject(nextSubject);
    setStuckOpen(false);
    setPhase('focus');
    setSecondsLeft(Math.min(focusMin, 25) * 60);
    setAlarmNotice(`Switched to ${nextSubject}. Starting fresh 25-min push.`);
    setIsRunning(true);
  };

  const handleConfirmLogSession = async () => {
    if (!logPromptMinutes) return;
    await onLogSession(logPromptMinutes, subject);
    setSessionLoggedMsg(`Logged +${logPromptMinutes} min to ${subject} for today.`);
    setLogPromptMinutes(null);
    switchToBreak();
  };

  const groupedTopics = useMemo(() => {
    const map = new Map<string, ConfusingTopicData[]>();
    for (const item of confusingTopics) {
      const list = map.get(item.subject) ?? [];
      list.push(item);
      map.set(item.subject, list);
    }
    return Array.from(map.entries());
  }, [confusingTopics]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Timer Surface */}
      <div className="lg:col-span-7 space-y-4">
        {alarmNotice && (
          <div
            role="alert"
            className="bg-[#14B8A6]/15 border border-[#14B8A6] rounded-xl px-4 py-3 text-sm text-[#99F6E4] flex items-center justify-between gap-3"
          >
            <span>{alarmNotice}</span>
            <button
              type="button"
              onClick={() => setAlarmNotice(null)}
              className="text-xs font-semibold underline whitespace-nowrap cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {sessionLoggedMsg && (
          <div
            role="status"
            className="bg-[#34D399]/10 border border-[#34D399]/35 rounded-xl px-4 py-2.5 text-sm text-[#6EE7B7]"
          >
            {sessionLoggedMsg}
          </div>
        )}

        {logPromptMinutes !== null && (
          <div className="bg-[#151F26] border border-[#14B8A6]/45 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-[#E8EFF4]">
              Log this <span className="font-mono font-semibold">{logPromptMinutes} min</span> {subject} session to today’s tracker?
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleConfirmLogSession}
                className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#14B8A6] text-[#061314] text-xs font-semibold cursor-pointer"
              >
                Log session
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogPromptMinutes(null);
                  switchToBreak();
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#10171C] border border-[#283B48] text-[#95A9B8] text-xs cursor-pointer"
              >
                Skip
              </button>
            </div>
          </div>
        )}

        <section className="card-elevated rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Phase switcher + sound toggle */}
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex bg-[#0C1216] p-1 rounded-lg border border-[#1D2B35]">
              <button
                type="button"
                onClick={() => switchToFocus()}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  phase === 'focus' ? 'bg-[#1D2B35] text-[#F4FAFC]' : 'text-[#8FA3B2]'
                }`}
              >
                Focus
              </button>
              <button
                type="button"
                onClick={switchToBreak}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  phase === 'break' ? 'bg-[#1D2B35] text-[#F4FAFC]' : 'text-[#8FA3B2]'
                }`}
              >
                Break
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={soundEnabled ? 'Mute hard-stop alarm' : 'Enable hard-stop alarm'}
              className="min-h-[38px] px-3 rounded-lg bg-[#151F26] border border-[#283B48] text-xs text-[#D2DFE8] flex items-center gap-1.5 cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" aria-hidden="true" /> : <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{soundEnabled ? 'Alarm on' : 'Muted'}</span>
            </button>
          </div>

          {/* Clock */}
          <div className="text-center py-4 space-y-3">
            <div className="text-xs text-[#8FA3B2]">
              {phase === 'focus' ? subject : 'Structured break — hard stop'}
            </div>
            <div
              data-testid="timer-display"
              className="font-mono text-6xl sm:text-7xl font-semibold text-[#F4FAFC] tabular-nums tracking-tight"
            >
              {formatTimerClock(secondsLeft)}
            </div>
            <div className="w-full max-w-sm mx-auto h-1.5 bg-[#1D2B35] rounded-full overflow-hidden">
              <div
                className={`h-full w-full transition-transform duration-300 ease-out origin-left ${phase === 'focus' ? 'bg-[#14B8A6]' : 'bg-[#34D399]'}`}
                style={{ transform: `scaleX(${pct / 100})` }}
              />
            </div>
          </div>

          {/* Break Menu Randomizer */}
          {phase === 'break' && (
            <div className="bg-[#151F26] border border-[#283B48] rounded-xl p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-[#8FA3B2]">Your assigned break action</div>
                <div className="text-sm font-medium text-[#F4FAFC] mt-1">{activeBreakPick}</div>
              </div>
              <button
                type="button"
                onClick={() => setActiveBreakPick((prev) => pickRandomBreakItem(settings.breakMenu, prev))}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#10171C] border border-[#2C4150] text-xs text-[#D2DFE8] flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reroll</span>
              </button>
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setAlarmNotice(null);
                setIsRunning((r) => !r);
              }}
              className="min-h-[48px] px-7 py-2.5 rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer"
            >
              {isRunning ? <Pause className="w-4 h-4 fill-current" aria-hidden="true" /> : <Play className="w-4 h-4 fill-current" aria-hidden="true" />}
              <span>{isRunning ? 'Pause' : secondsLeft === 0 ? 'Restart' : 'Start'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsRunning(false);
                setSecondsLeft((phase === 'focus' ? focusMin : breakMin) * 60);
                setAlarmNotice(null);
              }}
              aria-label="Reset timer"
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] text-[#D2DFE8] text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          {/* Prominent "I'm Stuck" button */}
          <div className="pt-4 border-t border-[#1D2B35]">
            <button
              type="button"
              onClick={openStuckModal}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#F87171]/15 hover:bg-[#F87171]/25 border border-[#F87171]/40 text-[#FCA5A5] text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>I&apos;m stuck / want to quit this session</span>
            </button>
          </div>

          {/* Configurable Durations + Subject */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#1D2B35]">
            <div>
              <label htmlFor="focus-subject" className="block text-xs text-[#8FA3B2] mb-1">
                Subject
              </label>
              <select
                id="focus-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full min-h-[40px] bg-[#0C1216] border border-[#283B48] rounded-lg pl-3 pr-8 text-sm text-[#E8EFF4]"
              >
                {settings.subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="focus-min" className="block text-xs text-[#8FA3B2] mb-1">
                Focus (min)
              </label>
              <input
                id="focus-min"
                type="number"
                min={5}
                max={180}
                value={focusMin}
                onChange={(e) => {
                  const val = Math.max(5, Math.min(180, Number(e.target.value) || 45));
                  setFocusMin(val);
                  if (phase === 'focus' && !isRunning) setSecondsLeft(val * 60);
                }}
                className="w-full min-h-[40px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
            <div>
              <label htmlFor="break-min" className="block text-xs text-[#8FA3B2] mb-1">
                Break (min)
              </label>
              <input
                id="break-min"
                type="number"
                min={1}
                max={60}
                value={breakMin}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(60, Number(e.target.value) || 10));
                  setBreakMin(val);
                  if (phase === 'break' && !isRunning) setSecondsLeft(val * 60);
                }}
                className="w-full min-h-[40px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Confusing — Revisit List */}
      <section className="lg:col-span-5 card-elevated rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F4FAFC]">Confusing — Revisit</h2>
          <p className="text-xs text-[#8FA3B2] mt-0.5">
            Every time you feel stuck, doubts park here instead of pulling you to YouTube.
          </p>
        </div>

        {groupedTopics.length === 0 ? (
          <p className="text-sm text-[#8FA3B2] py-8 text-center">
            No parked doubts yet. Press &ldquo;I&apos;m stuck&rdquo; during a session to log one.
          </p>
        ) : (
          <div className="space-y-5">
            {groupedTopics.map(([groupSubject, items]) => (
              <div key={groupSubject} className="space-y-2">
                <div className="text-xs font-medium text-[#2DD4BF]">
                  {groupSubject} · {items.filter((i) => !i.resolved).length} open
                </div>
                <div className="divide-y divide-[#1D2B35]">
                  {items.map((topic) => (
                    <div key={topic.id} className="py-2.5 flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleTopicResolved(topic.id, !topic.resolved)}
                        className="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <CheckCircle2
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            topic.resolved ? 'text-[#34D399]' : 'text-[#4B5563]'
                          }`}
                          aria-hidden="true"
                        />
                        <span
                          className={`text-sm leading-snug ${
                            topic.resolved ? 'line-through text-[#6E7887]' : 'text-[#E8EFF4]'
                          }`}
                        >
                          {topic.note}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTopic(topic.id)}
                        aria-label={`Delete doubt: ${topic.note}`}
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#6E7887] hover:text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* "I'm Stuck" Modal — deliberately NO exit-to-browse button */}
      {stuckOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="stuck-dialog-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#10171C] border border-[#2C4150] rounded-2xl p-6 space-y-5">
            <div className="space-y-1.5">
              <h2 id="stuck-dialog-title" className="font-display text-xl font-semibold text-[#F4FAFC]">
                Park the confusion first
              </h2>
              <p className="text-sm text-[#95A9B8]">
                Write down exactly what&apos;s confusing you in one line. It saves directly to <span className="text-[#2DD4BF]">{subject}</span>.
              </p>
            </div>

            {!doubtSaved ? (
              <form onSubmit={handleSaveDoubt} className="space-y-3">
                <label htmlFor="stuck-note-input" className="sr-only">
                  What is confusing you in one line?
                </label>
                <input
                  id="stuck-note-input"
                  type="text"
                  autoFocus
                  value={doubtInput}
                  onChange={(e) => setDoubtInput(e.target.value)}
                  placeholder="e.g., Dependent source sign in KVL"
                  className="w-full min-h-[44px] bg-[#0C1216] border border-[#2C4150] rounded-xl px-3.5 text-sm text-[#E8EFF4] placeholder:text-[#627482]"
                />
                {doubtError && (
                  <p role="alert" className="text-xs text-[#FCA5A5]">
                    {doubtError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={savingDoubt}
                  className="w-full min-h-[44px] rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] text-sm font-semibold cursor-pointer"
                >
                  {savingDoubt ? 'Saving…' : 'Save doubt & see next step'}
                </button>
              </form>
            ) : !switchingSubject ? (
              <div className="space-y-3">
                <div className="text-xs text-[#6EE7B7] bg-[#34D399]/10 border border-[#34D399]/30 rounded-lg px-3 py-2">
                  Saved to Confusing — Revisit. Choose one of the two moves below:
                </div>
                <button
                  type="button"
                  onClick={handleTryTwoMoreMinutes}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] text-sm font-semibold cursor-pointer"
                >
                  Try 2 more focused minutes
                </button>
                <button
                  type="button"
                  onClick={() => setSwitchingSubject(true)}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#2C4150] text-[#E8EFF4] text-sm font-medium cursor-pointer"
                >
                  Switch to a different topic/PYQ instead
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="text-xs text-[#8FA3B2]">Pick the subject you will switch to right now:</div>
                {settings.subjects.map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => handleSwitchTopic(subj)}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] text-sm text-[#E8EFF4] text-left cursor-pointer"
                  >
                    {subj} (25 min push)
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
