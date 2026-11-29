import { describe, expect, it } from 'vitest';
import {
  buildTunnelContour,
  solvePanelMethod,
  solveTunnelSection,
} from './panel';
import { naca4Coordinates, parseNaca4 } from './naca';
import { degToRad } from '../lib/math';

function solve(code: string, alphaDeg: number, samples = 120) {
  const geometry = naca4Coordinates(parseNaca4(code), samples);
  return solveTunnelSection(geometry, degToRad(alphaDeg), 30);
}

describe('Hess-Smith panel method', () => {
  it('produces no lift for a symmetric section at zero incidence', () => {
    const solution = solve('0012', 0);
    expect(Math.abs(solution.cl)).toBeLessThan(0.01);
    expect(solution.cp.some((value) => value < -0.4)).toBe(true);
    expect(solution.cp.some((value) => value > 0.5)).toBe(true);
  });

  it('matches the thin-airfoil lift slope for a 0012 at 5 degrees', () => {
    const solution = solve('0012', 5);
    // 2*pi*sin(5 deg) = 0.548; thickness adds a small correction.
    expect(solution.cl).toBeGreaterThan(0.5);
    expect(solution.cl).toBeLessThan(0.63);
    expect(solution.cp.some((value) => value < -1)).toBe(true);
  });

  it('captures camber lift for a 2412 at 4 degrees', () => {
    const solution = solve('2412', 4);
    expect(solution.cl).toBeGreaterThan(0.56);
    expect(solution.cl).toBeLessThan(0.76);
    expect(solution.cmQuarterChord).toBeLessThan(0);
  });

  it('keeps inviscid drag small for attached flow', () => {
    const solution = solve('2412', 4);
    expect(Math.abs(solution.cd)).toBeLessThan(0.02);
    const half = solution.surface.length / 2;
    const upper = solution.surface.slice(half);
    const lower = solution.surface.slice(0, half);
    expect(upper.length).toBeGreaterThan(10);
    expect(lower.length).toBeGreaterThan(10);
    expect(Math.min(...upper.map((p) => p.cp))).toBeLessThan(
      Math.min(...lower.map((p) => p.cp))
    );
  });

  it('recovers the freestream far from the section', () => {
    const solution = solve('2412', 6);
    const velocity = solution.velocityAt(-8, 0);
    expect(velocity.x).toBeCloseTo(30, 0);
    expect(Math.abs(velocity.y)).toBeLessThan(0.6);
  });

  it('classifies points inside and outside the body', () => {
    const solution = solve('0012', 0);
    expect(solution.insideBody(0.25, 0)).toBe(true);
    expect(solution.insideBody(2, 2)).toBe(false);
    expect(Math.abs(solution.cmQuarterChord)).toBeLessThan(0.005);
  });

  it('puts the center of pressure behind the quarter chord when cambered', () => {
    const solution = solve('2412', 4);
    expect(solution.centerOfPressureFraction).toBeGreaterThan(0.28);
    expect(solution.centerOfPressureFraction).toBeLessThan(0.45);
  });

  it('converges as the panel count doubles', () => {
    const coarse = solve('2412', 4, 64);
    const fine = solve('2412', 4, 128);
    expect(Math.abs(fine.cl - coarse.cl)).toBeLessThan(0.03);
  });

  it('rejects broken contours and invalid speeds', () => {
    const geometry = naca4Coordinates(parseNaca4('0012'), 40);
    const alpha = degToRad(2);
    const points = buildTunnelContour(geometry, alpha);
    const open = points.slice(0, -2);
    expect(() => solvePanelMethod(open, alpha, 30)).toThrow();
    expect(() => solvePanelMethod(points, alpha, 0)).toThrow();
  });
});
