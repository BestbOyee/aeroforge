import { describe, expect, it } from 'vitest';
import {
  activeTutorCallouts,
  evaluateLab,
  evaluateTutorCondition,
  missionById,
  stateForPresetId,
  tutorStepChecks,
  tutorStepComplete,
  tutorStepTargets,
} from './index';
import type { TutorStep } from './types';

const mission = missionById(1);
const baseline = evaluateLab(mission, mission.defaults).metrics;
const solution = stateForPresetId(mission, 'max-lift');
const solved = evaluateLab(mission, solution).metrics;

describe('tutor conditions', () => {
  it('evaluates numeric and boolean comparisons', () => {
    expect(
      evaluateTutorCondition(
        { metric: 'alphaDeg', comparator: 'min', value: 4 },
        baseline
      )
    ).toBe(true);
    expect(
      evaluateTutorCondition(
        { metric: 'alphaDeg', comparator: 'max', value: 3 },
        baseline
      )
    ).toBe(false);
    expect(
      evaluateTutorCondition(
        { metric: 'stalled', comparator: 'eq', value: false },
        baseline
      )
    ).toBe(true);
  });

  it('composes all and any conditions', () => {
    expect(
      evaluateTutorCondition(
        {
          all: [
            { metric: 'alphaDeg', comparator: 'min', value: 4 },
            { metric: 'stalled', comparator: 'eq', value: false },
          ],
        },
        baseline
      )
    ).toBe(true);
    expect(
      evaluateTutorCondition(
        {
          any: [
            { metric: 'alphaDeg', comparator: 'max', value: 0 },
            { metric: 'speedMps', comparator: 'min', value: 32 },
          ],
        },
        baseline
      )
    ).toBe(true);
    expect(evaluateTutorCondition({ all: [] }, baseline)).toBe(true);
    expect(evaluateTutorCondition({ any: [] }, baseline)).toBe(false);
  });
});

describe('tutor callouts', () => {
  it('returns only callouts whose condition currently matches', () => {
    const step: TutorStep = {
      id: 'callout-check',
      kind: 'observe',
      title: 'Check',
      body: 'Check the callouts.',
      callouts: [
        {
          id: 'always',
          when: { metric: 'alphaDeg', comparator: 'min', value: 0 },
          tone: 'signal',
          text: 'Visible.',
        },
        {
          id: 'never',
          when: { metric: 'alphaDeg', comparator: 'max', value: 0 },
          tone: 'alert',
          text: 'Hidden.',
        },
      ],
    };

    expect(activeTutorCallouts(step, baseline).map((entry) => entry.id)).toEqual([
      'always',
    ]);
  });
});

describe('tutor step progress', () => {
  it('gates a goal step on every readiness target', () => {
    const goal = mission.tutor?.find((step) => step.kind === 'goal');
    expect(goal).toBeDefined();
    if (!goal || goal.kind !== 'goal') throw new Error('Goal step missing.');

    expect(tutorStepComplete(goal, baseline)).toBe(false);
    expect(tutorStepComplete(goal, solved)).toBe(true);
    expect(tutorStepTargets(goal)).toHaveLength(mission.targets.length);

    const before = tutorStepChecks(goal, baseline);
    const after = tutorStepChecks(goal, solved);
    expect(before.some((check) => !check.passed)).toBe(true);
    expect(after.every((check) => check.passed)).toBe(true);
  });

  it('completes a try step when its authored condition is met', () => {
    const tryStep = mission.tutor?.find((step) => step.id === 'm1-try-tilt');
    expect(tryStep).toBeDefined();
    if (!tryStep || tryStep.kind !== 'try') throw new Error('Try step missing.');

    const tilted = evaluateLab(mission, {
      ...mission.defaults,
      alphaDeg: 8,
    }).metrics;
    expect(tutorStepComplete(tryStep, baseline)).toBe(false);
    expect(tutorStepComplete(tryStep, tilted)).toBe(true);
  });

  it('gates the observation step on lift beating weight', () => {
    const observe = mission.tutor?.find(
      (step) => step.id === 'm1-observe-lift'
    );
    expect(observe).toBeDefined();
    if (!observe || observe.kind !== 'observe') {
      throw new Error('Observe step missing.');
    }

    const tiltedOnly = evaluateLab(mission, {
      ...mission.defaults,
      alphaDeg: 8,
    }).metrics;
    expect(tutorStepComplete(observe, baseline)).toBe(false);
    expect(tutorStepComplete(observe, tiltedOnly)).toBe(false);
    expect(tutorStepComplete(observe, solved)).toBe(true);
  });

  it('allows non-gated tutor steps to advance', () => {
    const predict = mission.tutor?.find((step) => step.kind === 'predict');
    expect(predict).toBeDefined();
    if (!predict) throw new Error('Prediction step missing.');
    expect(tutorStepComplete(predict, baseline)).toBe(true);
    expect(tutorStepTargets(predict)).toEqual([]);
  });

  it('makes every authored demo satisfy its own step gate', () => {
    const demos = (mission.tutor ?? []).filter(
      (step) => (step.kind === 'try' || step.kind === 'goal') && step.demo
    );
    expect(demos.length).toBeGreaterThan(0);

    for (const step of demos) {
      if (step.kind !== 'try' && step.kind !== 'goal') continue;
      const metrics = evaluateLab(mission, {
        ...mission.defaults,
        ...step.demo,
      }).metrics;
      expect(tutorStepComplete(step, metrics), step.id).toBe(true);
    }
  });
});

describe('Mission 01 tutor script', () => {
  it('has a complete, uniquely identified lesson graph', () => {
    const steps = mission.tutor ?? [];
    expect(steps).toHaveLength(6);
    expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length);
    expect(steps.map((step) => step.kind)).toEqual([
      'try',
      'predict',
      'observe',
      'equation',
      'goal',
      'recap',
    ]);

    for (const step of steps) {
      expect(step.id.length).toBeGreaterThan(0);
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.body.length).toBeGreaterThan(0);
      for (const control of step.controls ?? []) {
        expect(mission.unlockedControls).toContain(control);
      }
    }
  });

  it('closes with authored recap points instead of a flight stub', () => {
    const steps = mission.tutor ?? [];
    const recap = steps[steps.length - 1];
    expect(recap?.kind).toBe('recap');
    if (!recap || recap.kind !== 'recap') {
      throw new Error('Recap step missing.');
    }

    expect(recap.points.length).toBeGreaterThanOrEqual(3);
    expect(recap.points.every((point) => point.length > 0)).toBe(true);
    expect(tutorStepComplete(recap, baseline)).toBe(true);
  });

  it('points the equation step at a real manual equation', () => {
    const equation = mission.tutor?.find((step) => step.kind === 'equation');
    expect(equation?.kind).toBe('equation');
    if (!equation || equation.kind !== 'equation') {
      throw new Error('Equation step missing.');
    }

    const section = mission.manual[equation.manualSectionIndex];
    expect(section).toBeDefined();
    expect(section.equations[equation.manualEquationIndex]).toBeDefined();
  });

  it('keeps the tutor optional for missions that have not been authored yet', () => {
    expect(missionById(2).tutor).toBeUndefined();
  });
});
