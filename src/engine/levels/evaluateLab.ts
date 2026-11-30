import { G0 } from '../aero/atmosphere';
import { solvePolar } from '../aero/polar';
import { radToDeg, degToRad } from '../lib/math';
import {
  SEA_LEVEL_DENSITY,
  REQUIRED_LIFT_N,
  TRACK01_AIRCRAFT,
  atmosphereForState,
  wingForState,
} from './aircraft';
import type {
  LabMetrics,
  LabState,
  MissionDefinition,
  ReadinessTarget,
} from './types';

export interface ReadinessCheck {
  target: ReadinessTarget;
  actual: number | boolean;
  passed: boolean;
}

export interface LabEvaluation {
  metrics: LabMetrics;
  checks: ReadinessCheck[];
  passed: boolean;
}

export function compareMetric(
  actual: number | boolean,
  comparator: ReadinessTarget['comparator'],
  target: number | boolean
): boolean {
  if (typeof actual === 'boolean' || typeof target === 'boolean') {
    return actual === target;
  }
  if (comparator === 'min') return actual >= target;
  if (comparator === 'max') return actual <= target;
  return Math.abs(actual - target) <= 1e-9;
}

export function checkTargets(
  metrics: LabMetrics,
  targets: readonly ReadinessTarget[]
): ReadinessCheck[] {
  return targets.map((target) => {
    const actual = metrics[target.metric];
    return {
      target,
      actual,
      passed: compareMetric(actual, target.comparator, target.value),
    };
  });
}

export function evaluateLab(
  mission: MissionDefinition,
  state: LabState
): LabEvaluation {
  const wing = wingForState(state);
  const atmosphere = atmosphereForState(state);
  const alphaRad = degToRad(state.alphaDeg);
  const stalled = Math.abs(alphaRad) >= wing.stallAngleRad;
  const polar = solvePolar(wing, alphaRad, {
    speedMps: state.speedMps,
    atmosphere,
    stalled,
  });
  const qbar = 0.5 * atmosphere.densityKgM3 * state.speedMps * state.speedMps;
  const liftN = qbar * wing.areaM2 * polar.cl;
  const dragN = qbar * wing.areaM2 * polar.cd;

  const metrics: LabMetrics = {
    massKg: TRACK01_AIRCRAFT.massKg,
    wingAreaM2: wing.areaM2,
    requiredLiftN: REQUIRED_LIFT_N,
    liftN,
    dragN,
    cl: polar.cl,
    cd: polar.cd,
    liftToDrag: polar.liftToDrag,
    staticMarginPct: (mission.neutralPointFraction - state.cgFraction) * 100,
    stallMarginDeg: radToDeg(wing.stallAngleRad - Math.abs(alphaRad)),
    stalled,
    alphaDeg: state.alphaDeg,
    speedMps: state.speedMps,
    altitudeM: state.altitudeM,
    densityRatio: atmosphere.densityKgM3 / SEA_LEVEL_DENSITY,
    wingLoadingNm2: (TRACK01_AIRCRAFT.massKg * G0) / wing.areaM2,
    neutralPointFraction: mission.neutralPointFraction,
    flapDeg: state.flapDeg,
    cgFraction: state.cgFraction,
  };

  const checks = checkTargets(metrics, mission.targets);
  return { metrics, checks, passed: checks.every((check) => check.passed) };
}
