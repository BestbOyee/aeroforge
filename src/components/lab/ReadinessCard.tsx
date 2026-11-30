'use client';

import { Check, ChevronRight, X } from 'lucide-react';
import type {
  LabEvaluation,
  MissionDefinition,
} from '@/engine/levels';
import { comparatorGlyph, formatMetricValue } from './format';
import { SectionLabel } from './ui';

export default function ReadinessCard({
  mission,
  evaluation,
  sandbox,
  nextMission,
  onSelectMission,
}: {
  mission: MissionDefinition;
  evaluation: LabEvaluation;
  sandbox: boolean;
  nextMission?: MissionDefinition;
  onSelectMission: (missionId: number) => void;
}) {
  const passedCount = evaluation.checks.filter((check) => check.passed).length;
  const remaining = evaluation.checks.length - passedCount;

  return (
    <section className="border-b border-line p-4">
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>Readiness</SectionLabel>
        <span
          role="status"
          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
            evaluation.passed
              ? 'bg-signal/10 text-signal'
              : 'bg-amber/10 text-amber'
          }`}
        >
          {evaluation.passed ? 'Ready' : `${remaining} open`}
        </span>
      </div>

      <ul className="mt-2.5 space-y-1.5">
        {evaluation.checks.map((check) => (
          <li
            key={`${check.target.metric}-${check.target.label}`}
            className={`rounded border px-2.5 py-2 ${
              check.passed
                ? 'border-signal/25 bg-signal/[0.06]'
                : 'border-line/70 bg-void/35'
            }`}
          >
            <div className="flex items-start gap-1.5">
              {check.passed ? (
                <Check
                  className="mt-0.5 h-3 w-3 shrink-0 text-signal"
                  strokeWidth={2.4}
                />
              ) : (
                <X
                  className="mt-0.5 h-3 w-3 shrink-0 text-ink-faint"
                  strokeWidth={2}
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[11px] leading-snug text-ink-dim">
                  {check.target.label}
                </div>
                {typeof check.target.value === 'boolean' ? (
                  <div
                    className={`mt-0.5 text-[10px] ${
                      check.passed ? 'text-signal' : 'text-alert'
                    }`}
                  >
                    {check.actual ? 'Separated' : 'Attached'}
                  </div>
                ) : (
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 font-mono text-[10px]">
                    <span className={check.passed ? 'text-signal' : 'text-ink'}>
                      {formatMetricValue(check.target.metric, check.actual)}
                    </span>
                    <span className="text-ink-faint">
                      {comparatorGlyph(check.target.comparator)}{' '}
                      {formatMetricValue(
                        check.target.metric,
                        check.target.value
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {sandbox && (
        <p className="mt-2 rounded-md border border-amber/25 bg-amber/[0.07] px-2.5 py-2 text-[10.5px] leading-snug text-amber/90">
          Sandbox session: controls are unlocked, but readiness is not saved to
          progress.
        </p>
      )}

      {evaluation.passed && nextMission && (
        <button
          type="button"
          onClick={() => onSelectMission(nextMission.id)}
          className="mt-2.5 flex w-full items-center justify-between gap-2 rounded border border-signal/35 bg-signal/10 px-2.5 py-2 text-left transition-colors hover:bg-signal/15"
        >
          <span>
            <span className="block text-[10px] font-medium text-signal/80">
              Next mission
            </span>
            <span className="mt-0.5 block text-[12px] text-ink">
              {nextMission.title}
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-signal" strokeWidth={1.8} />
        </button>
      )}

      <p className="mt-2 text-[10px] leading-snug text-ink-faint">
        {mission.eyebrow} · live readiness from the polar solver
      </p>
    </section>
  );
}
