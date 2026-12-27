import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import type { Mood, QuestStatusMap, WeeklyReviewData } from '../types.ts';
import { formatShortDate, getWeekStartMonday } from '../utils/dateAndStats.ts';

interface WeeklyReviewViewProps {
  today: string;
  reviews: WeeklyReviewData[];
  onSaveReview: (review: WeeklyReviewData) => Promise<void>;
}

const QUEST_LIST: Array<{ key: keyof QuestStatusMap; label: string }> = [
  { key: 'gate', label: 'GATE Prep' },
  { key: 'sleep', label: 'Sleep Schedule' },
  { key: 'exercise', label: 'Exercise' },
  { key: 'diet', label: 'Diet (outside food)' },
  { key: 'porn', label: 'Porn Reduction' },
];

const DEFAULT_QUESTS: QuestStatusMap = {
  gate: 'yellow',
  sleep: 'yellow',
  exercise: 'yellow',
  diet: 'green',
  porn: 'green',
};

export function WeeklyReviewView({ today, reviews, onSaveReview }: WeeklyReviewViewProps) {
  const currentWeekStart = getWeekStartMonday(today);
  const existing = reviews.find((r) => r.weekStartDate === currentWeekStart);

  const [questStatus, setQuestStatus] = useState<QuestStatusMap>(existing?.questStatus ?? DEFAULT_QUESTS);
  const [percentKept, setPercentKept] = useState<number>(existing?.percentKept ?? 70);
  const [whatSkipped, setWhatSkipped] = useState<string>(existing?.whatSkipped ?? '');
  const [adjustment, setAdjustment] = useState<string>(existing?.adjustment ?? '');
  const [sentAccountability, setSentAccountability] = useState<boolean>(
    existing?.sentAccountability ?? false,
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setQuestStatus(existing.questStatus);
      setPercentKept(existing.percentKept);
      setWhatSkipped(existing.whatSkipped);
      setAdjustment(existing.adjustment);
      setSentAccountability(existing.sentAccountability);
    }
  }, [existing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveReview({
      weekStartDate: currentWeekStart,
      questStatus,
      percentKept: Math.max(0, Math.min(100, Math.round(percentKept))),
      whatSkipped: whatSkipped.trim(),
      adjustment: adjustment.trim(),
      sentAccountability,
    });
    setSavedMsg(`Weekly review saved for week of ${formatShortDate(currentWeekStart)}.`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 card-elevated rounded-2xl p-5 sm:p-6 space-y-6"
      >
        <div>
          <div className="text-xs text-[#8FA3B2] font-mono">
            Week starting {formatShortDate(currentWeekStart)}
          </div>
          <h2 className="font-display text-xl font-semibold text-[#F4FAFC] mt-1">
            Sunday Review — 5 Questions
          </h2>
        </div>

        {/* Q1 */}
        <div className="space-y-3">
          <div className="text-sm font-medium text-[#F4FAFC]">1. How are my quests going?</div>
          <div className="divide-y divide-[#1D2B35]">
            {QUEST_LIST.map((q) => (
              <div key={q.key} className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-sm text-[#D2DFE8]">{q.label}</span>
                <div className="flex gap-1.5">
                  {(['green', 'yellow', 'red'] as Mood[]).map((mood) => {
                    const active = questStatus[q.key] === mood;
                    const cls =
                      mood === 'green'
                        ? active
                          ? 'bg-[#34D399]/25 border-[#34D399] text-[#6EE7B7]'
                          : 'bg-[#151F26] border-[#283B48] text-[#7B90A0]'
                        : mood === 'yellow'
                          ? active
                            ? 'bg-[#F59E0B]/25 border-[#F59E0B] text-[#FCD34D]'
                            : 'bg-[#151F26] border-[#283B48] text-[#7B90A0]'
                          : active
                            ? 'bg-[#F87171]/25 border-[#F87171] text-[#FCA5A5]'
                            : 'bg-[#151F26] border-[#283B48] text-[#7B90A0]';
                    return (
                      <button
                        key={mood}
                        type="button"
                        onClick={() => setQuestStatus((prev) => ({ ...prev, [q.key]: mood }))}
                        className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-medium capitalize cursor-pointer ${cls}`}
                      >
                        {mood}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Q2 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="review-pct" className="text-sm font-medium text-[#F4FAFC]">
              2. What % of my blueprint did I actually keep?
            </label>
            <span className="font-mono text-sm font-semibold text-[#2DD4BF] tabular-nums">
              {percentKept}%
            </span>
          </div>
          <input
            id="review-pct"
            type="range"
            min={0}
            max={100}
            step={5}
            value={percentKept}
            onChange={(e) => setPercentKept(Number(e.target.value))}
            className="w-full accent-[#14B8A6] cursor-pointer"
          />
        </div>

        {/* Q3 */}
        <div className="space-y-2">
          <label htmlFor="review-skipped" className="block text-sm font-medium text-[#F4FAFC]">
            3. What did I skip, and why — unclear task, fear, or inertia?
          </label>
          <textarea
            id="review-skipped"
            rows={3}
            value={whatSkipped}
            onChange={(e) => setWhatSkipped(e.target.value)}
            placeholder="Be specific and blunt. No self-judgment, just root cause."
            className="w-full bg-[#0C1216] border border-[#283B48] rounded-xl px-3.5 py-2.5 text-sm text-[#E8EFF4] placeholder:text-[#627482]"
          />
        </div>

        {/* Q4 */}
        <div className="space-y-2">
          <label htmlFor="review-adjustment" className="block text-sm font-medium text-[#F4FAFC]">
            4. What&apos;s one adjustment for next week?
          </label>
          <textarea
            id="review-adjustment"
            rows={2}
            value={adjustment}
            onChange={(e) => setAdjustment(e.target.value)}
            placeholder="One concrete constraint or habit tweak — not five."
            className="w-full bg-[#0C1216] border border-[#283B48] rounded-xl px-3.5 py-2.5 text-sm text-[#E8EFF4] placeholder:text-[#627482]"
          />
        </div>

        {/* Q5 */}
        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
          <input
            type="checkbox"
            checked={sentAccountability}
            onChange={(e) => setSentAccountability(e.target.checked)}
            className="w-5 h-5 accent-[#14B8A6] rounded cursor-pointer"
          />
          <span className="text-sm text-[#E8EFF4]">5. Did I send my accountability update?</span>
        </label>

        {savedMsg && (
          <div role="status" className="text-sm text-[#6EE7B7]">
            {savedMsg}
          </div>
        )}

        <button
          type="submit"
          className="w-full min-h-[46px] rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>Save Weekly Review</span>
        </button>
      </form>

      {/* Past Reviews Timeline */}
      <section className="lg:col-span-5 card-elevated rounded-2xl p-5 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#F4FAFC]">Past Reviews</h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-[#8FA3B2] py-6 text-center">No reviews saved yet.</p>
        ) : (
          <div className="space-y-4 divide-y divide-[#1D2B35]">
            {reviews.map((r) => (
              <div key={r.weekStartDate} className="pt-4 first:pt-0 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[#E8EFF4]">
                    Week of {formatShortDate(r.weekStartDate)}
                  </span>
                  <span className="font-mono text-[#2DD4BF] tabular-nums">{r.percentKept}% kept</span>
                </div>
                <div className="text-xs text-[#8FA3B2] flex flex-wrap gap-x-3 gap-y-1 capitalize">
                  {QUEST_LIST.map((q) => (
                    <span key={q.key}>
                      {q.label.split(' ')[0]}:{' '}
                      <span
                        className={
                          r.questStatus[q.key] === 'green'
                            ? 'text-[#34D399]'
                            : r.questStatus[q.key] === 'yellow'
                              ? 'text-[#F59E0B]'
                              : 'text-[#F87171]'
                        }
                      >
                        {r.questStatus[q.key]}
                      </span>
                    </span>
                  ))}
                </div>
                {r.whatSkipped && <p className="text-xs text-[#D2DFE8]">{r.whatSkipped}</p>}
                {r.adjustment && (
                  <p className="text-xs text-[#95A9B8]">
                    <span className="text-[#2DD4BF]">Next:</span> {r.adjustment}
                  </p>
                )}
                <div className="text-[11px] text-[#7B90A0]">
                  Accountability sent: {r.sentAccountability ? 'Yes' : 'No'}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
