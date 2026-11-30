import { G0, isaAtmosphere } from '../aero/atmosphere';
import { solvePolar } from '../aero/polar';
import { StallTracker } from '../aero/stall';
import { WingSpec } from '../types';
import { clamp } from '../lib/math';
import {
  gustAlphaRad,
  validateGust,
  verticalGustMps,
  type GustOptions,
} from './gusts';
import {
  controlsAtTime,
  validateControlSchedule,
  type ControlSchedulePoint,
} from './controlSchedule';

const MAX_MODEL_ALTITUDE_M = 32000;
const MIN_AERO_SPEED_MPS = 5;

export interface AircraftSpec {
  massKg: number;
  wing: WingSpec;
  /** CG position as a fraction of chord. */
  cgFraction: number;
  /** Neutral point as a fraction of chord. */
  neutralPointFraction: number;
  pitchInertiaKgM2: number;
  maxThrustN: number;
  /** Angle of attack at which the pitching moment is zero with neutral elevator. */
  trimAlphaRad: number;
  /** Pitching-moment coefficient per radian of elevator deflection. */
  elevatorMomentPerRad: number;
  /** Pitching-moment coefficient per radian of q*c/(2V). */
  pitchDampingPerRad: number;
}

export interface FlightControls {
  elevatorRad: number;
  /** 0 to 1. */
  throttle: number;
}

export interface FlightInitialState {
  altitudeM: number;
  speedMps: number;
  gammaRad: number;
  thetaRad: number;
  pitchRateRadps?: number;
  distanceM?: number;
}

export interface FlightState {
  distanceM: number;
  altitudeM: number;
  speedMps: number;
  gammaRad: number;
  thetaRad: number;
  alphaRad: number;
  /** Vertical gust velocity used for this frame (0 when no gust is active). */
  gustMps: number;
  pitchRateRadps: number;
  liftN: number;
  dragN: number;
  thrustN: number;
  cl: number;
  cd: number;
  stalled: boolean;
  crashed: boolean;
}

export interface FlightFrame extends FlightState {
  timeSec: number;
}

export interface FlightSimulationOptions {
  /** Integration step. Defaults to 1/240 s. */
  dtSec?: number;
  /** Recorded frame spacing. Defaults to 1/60 s. */
  frameIntervalSec?: number;
  /** Deterministic vertical gust, independent of wall-clock time. */
  gust?: GustOptions;
  /** Optional step-held elevator/throttle schedule. */
  controlSchedule?: ControlSchedulePoint[];
}

export interface FlightSimulationResult {
  frames: FlightFrame[];
  crashed: boolean;
  final: FlightState;
}

function assertAircraft(spec: AircraftSpec): void {
  if (!(spec.massKg > 0)) throw new Error('Aircraft mass must be positive.');
  if (!(spec.pitchInertiaKgM2 > 0)) {
    throw new Error('Pitch inertia must be positive.');
  }
  if (!(spec.wing.areaM2 > 0)) throw new Error('Wing area must be positive.');
  if (spec.cgFraction < 0 || spec.cgFraction > 1) {
    throw new Error('CG fraction must lie between 0 and 1.');
  }
}

/**
 * Longitudinal point-mass simulation with a pitching moment about the CG.
 * Semi-implicit Euler at a fixed step keeps the run bit-for-bit repeatable.
 */
