import type {
  AircraftSpec,
  FlightFrame,
  FlightInitialState,
  FlightSimulationResult,
} from '../flight/integrator';
import { simulateFlight } from '../flight/integrator';
import { radToDeg } from '../lib/math';
import {
  aircraftForState,
  initialFlightState,
} from './aircraft';
import type {
  FlightMetricKey,
  FlightRule,
  LabState,
  MissionDefinition,
} from './types';

export interface FlightMetrics {
  crashed: number;
  maxPitchRad: number;
  maxPitchRateRadps: number;
  maxAlphaRad: number;
  minAltitudeM: number;
  stallSeconds: number;
  finalAlphaRad: number;
  finalSpeedMps: number;
  altitudeGainM: number;
  maxGustMps: number;
}

export interface FlightCheck {
  rule: FlightRule;
  actual: number;
  passed: boolean;
}

export interface FlightFailure {
  code: string;
  title: string;
  timeSec: number;
  frameIndex: number;
  explanation: string;
  advice: string;
}

export interface FlightVerdict {
  passed: boolean;
  metrics: FlightMetrics;
  checks: FlightCheck[];
  failure?: FlightFailure;
  frames: readonly FlightFrame[];
  initial: FlightInitialState;
  spec: AircraftSpec;
}

export interface FlightRun {
  result: FlightSimulationResult;
  spec: AircraftSpec;
  initial: FlightInitialState;
}

export function runFlightScenario(
  mission: MissionDefinition,
  state: LabState
): FlightRun {
  const spec = aircraftForState(mission, state);
  const initial = initialFlightState(mission, state, spec);
  const result = simulateFlight(
    spec,
    initial,
    mission.flight.controls,
    mission.flight.durationSec,
    {
      controlSchedule: mission.flight.controlSchedule,
      gust: mission.flight.gust,
    }
  );
  return { result, spec, initial };
}

function compare(actual: number, rule: FlightRule): boolean {
  if (rule.comparator === 'min') return actual >= rule.value;
  if (rule.comparator === 'max') return actual <= rule.value;
  return Math.abs(actual - rule.value) <= 1e-9;
}

function metricFrame(
  metric: FlightMetricKey,
  frames: readonly FlightFrame[]
): number {
  if (frames.length === 0) return 0;
  if (metric === 'maxPitchRad' || metric === 'maxPitchRateRadps') {
    let best = 0;
    for (let i = 1; i < frames.length; i += 1) {
      const value =
        metric === 'maxPitchRad'
          ? Math.abs(frames[i].thetaRad)
          : Math.abs(frames[i].pitchRateRadps);
      const prior =
        metric === 'maxPitchRad'
          ? Math.abs(frames[best].thetaRad)
          : Math.abs(frames[best].pitchRateRadps);
      if (value > prior) best = i;
    }
    return best;
  }
  if (metric === 'maxAlphaRad' || metric === 'maxGustMps') {
    let best = 0;
    for (let i = 1; i < frames.length; i += 1) {
      const value =
        metric === 'maxAlphaRad'
          ? Math.abs(frames[i].alphaRad)
          : Math.abs(frames[i].gustMps);
      const prior =
        metric === 'maxAlphaRad'
          ? Math.abs(frames[best].alphaRad)
          : Math.abs(frames[best].gustMps);
      if (value > prior) best = i;
    }
    return best;
  }
  if (metric === 'minAltitudeM') {
    let best = 0;
    for (let i = 1; i < frames.length; i += 1) {
      if (frames[i].altitudeM < frames[best].altitudeM) best = i;
    }
    return best;
  }
  if (metric === 'stallSeconds') {
    for (let i = frames.length - 1; i >= 0; i -= 1) {
      if (frames[i].stalled) return i;
    }
  }
  return frames.length - 1;
}

function adviceFor(
  metric: FlightMetricKey,
  mission: MissionDefinition,
  state: LabState
): string {
  if (metric === 'maxPitchRad' || metric === 'maxPitchRateRadps') {
    return `Move CG forward (currently ${(state.cgFraction * 100).toFixed(0)}% c) or try the Stable CG preset. The neutral point is ${(mission.neutralPointFraction * 100).toFixed(0)}% c.`;
  }
  if (
    metric === 'maxAlphaRad' ||
    metric === 'finalAlphaRad' ||
    metric === 'stallSeconds'
  ) {
    return 'Reduce angle of attack, add speed, or recover with forward elevator and power.';
  }
  if (metric === 'minAltitudeM' || metric === 'altitudeGainM') {
    return 'Add throttle, reduce descent, or increase lift before the ground arrives.';
  }
  if (metric === 'finalSpeedMps') {
    return 'Reduce drag or add power before the speed margin runs out.';
  }
  return 'Retune the lab and rerun the deterministic test.';
}

