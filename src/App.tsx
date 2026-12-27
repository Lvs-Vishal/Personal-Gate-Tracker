import { useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { AppShell } from './components/AppShell.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { BlueprintView } from './components/BlueprintView.tsx';
import { CommitmentView } from './components/CommitmentView.tsx';
import { CustomCursor } from './components/CustomCursor.tsx';
import { DailyLogView } from './components/DailyLogView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { FocusTimerView } from './components/FocusTimerView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { TasksView } from './components/TasksView.tsx';
import { WeeklyReviewView } from './components/WeeklyReviewView.tsx';
import { useAppData } from './hooks/useAppData.ts';
import type { AppView, DailyEntryData } from './types.ts';
import { APP_START_DATE, getLocalTodayISO } from './utils/dateAndStats.ts';
import { PAGE_VARIANTS } from './utils/motion.ts';

export default function App() {
  const store = useAppData();
  const [activeView, setActiveView] = useState<AppView>('dashboard');

  const today = useMemo(
    () => (store.authMode === 'preview' ? APP_START_DATE : getLocalTodayISO()),
    [store.authMode],
  );

  const [selectedLogDate, setSelectedLogDate] = useState<string>(APP_START_DATE);

  if (store.authMode === 'checking' || store.loading) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-[#090D10] text-[#8FA3B2] flex items-center justify-center text-sm">
          Loading Operation Comeback…
        </div>
      </MotionConfig>
    );
  }

  if (store.authMode === 'signed_out') {
    return (
      <MotionConfig reducedMotion="user">
        <CustomCursor />
        <AuthGate
          onSignIn={store.handleSignIn}
          onPreview={() => {
            store.enterPreviewMode();
            setSelectedLogDate(APP_START_DATE);
          }}
          error={store.error}
        />
      </MotionConfig>
    );
  }

  if (!store.data) {
    return (
      <MotionConfig reducedMotion="user">
        <CustomCursor />
        <div className="min-h-screen bg-[#090D10] text-[#E8EFF4] flex flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-sm text-[#FCA5A5]">{store.error || 'Could not load your tracker data.'}</p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={store.reload}
              className="min-h-[42px] px-5 rounded-xl bg-[#14B8A6] text-[#061314] text-sm font-semibold cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={store.handleSignOut}
              className="min-h-[42px] px-5 rounded-xl bg-[#151F26] border border-[#283B48] text-sm text-[#E8EFF4] cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </MotionConfig>
    );
  }

  const activeSeason = store.data.seasons.find((s) => s.isActive) ?? store.data.seasons[0];
  const seasonLabel = activeSeason ? activeSeason.name : 'Season 1';

  const handleLogFocusSession = async (durationMinutes: number, subject: string) => {
    const existing = store.data!.dailyEntries.find((e) => e.date === today);
    const addHours = Math.round((durationMinutes / 60) * 100) / 100;
    const base: DailyEntryData = existing ?? {
      date: today,
      studyHours: 0,
      subjectsStudied: [],
      wokeOnTime: false,
      actualWakeTime: store.data!.settings.targetWakeTime,
      sleptOnTime: false,
      actualSleepTime: store.data!.settings.targetSleepTime,
      exerciseDone: false,
      ateOutside: false,
      pornFree: true,
      journaled: false,
      meditated: false,
      phoneOutOfBed: false,
      mood: 'yellow',
      notes: '',
    };
    const nextSubjects = base.subjectsStudied.includes(subject)
      ? base.subjectsStudied
      : [...base.subjectsStudied, subject];
    const nextHours = Math.round((Number(base.studyHours) + addHours) * 100) / 100;
    await store.saveDailyEntry({
      ...base,
      studyHours: nextHours,
      subjectsStudied: nextSubjects,
      isZeroDay: nextHours <= 0,
    });
  };

  return (
    <MotionConfig reducedMotion="user">
      <CustomCursor />
      <AppShell
        activeView={activeView}
        onNavigate={(view) => {
          if (view === 'log') {
            setSelectedLogDate(today);
          }
          setActiveView(view);
        }}
        authMode={store.authMode}
        userEmail={store.user?.email ?? null}
        onSignOut={store.handleSignOut}
        onSignIn={store.handleSignIn}
        isOnline={store.isOnline}
        pendingSyncCount={store.pendingSyncCount}
        seasonLabel={seasonLabel}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            variants={PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            {activeView === 'dashboard' && (
              <DashboardView
                data={store.data}
                today={today}
                onNavigate={setActiveView}
                onSelectLogDate={(d) => setSelectedLogDate(d)}
              />
            )}

            {activeView === 'blueprint' && (
              <BlueprintView
                today={today}
                entries={store.data.dailyEntries}
                settings={store.data.settings}
                blueprintState={store.data.blueprintState}
                onSaveBlueprint={store.saveBlueprintState}
                onSwitchDailyTarget={async (newTargetHours) => {
                  await store.saveSettings({
                    ...store.data!.settings,
                    dailyStudyTargetHours: newTargetHours,
                    weeklyStudyTargetHours: Math.round(newTargetHours * 7),
                  });
                }}
              />
            )}

            {activeView === 'log' && (
              <DailyLogView
                selectedDate={selectedLogDate}
                onSelectDate={setSelectedLogDate}
                today={today}
                entries={store.data.dailyEntries}
                settings={store.data.settings}
                onSave={store.saveDailyEntry}
              />
            )}

            {activeView === 'focus' && (
              <FocusTimerView
                settings={store.data.settings}
                confusingTopics={store.data.confusingTopics}
                onAddConfusingTopic={store.addConfusingTopic}
                onToggleTopicResolved={store.patchConfusingTopic}
                onDeleteTopic={store.removeConfusingTopic}
                onLogSession={handleLogFocusSession}
              />
            )}

            {activeView === 'commit' && (
              <CommitmentView
                today={today}
                settings={store.data.settings}
                entries={store.data.dailyEntries}
                commitments={store.data.commitments}
                stakes={store.data.stakeLogs}
                seasonLabel={seasonLabel}
                onSaveCommitment={store.saveCommitment}
                onAddStake={store.addStake}
                onUpdateStake={store.patchStake}
                onDeleteStake={store.removeStake}
              />
            )}

            {activeView === 'tasks' && (
              <TasksView
                seasons={store.data.seasons}
                tasks={store.data.tasks}
                subjects={store.data.settings.subjects}
                onAddTask={store.addTask}
                onUpdateTask={store.patchTask}
                onDeleteTask={store.removeTask}
              />
            )}

            {activeView === 'review' && (
              <WeeklyReviewView
                today={today}
                reviews={store.data.weeklyReviews}
                onSaveReview={store.saveWeeklyReview}
              />
            )}

            {activeView === 'settings' && (
              <SettingsView
                today={today}
                settings={store.data.settings}
                seasons={store.data.seasons}
                rampState={store.data.blueprintState.rampState}
                isPreview={store.authMode === 'preview'}
                onSaveSettings={store.saveSettings}
                onStartNewSeason={store.createSeason}
                onResetPreview={store.resetPreviewData}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>
    </MotionConfig>
  );
}
