import { describe, expect, it } from 'vitest';
import {
  isStaticallyStable,
  neutralPointFraction,
  staticMarginFraction,
  trimAlphaForLift,
} from './stability';

const base = {
  wingLiftSlopePerRad: 4,
  tailLiftSlopePerRad: 2,
  tailAreaRatio: 0.1,
  tailEfficiency: 1,
  wingAcFraction: 0.25,
  tailArmChords: 2,
  cgFraction: 0.3,
};

describe('longitudinal static stability', () => {
  it('places the neutral point from wing and tail contributions', () => {
    // tail volume = 2 * 1 * 0.1 * 2 = 0.4
    // x_np = (4*0.25 + 0.4*2.25) / (4.4) = 0.4318
    expect(neutralPointFraction(base)).toBeCloseTo(0.4318, 4);
    expect(staticMarginFraction(base)).toBeCloseTo(0.1318, 4);
    expect(isStaticallyStable(base)).toBe(true);
  });

  it('reduces to the wing aerodynamic centre without a tail', () => {
    expect(
      neutralPointFraction({ ...base, tailLiftSlopePerRad: 0 })
    ).toBeCloseTo(0.25, 10);
  });

  it('reports a negative margin when the CG moves aft of the neutral point', () => {
    const aftCg = { ...base, cgFraction: 0.5 };
    expect(staticMarginFraction(aftCg)).toBeLessThan(0);
    expect(isStaticallyStable(aftCg)).toBe(false);
  });

  it('adds more margin as the tail arm grows', () => {
    const shortTail = neutralPointFraction({ ...base, tailArmChords: 1.5 });
    const longTail = neutralPointFraction({ ...base, tailArmChords: 3 });
    expect(longTail).toBeGreaterThan(shortTail);
  });

  it('computes the trim angle for a target lift coefficient', () => {
    expect(trimAlphaForLift(0.5, 5, -0.04)).toBeCloseTo(0.06, 10);
    expect(() => trimAlphaForLift(0.5, 0, 0)).toThrow();
  });

  it('rejects invalid geometry', () => {
    expect(() => neutralPointFraction({ ...base, tailAreaRatio: -0.1 })).toThrow();
    expect(() => neutralPointFraction({ ...base, cgFraction: 1.2 })).toThrow();
  });
});
