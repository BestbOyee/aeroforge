'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Wind } from 'lucide-react';
import { CAMPAIGN } from '@/engine/levels';
import { loadProgress, type TrackProgress } from '@/lib/progress';

const EMPTY_PROGRESS: TrackProgress = {
  labCleared: [],
  flightPassed: [],
  quizMastery: [],
};

const HOW_IT_WORKS = [
  ['Try it', 'Change one control.'],
  ['See it', 'Watch the tunnel respond.'],
  ['Name it', 'Meet the equation behind it.'],
];

export default function HomeScreen() {
  const [progress, setProgress] = useState<TrackProgress>(EMPTY_PROGRESS);

  useEffect(() => {
    setProgress(loadProgress());
  }, []);

  const clearedCount = CAMPAIGN.filter((mission) =>
    progress.labCleared.includes(mission.id)
  ).length;
  const nextMission =
    CAMPAIGN.find((mission) => !progress.labCleared.includes(mission.id)) ??
    CAMPAIGN[CAMPAIGN.length - 1];
  const allCleared = clearedCount === CAMPAIGN.length;
  const ctaLabel = allCleared
    ? 'Review Lesson 07'
    : clearedCount === 0
      ? 'Start Lesson 01'
      : `Continue Lesson ${String(nextMission.id).padStart(2, '0')}`;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line/60">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-[0.14em] text-ink"
          >
            <Wind className="h-4 w-4 text-signal" strokeWidth={1.8} />
            AEROFORGE
          </Link>
          <Link
            href={`/lab?mission=${nextMission.id}`}
            className="text-sm text-ink-dim transition-colors hover:text-ink"
          >
            Open the lab
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-5 py-10 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-16 lg:py-14">
        <section className="lg:pt-3">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-signal">
            Track 01 · Aerodynamics
          </p>
          <h1 className="mt-4 max-w-lg text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl">
            See how flight works.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink-dim">
            A guided wind-tunnel course for beginners. Change a wing, watch the
            air respond, then learn the equation behind what you saw.
          </p>

          <div className="mt-8 flex flex-col items-start gap-3">
            <Link
              href={`/lab?mission=${nextMission.id}`}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-signal px-5 text-sm font-medium text-void transition-colors hover:bg-signal/90"
            >
              {ctaLabel}
              <ArrowRight className="h-4 w-4" strokeWidth={2} />
            </Link>
            <p className="text-sm text-ink-faint">
              {clearedCount} of {CAMPAIGN.length} lessons cleared
            </p>
          </div>

          <div className="mt-10 grid max-w-md grid-cols-3 gap-5 border-t border-line/60 pt-5">
            {HOW_IT_WORKS.map(([title, body]) => (
              <div key={title}>
                <p className="text-sm font-medium text-ink">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-faint">
                  {body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="course-heading">
          <div className="flex items-end justify-between gap-4 border-b border-line/60 pb-3">
            <div>
              <h2
                id="course-heading"
                className="text-lg font-semibold tracking-tight text-ink"
              >
                The course
              </h2>
              <p className="mt-1 text-sm text-ink-faint">
                Seven short lessons, one idea at a time.
              </p>
            </div>
            <span className="text-xs text-ink-faint">7 lessons</span>
          </div>

          <ol className="divide-y divide-line/50 border-b border-line/50">
            {CAMPAIGN.map((mission) => {
              const cleared = progress.labCleared.includes(mission.id);
              const isNext = !allCleared && mission.id === nextMission.id;

              return (
                <li key={mission.id}>
                  <Link
                    href={`/lab?mission=${mission.id}`}
                    className="group flex items-center gap-4 py-3.5"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs ${
                        cleared
                          ? 'border-signal/35 bg-signal/10 text-signal'
                          : 'border-line text-ink-faint'
                      }`}
                    >
                      {cleared ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                      ) : (
                        String(mission.id).padStart(2, '0')
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-ink transition-colors group-hover:text-signal">
                          {mission.title}
                        </span>
                        {isNext && (
                          <span className="shrink-0 rounded-full bg-signal/10 px-2 py-0.5 text-[10px] font-medium text-signal">
                            Next
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-ink-faint">
                        {mission.eyebrow}
                      </span>
                    </span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100"
                      strokeWidth={1.8}
                    />
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-5 pb-8 lg:px-8">
        <p className="text-xs text-ink-faint">Progress saves on this device.</p>
      </footer>
    </div>
  );
}
