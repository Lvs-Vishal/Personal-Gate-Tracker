import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarCheck2,
  CheckSquare,
  ClipboardList,
  Compass,
  LayoutDashboard,
  Lock,
  LogOut,
  Settings,
  Timer,
  WifiOff,
} from 'lucide-react';
import type { AppView } from '../types.ts';
import type { AuthMode } from '../hooks/useAppData.ts';
import { OC_SPRING_SNAPPY, TAP_SCALE } from '../utils/motion.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  authMode: AuthMode;
  userEmail: string | null;
  onSignOut: () => void;
  onSignIn: () => void;
  isOnline: boolean;
  pendingSyncCount: number;
  seasonLabel: string;
  children: ReactNode;
}

const PRIMARY_NAV: Array<{ id: AppView; label: string; mobileLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'log', label: 'Daily Log', mobileLabel: 'Log', icon: CalendarCheck2 },
  { id: 'focus', label: 'Focus Timer', mobileLabel: 'Focus', icon: Timer },
  { id: 'commit', label: 'Commitments', mobileLabel: 'Commit', icon: Lock },
  { id: 'tasks', label: 'GATE Tasks', mobileLabel: 'Tasks', icon: CheckSquare },
];

const SECONDARY_NAV: Array<{ id: AppView; label: string; icon: typeof ClipboardList }> = [
  { id: 'blueprint', label: 'Blueprint', icon: Compass },
  { id: 'review', label: 'Weekly Review', icon: ClipboardList },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  blueprint: 'Blueprint',
  log: 'Daily Log',
  focus: 'Focus Timer',
  commit: 'Commitments & Stakes',
  tasks: 'GATE Task Checklist',
  review: 'Weekly Review',
  settings: 'Settings & Seasons',
};

export function AppShell({
  activeView,
  onNavigate,
  authMode,
  userEmail,
  onSignOut,
  onSignIn,
  isOnline,
  pendingSyncCount,
  seasonLabel,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-[#090D10] text-[#E8EFF4] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#0C1216] border-r border-[#1D2B35]">
        <div className="px-5 py-5 border-b border-[#1D2B35]">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-left block w-full cursor-pointer group"
          >
            <div className="font-display text-lg font-semibold tracking-tight text-[#F4FAFC] group-hover:text-[#2DD4BF] transition-colors whitespace-nowrap">
              Operation Comeback
            </div>
            <div className="text-xs text-[#7B90A0] mt-0.5 truncate">{seasonLabel}</div>
          </button>
        </div>

        <nav aria-label="Primary" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={TAP_SCALE}
                onClick={() => onNavigate(item.id)}
                className={`relative w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-[#2DD4BF]'
                    : 'text-[#8FA3B2] hover:bg-[#131C22] hover:text-[#E8EFF4]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={OC_SPRING_SNAPPY}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-xl bg-[#14B8A6]/12 border border-[#14B8A6]/25"
                  />
                )}
                <Icon className="w-4 h-4 shrink-0 relative z-10" aria-hidden="true" />
                <span className="relative z-10">{item.label}</span>
              </motion.button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-[#1D2B35] space-y-1">
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={() => onNavigate(item.id)}
                  className={`relative w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-[#2DD4BF]'
                      : 'text-[#8FA3B2] hover:bg-[#131C22] hover:text-[#E8EFF4]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      transition={OC_SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-[#14B8A6]/12 border border-[#14B8A6]/25"
                    />
                  )}
                  <Icon className="w-4 h-4 shrink-0 relative z-10" aria-hidden="true" />
                  <span className="relative z-10">{item.label}</span>
                </motion.button>
              );
            })}
          </div>
        </nav>

        <div className="p-4 border-t border-[#1D2B35] space-y-3">
          {!isOnline && (
            <div className="flex items-center gap-2 text-xs text-[#F59E0B]">
              <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Offline · drafts cached locally</span>
            </div>
          )}
          {pendingSyncCount > 0 && isOnline && (
            <div className="text-xs text-[#F59E0B]">
              Syncing {pendingSyncCount} cached {pendingSyncCount === 1 ? 'entry' : 'entries'}…
            </div>
          )}

          <PWAInstallButton variant="compact" />

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#D2DFE8] truncate">
                {authMode === 'signed_in' ? userEmail || 'Synced account' : 'Local preview'}
              </div>
              <div className="text-[11px] text-[#7B90A0]">
                {authMode === 'signed_in' ? 'Synced across devices' : 'Not signed in'}
              </div>
            </div>
            {authMode === 'signed_in' ? (
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                title="Sign out"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#8FA3B2] hover:text-[#E8EFF4] hover:bg-[#151F26] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="text-xs font-medium text-[#2DD4BF] hover:text-[#5EEAD4] whitespace-nowrap cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar (48px) */}
        <header className="lg:hidden sticky top-0 z-30 h-12 px-4 bg-[#090D10]/92 backdrop-blur-md border-b border-[#1D2B35] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="font-display text-base font-semibold text-[#F4FAFC] whitespace-nowrap shrink-0 truncate cursor-pointer"
          >
            Operation Comeback
          </button>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('blueprint')}
              aria-label="Blueprint"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                activeView === 'blueprint' ? 'text-[#2DD4BF] bg-[#14B8A6]/10' : 'text-[#8FA3B2]'
              }`}
            >
              <Compass className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('review')}
              aria-label="Weekly Review"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                activeView === 'review' ? 'text-[#2DD4BF] bg-[#14B8A6]/10' : 'text-[#8FA3B2]'
              }`}
            >
              <ClipboardList className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="Settings"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                activeView === 'settings' ? 'text-[#2DD4BF] bg-[#14B8A6]/10' : 'text-[#8FA3B2]'
              }`}
            >
              <Settings className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Desktop Compact Top Header */}
        <header className="hidden lg:flex items-center justify-between gap-8 px-8 h-16 border-b border-[#1D2B35] bg-[#090D10]/88 sticky top-0 z-20 backdrop-blur-md">
          <h1 className="font-display text-xl font-semibold text-[#F4FAFC] whitespace-nowrap">
            {VIEW_TITLES[activeView]}
          </h1>
          <div className="flex items-center gap-4 shrink-0">
            {authMode === 'preview' && (
              <button
                type="button"
                onClick={onSignIn}
                className="text-xs font-medium text-[#8FA3B2] hover:text-[#E8EFF4] transition-colors whitespace-nowrap cursor-pointer"
              >
                Sign in to sync
              </button>
            )}
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              onClick={() => onNavigate(activeView === 'log' ? 'focus' : 'log')}
              className="px-4 py-2 rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeView === 'log' ? 'Start Focus Session' : 'Log Today'}
            </motion.button>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {!isOnline && (
            <div className="lg:hidden mb-4 flex items-center gap-2 text-xs text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/25 rounded-xl px-3 py-2">
              <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Offline — drafts save locally and sync when back online.</span>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (64px) — aggregate sticky height = 112px (~13.2% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#0C1216]/95 backdrop-blur-md border-t border-[#1D2B35] grid grid-cols-5 items-center"
      >
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => onNavigate(item.id)}
              className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active ? 'text-[#2DD4BF]' : 'text-[#8FA3B2]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-indicator"
                  transition={OC_SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#14B8A6]"
                />
              )}
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium leading-none">{item.mobileLabel}</span>
            </motion.button>
          );
        })}
      </nav>
    </div>
  );
}
