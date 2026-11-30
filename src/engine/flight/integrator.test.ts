import { describe, expect, it } from 'vitest';
import { isaAtmosphere } from '../aero/atmosphere';
import { clMaxForWing, createWing, solvePolar } from '../aero/polar';
import { parseNaca4 } from '../aero/naca';
import { trimAlphaForLift } from './stability';
import {
  AircraftSpec,
  FlightControls,
  simulateFlight,
} from './integrator';
import { degToRad } from '../lib/math';

const MASS_KG = 1200;
const CRUISE_SPEED_MPS = 32;
const CRUISE_ALTITUDE_M = 500;

function trainer() {
  const wing = createWing(parseNaca4('2412'), 10, 1.6, {
    oswaldEfficiency: 0.87,
  });
  const atmosphere = isaAtmosphere(CRUISE_ALTITUDE_M);
  const clRequired =
    (MASS_KG * 9.80665) /
    (0.5 * atmosphere.densityKgM3 * CRUISE_SPEED_MPS ** 2 * wing.areaM2);
  const alphaRad = trimAlphaForLift(
    clRequired,
    wing.liftSlopePerRad,
    wing.zeroLiftAngleRad
  );
  const polar = solvePolar(wing, alphaRad, {
    speedMps: CRUISE_SPEED_MPS,
    atmosphere,
  });
  const thrustN =
    0.5 * atmosphere.densityKgM3 * CRUISE_SPEED_MPS ** 2 * wing.areaM2 * polar.cd;

  const spec: AircraftSpec = {
    massKg: MASS_KG,
    wing,
    cgFraction: 0.25,
    neutralPointFraction: 0.45,
    pitchInertiaKgM2: 1800,
    maxThrustN: thrustN,
    trimAlphaRad: alphaRad,
    elevatorMomentPerRad: -1.2,
    pitchDampingPerRad: -18,
  };

  return { spec, alphaRad, clRequired, thrustN, polarCl: polar.cl };
}

const levelControls: FlightControls = { elevatorRad: 0, throttle: 1 };

function cruiseInitial(alphaRad: number) {
  return {
    altitudeM: CRUISE_ALTITUDE_M,
    speedMps: CRUISE_SPEED_MPS,
    gammaRad: 0,
    thetaRad: alphaRad,
  };
}

