'use client';

import {
  Check,
  ChevronLeft,
  FlaskConical,
  GraduationCap,
  Lock,
  Unlock,
} from 'lucide-react';
import type { MissionDefinition } from '@/engine/levels';
import type { TrackProgress } from '@/lib/progress';

function StatusBadge({
  icon: Icon,
  children,
}: {
  icon: typeof FlaskConical;
  children: string;
}) {
  return (
    <span className="flex items-center gap-1 rounded-full bg-signal/10 px-2 py-0.5 text-[10px] font-medium text-signal">
      <Icon className="h-2.5 w-2.5" strokeWidth={1.9} />
      {children}
    </span>
  );
}

export default function CourseDrawer({
  missions,
  activeId,
  progress,
  activeStep,
  activeStepCount,
  sandbox,
  desktopOpen,
  mobileOpen,
  onSelect,
  onSandboxChange,
  onClose,
}: {
  missions: readonly MissionDefinition[];
  activeId: number;
  progress: TrackProgress;
  activeStep: number;
  activeStepCount: number;
  sandbox: boolean;
  desktopOpen: boolean;
  mobileOpen: boolean;
  onSelect: (missionId: number) => void;
  onSandboxChange: (sandbox: boolean) => void;
  onClose: () => void;
}) {
  const clearedCount = missions.filter((mission) =>
    progress.labCleared.includes(mission.id)
  ).length;
  const progressPercent = (clearedCount / missions.length) * 100;
  const currentStep = Math.min(activeStep, Math.max(0, activeStepCount - 1));

  return (
    <aside
      id="course-drawer"
      className={`${
        mobileOpen
          ? 'fixed inset-y-0 left-0 z-50 flex w-[286px] max-w-[86vw]'
          : 'hidden'
      } ${
        desktopOpen
          ? 'xl:static xl:z-auto xl:flex xl:w-[264px] xl:max-w-none'
          : 'xl:hidden'
      } shrink-0 flex-col border-r border-line bg-deck shadow-2xl xl:shadow-none`}
      aria-label="Course lessons"
    >
      <div className="flex items-start justify-between gap-2 border-b border-line p-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-ink-faint">Track 01</p>
          <h2 className="mt-1 text-[15px] font-semibold tracking-tight text-ink">
            Aerodynamics
          </h2>
          <p className="mt-1 text-[10.5px] leading-snug text-ink-faint">
            Seven lessons in the virtual wind tunnel.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close course drawer"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-line/80 text-ink-faint transition-colors hover:border-signal/40 hover:text-signal"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>

      <section className="border-b border-line p-4">
        <div className="flex items-baseline justify-between text-[11px]">
          <span className="text-ink-faint">Course progress</span>
          <span className={clearedCount > 0 ? 'text-signal' : 'text-ink-dim'}>
            {clearedCount} / {missions.length}
          </span>
        </div>
        <div
          className="mt-1.5 h-1 overflow-hidden rounded-full bg-line/80"
          role="progressbar"
          aria-label="Lessons cleared"
          aria-valuemin={0}
          aria-valuemax={missions.length}
          aria-valuenow={clearedCount}
        >
          <div
            className="h-full bg-signal transition-[width]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <p className="mt-2 text-[10px] leading-snug text-ink-faint">
          {clearedCount === 0
            ? 'Start with Mission 01. Each step builds on the last.'
            : clearedCount === missions.length
              ? 'Every lab brief is cleared. Flight and quiz badges stay earned.'
              : 'Next up: keep following the lesson steps in the centre pane.'}
        </p>
      </section>

      <nav className="min-h-0 flex-1 overflow-y-auto" aria-label="Lessons">
        <ol className="space-y-1 p-2">
          {missions.map((mission) => {
            const active = mission.id === activeId;
            const cleared = progress.labCleared.includes(mission.id);
            const flightPassed = progress.flightPassed.includes(mission.id);
            const quizMastered =
              mission.quizzes.length > 0 &&
              mission.quizzes.every((quiz) =>
                progress.quizMastery.includes(quiz.id)
              );

            return (
              <li key={mission.id}>
                <button
                  type="button"
                  aria-current={active ? 'step' : undefined}
                  onClick={() => onSelect(mission.id)}
                  className={`block w-full rounded border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-signal/40 bg-signal/[0.08]'
                      : 'border-transparent hover:border-line hover:bg-void/40'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[9px] ${
                        cleared
                          ? 'border-signal/40 bg-signal/10 text-signal'
                          : active
                            ? 'border-signal/40 text-signal'
                            : 'border-line text-ink-faint'
                      }`}
                    >
                      {cleared ? (
                        <Check className="h-3 w-3" strokeWidth={2.4} />
                      ) : (
                        String(mission.id).padStart(2, '0')
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-[11.5px] leading-tight ${
                          active ? 'text-ink' : 'text-ink-dim'
                        }`}
                      >
                        {mission.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-ink-faint">
                        {mission.eyebrow}
                      </span>
                    </span>
                    {active && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-signal shadow-[0_0_7px_rgba(70,227,194,0.65)]" />
                    )}
                  </span>

                  {active && activeStepCount > 0 && (
                    <span className="mt-2 flex items-center gap-1 pl-8">
                      {Array.from({ length: activeStepCount }).map((_, index) => (
                        <span
                          key={index}
                          className={`h-1 flex-1 rounded-full ${
                            index < currentStep
                              ? 'bg-signal'
                              : index === currentStep
                                ? 'bg-signal/55'
                                : 'bg-line'
                          }`}
                        />
                      ))}
                      <span className="ml-1 text-[10px] text-ink-faint">
                        {currentStep + 1}/{activeStepCount}
                      </span>
                    </span>
                  )}

                  {(flightPassed || quizMastered) && (
                    <span className="mt-2 flex flex-wrap gap-1 pl-8">
                      {flightPassed && (
                        <StatusBadge icon={FlaskConical}>Flight</StatusBadge>
                      )}
                      {quizMastered && (
                        <StatusBadge icon={GraduationCap}>Quiz</StatusBadge>
                      )}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <section className="border-t border-line p-3">
        <button
          type="button"
          aria-pressed={sandbox}
          onClick={() => onSandboxChange(!sandbox)}
          className={`flex w-full items-center gap-2 rounded border px-2.5 py-2 text-left transition-colors ${
            sandbox
              ? 'border-amber/40 bg-amber/10 text-amber'
              : 'border-line/80 bg-void/40 text-ink-dim hover:border-line hover:text-ink'
          }`}
        >
          {sandbox ? (
            <Unlock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
          ) : (
            <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium">
              {sandbox ? 'Sandbox on' : 'Sandbox'}
            </span>
            <span className="mt-0.5 block text-[10px] leading-snug text-ink-faint">
              {sandbox
                ? 'All controls are open. Progress is paused.'
                : 'Unlock every control for free exploration.'}
            </span>
          </span>
        </button>
        <p className="mt-2 text-[10px] leading-snug text-ink-faint">
          Progress saves automatically on this device.
        </p>
      </section>
    </aside>
  );
}
