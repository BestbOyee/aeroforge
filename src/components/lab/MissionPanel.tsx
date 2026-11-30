'use client';

import { Check } from 'lucide-react';
import type {
  ExperimentPreset,
  LabEvaluation,
  MissionDefinition,
} from '@/engine/levels';
import { SectionLabel } from './ui';

export default function MissionPanel({
  mission,
  evaluation,
  presetId,
  onApplyPreset,
}: {
  mission: MissionDefinition;
  evaluation: LabEvaluation;
  presetId: string | null;
  onApplyPreset: (preset: ExperimentPreset) => void;
}) {
  const passedCount = evaluation.checks.filter((check) => check.passed).length;
  const total = evaluation.checks.length;
  const progress = (passedCount / total) * 100;

  return (
    <>
      <section className="border-b border-line p-4">
        <div className="flex items-center justify-between gap-2">
          <SectionLabel>{mission.eyebrow}</SectionLabel>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
              evaluation.passed
                ? 'bg-signal/10 text-signal'
                : 'bg-amber/10 text-amber'
            }`}
          >
            {evaluation.passed ? 'Cleared' : 'Brief'}
          </span>
        </div>
        <h2 className="mt-2 text-[17px] font-semibold leading-tight tracking-tight text-ink">
          {mission.title}
        </h2>
        <p className="mt-2 text-[12px] leading-relaxed text-ink-dim">
          {mission.scenario}
        </p>
        <p className="mt-2 rounded-md border border-line/70 bg-void/40 px-3 py-2.5 text-[11.5px] leading-relaxed text-ink-dim">
          <span className="font-medium text-signal">Objective · </span>
          {mission.objective}
        </p>

        <div className="mt-3">
          <div className="flex items-baseline justify-between text-[11px]">
            <span className="text-ink-faint">Readiness</span>
            <span className={evaluation.passed ? 'text-signal' : 'text-ink-dim'}>
              {passedCount} / {total}
            </span>
          </div>
          <div
            className="mt-1.5 h-1 overflow-hidden rounded-full bg-line/80"
            role="progressbar"
            aria-label="Mission readiness"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={passedCount}
          >
            <div
              className={`h-full transition-[width] ${
                evaluation.passed ? 'bg-signal' : 'bg-amber'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </section>

      <section className="border-b border-line p-4">
        <SectionLabel>Ready-made experiments</SectionLabel>
        <div className="mt-2.5 space-y-1.5">
          {mission.presets.map((preset) => {
            const active = preset.id === presetId;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => onApplyPreset(preset)}
                className={`block w-full rounded border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? 'border-signal/40 bg-signal/10'
                    : 'border-line/70 bg-void/40 hover:border-line'
                }`}
              >
                <span
                  className={`flex items-center gap-1.5 text-[12px] font-medium ${
                    active ? 'text-signal' : 'text-ink'
                  }`}
                >
                  {preset.label}
                  {active && <Check className="ml-auto h-3 w-3" strokeWidth={2.2} />}
                </span>
                <span className="mt-0.5 block text-[10.5px] leading-snug text-ink-faint">
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
