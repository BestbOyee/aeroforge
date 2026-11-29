import { AirfoilGeometry, Vec2 } from '../types';
import { clamp } from '../lib/math';
import { camberLineAt } from './naca';

export interface FlapSettings {
  /** Hinge location as a fraction of chord. */
  hingeFraction?: number;
  /** Positive values deflect the trailing edge downward. */
  deflectionRad: number;
}

/**
 * Returns a copy of the section with everything aft of the hinge rotated about
 * the camber line. The contour stays closed because the upper and lower
 * trailing-edge points receive the same transform.
 */
export function deflectFlap(
  geometry: AirfoilGeometry,
  settings: FlapSettings
): AirfoilGeometry {
  const hingeFraction = clamp(settings.hingeFraction ?? 0.7, 0.4, 0.9);
  const deflection = clamp(settings.deflectionRad, -0.35, 0.6);

  if (Math.abs(deflection) < 1e-9) return geometry;

  const hinge = {
    x: hingeFraction,
    y: camberLineAt(geometry.spec, hingeFraction).y,
  };
  const angle = -deflection;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const rotate = (point: Vec2): Vec2 => {
    if (point.x < hingeFraction - 1e-9) return { x: point.x, y: point.y };
    const dx = point.x - hinge.x;
    const dy = point.y - hinge.y;
    return {
      x: hinge.x + dx * cos - dy * sin,
      y: hinge.y + dx * sin + dy * cos,
    };
  };

  return {
    ...geometry,
    upper: geometry.upper.map(rotate),
    lower: geometry.lower.map(rotate),
    meanLine: geometry.meanLine.map(rotate),
  };
}
