import { describe, expect, it } from 'vitest';
import {
  clMaxForWing,
  createWing,
  finiteWingLiftSlope,
  inducedDragCoefficient,
  parasiticDragCoefficient,
  prandtlGlauertFactor,
  skinFrictionCoefficient,
  solvePolar,
  zeroLiftAngle,
} from './polar';
import { isaAtmosphere } from './atmosphere';
import { parseNaca4 } from './naca';
import { degToRad } from '../lib/math';

describe('lifting-line polar', () => {
  const seaLevel = isaAtmosphere(0);

  it('recovers the finite-wing lift slope for AR 6', () => {
    const slope = finiteWingLiftSlope(6, 0.87);
    expect(slope).toBeCloseTo(4.54, 1);
    expect(slope / (180 / Math.PI)).toBeCloseTo(0.0793, 3);
    expect(finiteWingLiftSlope(12, 0.87)).toBeGreaterThan(slope);
  });

  it('gives a NACA 2412 a zero-lift angle near -2 degrees', () => {
    const alphaL0 = zeroLiftAngle(parseNaca4('2412'));
    expect(alphaL0).toBeGreaterThan(degToRad(-2.6));
    expect(alphaL0).toBeLessThan(degToRad(-1.5));
    expect(zeroLiftAngle(parseNaca4('0012'))).toBe(0);
  });

  it('matches the induced-drag relation CDi = CL^2 / (pi e AR)', () => {
    const cdi = inducedDragCoefficient(0.5, 6, 0.87);
    expect(cdi).toBeCloseTo(0.25 / (Math.PI * 0.87 * 6), 6);
    expect(cdi).toBeCloseTo(0.0152, 4);
  });

  it('estimates a plausible turbulent skin-friction drag level', () => {
    const cf = skinFrictionCoefficient(3e6);
    expect(cf).toBeCloseTo(0.00375, 4);
    const cd0 = parasiticDragCoefficient(0.12, 3e6);
    expect(cd0).toBeGreaterThan(0.0085);
    expect(cd0).toBeLessThan(0.0105);
    expect(parasiticDragCoefficient(0.18, 3e6)).toBeGreaterThan(cd0);
  });

  it('solves a complete polar at 4 degrees for a 2412 wing', () => {
    const wing = createWing(parseNaca4('2412'), 9.6, 1.6, {
      oswaldEfficiency: 0.87,
    });
    const polar = solvePolar(wing, degToRad(4), {
      speedMps: 30,
      atmosphere: seaLevel,
    });

    expect(polar.cl).toBeGreaterThan(0.42);
    expect(polar.cl).toBeLessThan(0.52);
    expect(polar.cd).toBeGreaterThan(0.02);
    expect(polar.cd).toBeLessThan(0.03);
    expect(polar.liftToDrag).toBeGreaterThan(15);
    expect(polar.reynolds).toBeGreaterThan(2e6);
    expect(polar.mach).toBeCloseTo(0.088, 2);
    expect(polar.stalled).toBe(false);
  });

  it('reaches CLmax at the stall angle and degrades afterwards', () => {
    const wing = createWing(parseNaca4('2412'), 9.6, 1.6);
    const atStall = solvePolar(wing, wing.stallAngleRad, {
      speedMps: 30,
      atmosphere: seaLevel,
      stalled: true,
    });
    const deepStall = solvePolar(wing, degToRad(30), {
      speedMps: 30,
      atmosphere: seaLevel,
      stalled: true,
    });

    expect(clMaxForWing(wing)).toBeGreaterThan(1.1);
    expect(atStall.cl).toBeCloseTo(clMaxForWing(wing), 5);
    expect(deepStall.cl).toBeLessThan(atStall.cl);
    expect(deepStall.cd).toBeGreaterThan(atStall.cd);
  });

  it('amplifies lift with Prandtl-Glauert only below Mach 0.7', () => {
    expect(prandtlGlauertFactor(0.3)).toBeCloseTo(1.048, 3);
    expect(prandtlGlauertFactor(0.75)).toBe(1);
  });

  it('rejects invalid wing and airspeed inputs', () => {
    const airfoil = parseNaca4('2412');
    expect(() => createWing(airfoil, 0, 1)).toThrow();
    expect(() => createWing(airfoil, 10, 0)).toThrow();
    const wing = createWing(airfoil, 10, 1);
    expect(() =>
      solvePolar(wing, 0, { speedMps: 0, atmosphere: seaLevel })
    ).toThrow();
  });
});
