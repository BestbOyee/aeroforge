import { Vec2 } from '../types';
import type { Bounds, PanelSolution } from './panel';

/** Cp sampled on a regular grid, row 0 at maxY (texture order). */
export interface CpField {
  cols: number;
  rows: number;
  bounds: Bounds;
  values: Float32Array;
  minCp: number;
  maxCp: number;
}

const CP_FLOOR = -6;
const CP_CEIL = 1.2;

/** Tunnel-frame domain used by both the lab and the renderer. */
export const TUNNEL_FIELD_BOUNDS = {
  minX: -1.7,
  maxX: 2.3,
  minY: -1.05,
  maxY: 1.05,
};

/** Shared render resolution: ~1.9:1 to match the tunnel bounds. */
export const TUNNEL_FIELD_COLS = 256;
export const TUNNEL_FIELD_ROWS = 134;

/**
 * Samples the panel solution on a regular grid. Cells whose centre falls
 * inside the body are left as NaN so the renderer can cut a hole for the
 * section instead of shading its interior.
 */
export function sampleCpField(
  solution: PanelSolution,
  bounds: Bounds,
  cols = TUNNEL_FIELD_COLS,
  rows = TUNNEL_FIELD_ROWS
): CpField {
  if (cols < 2 || rows < 2) {
    throw new Error('Cp field needs at least 2 x 2 samples.');
  }

  const values = new Float32Array(cols * rows);
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  let minCp = Infinity;
  let maxCp = -Infinity;

  for (let row = 0; row < rows; row += 1) {
    const y = bounds.maxY - ((row + 0.5) / rows) * height;
    for (let col = 0; col < cols; col += 1) {
      const x = bounds.minX + ((col + 0.5) / cols) * width;
      const index = row * cols + col;

      if (solution.insideBody(x, y)) {
        values[index] = Number.NaN;
        continue;
      }

      const velocity = solution.velocityAt(x, y);
      const ratio = Math.hypot(velocity.x, velocity.y) / solution.speedMps;
      const cp = 1 - ratio * ratio;
      values[index] = cp;
      if (Number.isFinite(cp)) {
        if (cp < minCp) minCp = cp;
        if (cp > maxCp) maxCp = cp;
      }
    }
  }

  return {
    cols,
    rows,
    bounds,
    values,
    minCp: Number.isFinite(minCp) ? minCp : 0,
    maxCp: Number.isFinite(maxCp) ? maxCp : 0,
  };
}

type Stop = [number, number, number, number];

/** Dark-centred diverging scale: blue suction, amber compression. */
const CP_STOPS: Stop[] = [
  [-3.0, 22, 54, 168],
  [-1.8, 42, 120, 232],
  [-0.8, 27, 162, 205],
  [-0.25, 16, 72, 100],
  [0.0, 14, 30, 47],
  [0.35, 92, 57, 38],
  [0.75, 208, 116, 52],
  [1.0, 255, 196, 120],
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Maps a Cp value onto the shared tunnel palette. */
export function cpColor(cp: number): [number, number, number] {
  const clamped = Math.max(CP_FLOOR, Math.min(CP_CEIL, cp));

  if (clamped <= CP_STOPS[0][0]) {
    return [CP_STOPS[0][1], CP_STOPS[0][2], CP_STOPS[0][3]];
  }

  for (let i = 1; i < CP_STOPS.length; i += 1) {
    const [x1, r1, g1, b1] = CP_STOPS[i];
    if (clamped <= x1) {
      const [x0, r0, g0, b0] = CP_STOPS[i - 1];
      const t = (clamped - x0) / (x1 - x0);
      return [
        Math.round(lerp(r0, r1, t)),
        Math.round(lerp(g0, g1, t)),
        Math.round(lerp(b0, b1, t)),
      ];
    }
  }

  const last = CP_STOPS[CP_STOPS.length - 1];
  return [last[1], last[2], last[3]];
}

/** Converts the sampled field into RGBA bytes for a Pixi canvas texture. */
export function cpFieldToImage(field: CpField, alpha = 228): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(field.cols * field.rows * 4);

  for (let i = 0; i < field.values.length; i += 1) {
    const cp = field.values[i];
    const offset = i * 4;
    if (!Number.isFinite(cp)) {
      pixels[offset + 3] = 0;
      continue;
    }
    const [r, g, b] = cpColor(cp);
    pixels[offset] = r;
    pixels[offset + 1] = g;
    pixels[offset + 2] = b;
    pixels[offset + 3] = alpha;
  }

  return pixels;
}

export interface StreamlineOptions {
  /** Integration step in chord lengths. */
  step?: number;
  maxSteps?: number;
  /** Domain margin around the section bounds, in chord lengths. */
  margin?: number;
}

const STAGNATION_RATIO = 0.035;

function unitVelocity(solution: PanelSolution, point: Vec2): Vec2 | null {
  const velocity = solution.velocityAt(point.x, point.y);
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed < STAGNATION_RATIO * solution.speedMps) return null;
  return { x: velocity.x / speed, y: velocity.y / speed };
}

/**
 * Traces one streamline forward from a seed with midpoint RK2. The line is
 * terminated at the body surface, a stagnation point, or the domain edge, so
 * the returned points never enter the section.
 */
export function traceStreamline(
  solution: PanelSolution,
  seed: Vec2,
  options: StreamlineOptions = {}
): Vec2[] {
  const step = options.step ?? 0.018;
  const maxSteps = options.maxSteps ?? 620;
  const margin = options.margin ?? 2.2;
  const bounds = solution.bounds;
  const minX = bounds.minX - margin;
  const maxX = bounds.maxX + margin;
  const minY = bounds.minY - margin * 0.75;
  const maxY = bounds.maxY + margin * 0.75;

  if (!(step > 0) || !(maxSteps > 0)) return [seed];
  if (solution.insideBody(seed.x, seed.y)) return [seed];

  const points: Vec2[] = [seed];
  let current = seed;

  for (let i = 0; i < maxSteps; i += 1) {
    const k1 = unitVelocity(solution, current);
    if (!k1) break;

    const mid = {
      x: current.x + 0.5 * step * k1.x,
      y: current.y + 0.5 * step * k1.y,
    };
    if (solution.insideBody(mid.x, mid.y)) break;

    const k2 = unitVelocity(solution, mid);
    if (!k2) break;

    const next = {
      x: current.x + step * k2.x,
      y: current.y + step * k2.y,
    };

    if (
      next.x < minX ||
      next.x > maxX ||
      next.y < minY ||
      next.y > maxY ||
      solution.insideBody(next.x, next.y)
    ) {
      break;
    }

    points.push(next);
    current = next;
  }

  return points;
}

/** Deterministic inlet rake of streamlines across the visible domain. */
export function seedStreamlines(
  solution: PanelSolution,
  bounds: Bounds,
  count = 24
): Vec2[][] {
  if (count < 1) return [];
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const x = bounds.minX + width * 0.045;
  const lines: Vec2[][] = [];

  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    const y = bounds.maxY - height * (0.06 + 0.88 * t);
    const line = traceStreamline(solution, { x, y });
    if (line.length > 6) lines.push(line);
  }

  return lines;
}
