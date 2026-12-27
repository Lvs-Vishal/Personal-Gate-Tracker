import { useMemo, useState } from 'react';
import { Check, Copy, Download, Lock, Plus, Trash2, X } from 'lucide-react';
import type {
  CommitmentData,
  DailyEntryData,
  StakeLogData,
  UserSettingsData,
} from '../types.ts';
import {
  addDays,
  computeStreaks,
  formatShortDate,
  formatWeeklyExportText,
  getWeekStartMonday,
} from '../utils/dateAndStats.ts';
import { generateWeeklySummaryImageDataUrl } from '../utils/audioAndExport.ts';

interface CommitmentViewProps {
  today: string;
  settings: UserSettingsData;
  entries: DailyEntryData[];
  commitments: CommitmentData[];
  stakes: StakeLogData[];
  seasonLabel: string;
  onSaveCommitment: (input: {
    date: string;
    plannedTime: string;
    plannedSubject: string;
    plannedDurationMin: number;
    notes: string;
  }) => Promise<void>;
  onAddStake: (input: { date: string; stakeDescription: string; amountInr: number | null }) => Promise<void>;
  onUpdateStake: (id: number, patch: { honored: boolean | null; resolutionNote: string }) => Promise<void>;
  onDeleteStake: (id: number) => Promise<void>;
}

