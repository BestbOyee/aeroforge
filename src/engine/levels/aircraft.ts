import { G0, isaAtmosphere } from '../aero/atmosphere';
import { flappedZeroLiftAngleRad } from '../aero/flapEffects';
import { parseNaca4 } from '../aero/naca';
import { createWing, solvePolar } from '../aero/polar';
import { trimAlphaForLift } from '../flight/stability';
import type { AircraftSpec, FlightInitialState } from '../flight/integrator';
import type { AtmosphereState, WingSpec } from '../types';
import { degToRad } from '../lib/math';
import type { AircraftConfig, LabState, MissionDefinition } from './types';

export const TRACK01_AIRCRAFT: AircraftConfig = {
  massKg: 1200,
  spanM: 8,
  chordM: 2,
  areaM2: 16,
  pitchInertiaKgM2: 1800,
};

export const SEA_LEVEL_DENSITY = 1.225;
export const REQUIRED_LIFT_N = TRACK01_AIRCRAFT.massKg * G0;

export function wingForState(state: LabState): WingSpec {
  return createWing(
    parseNaca4(state.airfoilCode),
    TRACK01_AIRCRAFT.spanM,
    TRACK01_AIRCRAFT.chordM,
    { flapDeflectionRad: degToRad(state.flapDeg) }
  );
}

export function atmosphereForState(state: LabState): AtmosphereState {
  return isaAtmosphere(state.altitudeM);
}

export function requiredLiftN(): number {
  return REQUIRED_LIFT_N;
}

/** Alpha for level flight at the current speed, altitude, shape and flap. */
export function levelTrimAlphaRad(
  wing: WingSpec,
  atmosphere: AtmosphereState,
  speedMps: number
): number {
  const qbar = 0.5 * atmosphere.densityKgM3 * speedMps * speedMps;
  const clRequired = REQUIRED_LIFT_N / (qbar * wing.areaM2);
  return trimAlphaForLift(
    clRequired,
    wing.liftSlopePerRad,
    flappedZeroLiftAngleRad(wing)
  );
}

/**
 * Builds the deterministic flight-test aircraft from the current lab state.
 * The mission owns NP; the lab owns shape, speed, altitude, flap and CG.
 */
export function aircraftForState(
  mission: MissionDefinition,
  state: LabState
): AircraftSpec {
  const wing = wingForState(state);
  const atmosphere = atmosphereForState(state);
  const trimAlphaRad = levelTrimAlphaRad(wing, atmosphere, state.speedMps);
  const qbar = 0.5 * atmosphere.densityKgM3 * state.speedMps * state.speedMps;
  const trimPolar = solvePolar(wing, trimAlphaRad, {
    speedMps: state.speedMps,
    atmosphere,
  });
  const trimDragN = qbar * wing.areaM2 * trimPolar.cd;

  return {
    massKg: TRACK01_AIRCRAFT.massKg,
    wing,
    cgFraction: state.cgFraction,
    neutralPointFraction: mission.neutralPointFraction,
    pitchInertiaKgM2: TRACK01_AIRCRAFT.pitchInertiaKgM2,
    maxThrustN: mission.flight.maxThrustN ?? Math.max(800, trimDragN * 3),
    trimAlphaRad,
    elevatorMomentPerRad: -1.2,
    pitchDampingPerRad: -18,
  };
}

export function initialFlightState(
  mission: MissionDefinition,
  state: LabState,
  spec: AircraftSpec
): FlightInitialState {
  return {
    altitudeM: state.altitudeM,
    speedMps: state.speedMps,
    gammaRad: 0,
    thetaRad: degToRad(state.alphaDeg),
    ...mission.flight.initialOverrides,
  };
}
