'use client';

import { useMemo, type ReactNode } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import katex from 'katex';
import {
  tutorStepChecks,
  tutorStepComplete,
  type LabEvaluation,
  type MissionDefinition,
  type TutorStep,
} from '@/engine/levels';
import { comparatorGlyph, formatMetricValue } from './format';

function Label({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11px] font-medium text-ink-faint">{children}</p>
  );
}

function fallbackStep(mission: MissionDefinition): TutorStep {
  return {
    id: `${mission.slug}-brief`,
    kind: 'goal',
    title: mission.title,
    body: mission.objective,
    targets: mission.targets,
  };
}

function PredictionCheck({
  mission,
  prediction,
  onPredict,
}: {
  mission: MissionDefinition;
  prediction: number | null;
  onPredict: (index: number) => void;
}) {
  const question = mission.prediction;

  if (!question) {
    return (
      <p className="text-[12px] leading-relaxed text-ink-faint">
        This lesson does not have an intuition check yet. Keep watching the
        tunnel, then continue.
      </p>
    );
  }

  const revealed = prediction !== null;

  return (
    <section aria-label="Prediction check">
      <Label>Quick prediction</Label>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-dim">
        {question.prompt}
      </p>
      <div className="mt-3 space-y-2">
        {question.options.map((option, index) => {
          const chosen = prediction === index;
          const correct = question.correctIndex === index;
          return (
            <button
              key={option}
              type="button"
              disabled={revealed}
              onClick={() => onPredict(index)}
              className={`flex w-full items-center gap-2 rounded-md border px-3 py-2.5 text-left text-[12.5px] transition-colors ${
                revealed && correct
                  ? 'border-signal/35 bg-signal/10 text-signal'
                  : chosen
                    ? 'border-alert/35 bg-alert/10 text-alert'
                    : revealed
                      ? 'border-line/60 bg-void/20 text-ink-faint'
                      : 'border-line/80 bg-void/30 text-ink-dim hover:border-ink-faint/40 hover:text-ink'
              }`}
            >
              {revealed && correct ? (
                <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
              ) : (
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.8}
                />
              )}
              {option}
            </button>
          );
        })}
      </div>
      {revealed && (
        <p
          role="status"
          className="mt-3 rounded-md border border-line/60 bg-void/20 px-3 py-2.5 text-[12px] leading-relaxed text-ink-dim"
        >
          {question.reveal}
        </p>
      )}
    </section>
  );
}