describe('deterministic longitudinal flight integrator', () => {
  it('holds altitude and speed when trimmed for lift', () => {
    const { spec, alphaRad, clRequired, polarCl } = trainer();
    const result = simulateFlight(spec, cruiseInitial(alphaRad), levelControls, 4);

    expect(result.crashed).toBe(false);
    expect(result.frames.length).toBeGreaterThan(200);
    expect(result.frames[0].cl).toBeCloseTo(polarCl, 3);
    expect(clRequired).toBeGreaterThan(1.1);
    expect(Math.abs(result.final.speedMps - CRUISE_SPEED_MPS)).toBeLessThan(1);
    expect(Math.abs(result.final.altitudeM - CRUISE_ALTITUDE_M)).toBeLessThan(2);
    const weightN = MASS_KG * 9.80665;
    expect(result.frames[0].liftN / weightN).toBeGreaterThan(0.99);
    expect(result.frames[0].liftN / weightN).toBeLessThan(1.01);
    expect(result.final.liftN / weightN).toBeGreaterThan(0.95);
    expect(result.final.liftN / weightN).toBeLessThan(1.05);
  });

  it('produces identical frames for identical inputs', () => {
    const { spec, alphaRad } = trainer();
    const a = simulateFlight(spec, cruiseInitial(alphaRad), levelControls, 2);
    const b = simulateFlight(spec, cruiseInitial(alphaRad), levelControls, 2);

    expect(a.frames.length).toBe(b.frames.length);
    expect(a.final).toEqual(b.final);
    expect(a.frames[a.frames.length - 1]).toEqual(b.frames[b.frames.length - 1]);
  });

  it('enters the stall regime above the stall angle', () => {
    const { spec } = trainer();
    const result = simulateFlight(
      spec,
      {
        altitudeM: CRUISE_ALTITUDE_M,
        speedMps: 25,
        gammaRad: 0,
        thetaRad: degToRad(25),
      },
      levelControls,
      1
    );

    expect(result.frames[0].stalled).toBe(true);
    expect(result.frames[0].cl).toBeLessThan(clMaxForWing(spec.wing));
    expect(result.frames[0].cd).toBeGreaterThan(0.1);
  });

  it('diverges in pitch when the CG is behind the neutral point', () => {
    const { spec, alphaRad } = trainer();
    const initial = {
      ...cruiseInitial(alphaRad),
      thetaRad: alphaRad + 0.03,
    };

    const stable = simulateFlight(
      { ...spec, neutralPointFraction: 0.45 },
      initial,
      levelControls,
      2
    );
    const unstable = simulateFlight(
      { ...spec, neutralPointFraction: 0.05 },
      initial,
      levelControls,
      2
    );

    const stableRate = Math.abs(stable.final.pitchRateRadps);
    const unstableRate = Math.abs(unstable.final.pitchRateRadps);

    expect(stableRate).toBeLessThan(0.02);
    expect(unstableRate).toBeGreaterThan(stableRate * 3);
    expect(unstableRate).toBeGreaterThan(0.03);
  });

  it('flags a ground impact and stops recording', () => {
    const { spec } = trainer();
    const result = simulateFlight(
      spec,
      {
        altitudeM: 5,
        speedMps: 30,
        gammaRad: degToRad(-25),
        thetaRad: degToRad(-25),
      },
      levelControls,
      3
    );

    expect(result.crashed).toBe(true);
    expect(result.final.altitudeM).toBe(0);
    expect(result.final.crashed).toBe(true);
  });

  it('uses a deterministic vertical gust in the recorded frames', () => {
    const { spec, alphaRad } = trainer();
    const gust = { amplitudeMps: 5, frequencyHz: 0, phaseRad: Math.PI / 2 };
    const first = simulateFlight(
      spec,
      cruiseInitial(alphaRad),
      levelControls,
      0.4,
      { gust }
    );
    const second = simulateFlight(
      spec,
      cruiseInitial(alphaRad),
      levelControls,
      0.4,
      { gust }
    );

    expect(first.frames[0].gustMps).toBeCloseTo(5, 10);
    expect(first.frames[0].alphaRad).toBeGreaterThan(alphaRad + 0.1);
    expect(first.final).toEqual(second.final);
    expect(first.frames).toEqual(second.frames);
  });

  it('holds a scheduled elevator/throttle after its time', () => {
    const { spec, alphaRad } = trainer();
    const result = simulateFlight(
      spec,
      cruiseInitial(alphaRad),
      levelControls,
      1.2,
      {
        controlSchedule: [
          { timeSec: 0, elevatorRad: 0, throttle: 1 },
          { timeSec: 0.6, elevatorRad: -0.35, throttle: 0.2 },
        ],
      }
    );

    const before = result.frames.find((frame) => frame.timeSec >= 0.4)!;
    const after = result.frames.find((frame) => frame.timeSec >= 0.9)!;
    expect(after.thrustN).toBeLessThan(before.thrustN * 0.5);
    expect(after.thetaRad).not.toBeCloseTo(before.thetaRad, 3);
  });

  it('makes a zero-amplitude gust bit-identical to no gust', () => {
    const { spec, alphaRad } = trainer();
    const base = simulateFlight(spec, cruiseInitial(alphaRad), levelControls, 1);
    const zero = simulateFlight(spec, cruiseInitial(alphaRad), levelControls, 1, {
      gust: { amplitudeMps: 0, frequencyHz: 1.4, phaseRad: 0.3 },
    });

    expect(zero.final).toEqual(base.final);
    expect(zero.frames).toEqual(base.frames);
  });

  it('rejects invalid simulation inputs', () => {
    const { spec, alphaRad } = trainer();
    expect(() =>
      simulateFlight(spec, cruiseInitial(alphaRad), levelControls, 0)
    ).toThrow();
    expect(() =>
      simulateFlight(spec, cruiseInitial(alphaRad), levelControls, 1, {
        dtSec: 0,
      })
    ).toThrow();
    expect(() =>
      simulateFlight(
        { ...spec, massKg: 0 },
        cruiseInitial(alphaRad),
        levelControls,
        1
      )
    ).toThrow();
    expect(() =>
      simulateFlight(spec, cruiseInitial(alphaRad), levelControls, 1, {
        controlSchedule: [
          { timeSec: 1, elevatorRad: 0, throttle: 1 },
          { timeSec: 0, elevatorRad: 0, throttle: 1 },
        ],
      })
    ).toThrow();
    expect(() =>
      simulateFlight(spec, cruiseInitial(alphaRad), levelControls, 1, {
        gust: { amplitudeMps: -1, frequencyHz: 1 },
      })
    ).toThrow();
  });
});
