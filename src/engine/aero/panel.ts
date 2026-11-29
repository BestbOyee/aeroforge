import { AirfoilGeometry, Vec2 } from '../types';
import { solveLinearSystem } from '../lib/linalg';

const TWO_PI = 2 * Math.PI;
const FOUR_PI = 4 * Math.PI;

export interface SurfaceSample extends Vec2 {
  cp: number;
  panelIndex: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface PanelSolution {
  alphaRad: number;
  speedMps: number;
  points: Vec2[];
  midpoints: Vec2[];
  normals: Vec2[];
  tangents: Vec2[];
  panelLengths: number[];
  sigma: number[];
  gamma: number;
  cp: number[];
  surface: SurfaceSample[];
  /** Circulation lift coefficient (Kutta-Joukowski). */
  cl: number;
  /** Pressure-integrated lift coefficient, for cross-checking. */
  clPressure: number;
  cd: number;
  cmQuarterChord: number;
  centerOfPressureFraction: number;
  bounds: Bounds;
  velocityAt(x: number, y: number): Vec2;
  insideBody(x: number, y: number): boolean;
}

interface UnitVelocity {
  x: number;
  y: number;
}

interface PanelGeometry {
  start: Vec2;
  tangent: Vec2;
  normal: Vec2;
  length: number;
}

/** Unit source and clockwise vortex velocity in global axes. */
function unitPanelVelocity(
  px: number,
  py: number,
  panel: PanelGeometry,
  onOwnPanel = false
): { source: UnitVelocity; vortex: UnitVelocity } {
  const dx = px - panel.start.x;
  const dy = py - panel.start.y;
  const xp = dx * panel.tangent.x + dy * panel.tangent.y;
  const yp = dx * panel.normal.x + dy * panel.normal.y;
  const localY = onOwnPanel ? 0 : yp;

  const u =
    Math.log(
      (xp * xp + localY * localY) /
        ((xp - panel.length) * (xp - panel.length) +
          localY * localY)
    ) / FOUR_PI;
  const v = onOwnPanel
    ? 0.5
    : (Math.atan2(localY, xp - panel.length) - Math.atan2(localY, xp)) /
      TWO_PI;

  return {
    source: {
      x: u * panel.tangent.x + v * panel.normal.x,
      y: u * panel.tangent.y + v * panel.normal.y,
    },
    vortex: {
      x: v * panel.tangent.x - u * panel.normal.x,
      y: v * panel.tangent.y - u * panel.normal.y,
    },
  };
}

/**
 * Builds the closed clockwise tunnel-frame contour: lower surface from the
 * trailing edge to the leading edge, then upper surface back to the trailing
 * edge, rotated nose-up by alpha about the quarter chord.
 */
export function buildTunnelContour(
  geometry: AirfoilGeometry,
  alphaRad: number
): Vec2[] {
  const cos = Math.cos(alphaRad);
  const sin = Math.sin(alphaRad);
  const transform = (point: Vec2): Vec2 => {
    const lx = point.x - 0.25;
    const ly = point.y;
    return {
      x: lx * cos + ly * sin,
      y: -lx * sin + ly * cos,
    };
  };

  const lower = geometry.lower.slice().reverse().map(transform);
  const upper = geometry.upper.slice(1).map(transform);
  return [...lower, ...upper];
}

/**
 * Solves the tunnel-frame problem in one call: rotates the section nose-up by
 * alpha about the quarter chord and solves with a horizontal freestream. Use
 * this instead of pairing `buildTunnelContour` with a non-zero alpha, which
 * would apply the incidence twice.
 */
export function solveTunnelSection(
  geometry: AirfoilGeometry,
  alphaRad: number,
  speedMps: number
): PanelSolution {
  return solvePanelMethod(buildTunnelContour(geometry, alphaRad), 0, speedMps);
}

/**
 * Hess-Smith source-vortex panel method. `points` must be the closed clockwise
 * contour (lower TE -> LE -> upper TE) with the first and last point coincident
 * at the trailing edge. `alphaRad` is the freestream angle relative to the
 * chord line; pass 0 for a contour that is already rotated into tunnel axes.
 */
export function solvePanelMethod(
  points: Vec2[],
  alphaRad: number,
  speedMps: number
): PanelSolution {
  if (points.length < 4) {
    throw new Error('Panel method needs at least three panels.');
  }
  if (!(speedMps > 0)) {
    throw new Error('Panel method needs a positive airspeed.');
  }

  const first = points[0];
  const last = points[points.length - 1];
  if (Math.hypot(first.x - last.x, first.y - last.y) > 1e-6) {
    throw new Error('Panel contour must be closed at the trailing edge.');
  }

  const panelCount = points.length - 1;
  const size = panelCount + 1;
  const matrix: number[][] = Array.from({ length: size }, () =>
    new Array<number>(size).fill(0)
  );
  const rhs = new Array<number>(size).fill(0);

  const midpoints: Vec2[] = [];
  const tangents: Vec2[] = [];
  const normals: Vec2[] = [];
  const panelLengths: number[] = [];
  const geometry: PanelGeometry[] = [];

  for (let i = 0; i < panelCount; i += 1) {
    const start = points[i];
    const end = points[i + 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-8) {
      throw new Error('Panel method received a zero-length panel.');
    }
    const tangent = { x: dx / length, y: dy / length };
    // Clockwise contour: outward normal is the left normal of travel.
    const normal = { x: -tangent.y, y: tangent.x };

    midpoints.push({ x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 });
    tangents.push(tangent);
    normals.push(normal);
    panelLengths.push(length);
    geometry.push({ start, tangent, normal, length });
  }

  const cosAlpha = Math.cos(alphaRad);
  const sinAlpha = Math.sin(alphaRad);

  // Influence coefficients at every collocation point.
  const sourceNormal: number[][] = Array.from({ length: panelCount }, () =>
    new Array<number>(panelCount).fill(0)
  );
  const sourceTangential: number[][] = Array.from({ length: panelCount }, () =>
    new Array<number>(panelCount).fill(0)
  );
  const vortexNormal = new Array<number>(panelCount).fill(0);
  const vortexTangential = new Array<number>(panelCount).fill(0);

  for (let i = 0; i < panelCount; i += 1) {
    const mid = midpoints[i];
    const tangent = tangents[i];
    const normal = normals[i];

    for (let j = 0; j < panelCount; j += 1) {
      const { source, vortex } = unitPanelVelocity(
        mid.x,
        mid.y,
        geometry[j],
        i === j
      );
      sourceNormal[i][j] = source.x * normal.x + source.y * normal.y;
      sourceTangential[i][j] =
        source.x * tangent.x + source.y * tangent.y;
      matrix[i][j] = sourceNormal[i][j];
      vortexNormal[i] += vortex.x * normal.x + vortex.y * normal.y;
      vortexTangential[i] += vortex.x * tangent.x + vortex.y * tangent.y;
    }

    matrix[i][panelCount] = vortexNormal[i];
    rhs[i] = -(cosAlpha * normal.x + sinAlpha * normal.y);
  }

  // Kutta condition: equal-and-opposite tangential speeds at the TE panels.
  const kuttaRow = panelCount;
  for (let j = 0; j < panelCount; j += 1) {
    matrix[kuttaRow][j] =
      sourceTangential[0][j] + sourceTangential[panelCount - 1][j];
  }
  matrix[kuttaRow][panelCount] =
    vortexTangential[0] + vortexTangential[panelCount - 1];
  rhs[kuttaRow] = -(
    cosAlpha * tangents[0].x +
    sinAlpha * tangents[0].y +
    cosAlpha * tangents[panelCount - 1].x +
    sinAlpha * tangents[panelCount - 1].y
  );

  const solution = solveLinearSystem(matrix, rhs);
  if (!solution) {
    throw new Error('Panel system is singular; check the airfoil contour.');
  }

  const sigma = solution.slice(0, panelCount);
  const gamma = solution[panelCount];
  const cp: number[] = [];
  const surface: SurfaceSample[] = [];
  const panelForces: Vec2[] = [];

  for (let i = 0; i < panelCount; i += 1) {
    let vt =
      cosAlpha * tangents[i].x + sinAlpha * tangents[i].y;

    for (let j = 0; j < panelCount; j += 1) {
      vt += sourceTangential[i][j] * sigma[j];
    }
    vt += gamma * vortexTangential[i];

    const cpValue = 1 - vt * vt;
    cp.push(cpValue);
    surface.push({ x: midpoints[i].x, y: midpoints[i].y, cp: cpValue, panelIndex: i });

    panelForces.push({
      x: -cpValue * panelLengths[i] * normals[i].x,
      y: -cpValue * panelLengths[i] * normals[i].y,
    });
  }

  const liftDirection = { x: -sinAlpha, y: cosAlpha };
  const dragDirection = { x: cosAlpha, y: sinAlpha };
  let clPressure = 0;
  let cd = 0;
  let moment = 0;

  for (let i = 0; i < panelCount; i += 1) {
    const force = panelForces[i];
    clPressure += force.x * liftDirection.x + force.y * liftDirection.y;
    cd += force.x * dragDirection.x + force.y * dragDirection.y;
    const mid = midpoints[i];
    moment += mid.x * force.y - mid.y * force.x;
  }

  // Chord is unity in the normalized contour; circulation lift is more robust
  // than pressure integration at practical panel counts.
  const perimeter = panelLengths.reduce((sum, value) => sum + value, 0);
  const cl = 2 * gamma * perimeter;
  const cmQuarterChord = -moment;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.y > maxY) maxY = point.y;
  }

  const velocityAt = (x: number, y: number): Vec2 => {
    let u = cosAlpha;
    let v = sinAlpha;

    // Inlined influence sum: the field sampler calls this tens of thousands of
    // times per solve, so avoid allocating per panel.
    for (let j = 0; j < panelCount; j += 1) {
      const panel = geometry[j];
      const dx = x - panel.start.x;
      const dy = y - panel.start.y;
      const xp = dx * panel.tangent.x + dy * panel.tangent.y;
      const yp = dx * panel.normal.x + dy * panel.normal.y;
      const uu =
        Math.log(
          (xp * xp + yp * yp) /
            ((xp - panel.length) * (xp - panel.length) + yp * yp)
        ) / FOUR_PI;
      const vv =
        (Math.atan2(yp, xp - panel.length) - Math.atan2(yp, xp)) / TWO_PI;
      const sourcePotential = uu * sigma[j] + vv * gamma;
      const vortexPotential = vv * sigma[j] - uu * gamma;
      u += panel.tangent.x * sourcePotential + panel.normal.x * vortexPotential;
      v += panel.tangent.y * sourcePotential + panel.normal.y * vortexPotential;
    }

    return { x: u * speedMps, y: v * speedMps };
  };

  const insideBody = (x: number, y: number): boolean => {
    if (x < minX || x > maxX || y < minY || y > maxY) return false;
    let inside = false;
    for (let i = 0, j = panelCount - 1; i < panelCount; j = i, i += 1) {
      const xi = points[i].x;
      const yi = points[i].y;
      const xj = points[j].x;
      const yj = points[j].y;
      const crosses =
        yi > y !== yj > y &&
        x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
      if (crosses) inside = !inside;
    }
    return inside;
  };

  const centerOfPressureFraction =
    Math.abs(cl) > 1e-4 ? 0.25 - cmQuarterChord / cl : Number.NaN;

  return {
    alphaRad,
    speedMps,
    points,
    midpoints,
    normals,
    tangents,
    panelLengths,
    sigma,
    gamma,
    cp,
    surface,
    cl,
    clPressure,
    cd,
    cmQuarterChord,
    centerOfPressureFraction,
    bounds: { minX, maxX, minY, maxY },
    velocityAt,
    insideBody,
  };
}

