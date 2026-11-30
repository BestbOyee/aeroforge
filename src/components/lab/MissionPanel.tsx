'use client';

import { Check, ChevronRight, Sparkles } from 'lucide-react';
import type {
  ExperimentPreset,
  LabEvaluation,
  MissionDefinition,
} from '@/engine/levels';
import { Micro } from './ui';

export default function MissionPanel({
  mission,
  evaluation,
  presetId,
  prediction,
  onApplyPreset,
  onPredict,
}: {
  mission: MissionDefinition;
  evaluation: LabEvaluation;
  presetId: string | null;
  prediction: number | null;
  onApplyPreset: (preset: ExperimentPreset) => void;
  onPredict: (index: number) => void;
}) {
  const passedCount = evaluation.checks.filter((check) => check.passed).length;
  const total = evaluation.checks.length;
  const progress = (passedCount / total) * 100;
  const predictionQuestion = mission.prediction;

  return (
    <>
      <section className="border-b border-line p-4">
        <div className="flex items-center justify-between gap-2">
          <Micro>{mission.eyebrow}</Micro>
          <span
            className={`rounded border px-1.5 py-0.5 font-mono text-[8.5px] tracking-[0.16em] ${
              evaluation.passed
                ? 'border-signal/35 bg-signal/10 text-signal'
                : 'border-amber/30 bg-amber/10 text-amber'
            }`}
          >
            {evaluation.passed ? 'CLEARED' : 'BRIEF'}
          </span>
        </div>
        <h1 className="mt-2 text-[17px] font-semibold leading-tight tracking-tight text-ink">
          {mission.title}
        </h1>
        <p className="mt-2 text-[11px] leading-relaxed text-ink-dim">
          {mission.scenario}
        </p>
        <p className="mt-2 rounded border border-line/70 bg-void/40 px-2.5 py-2 text-[10.5px] leading-relaxed text-ink-dim">
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
            Objective ·{' '}
          </span>
          {mission.objective}
        </p>

        <div className="mt-3">
          <div className="flex items-baseline justify-between font-mono text-[9px] uppercase tracking-[0.12em]">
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
        <Micro>Ready-made experiments</Micro>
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
                  className={`flex items-center gap-1.5 text-[11px] font-medium ${
                    active ? 'text-signal' : 'text-ink'
                  }`}
                >
                  <Sparkles className="h-3 w-3" strokeWidth={1.7} />
                  {preset.label}
                  {active && <Check className="ml-auto h-3 w-3" strokeWidth={2.2} />}
                </span>
                <span className="mt-0.5 block text-[10px] leading-snug text-ink-faint">
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {predictionQuestion && (
        <section className="border-b border-line p-4">
          <Micro>Predict first</Micro>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-dim">
            {predictionQuestion.prompt}
          </p>
          <div className="mt-2 space-y-1">
            {predictionQuestion.options.map((option, index) => {
              const chosen = prediction === index;
              const correct = predictionQuestion.correctIndex === index;
              const revealed = prediction !== null;
              return (
                <button
                  key={option}
                  type="button"
                  disabled={revealed}
                  onClick={() => onPredict(index)}
                  className={`flex w-full items-center gap-2 rounded border px-2 py-1.5 text-left text-[10.5px] transition-colors ${
                    revealed && correct
                      ? 'border-signal/40 bg-signal/10 text-signal'
                      : chosen
                        ? 'border-alert/40 bg-alert/10 text-alert'
                        : revealed
                          ? 'border-line/60 bg-void/30 text-ink-faint'
                          : 'border-line/70 bg-void/40 text-ink-dim hover:border-line hover:text-ink'
                  }`}
                >
                  {revealed && correct ? (
                    <Check className="h-3 w-3 shrink-0" strokeWidth={2.2} />
                  ) : (
                    <ChevronRight className="h-3 w-3 shrink-0" strokeWidth={1.8} />
                  )}
                  {option}
                </button>
              );
            })}
          </div>
          {prediction !== null && (
            <p
              role="status"
              className="mt-2 rounded border border-line/70 bg-void/40 px-2.5 py-2 text-[10px] leading-relaxed text-ink-dim"
            >
              {predictionQuestion.reveal}
            </p>
          )}
        </section>
      )}
    </>
  );
}
