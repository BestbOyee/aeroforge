import { clamp } from '../lib/math';
import type { WingSpec } from '../types';

/** Same usable flap range as the panel geometry. */
export const FLAP_MIN_RAD = -0.35;
export const FLAP_MAX_RAD = 0.6;

export function clampFlapDeflection(deflectionRad: number): number {
  return clamp(deflectionRad, FLAP_MIN_RAD, FLAP_MAX_RAD);
}

/**
 * Empirical plain-flap lift increment at a fixed incidence. Positive
 * deflection (trailing edge down) increases lift; the derivative is largest
 * around neutral and saturates as the flap approaches normal.
 */
export function flapLiftIncrement(deflectionRad: number): number {
  return 0.9 * Math.sin(clampFlapDeflection(deflectionRad));
}

/**
 * Profile-drag penalty from a deflected flap. Zero at neutral, rising with the
 * square of the normal-force component. This is a teaching model, not a
 * replacement for a high-fidelity flap polar.
 */
export function flapDragIncrement(deflectionRad: number): number {
  const normal = Math.sin(clampFlapDeflection(deflectionRad));
  return 0.45 * normal * normal;
}

/**
 * Zero-lift angle of the flapped section. A plain flap shifts the whole
 * attached-lift line upward, equivalent to moving alpha_L0 negative.
 */
export function flappedZeroLiftAngleRad(wing: WingSpec): number {
  if (!(wing.liftSlopePerRad > 0)) return wing.zeroLiftAngleRad;
  return (
    wing.zeroLiftAngleRad -
    flapLiftIncrement(wing.flapDeflectionRad ?? 0) / wing.liftSlopePerRad
  );
}
