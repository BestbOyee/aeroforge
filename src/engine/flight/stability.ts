export interface StabilityInputs {
  /** Wing lift slope per radian (finite wing). */
  wingLiftSlopePerRad: number;
  /** Tail lift slope per radian. */
  tailLiftSlopePerRad: number;
  /** Tail planform area divided by wing planform area. */
  tailAreaRatio: number;
  /** Dynamic-pressure / downwash efficiency of the tail, typically 0.85-1.0. */
  tailEfficiency: number;
  /** Aerodynamic centre of the wing as a fraction of chord (typically 0.25). */
  wingAcFraction: number;
  /** Tail aerodynamic centre aft of the wing AC, in wing chords. */
  tailArmChords: number;
  /** Centre of gravity as a fraction of chord from the leading edge. */
  cgFraction: number;
}

export function validateStabilityInputs(inputs: StabilityInputs): void {
  const positive = [
    ['wingLiftSlopePerRad', inputs.wingLiftSlopePerRad],
    ['tailEfficiency', inputs.tailEfficiency],
    ['tailArmChords', inputs.tailArmChords],
  ] as const;

  for (const [name, value] of positive) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`${name} must be positive, received ${value}.`);
    }
  }

  if (!Number.isFinite(inputs.tailLiftSlopePerRad) || inputs.tailLiftSlopePerRad < 0) {
    throw new Error('Tail lift slope cannot be negative.');
  }

  if (!Number.isFinite(inputs.tailAreaRatio) || inputs.tailAreaRatio < 0) {
    throw new Error('Tail area ratio cannot be negative.');
  }

  if (!Number.isFinite(inputs.wingAcFraction) || inputs.wingAcFraction <= 0) {
    throw new Error('Wing aerodynamic centre must be positive.');
  }

  if (inputs.cgFraction < 0 || inputs.cgFraction > 1) {
    throw new Error('CG must lie between the leading and trailing edge.');
  }
}

/**
 * Neutral point of a wing-tail combination, as a fraction of wing chord:
 *
 *   x_np = (a_w x_ac + a_t eta (S_t/S_w) x_t) / (a_w + a_t eta S_t/S_w)
 *
 * where x_t = x_ac + l_t.
 */
export function neutralPointFraction(inputs: StabilityInputs): number {
  validateStabilityInputs(inputs);

  const tailVolume =
    inputs.tailLiftSlopePerRad *
    inputs.tailEfficiency *
    inputs.tailAreaRatio *
    inputs.tailArmChords;

  const numerator =
    inputs.wingLiftSlopePerRad * inputs.wingAcFraction +
    tailVolume * (inputs.wingAcFraction + inputs.tailArmChords);
  const denominator = inputs.wingLiftSlopePerRad + tailVolume;

  return numerator / denominator;
}

/** Positive margin means the CG is ahead of the neutral point (stable). */
export function staticMarginFraction(inputs: StabilityInputs): number {
  return neutralPointFraction(inputs) - inputs.cgFraction;
}

export function isStaticallyStable(inputs: StabilityInputs): boolean {
  return staticMarginFraction(inputs) > 0;
}

/** Angle of attack needed for a target lift coefficient. */
export function trimAlphaForLift(
  clRequired: number,
  wingLiftSlopePerRad: number,
  zeroLiftAngleRad: number
): number {
  if (!(wingLiftSlopePerRad > 0)) {
    throw new Error('Wing lift slope must be positive.');
  }
  return zeroLiftAngleRad + clRequired / wingLiftSlopePerRad;
}
