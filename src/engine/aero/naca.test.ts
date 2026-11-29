import { describe, expect, it } from 'vitest';
import {
  camberLineAt,
  leadingEdgeRadius,
  maximumCamber,
  maximumThickness,
  naca4Coordinates,
  parseNaca4,
  thicknessDistribution,
} from './naca';

describe('NACA 4-digit geometry', () => {
  it('parses the designation into camber, position and thickness', () => {
    expect(parseNaca4('2412')).toEqual({
      code: '2412',
      maxCamber: 0.02,
      camberPosition: 0.4,
      thickness: 0.12,
    });
    expect(parseNaca4('0012').maxCamber).toBe(0);
    expect(parseNaca4('4415').camberPosition).toBe(0.4);
  });

  it('rejects malformed designations', () => {
    expect(() => parseNaca4('24 12')).toThrow();
    expect(() => parseNaca4('12345')).toThrow();
    expect(() => parseNaca4('1200')).toThrow();
    expect(() => parseNaca4('2400')).toThrow();
  });

  it('matches the published 0012 thickness ordinate near x/c = 0.1', () => {
    // 5t(0.2969 sqrt(x) - 0.126x - 0.3516x^2 + 0.2843x^3 - 0.1036x^4)
    expect(thicknessDistribution(0.1, 0.12)).toBeCloseTo(0.04685, 4);
  });

  it('closes the trailing edge and reaches the design thickness', () => {
    const geometry = naca4Coordinates(parseNaca4('0012'), 400);
    const lastUpper = geometry.upper[geometry.upper.length - 1];
    const lastLower = geometry.lower[geometry.lower.length - 1];

    expect(Math.abs(lastUpper.y)).toBeLessThan(1e-9);
    expect(Math.abs(lastLower.y)).toBeLessThan(1e-9);
    expect(maximumThickness(geometry)).toBeGreaterThan(0.1185);
    expect(maximumThickness(geometry)).toBeLessThan(0.1205);
  });

  it('produces 2% camber at 40% chord for the 2412', () => {
    const geometry = naca4Coordinates(parseNaca4('2412'), 400);
    expect(maximumCamber(geometry)).toBeCloseTo(0.02, 3);

    let peakX = 0;
    let peakY = 0;
    for (const point of geometry.meanLine) {
      if (point.y > peakY) {
        peakY = point.y;
        peakX = point.x;
      }
    }
    expect(peakX).toBeGreaterThan(0.35);
    expect(peakX).toBeLessThan(0.45);
  });

  it('keeps a symmetric section symmetric about the chord line', () => {
    const geometry = naca4Coordinates(parseNaca4('0012'), 120);
    for (let i = 0; i < geometry.upper.length; i += 1) {
      expect(geometry.upper[i].x).toBeCloseTo(geometry.lower[i].x, 10);
      expect(geometry.upper[i].y).toBeCloseTo(-geometry.lower[i].y, 10);
    }
    expect(camberLineAt(geometry.spec, 0.3).y).toBe(0);
  });

  it('reports the 1.1019 t^2 leading-edge radius', () => {
    expect(leadingEdgeRadius(0.12)).toBeCloseTo(0.015867, 6);
  });
});
