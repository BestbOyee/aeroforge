import {
  checkTargets,
  compareMetric,
  type ReadinessCheck,
} from './evaluateLab';
import type {
  LabMetrics,
  ReadinessTarget,
  TutorCallout,
  TutorCondition,
  TutorStep,
} from './types';

/** Evaluates a declarative tutor condition against the canonical lab metrics. */
export function evaluateTutorCondition(
  condition: TutorCondition,
  metrics: LabMetrics
): boolean {
  if ('all' in condition) {
    return condition.all.every((entry) =>
      evaluateTutorCondition(entry, metrics)
    );
  }
  if ('any' in condition) {
    return condition.any.some((entry) =>
      evaluateTutorCondition(entry, metrics)
    );
  }
  return compareMetric(
    metrics[condition.metric],
    condition.comparator,
    condition.value
  );
}

/** Callouts whose condition currently matches, in authored order. */
export function activeTutorCallouts(
  step: TutorStep,
  metrics: LabMetrics
): TutorCallout[] {
  return (step.callouts ?? []).filter((callout) =>
    evaluateTutorCondition(callout.when, metrics)
  );
}

/** Readiness targets owned by a goal step; empty for every other step kind. */
export function tutorStepTargets(
  step: TutorStep
): readonly ReadinessTarget[] {
  return step.kind === 'goal' ? step.targets : [];
}

/** Per-target actual vs required values for a goal step's meter. */
export function tutorStepChecks(
  step: TutorStep,
  metrics: LabMetrics
): ReadinessCheck[] {
  return step.kind === 'goal' ? checkTargets(metrics, step.targets) : [];
}

/**
 * Whether the step's live-lab gate is satisfied. Ungated steps (prediction,
 * equation, flight, recap) are always advanceable; try and observe steps may
 * opt into a condition, and goal steps require every authored target.
 */
export function tutorStepComplete(
  step: TutorStep,
  metrics: LabMetrics
): boolean {
  if (step.kind === 'goal') {
    return checkTargets(metrics, step.targets).every((check) => check.passed);
  }
  if ((step.kind === 'try' || step.kind === 'observe') && step.completeWhen) {
    return evaluateTutorCondition(step.completeWhen, metrics);
  }
  return true;
}
