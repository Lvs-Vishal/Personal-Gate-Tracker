import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { OC_EASE, TAP_SCALE } from '../utils/motion.ts';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  onPreview: () => void;
  error: string | null;
}

export function AuthGate({ onSignIn, onPreview, error }: AuthGateProps) {
  return (
    <div className="min-h-screen bg-[#090D10] text-[#E8EFF4] flex flex-col justify-center px-6 py-12">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: OC_EASE }}
          className="lg:col-span-7 space-y-6"
        >
          <div className="text-xs font-mono text-[#2DD4BF] tracking-wide">
            GATE 2028 · Season 1 · 90-day cycles
          </div>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#F4FAFC]">
            Operation Comeback
          </h1>
          <p className="text-base sm:text-lg text-[#95A9B8] max-w-xl leading-relaxed">
            Built to remove soft exits. Log today honestly in under a minute, lock tomorrow’s study block before bed, keep your break timer sharp, and turn doubts into a structured revisit list instead of closing the tab.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-[#1D2B35]">
            <div>
              <div className="font-mono text-lg text-[#E8EFF4] tabular-nums">90 days</div>
              <div className="text-sm text-[#8FA3B2] mt-1">Structured season cycles</div>
            </div>
            <div>
              <div className="font-mono text-lg text-[#E8EFF4] tabular-nums">45 / 10</div>
              <div className="text-sm text-[#8FA3B2] mt-1">Focus timer with stuck flow</div>
            </div>
            <div>
              <div className="font-mono text-lg text-[#E8EFF4] tabular-nums">Zero hidden</div>
              <div className="text-sm text-[#8FA3B2] mt-1">Plain streaks &amp; stakes log</div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.06, ease: OC_EASE }}
          className="lg:col-span-5 card-elevated rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[#F4FAFC]">Open your study log</h2>
            <p className="text-sm text-[#8FA3B2] leading-relaxed">
              Sign in with Google to sync entries, commitments, and tasks between your phone and laptop.
            </p>
          </div>

          {error && (
            <div role="alert" className="text-sm text-[#FCA5A5] bg-[#F87171]/10 border border-[#F87171]/30 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={onSignIn}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Sign in with Google</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </motion.button>

            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={onPreview}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#151F26] hover:bg-[#1C2A34] text-[#D2DFE8] border border-[#283B48] text-sm font-medium transition-colors cursor-pointer"
            >
              Preview locally with sample data
            </motion.button>
          </div>

          <ul className="space-y-2 pt-2 border-t border-[#1D2B35] text-xs text-[#8FA3B2]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399] shrink-0" aria-hidden="true" />
              <span>Private single-user workspace tied to your Google account</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399] shrink-0" aria-hidden="true" />
              <span>Daily tracker drafts cached locally while offline</span>
            </li>
          </ul>
        </motion.div>
      </div>
    </div>
  );
}
