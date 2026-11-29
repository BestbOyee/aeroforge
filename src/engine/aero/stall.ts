import { clamp, degToRad } from '../lib/math';

export const DEFAULT_STALL_ANGLE_RAD = degToRad(15);
export const DEFAULT_RECOVERY_ANGLE_RAD = degToRad(11);
export const DEFAULT_DRAG_AT_NINETY_DEG = 1.9;

export interface StallOptions {
  stallAngleRad?: number;
  recoveryAngleRad?: number;
}

/**
 * Lift after separation. Decays smoothly from CLmax at the stall angle to zero
 * at 90 degrees, symmetric for negative angles of attack.
 */
export function postStallLift(
  alphaRad: number,
  clMax: number,
  stallAngleRad: number = DEFAULT_STALL_ANGLE_RAD
): number {
  const sign = alphaRad < 0 ? -1 : 1;
  const alpha = Math.abs(alphaRad);
  const span = Math.PI / 2 - stallAngleRad;

  if (span <= 0) return 0;

  const progress = clamp((alpha - stallAngleRad) / span, 0, 1);
  return sign * clMax * (1 - progress) * (1 - progress);
}

/** Bluff-body drag rise after separation (flat-plate normal force). */
export function postStallDrag(
  alphaRad: number,
  cdParasitic: number,
  cdAtNinetyDeg: number = DEFAULT_DRAG_AT_NINETY_DEG
): number {
  const s = Math.sin(alphaRad);
  return cdParasitic + cdAtNinetyDeg * s * s;
}

/**
 * Stall state machine. Separation occurs at the stall angle and only reattaches
 * once the angle drops below the recovery angle, which reproduces the
 * hysteresis loop students see when they ease the stick forward.
 */
export class StallTracker {
  private stalled = false;

  get isStalled(): boolean {
    return this.stalled;
  }

  reset(): void {
    this.stalled = false;
  }

  update(alphaRad: number, options: StallOptions = {}): boolean {
    const stallAngle = options.stallAngleRad ?? DEFAULT_STALL_ANGLE_RAD;
    const recoveryAngle = options.recoveryAngleRad ?? DEFAULT_RECOVERY_ANGLE_RAD;
    const alpha = Math.abs(alphaRad);

    if (!this.stalled && alpha >= stallAngle) {
      this.stalled = true;
    } else if (this.stalled && alpha <= recoveryAngle) {
      this.stalled = false;
    }

    return this.stalled;
  }
}
