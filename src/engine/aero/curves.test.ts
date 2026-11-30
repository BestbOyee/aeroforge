import { describe, expect, it } from 'vitest';
import { isaAtmosphere } from './atmosphere';
import { parseNaca4 } from './naca';
import { createWing } from './polar';
import { degToRad } from '../lib/math';
import { sweepPolar } from './curves';

describe('polar curve sweep', () => {
  it('covers the requested alpha range and exposes the stall collapse', () => {
    const wing = createWing(parseNaca4('2412'), 8, 2);
    const points = sweepPolar(wing, isaAtmosphere(0), 32, {
      alphaMinRad: degToRad(-4),
      alphaMaxRad: degToRad(18),
      steps: 45,
    });

    expect(points).toHaveLength(45);
    expect(points[0].alphaDeg).toBeCloseTo(-4, 8);
    expect(points[points.length - 1].alphaDeg).toBeCloseTo(18, 8);

    const attached = points.filter((point) => !point.stalled);
    const stalled = points.filter((point) => point.stalled);
    expect(attached.length).toBeGreaterThan(10);
    expect(stalled.length).toBeGreaterThan(0);
    const deepStall = stalled.filter((point) => point.alphaDeg > 16.5);
    expect(deepStall.length).toBeGreaterThan(0);
    expect(Math.max(...attached.map((point) => point.cl))).toBeGreaterThan(
      Math.max(...deepStall.map((point) => point.cl))
    );
    expect(stalled.every((point) => point.cd > 0.01)).toBe(true);
  });

  it('rejects an inverted alpha range', () => {
    const wing = createWing(parseNaca4('0012'), 8, 2);
    expect(() =>
      sweepPolar(wing, isaAtmosphere(0), 30, {
        alphaMinRad: degToRad(10),
        alphaMaxRad: degToRad(0),
      })
    ).toThrow();
  });
});
