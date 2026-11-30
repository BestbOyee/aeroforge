import { clamp } from '../lib/math';

export interface GustOptions {
  /** Peak vertical gust speed in m/s. */
  amplitudeMps: number;
  /** Oscillation frequency in Hz. Zero means a steady gust. */
  frequencyHz: number;
  /** Phase in radians. */
  phaseRad?: number;
}

export function validateGust(gust: GustOptions): void {
  if (!Number.isFinite(gust.amplitudeMps) || gust.amplitudeMps < 0) {
    throw new Error('Gust amplitude must be a finite non-negative number.');
  }
  if (!Number.isFinite(gust.frequencyHz) || gust.frequencyHz < 0) {
    throw new Error('Gust frequency must be a finite non-negative number.');
  }
  if (gust.phaseRad !== undefined && !Number.isFinite(gust.phaseRad)) {
    throw new Error('Gust phase must be finite.');
  }
}

/**
 * Deterministic vertical gust. Positive values are updrafts and increase the
 * effective angle of attack; no wall clock or random source is involved.
 */
export function verticalGustMps(timeSec: number, gust: GustOptions): number {
  if (!Number.isFinite(timeSec)) {
    throw new Error('Gust time must be finite.');
  }
  validateGust(gust);
  if (gust.amplitudeMps === 0) return 0;
  const phase = gust.phaseRad ?? 0;
  return (
    gust.amplitudeMps *
    Math.sin(2 * Math.PI * gust.frequencyHz * timeSec + phase)
  );
}

/** Vertical gust expressed as an angle-of-attack perturbation. */
export function gustAlphaRad(
  timeSec: number,
  gust: GustOptions | undefined,
  speedMps: number
): number {
  if (!gust) return 0;
  const speed = Math.max(1, speedMps);
  return clamp(verticalGustMps(timeSec, gust) / speed, -0.35, 0.35);
}