function explanationFor(
  metric: FlightMetricKey,
  actual: number,
  rule: FlightRule,
  timeSec: number,
  mission: MissionDefinition,
  state: LabState
): string {
  const actualDeg = radToDeg(actual);
  const limitDeg = radToDeg(rule.value);
  const staticMargin = (mission.neutralPointFraction - state.cgFraction) * 100;

  if (metric === 'maxPitchRad' || metric === 'maxPitchRateRadps') {
    return `Pitch divergence at t = ${timeSec.toFixed(2)} s: ${rule.label} reached ${actualDeg.toFixed(1)}° (limit ${limitDeg.toFixed(1)}°). CG ${(state.cgFraction * 100).toFixed(0)}% c is behind/ahead of NP ${(mission.neutralPointFraction * 100).toFixed(0)}% c, giving a ${staticMargin >= 0 ? '+' : ''}${staticMargin.toFixed(1)}% static margin.`;
  }
  if (metric === 'maxAlphaRad' || metric === 'finalAlphaRad') {
    return `Angle of attack reached ${actualDeg.toFixed(1)}° at t = ${timeSec.toFixed(2)} s (limit ${limitDeg.toFixed(1)}°).`;
  }
  if (metric === 'stallSeconds') {
    return `The wing remained stalled for ${actual.toFixed(2)} s (limit ${rule.value.toFixed(2)} s).`;
  }
  if (metric === 'minAltitudeM') {
    return `Altitude reached ${actual.toFixed(1)} m at t = ${timeSec.toFixed(2)} s, outside the ${rule.label.toLowerCase()} envelope.`;
  }
  if (metric === 'altitudeGainM') {
    return `Altitude changed by ${actual >= 0 ? '+' : ''}${actual.toFixed(1)} m over the run, outside the ${rule.label.toLowerCase()} envelope.`;
  }
  if (metric === 'finalSpeedMps') {
    return `Final speed was ${actual.toFixed(1)} m/s at t = ${timeSec.toFixed(2)} s (limit ${rule.value.toFixed(1)} m/s).`;
  }
  if (metric === 'maxGustMps') {
    return `Gust load reached ${actual.toFixed(1)} m/s at t = ${timeSec.toFixed(2)} s.`;
  }
  return `${rule.label} failed at t = ${timeSec.toFixed(2)} s with ${actual}.`;
}

export function evaluateFlight(
  mission: MissionDefinition,
  state: LabState,
  run: FlightRun
): FlightVerdict {
  const { result, spec, initial } = run;
  const frames = result.frames;
  const frameDt =
    frames.length > 1 ? frames[1].timeSec - frames[0].timeSec : 1 / 60;
  const metrics: FlightMetrics = {
    crashed: result.crashed ? 1 : 0,
    maxPitchRad: Math.max(...frames.map((frame) => Math.abs(frame.thetaRad))),
    maxPitchRateRadps: Math.max(
      ...frames.map((frame) => Math.abs(frame.pitchRateRadps))
    ),
    maxAlphaRad: Math.max(...frames.map((frame) => Math.abs(frame.alphaRad))),
    minAltitudeM: Math.min(...frames.map((frame) => frame.altitudeM)),
    stallSeconds:
      frames.filter((frame) => frame.stalled).length * frameDt,
    finalAlphaRad: result.final.alphaRad,
    finalSpeedMps: result.final.speedMps,
    altitudeGainM: result.final.altitudeM - initial.altitudeM,
    maxGustMps: Math.max(0, ...frames.map((frame) => Math.abs(frame.gustMps))),
  };

  if (result.crashed) {
    const index = frames.findIndex((frame) => frame.crashed);
    const failureFrame = frames[index >= 0 ? index : frames.length - 1];
    return {
      passed: false,
      metrics,
      checks: [],
      frames,
      initial,
      spec,
      failure: {
        code: 'ground-impact',
        title: 'Ground impact',
        timeSec: failureFrame.timeSec,
        frameIndex: index >= 0 ? index : frames.length - 1,
        explanation: `The aircraft reached the ground at t = ${failureFrame.timeSec.toFixed(2)} s after descending to 0 m.`,
        advice:
          'Add lift, add power, or start the run with more altitude and lower alpha.',
      },
    };
  }

  const checks = mission.flight.passRules.map((rule) => {
    const actual = metrics[rule.metric];
    return { rule, actual, passed: compare(actual, rule) };
  });
  const failed = checks.find((check) => !check.passed);
  if (failed) {
    const index = metricFrame(failed.rule.metric, frames);
    const failureFrame = frames[index] ?? frames[frames.length - 1];
    return {
      passed: false,
      metrics,
      checks,
      frames,
      initial,
      spec,
      failure: {
        code: `rule-${failed.rule.metric}`,
        title: failed.rule.label,
        timeSec: failureFrame.timeSec,
        frameIndex: index,
        explanation: explanationFor(
          failed.rule.metric,
          failed.actual,
          failed.rule,
          failureFrame.timeSec,
          mission,
          state
        ),
        advice: adviceFor(failed.rule.metric, mission, state),
      },
    };
  }

  return { passed: true, metrics, checks, frames, initial, spec };
}

export function runAndEvaluateFlight(
  mission: MissionDefinition,
  state: LabState
): FlightVerdict {
  return evaluateFlight(mission, state, runFlightScenario(mission, state));
}
