import { describe, expect, it } from 'vitest';
import { naca4Coordinates, parseNaca4 } from './naca';
import { deflectFlap } from './flap';
import { solveTunnelSection } from './panel';

const geometry = naca4Coordinates(parseNaca4('0012'), 100);

describe('flap deflection', () => {
  it('returns the original geometry at zero deflection', () => {
    expect(deflectFlap(geometry, { deflectionRad: 0 })).toBe(geometry);
  });

  it('keeps the contour closed and the leading edge fixed', () => {
    const flapped = deflectFlap(geometry, { deflectionRad: 0.22 });
    const first = flapped.upper[0];
    const last = flapped.upper[flapped.upper.length - 1];
    const lowerLast = flapped.lower[flapped.lower.length - 1];

    expect(Math.hypot(first.x, first.y)).toBeLessThan(1e-6);
    expect(Math.hypot(last.x - lowerLast.x, last.y - lowerLast.y)).toBeLessThan(
      1e-9
    );
    expect(last.y).toBeLessThan(geometry.upper[geometry.upper.length - 1].y);
  });

  it('produces camber lift at zero incidence', () => {
    const flapped = deflectFlap(geometry, { deflectionRad: 0.2 });
    const solution = solveTunnelSection(flapped, 0, 30);
    expect(solution.cl).toBeGreaterThan(0.2);
    expect(solution.clPressure).toBeGreaterThan(0.15);
  });

  it('increases lift with deflection', () => {
    const moderate = solveTunnelSection(
      deflectFlap(geometry, { deflectionRad: 0.12 }),
      0,
      30
    );
    const strong = solveTunnelSection(
      deflectFlap(geometry, { deflectionRad: 0.25 }),
      0,
      30
    );
    expect(strong.cl).toBeGreaterThan(moderate.cl + 0.1);
  });
});
