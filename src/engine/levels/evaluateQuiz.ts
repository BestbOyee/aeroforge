import { checkTargets } from './evaluateLab';
import type {
  LabMetrics,
  LabState,
  MissionDefinition,
  QuizQuestion,
  QuizResponse,
  QuizResult,
} from './types';

export interface QuizContext {
  metrics: LabMetrics;
  state: LabState;
  mission: MissionDefinition;
}

export function gradeQuiz(
  question: QuizQuestion,
  response: QuizResponse,
  context: QuizContext
): QuizResult {
  if (question.kind === 'numeric') {
    const correct =
      typeof response === 'number' &&
      Number.isFinite(response) &&
      Math.abs(response - question.answer) <= question.tolerance;
    return {
      correct,
      expected: `${question.answer} ${question.unit}`,
      explanation: correct
        ? `Correct: ${question.answer} ${question.unit}.`
        : question.hint,
    };
  }

  if (question.kind === 'choice') {
    const correct = response === question.correctIndex;
    return {
      correct,
      expected: question.options[question.correctIndex],
      explanation: correct
        ? question.explanation
        : `Not quite. ${question.explanation}`,
    };
  }

  const checks = checkTargets(context.metrics, question.targets);
  const correct = checks.every((check) => check.passed);
  return {
    correct,
    expected: 'All live-lab targets met',
    explanation: correct
      ? 'The current craft meets every target for this challenge.'
      : checks
          .filter((check) => !check.passed)
          .map((check) => `${check.target.label}: ${check.actual}`)
          .join(' · '),
  };
}
