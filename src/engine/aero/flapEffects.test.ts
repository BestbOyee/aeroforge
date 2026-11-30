import { describe, expect, it } from 'vitest';
import { isaAtmosphere } from './atmosphere';
import { parseNaca4 } from './naca';
import { clMaxForWing, createWing, solvePolar } from './polar';
import { degToRad } from '../lib/math';
import { flapDragIncrement, flapLiftIncrement } from './flapEffects';

const seaLevel = isaAtmosphere(0);

describe('flap polar effects', () => {
  it('is exactly neutral at zero deflection', () => {
    const base = createWing(parseNaca4('2412'), 8, 2);
    const explicitZero = createWing(parseNaca4('2412'), 8, 2, {
      flapDeflectionRad: 0,
    });

    const basePolar = solvePolar(base, degToRad(6), {
      speedMps: 35,
      atmosphere: seaLevel,
    });
    const zeroPolar = solvePolar(explicitZero, degToRad(6), {
      speedMps: 35,
      atmosphere: seaLevel,
    });

    expect(flapLiftIncrement(0)).toBe(0);
    expect(flapDragIncrement(0)).toBe(0);
    expect(zeroPolar.cl).toBeCloseTo(basePolar.cl, 12);
    expect(zeroPolar.cd).toBeCloseTo(basePolar.cd, 12);
    expect(clMaxForWing(explicitZero)).toBeCloseTo(clMaxForWing(base), 12);
  });

  it('adds lift and drag as the trailing edge deflects down', () => {
    const base = createWing(parseNaca4('2412'), 8, 2);
    const flapped = createWing(parseNaca4('2412'), 8, 2, {
      flapDeflectionRad: degToRad(20),
    });

    const clean = solvePolar(base, degToRad(6), {
      speedMps: 32,
      atmosphere: seaLevel,
    });
    const highLift = solvePolar(flapped, degToRad(6), {
      speedMps: 32,
      atmosphere: seaLevel,
    });

    expect(highLift.cl).toBeGreaterThan(clean.cl + 0.2);
    expect(highLift.cd).toBeGreaterThan(clean.cd + 0.03);
    expect(clMaxForWing(flapped)).toBeGreaterThan(clMaxForWing(base) + 0.2);
  });

  it('reduces lift with an upward flap deflection', () => {
    const base = createWing(parseNaca4('2412'), 8, 2);
    const upFlap = createWing(parseNaca4('2412'), 8, 2, {
      flapDeflectionRad: degToRad(-10),
    });
    const clean = solvePolar(base, degToRad(6), {
      speedMps: 32,
      atmosphere: seaLevel,
    });
    const reduced = solvePolar(upFlap, degToRad(6), {
      speedMps: 32,
      atmosphere: seaLevel,
    });

    expect(reduced.cl).toBeLessThan(clean.cl - 0.1);
    expect(reduced.cd).toBeGreaterThan(clean.cd);
  });
});