export function simulateFlight(
  spec: AircraftSpec,
  initial: FlightInitialState,
  controls: FlightControls,
  durationSec: number,
  options: FlightSimulationOptions = {}
): FlightSimulationResult {
  assertAircraft(spec);

  if (!(durationSec > 0)) throw new Error('Simulation duration must be positive.');

  const dt = options.dtSec ?? 1 / 240;
  const frameInterval = options.frameIntervalSec ?? 1 / 60;
  if (!(dt > 0) || !(frameInterval > 0)) {
    throw new Error('Simulation timesteps must be positive.');
  }
  if (options.gust) validateGust(options.gust);
  if (options.controlSchedule) {
    validateControlSchedule(options.controlSchedule);
  }

  const totalSteps = Math.max(1, Math.round(durationSec / dt));
  const stepsPerFrame = Math.max(1, Math.round(frameInterval / dt));
  const tracker = new StallTracker();
  const cmAlpha =
    -spec.wing.liftSlopePerRad *
    (spec.neutralPointFraction - spec.cgFraction);
  const weightN = spec.massKg * G0;
  const controlsFor = (timeSec: number) =>
    controlsAtTime(options.controlSchedule, timeSec, controls);

  let distanceM = initial.distanceM ?? 0;
  let altitudeM = clamp(initial.altitudeM, 0, MAX_MODEL_ALTITUDE_M);
  let speedMps = Math.max(1, initial.speedMps);
  let gammaRad = initial.gammaRad;
  let thetaRad = initial.thetaRad;
  let pitchRateRadps = initial.pitchRateRadps ?? 0;
  let crashed = false;

  const frames: FlightFrame[] = [];

  const snapshot = (timeSec: number): FlightFrame => {
    const atmosphere = isaAtmosphere(clamp(altitudeM, 0, MAX_MODEL_ALTITUDE_M));
    const aeroSpeed = Math.max(speedMps, MIN_AERO_SPEED_MPS);
    const gustMps = options.gust
      ? verticalGustMps(timeSec, options.gust)
      : 0;
    const alphaRad =
      thetaRad - gammaRad + gustAlphaRad(timeSec, options.gust, aeroSpeed);
    const activeControls = controlsFor(timeSec);
    const stalled = tracker.update(alphaRad, {
      stallAngleRad: spec.wing.stallAngleRad,
      recoveryAngleRad: spec.wing.recoveryAngleRad,
    });
    const polar = solvePolar(spec.wing, alphaRad, {
      speedMps: aeroSpeed,
      atmosphere,
      stalled,
    });
    const qbar = 0.5 * atmosphere.densityKgM3 * aeroSpeed * aeroSpeed;
    const liftN = qbar * spec.wing.areaM2 * polar.cl;
    const dragN = qbar * spec.wing.areaM2 * polar.cd;
    const thrustN =
      clamp(activeControls.throttle, 0, 1) * spec.maxThrustN;

    return {
      timeSec,
      distanceM,
      altitudeM,
      speedMps,
      gammaRad,
      thetaRad,
      alphaRad,
      gustMps,
      pitchRateRadps,
      liftN,
      dragN,
      thrustN,
      cl: polar.cl,
      cd: polar.cd,
      stalled,
      crashed,
    };
  };

  frames.push(snapshot(0));

  for (let step = 1; step <= totalSteps && !crashed; step += 1) {
    const timeSec = (step - 1) * dt;
    const activeControls = controlsFor(timeSec);
    const aeroSpeed = Math.max(speedMps, MIN_AERO_SPEED_MPS);
    const alphaRad =
      thetaRad - gammaRad + gustAlphaRad(timeSec, options.gust, aeroSpeed);
    const stalled = tracker.update(alphaRad, {
      stallAngleRad: spec.wing.stallAngleRad,
      recoveryAngleRad: spec.wing.recoveryAngleRad,
    });

    const atmosphere = isaAtmosphere(clamp(altitudeM, 0, MAX_MODEL_ALTITUDE_M));
    const polar = solvePolar(spec.wing, alphaRad, {
      speedMps: aeroSpeed,
      atmosphere,
      stalled,
    });

    const qbar = 0.5 * atmosphere.densityKgM3 * aeroSpeed * aeroSpeed;
    const liftN = qbar * spec.wing.areaM2 * polar.cl;
    const dragN = qbar * spec.wing.areaM2 * polar.cd;
    const thrustN =
      clamp(activeControls.throttle, 0, 1) * spec.maxThrustN;

    const cosAlpha = Math.cos(alphaRad);
    const sinAlpha = Math.sin(alphaRad);
    const cosGamma = Math.cos(gammaRad);
    const sinGamma = Math.sin(gammaRad);

    const speedDot =
      (thrustN * cosAlpha - dragN - weightN * sinGamma) / spec.massKg;
    const gammaDot =
      (liftN + thrustN * sinAlpha - weightN * cosGamma) /
      (spec.massKg * aeroSpeed);

    const pitchRateFactor = (pitchRateRadps * spec.wing.chordM) / (2 * aeroSpeed);
    const cm =
      cmAlpha * (alphaRad - spec.trimAlphaRad) +
      spec.elevatorMomentPerRad * activeControls.elevatorRad +
      spec.pitchDampingPerRad * pitchRateFactor;
    const pitchMomentN = qbar * spec.wing.areaM2 * spec.wing.chordM * cm;

    speedMps = Math.max(0.5, speedMps + speedDot * dt);
    gammaRad += gammaDot * dt;
    pitchRateRadps += (pitchMomentN / spec.pitchInertiaKgM2) * dt;
    thetaRad += pitchRateRadps * dt;

    const horizontalSpeed = speedMps * Math.cos(gammaRad);
    distanceM += horizontalSpeed * dt;
    altitudeM += speedMps * Math.sin(gammaRad) * dt;

    if (altitudeM <= 0) {
      altitudeM = 0;
      crashed = true;
    } else if (altitudeM > MAX_MODEL_ALTITUDE_M) {
      altitudeM = MAX_MODEL_ALTITUDE_M;
    }

    if (step % stepsPerFrame === 0 || crashed) {
      frames.push(snapshot(step * dt));
    }
  }

  const final = snapshot(totalSteps * dt);

  return {
    frames,
    crashed,
    final: {
      distanceM: final.distanceM,
      altitudeM: final.altitudeM,
      speedMps: final.speedMps,
      gammaRad: final.gammaRad,
      thetaRad: final.thetaRad,
      alphaRad: final.alphaRad,
      gustMps: final.gustMps,
      pitchRateRadps: final.pitchRateRadps,
      liftN: final.liftN,
      dragN: final.dragN,
      thrustN: final.thrustN,
      cl: final.cl,
      cd: final.cd,
      stalled: final.stalled,
      crashed,
    },
  };
}