function GoalMeter({
  step,
  evaluation,
}: {
  step: TutorStep;
  evaluation: LabEvaluation;
}) {
  const checks = tutorStepChecks(step, evaluation.metrics);
  if (checks.length === 0) return null;

  const passedCount = checks.filter((check) => check.passed).length;
  const complete = passedCount === checks.length;

  return (
    <section
      aria-label="Step goal"
      className={`rounded-lg border p-4 ${
        complete
          ? 'border-signal/25 bg-signal/[0.05]'
          : 'border-line/70 bg-void/20'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <Label>Goal</Label>
        <span
          className={`text-[11px] font-medium ${
            complete ? 'text-signal' : 'text-amber'
          }`}
        >
          {passedCount} of {checks.length} met
        </span>
      </div>
      <div
        className="mt-2.5 h-1 overflow-hidden rounded-full bg-line/80"
        role="progressbar"
        aria-label="Step goal progress"
        aria-valuemin={0}
        aria-valuemax={checks.length}
        aria-valuenow={passedCount}
      >
        <div
          className={`h-full transition-[width] ${
            complete ? 'bg-signal' : 'bg-amber'
          }`}
          style={{ width: `${(passedCount / checks.length) * 100}%` }}
        />
      </div>
      <ul className="mt-3 space-y-2">
        {checks.map((check) => (
          <li key={`${check.target.metric}-${check.target.label}`}>
            <div className="flex items-start gap-2">
              {check.passed ? (
                <Check
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal"
                  strokeWidth={2.4}
                />
              ) : (
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full border border-ink-faint/60" />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[12px] leading-snug text-ink-dim">
                  {check.target.label}
                </div>
                {typeof check.target.value === 'boolean' ? (
                  <div
                    className={`mt-0.5 text-[10.5px] ${
                      check.passed ? 'text-signal' : 'text-alert'
                    }`}
                  >
                    {check.actual ? 'Separated' : 'Attached'}
                  </div>
                ) : (
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[10.5px]">
                    <span
                      className={check.passed ? 'text-signal' : 'text-ink'}
                    >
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
    </section>
  );
}

export default function LessonPane({
  mission,
  evaluation,
  stepIndex,
  prediction,
  onStepIndexChange,
  onPredict,
  onOpenExplorer,
}: {
  mission: MissionDefinition;
  evaluation: LabEvaluation;
  stepIndex: number;
  prediction: number | null;
  onStepIndexChange: (index: number) => void;
  onPredict: (index: number) => void;
  onOpenExplorer: () => void;
}) {
  const steps = useMemo(
    () => (mission.tutor?.length ? mission.tutor : [fallbackStep(mission)]),
    [mission]
  );
  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const step = steps[safeIndex];
  const complete = tutorStepComplete(step, evaluation.metrics);
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === steps.length - 1;

  const equation =
    step.kind === 'equation'
      ? mission.manual[step.manualSectionIndex]?.equations[
          step.manualEquationIndex
        ]
      : undefined;
  const equationHtml = useMemo(
    () =>
      equation
        ? katex.renderToString(equation.latex, {
            throwOnError: false,
            displayMode: true,
          })
        : '',
    [equation]
  );

  return (
    <section
      aria-label="Lesson"
      className="flex min-h-0 w-full shrink-0 flex-col border-b border-line bg-deck lg:w-[390px] lg:border-b-0 lg:border-r"
    >
      <div className="border-b border-line p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-medium text-ink-faint">
            {mission.eyebrow}
          </p>
          <div className="flex items-center gap-2">
            {evaluation.passed && (
              <span className="text-[11px] font-medium text-signal">
                Cleared
              </span>
            )}
            <span className="text-[11px] text-ink-faint">
              Step {safeIndex + 1} of {steps.length}
            </span>
          </div>
        </div>

        <div
          className="mt-2.5 h-1 overflow-hidden rounded-full bg-line/80"
          role="progressbar"
          aria-label="Lesson step progress"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={safeIndex + 1}
        >
          <div
            className="h-full bg-signal transition-[width]"
            style={{ width: `${((safeIndex + 1) / steps.length) * 100}%` }}
          />
        </div>

        <h1 className="mt-4 text-[22px] font-semibold leading-tight tracking-tight text-ink">
          {step.title}
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-dim">
          {step.body}
        </p>

        {!mission.tutor && (
          <p className="mt-2 text-[11px] leading-relaxed text-ink-faint">
            This lesson is in brief mode for now. Use Explorer to run the
            experiment in the tunnel.
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {step.kind === 'predict' && (
          <PredictionCheck
            mission={mission}
            prediction={prediction}
            onPredict={onPredict}
          />
        )}

        {step.kind === 'equation' && equation && (
          <section aria-label="Equation walkthrough">
            <Label>Meet the equation</Label>
            <div
              className="mt-2.5 overflow-x-auto rounded-md bg-void/30 px-4 py-4 text-[13px] text-ink [&_.katex]:text-ink"
              dangerouslySetInnerHTML={{ __html: equationHtml }}
            />
            <p className="mt-3 text-[12px] leading-relaxed text-ink-dim">
              {equation.caption}
            </p>
            <dl className="mt-4 divide-y divide-line/50 border-y border-line/50">
              {equation.terms.map((term) => (
                <div key={term.symbol} className="py-2.5">
                  <dt className="flex items-baseline justify-between gap-2">
                    <span className="text-[11.5px] text-ink">{term.name}</span>
                    <span className="text-[10px] text-ink-faint">
                      {term.unit}
                    </span>
                  </dt>
                  <dd className="mt-0.5 text-[11px] leading-relaxed text-ink-faint">
                    {term.definition}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {step.kind === 'goal' && (
          <GoalMeter step={step} evaluation={evaluation} />
        )}

        {(step.kind === 'try' || step.kind === 'observe') && (
          <section
            aria-label="Try this"
            className={`rounded-lg border p-4 ${
              step.kind === 'try' && complete
                ? 'border-signal/25 bg-signal/[0.05]'
                : 'border-line/70 bg-void/20'
            }`}
          >
            <Label>
              {step.kind === 'try' && complete ? 'Nice work' : 'Your turn'}
            </Label>
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink-dim">
              {step.kind === 'try' && complete
                ? step.successText ??
                  'You have the idea. Continue when you are ready.'
                : 'Move the control in the tunnel and watch the live numbers. If you need a slider, open Explorer without leaving the lesson.'}
            </p>
          </section>
        )}

        {step.kind === 'flight' && (
          <section
            aria-label="Flight test preview"
            className="rounded-lg border border-line/70 bg-void/20 p-4"
          >
            <Label>Flight test</Label>
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink-dim">
              The flight test is not open yet. For now, keep tuning the wing in
              the tunnel and watch how lift changes.
            </p>
          </section>
        )}

        {complete && step.successText && step.kind !== 'try' && (
          <p
            role="status"
            className="mt-4 rounded-lg border border-signal/25 bg-signal/[0.05] px-4 py-3 text-[12px] leading-relaxed text-signal/90"
          >
            {step.successText}
          </p>
        )}
      </div>

      <div className="border-t border-line p-4">
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onStepIndexChange(safeIndex - 1)}
            className="flex items-center justify-center gap-1 rounded-md border border-line px-2 py-2.5 text-xs text-ink-dim transition-colors hover:border-ink-faint/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
            Back
          </button>
          <button
            type="button"
            onClick={onOpenExplorer}
            className="flex items-center justify-center gap-1 rounded-md border border-line px-2 py-2.5 text-xs text-ink-dim transition-colors hover:border-ink-faint/40 hover:text-ink"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.7} />
            Explorer
          </button>
          {isLast ? (
            <button
              type="button"
              onClick={() => onStepIndexChange(0)}
              className="flex items-center justify-center gap-1 rounded-md border border-signal/30 bg-signal/10 px-2 py-2.5 text-xs font-medium text-signal transition-colors hover:bg-signal/15"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
              Review
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStepIndexChange(safeIndex + 1)}
              className="flex items-center justify-center gap-1 rounded-md border border-signal/30 bg-signal/10 px-2 py-2.5 text-xs font-medium text-signal transition-colors hover:bg-signal/15"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.8} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