export function CommitmentView({
  today,
  settings,
  entries,
  commitments,
  stakes,
  seasonLabel,
  onSaveCommitment,
  onAddStake,
  onUpdateStake,
  onDeleteStake,
}: CommitmentViewProps) {
  const tomorrow = addDays(today, 1);
  const todayCommitment = commitments.find((c) => c.date === today);
  const existingTomorrow = commitments.find((c) => c.date === tomorrow);

  const [plannedTime, setPlannedTime] = useState(existingTomorrow?.plannedTime ?? '07:00');
  const [plannedSubject, setPlannedSubject] = useState(
    existingTomorrow?.plannedSubject ?? settings.subjects[0] ?? 'Network Analysis',
  );
  const [plannedDurationMin, setPlannedDurationMin] = useState(
    existingTomorrow?.plannedDurationMin ?? 90,
  );
  const [commitNotes, setCommitNotes] = useState(existingTomorrow?.notes ?? '');
  const [commitMsg, setCommitMsg] = useState<string | null>(null);

  const [stakeDesc, setStakeDesc] = useState('');
  const [stakeAmount, setStakeAmount] = useState('');
  const [stakeError, setStakeError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [previewImgUrl, setPreviewImgUrl] = useState<string | null>(null);

  const weekStart = getWeekStartMonday(today);
  const streaks = useMemo(() => computeStreaks(entries, today), [entries, today]);

  const weeklyText = useMemo(
    () => formatWeeklyExportText(entries, weekStart, settings, streaks.currentStreak, seasonLabel),
    [entries, weekStart, settings, streaks.currentStreak, seasonLabel],
  );

  const handleLockTomorrow = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveCommitment({
      date: tomorrow,
      plannedTime,
      plannedSubject,
      plannedDurationMin: Math.max(15, Number(plannedDurationMin) || 60),
      notes: commitNotes.trim(),
    });
    setCommitMsg(`Locked for ${formatShortDate(tomorrow)} at ${plannedTime}.`);
  };

  const handleAddStake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stakeDesc.trim()) {
      setStakeError('Describe the real-world consequence clearly.');
      return;
    }
    setStakeError(null);
    const parsedAmt = stakeAmount.trim() === '' ? null : Math.max(0, Math.round(Number(stakeAmount)));
    await onAddStake({
      date: today,
      stakeDescription: stakeDesc.trim(),
      amountInr: Number.isNaN(parsedAmt as number) ? null : parsedAmt,
    });
    setStakeDesc('');
    setStakeAmount('');
  };

  const handleCopyWeekly = async () => {
    try {
      await navigator.clipboard.writeText(weeklyText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleGenerateImage = () => {
    const dataUrl = generateWeeklySummaryImageDataUrl(
      entries,
      weekStart,
      settings,
      streaks.currentStreak,
      streaks.longestStreak,
      seasonLabel,
    );
    if (dataUrl) {
      setPreviewImgUrl(dataUrl);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Today's Locked Commitment + Tomorrow Pre-Commitment */}
        <div className="lg:col-span-6 space-y-5">
          <section className="card-elevated rounded-2xl p-5 space-y-2">
            <div className="text-xs text-[#8FA3B2]">Today&apos;s Commitment ({formatShortDate(today)})</div>
            {todayCommitment ? (
              <>
                <h2 className="font-display text-2xl font-semibold text-[#F4FAFC]">
                  {todayCommitment.plannedSubject}
                </h2>
                <p className="text-sm text-[#D2DFE8] font-mono tabular-nums">
                  {todayCommitment.plannedTime} · {todayCommitment.plannedDurationMin} min
                </p>
                {todayCommitment.notes && (
                  <p className="text-sm text-[#95A9B8] pt-1">{todayCommitment.notes}</p>
                )}
              </>
            ) : (
              <p className="text-sm text-[#95A9B8]">
                Nothing was locked last night for today. Use the form below to lock tomorrow before bed.
              </p>
            )}
          </section>

          <form
            onSubmit={handleLockTomorrow}
            className="card-elevated rounded-2xl p-5 space-y-4"
          >
            <div>
              <h2 className="font-display text-base font-semibold text-[#F4FAFC]">
                Tomorrow&apos;s Plan ({formatShortDate(tomorrow)})
              </h2>
              <p className="text-xs text-[#8FA3B2] mt-0.5">
                Decide before bed. This locks in and appears first thing tomorrow morning.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="commit-time" className="block text-xs text-[#8FA3B2] mb-1">
                  Start time
                </label>
                <input
                  id="commit-time"
                  type="time"
                  value={plannedTime}
                  onChange={(e) => setPlannedTime(e.target.value)}
                  className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
                />
              </div>
              <div>
                <label htmlFor="commit-duration" className="block text-xs text-[#8FA3B2] mb-1">
                  Duration (min)
                </label>
                <input
                  id="commit-duration"
                  type="number"
                  min={15}
                  max={480}
                  step={15}
                  value={plannedDurationMin}
                  onChange={(e) => setPlannedDurationMin(Number(e.target.value))}
                  className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="commit-subject" className="block text-xs text-[#8FA3B2] mb-1">
                Subject
              </label>
              <select
                id="commit-subject"
                value={plannedSubject}
                onChange={(e) => setPlannedSubject(e.target.value)}
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 text-sm text-[#E8EFF4]"
              >
                {settings.subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="commit-notes" className="block text-xs text-[#8FA3B2] mb-1">
                Exact first action (optional)
              </label>
              <input
                id="commit-notes"
                type="text"
                value={commitNotes}
                onChange={(e) => setCommitNotes(e.target.value)}
                placeholder="Open lecture 12 at 00:00 and solve 4 transient PYQs"
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 text-sm text-[#E8EFF4] placeholder:text-[#627482]"
              />
            </div>

            {commitMsg && (
              <div role="status" className="text-xs text-[#6EE7B7]">
                {commitMsg}
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>{existingTomorrow ? 'Update Tomorrow’s Commitment' : 'Lock Tomorrow’s Plan'}</span>
            </button>
          </form>
        </div>

        {/* Stakes & Consequences Log */}
        <section className="lg:col-span-6 card-elevated rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F4FAFC]">Stakes &amp; Consequences Log</h2>
            <p className="text-xs text-[#8FA3B2] mt-0.5">
              Write down real stakes in black and white. Mark whether you honored them.
            </p>
          </div>

          <form onSubmit={handleAddStake} className="space-y-3 pb-4 border-b border-[#1D2B35]">
            <div>
              <label htmlFor="stake-desc" className="sr-only">
                Stake description
              </label>
              <input
                id="stake-desc"
                type="text"
                value={stakeDesc}
                onChange={(e) => setStakeDesc(e.target.value)}
                placeholder="e.g., UPI ₹100 to Rohan if I miss today's target"
                className="w-full min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 text-sm text-[#E8EFF4] placeholder:text-[#627482]"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                aria-label="Stake amount in rupees"
                min={0}
                value={stakeAmount}
                onChange={(e) => setStakeAmount(e.target.value)}
                placeholder="₹ Amount"
                className="w-36 sm:w-44 min-h-[42px] bg-[#0C1216] border border-[#283B48] rounded-lg px-3 font-mono text-sm text-[#E8EFF4] placeholder:text-[#627482]"
              />
              <button
                type="submit"
                className="flex-1 min-h-[42px] px-4 rounded-lg bg-[#151F26] hover:bg-[#1C2A34] border border-[#2C4150] text-sm font-medium text-[#E8EFF4] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add stake</span>
              </button>
            </div>
            {stakeError && <p className="text-xs text-[#FCA5A5]">{stakeError}</p>}
          </form>

          <div className="divide-y divide-[#1D2B35]">
            {stakes.length === 0 ? (
              <p className="text-sm text-[#8FA3B2] py-6 text-center">No stakes logged yet.</p>
            ) : (
              stakes.map((s) => (
                <div key={s.id} className="py-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-[#7B90A0]">
                        {formatShortDate(s.date)}
                        {s.amountInr ? ` · ₹${s.amountInr}` : ''}
                        {' · '}
                        <span
                          className={
                            s.honored === true
                              ? 'text-[#34D399]'
                              : s.honored === false
                                ? 'text-[#F87171]'
                                : 'text-[#F59E0B]'
                          }
                        >
                          {s.honored === true ? 'Honored' : s.honored === false ? 'Not honored' : 'Pending'}
                        </span>
                      </div>
                      <p className="text-sm text-[#E8EFF4] mt-1">{s.stakeDescription}</p>
                      {s.resolutionNote && (
                        <p className="text-xs text-[#8FA3B2] mt-0.5">{s.resolutionNote}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteStake(s.id)}
                      aria-label={`Delete stake: ${s.stakeDescription}`}
                      className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#6E7887] hover:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateStake(s.id, { honored: true, resolutionNote: s.resolutionNote })}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border flex items-center gap-1 cursor-pointer ${
                        s.honored === true
                          ? 'bg-[#34D399]/20 border-[#34D399] text-[#6EE7B7]'
                          : 'bg-[#151F26] border-[#283B48] text-[#95A9B8]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Honored</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStake(s.id, { honored: false, resolutionNote: s.resolutionNote })}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border flex items-center gap-1 cursor-pointer ${
                        s.honored === false
                          ? 'bg-[#F87171]/20 border-[#F87171] text-[#FCA5A5]'
                          : 'bg-[#151F26] border-[#283B48] text-[#95A9B8]'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Missed</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Weekly Public Accountability Export */}
      <section className="card-elevated rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F4FAFC]">
              Weekly Accountability Export
            </h2>
            <p className="text-xs text-[#8FA3B2] mt-0.5">
              One-click text or image summary ready to drop into your group chat.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyWeekly}
              className="min-h-[42px] px-4 rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
              <span>{copied ? 'Copied summary' : 'Copy text summary'}</span>
            </button>
            <button
              type="button"
              onClick={handleGenerateImage}
              className="min-h-[42px] px-4 rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#2C4150] text-[#E8EFF4] text-xs font-medium flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Generate share image</span>
            </button>
          </div>
        </div>

        <pre className="bg-[#0C1216] border border-[#1D2B35] rounded-xl p-4 font-mono text-xs text-[#D2DFE8] whitespace-pre-wrap leading-relaxed">
          {weeklyText}
        </pre>

        {previewImgUrl && (
          <div className="space-y-3 pt-2">
            <img
              src={previewImgUrl}
              alt="Weekly accountability summary card"
              className="w-full max-w-2xl rounded-xl border border-[#283B48]"
            />
            <a
              href={previewImgUrl}
              download={`operation-comeback-${weekStart}.png`}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-[#151F26] hover:bg-[#1C2A34] border border-[#2C4150] text-xs font-medium text-[#E8EFF4]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download PNG</span>
            </a>
          </div>
        )}
      </section>
    </div>
  );
}
