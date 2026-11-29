import { describe, expect, it } from 'vitest';
import { naca4Coordinates, parseNaca4 } from './naca';
import { solveTunnelSection } from './panel';
import {
  cpColor,
  cpFieldToImage,
  sampleCpField,
  seedStreamlines,
  traceStreamline,
} from './field';
import { degToRad } from '../lib/math';

const bounds = { minX: -2, maxX: 2, minY: -1, maxY: 1 };

function section(code: string, alphaDeg: number) {
  const geometry = naca4Coordinates(parseNaca4(code), 100);
  return solveTunnelSection(geometry, degToRad(alphaDeg), 30);
}

describe('Cp field sampler', () => {
  it('produces a finite field outside the body and a hole inside', () => {
    const field = sampleCpField(section('0012', 5), bounds, 80, 48);
    expect(field.values).toHaveLength(80 * 48);

    const center = field.values[24 * 80 + 40];
    expect(Number.isNaN(center)).toBe(true);

    const finite = [...field.values].filter(Number.isFinite);
    expect(finite.length).toBeGreaterThan(field.values.length * 0.8);
    expect(field.minCp).toBeLessThan(-0.3);
    expect(field.maxCp).toBeLessThanOrEqual(1.0001);
  });

  it('converts to RGBA with a transparent body cut-out', () => {
    const field = sampleCpField(section('0012', 2), bounds, 40, 24);
    const pixels = cpFieldToImage(field);
    expect(pixels).toHaveLength(40 * 24 * 4);
    expect(pixels[3]).toBeTypeOf('number');

    const centerOffset = (12 * 40 + 20) * 4;
    expect(pixels[centerOffset + 3]).toBe(0);
    expect([...pixels].some((value, index) => index % 4 === 3 && value > 0)).toBe(
      true
    );
  });

  it('maps suction and compression to different colours', () => {
    const suction = cpColor(-2.5);
    const pressure = cpColor(0.9);
    expect(suction[2]).toBeGreaterThan(suction[0]);
    expect(pressure[0]).toBeGreaterThan(pressure[2]);
    expect(cpColor(-9)).toEqual(cpColor(-6));
    expect(cpColor(9)).toEqual(cpColor(1.2));
  });
});

describe('streamline integrator', () => {
  it('traces downstream from the inlet without entering the section', () => {
    const solution = section('2412', 4);
    const line = traceStreamline(solution, { x: -1.5, y: 0.3 });

    expect(line.length).toBeGreaterThan(40);
    expect(line[0]).toEqual({ x: -1.5, y: 0.3 });
    expect(line[line.length - 1].x).toBeGreaterThan(0.5);
    expect(line.every((point) => !solution.insideBody(point.x, point.y))).toBe(
      true
    );
  });

  it('is deterministic and terminates on the body surface', () => {
    const solution = section('0012', 6);
    const first = traceStreamline(solution, { x: -1.2, y: 0 });
    const second = traceStreamline(solution, { x: -1.2, y: 0 });
    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThan(10);

    const last = first[first.length - 1];
    expect(solution.insideBody(last.x, last.y)).toBe(false);
  });

  it('seeds a deterministic rake across the inlet', () => {
    const solution = section('4412', 2);
    const lines = seedStreamlines(solution, bounds, 18);
    expect(lines.length).toBeGreaterThan(12);
    for (const line of lines) {
      expect(line.length).toBeGreaterThan(6);
      expect(line[0].x).toBeCloseTo(bounds.minX + 4 * 0.045, 5);
    }

    const repeat = seedStreamlines(solution, bounds, 18);
    expect(repeat).toEqual(lines);
  });
});
