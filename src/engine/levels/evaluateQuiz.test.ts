import { describe, expect, it } from 'vitest';
import { evaluateLab, gradeQuiz, missionById, stateForPresetId } from './index';
import type { ChoiceQuiz, LabQuiz, NumericQuiz } from './types';

const mission = missionById(1);
const state = stateForPresetId(mission, 'max-lift');
const evaluation = evaluateLab(mission, state);
const context = { metrics: evaluation.metrics, state, mission };

const numeric: NumericQuiz = {
  kind: 'numeric',
  id: 'n',
  prompt: 'Lift?',
  answer: 100,
  tolerance: 5,
  unit: 'N',
  hint: 'Use the lift equation.',
};
const choice: ChoiceQuiz = {
  kind: 'choice',
  id: 'c',
  prompt: 'Pick',
  options: ['a', 'b'],
  correctIndex: 1,
  explanation: 'b is right.',
};
const lab: LabQuiz = {
  kind: 'lab',
  id: 'l',
  prompt: 'Set the lab',
  targets: [
    {
      metric: 'liftN',
      comparator: 'min',
      value: 8000,
      label: 'Lift',
      unit: 'N',
    },
  ],
};

describe('quiz grading', () => {
  it('accepts numeric answers inside tolerance and rejects outside', () => {
    expect(gradeQuiz(numeric, 104, context).correct).toBe(true);
    expect(gradeQuiz(numeric, 94, context).correct).toBe(false);
    expect(gradeQuiz(numeric, 94, context).expected).toContain('100');
  });

  it('rejects missing numeric answers', () => {
    expect(gradeQuiz(numeric, null, context).correct).toBe(false);
  });

  it('grades choice answers by index and explains the correct option', () => {
    expect(gradeQuiz(choice, 1, context).correct).toBe(true);
    expect(gradeQuiz(choice, 0, context).correct).toBe(false);
    expect(gradeQuiz(choice, 0, context).explanation).toContain('b is right');
  });

  it('grades a live lab question from current metrics', () => {
    expect(gradeQuiz(lab, null, context).correct).toBe(true);
    const weak = evaluateLab(mission, mission.defaults);
    expect(
      gradeQuiz(lab, null, { ...context, metrics: weak.metrics }).correct
    ).toBe(false);
  });
});
