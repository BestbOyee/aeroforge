import { AirfoilGeometry, AirfoilSpec, Vec2 } from '../types';
import { clamp } from '../lib/math';

const NACA4_PATTERN = /^\d{4}$/;

/** Closed-trailing-edge thickness coefficient (instead of the classic -0.1015). */
const CLOSED_TE_COEFFICIENT = -0.1036;

export interface CamberPoint {
  y: number;
  slope: number;
}

export function parseNaca4(code: string): AirfoilSpec {
  const normalized = code.trim();

  if (!NACA4_PATTERN.test(normalized)) {
    throw new Error(`NACA 4-digit code must be four digits, received "${code}".`);
  }

  const digits = normalized.split('').map(Number);
  const maxCamber = digits[0] / 100;
  const camberPosition = digits[1] / 10;
  const thickness = (digits[2] * 10 + digits[3]) / 100;

  if (thickness <= 0 || thickness >= 0.4) {
    throw new Error(`NACA thickness ${thickness} is outside the supported range (0, 0.4).`);
  }

  if (maxCamber > 0 && (camberPosition <= 0 || camberPosition >= 1)) {
    throw new Error(
      `Cambered NACA sections need 0 < camber position < 1, received ${camberPosition}.`
    );
  }

  return { code: normalized, maxCamber, camberPosition, thickness };
}

export function thicknessDistribution(x: number, thickness: number): number {
  if (x <= 0) return 0;
  if (x > 1) return thicknessDistribution(1, thickness);

  const sqrtX = Math.sqrt(x);
  return (
    5 *
    thickness *
    (0.2969 * sqrtX -
      0.126 * x -
      0.3516 * x * x +
      0.2843 * x * x * x +
      CLOSED_TE_COEFFICIENT * x * x * x * x)
  );
}

export function camberLineAt(spec: AirfoilSpec, x: number): CamberPoint {
  const { maxCamber: m, camberPosition: p } = spec;
  const xc = clamp(x, 0, 1);

  if (m === 0 || p === 0) {
    return { y: 0, slope: 0 };
  }

  if (xc < p) {
    return {
      y: (m / (p * p)) * (2 * p * xc - xc * xc),
      slope: ((2 * m) / (p * p)) * (p - xc),
    };
  }

  const oneMinusP = 1 - p;
  return {
    y: (m / (oneMinusP * oneMinusP)) * (1 - 2 * p + 2 * p * xc - xc * xc),
    slope: ((2 * m) / (oneMinusP * oneMinusP)) * (p - xc),
  };
}

export function leadingEdgeRadius(thickness: number): number {
  return 1.1019 * thickness * thickness;
}

/**
 * Cosine-spaced surface coordinates from leading edge (x/c = 0) to trailing
 * edge (x/c = 1). The trailing edge is closed, so upper and lower meet.
 */
export function naca4Coordinates(spec: AirfoilSpec, samples = 160): AirfoilGeometry {
  if (!Number.isFinite(samples) || samples < 8) {
    throw new Error('NACA sampling needs at least 8 chordwise stations.');
  }

  const upper: Vec2[] = [];
  const lower: Vec2[] = [];
  const meanLine: Vec2[] = [];

  for (let i = 0; i <= samples; i += 1) {
    const beta = (Math.PI * i) / samples;
    const x = 0.5 * (1 - Math.cos(beta));
    const camber = camberLineAt(spec, x);
    const yt = thicknessDistribution(x, spec.thickness);
    const theta = Math.atan(camber.slope);
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    upper.push({
      x: x - yt * sinTheta,
      y: camber.y + yt * cosTheta,
    });
    lower.push({
      x: x + yt * sinTheta,
      y: camber.y - yt * cosTheta,
    });
    meanLine.push({ x, y: camber.y });
  }

  return {
    spec,
    upper,
    lower,
    meanLine,
    leadingEdgeRadius: leadingEdgeRadius(spec.thickness),
  };
}

/** Maximum total thickness measured from the generated surfaces. */
export function maximumThickness(geometry: AirfoilGeometry): number {
  let max = 0;
  for (let i = 0; i < geometry.upper.length; i += 1) {
    const t = geometry.upper[i].y - geometry.lower[i].y;
    if (t > max) max = t;
  }
  return max;
}

/** Maximum camber measured from the generated mean line. */
export function maximumCamber(geometry: AirfoilGeometry): number {
  let max = 0;
  for (const point of geometry.meanLine) {
    if (point.y > max) max = point.y;
  }
  return max;
}
