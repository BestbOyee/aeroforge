import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN,
  evaluateLab,
  missionById,
  runAndEvaluateFlight,
  stateForPresetId,
} from './index';

const SOLUTIONS: Record<number, string> = {
  1: 'max-lift',
  2: 'deep-stall',
  3: 'high-camber',
  4: 'landing-flap',
  5: 'thin-air-cruise',
  6: 'stable-cg',
  7: 'efficient-cruise',
};

describe('campaign', () => {
  it('has seven sequential missions with unique slugs', () => {
    expect(CAMPAIGN).toHaveLength(7);
    expect(CAMPAIGN.map((mission) => mission.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(new Set(CAMPAIGN.map((mission) => mission.slug)).size).toBe(7);
  });

  it('keeps mission data inside the engine', () => {
    for (const mission of CAMPAIGN) {
      expect(mission.defaults.airfoilCode.length).toBeGreaterThan(0);
      expect(mission.targets.length).toBeGreaterThan(0);
      expect(mission.flight.passRules.length).toBeGreaterThan(0);
      expect(mission.manual.length).toBeGreaterThan(0);
      expect(mission.quizzes.length).toBeGreaterThanOrEqual(2);
      expect(mission.presets.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('starts every mission below at least one readiness target', () => {
    for (const mission of CAMPAIGN) {
      const evaluation = evaluateLab(mission, mission.defaults);
      expect(
        evaluation.passed,
        `${mission.slug} default should not already solve the mission`
      ).toBe(false);
    }
  });

  it('has a preset that passes the lab readiness gates', () => {
    for (const mission of CAMPAIGN) {
      const state = stateForPresetId(mission, SOLUTIONS[mission.id]);
      const evaluation = evaluateLab(mission, state);
      expect(
        evaluation.passed,
        `${mission.slug} solution failed: ${evaluation.checks
          .filter((check) => !check.passed)
          .map((check) => `${check.target.label}=${check.actual}`)
          .join(', ')}`
      ).toBe(true);
    }
  });

  it('has a preset that passes the deterministic flight test', () => {
    const failures = CAMPAIGN.flatMap((mission) => {
      const state = stateForPresetId(mission, SOLUTIONS[mission.id]);
      const verdict = runAndEvaluateFlight(mission, state);
      if (verdict.passed) return [];
      return [
        `${mission.slug}: ${verdict.failure?.title ?? 'unknown'} at ${verdict.failure?.timeSec.toFixed(2)} s — ${verdict.failure?.explanation ?? ''}`,
      ];
    });
    expect(failures).toEqual([]);
  });

  it('diagnoses an unstable aft-CG flight failure with a frame and advice', () => {
    const mission = missionById(6);
    const state = stateForPresetId(mission, 'aft-cargo');
    const verdict = runAndEvaluateFlight(mission, state);
    expect(verdict.passed).toBe(false);
    expect(verdict.failure?.code).toBeTruthy();
    expect(verdict.failure?.advice.length).toBeGreaterThan(10);
    expect(verdict.frames.length).toBeGreaterThan(1);
    expect(verdict.failure?.frameIndex).toBeGreaterThanOrEqual(0);
  });

  it('looks up missions by id and rejects unknown ids', () => {
    expect(missionById(3).slug).toBe('shaping-the-wing');
    expect(() => missionById(99)).toThrow(/Unknown mission/);
  });
});
