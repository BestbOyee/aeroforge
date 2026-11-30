import { describe, expect, it } from 'vitest';
import { gustAlphaRad, validateGust, verticalGustMps } from './gusts';

describe('deterministic vertical gust', () => {
  it('is a pure function of time and phase', () => {
    const gust = { amplitudeMps: 4, frequencyHz: 0.5, phaseRad: Math.PI / 2 };
    expect(verticalGustMps(0, gust)).toBeCloseTo(4, 12);
    expect(verticalGustMps(0.5, gust)).toBeCloseTo(0, 12);
    expect(verticalGustMps(1, gust)).toBeCloseTo(-4, 12);
    expect(verticalGustMps(0.25, gust)).toBeCloseTo(2.8284271247461903, 12);
  });

  it('supports a steady gust and a zero gust', () => {
    expect(
      verticalGustMps(123.4, { amplitudeMps: 2.5, frequencyHz: 0 })
    ).toBeCloseTo(0, 12);
    expect(
      verticalGustMps(0, { amplitudeMps: 2.5, frequencyHz: 0, phaseRad: Math.PI / 2 })
    ).toBeCloseTo(2.5, 12);
    expect(verticalGustMps(9, { amplitudeMps: 0, frequencyHz: 2 })).toBe(0);
  });

  it('turns a vertical gust into a bounded alpha perturbation', () => {
    const updraft = { amplitudeMps: 4, frequencyHz: 0, phaseRad: Math.PI / 2 };
    expect(gustAlphaRad(0, updraft, 32)).toBeCloseTo(4 / 32, 12);
    expect(gustAlphaRad(0, updraft, 1)).toBeCloseTo(0.35, 12);
    expect(gustAlphaRad(0, undefined, 32)).toBe(0);
  });

  it('rejects invalid gust settings', () => {
    expect(() =>
      validateGust({ amplitudeMps: -1, frequencyHz: 1 })
    ).toThrow();
    expect(() =>
      validateGust({ amplitudeMps: 1, frequencyHz: -1 })
    ).toThrow();
    expect(() =>
      validateGust({ amplitudeMps: 1, frequencyHz: 1, phaseRad: NaN })
    ).toThrow();
    expect(() => verticalGustMps(NaN, { amplitudeMps: 1, frequencyHz: 1 })).toThrow();
  });
});
