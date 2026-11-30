import { AirfoilSpec, PolarInputs, PolarPoint, WingSpec } from '../types';
import { camberLineAt } from './naca';
import {
  flapDragIncrement,
  flappedZeroLiftAngleRad,
} from './flapEffects';
import {
  DEFAULT_RECOVERY_ANGLE_RAD,
  DEFAULT_STALL_ANGLE_RAD,
  postStallDrag,
  postStallLift,
} from './stall';
import { clamp } from '../lib/math';

export const LIFT_SLOPE_2D_PER_RAD = 2 * Math.PI;
const LAMINAR_TRANSITION_RE = 5e5;

export interface WingOptions {
  stallAngleRad?: number;
  recoveryAngleRad?: number;
  oswaldEfficiency?: number;
  flapDeflectionRad?: number;
  flapHingeFraction?: number;
}

/**
 * Raymer's Oswald efficiency estimate for a clean wing, clamped to a
 * physically plausible band.
 */
export function estimateOswaldEfficiency(aspectRatio: number): number {
  if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) {
    throw new Error(`Aspect ratio must be positive, received ${aspectRatio}.`);
  }
  const estimate = 1.78 * (1 - 0.045 * Math.pow(aspectRatio, 0.68)) - 0.64;
  return clamp(estimate, 0.6, 0.95);
}

/** Finite-wing lift slope per radian from lifting-line theory. */
export function finiteWingLiftSlope(
  aspectRatio: number,
  oswaldEfficiency: number
): number {
  if (aspectRatio <= 0) throw new Error('Aspect ratio must be positive.');
  return (
    LIFT_SLOPE_2D_PER_RAD /
    (1 + LIFT_SLOPE_2D_PER_RAD / (Math.PI * oswaldEfficiency * aspectRatio))
  );
}

/**
 * Thin-airfoil zero-lift angle from the camber-line slope:
 *
 *   CL = 2*pi*(alpha - alpha_L0),
 *   alpha_L0 = (1/pi) * integral (dy_c/dx)(1 - cos theta) dtheta.
 *
 * For NACA 2412 this lands near -2.1 degrees, matching published data.
 */
export function zeroLiftAngle(spec: AirfoilSpec, samples = 360): number {
  if (spec.maxCamber === 0) return 0;

  const dTheta = Math.PI / samples;
  let integral = 0;

  for (let i = 0; i < samples; i += 1) {
    const theta = (i + 0.5) * dTheta;
    const x = 0.5 * (1 - Math.cos(theta));
    const { slope } = camberLineAt(spec, x);
    integral += slope * (1 - Math.cos(theta)) * dTheta;
  }

  return integral / Math.PI;
}

export function createWing(
  airfoil: AirfoilSpec,
  spanM: number,
  chordM: number,
  options: WingOptions = {}
): WingSpec {
  if (!(spanM > 0) || !(chordM > 0)) {
    throw new Error('Wing span and chord must be positive.');
  }

  const areaM2 = spanM * chordM;
  const aspectRatio = (spanM * spanM) / areaM2;
  const oswaldEfficiency =
    options.oswaldEfficiency ?? estimateOswaldEfficiency(aspectRatio);
  const stallAngleRad = options.stallAngleRad ?? DEFAULT_STALL_ANGLE_RAD;
  const recoveryAngleRad =
    options.recoveryAngleRad ?? DEFAULT_RECOVERY_ANGLE_RAD;
  const zeroLiftAngleRad = zeroLiftAngle(airfoil);
  const liftSlopePerRad = finiteWingLiftSlope(aspectRatio, oswaldEfficiency);

  return {
    airfoil,
    spanM,
    chordM,
    areaM2,
    aspectRatio,
    oswaldEfficiency,
    zeroLiftAngleRad,
    liftSlopePerRad,
    stallAngleRad,
    recoveryAngleRad,
    flapDeflectionRad: options.flapDeflectionRad ?? 0,
    flapHingeFraction: options.flapHingeFraction ?? 0.7,
  };
}

/** Blasius laminar / turbulent flat-plate skin friction (no roughness). */
export function skinFrictionCoefficient(reynolds: number): number {
  if (!Number.isFinite(reynolds) || reynolds <= 0) {
    throw new Error(`Reynolds number must be positive, received ${reynolds}.`);
  }
  if (reynolds < LAMINAR_TRANSITION_RE) {
    return 1.328 / Math.sqrt(reynolds);
  }
  return 0.074 / Math.pow(reynolds, 0.2);
}

/** Hoerner form factor for a streamlined section. */
export function formFactor(thicknessRatio: number): number {
  return 1 + 2 * thicknessRatio + 60 * Math.pow(thicknessRatio, 4);
}

/**
 * Parasitic drag from wetted-area skin friction. Assumes both airfoil surfaces
 * are wetted (ratio 2.0) and ignores interference drag.
 */
export function parasiticDragCoefficient(
  thicknessRatio: number,
  reynolds: number
): number {
  const cf = skinFrictionCoefficient(reynolds);
  return 2 * cf * formFactor(thicknessRatio);
}

export function inducedDragCoefficient(
  cl: number,
  aspectRatio: number,
  oswaldEfficiency: number
): number {
  return (cl * cl) / (Math.PI * oswaldEfficiency * aspectRatio);
}

/** Prandtl-Glauert lift amplification below the transonic drag rise. */
export function prandtlGlauertFactor(mach: number): number {
  if (mach <= 0) return 1;
  if (mach >= 0.7) return 1;
  return 1 / Math.sqrt(1 - mach * mach);
}

export function clMaxForWing(wing: WingSpec): number {
  return (
    wing.liftSlopePerRad *
    (wing.stallAngleRad - flappedZeroLiftAngleRad(wing))
  );
}

export function solvePolar(
  wing: WingSpec,
  alphaRad: number,
  inputs: PolarInputs
): PolarPoint {
  const { speedMps, atmosphere } = inputs;
  if (!(speedMps > 0)) {
    throw new Error('Airspeed must be positive to evaluate a polar.');
  }

  const reynolds =
    (atmosphere.densityKgM3 * speedMps * wing.chordM) /
    atmosphere.dynamicViscosityPaS;
  const mach = speedMps / atmosphere.speedOfSoundMps;
  const cdParasitic = parasiticDragCoefficient(
    wing.airfoil.thickness,
    reynolds
  );
  const flapDrag = flapDragIncrement(wing.flapDeflectionRad ?? 0);

  let cl: number;
  let cdInduced: number;

  if (inputs.stalled) {
    cl = postStallLift(alphaRad, clMaxForWing(wing), wing.stallAngleRad);
    cdInduced = 0;
  } else {
    const attachedCl =
      wing.liftSlopePerRad *
      (alphaRad - flappedZeroLiftAngleRad(wing)) *
      prandtlGlauertFactor(mach);
    cl = attachedCl;
    cdInduced = inducedDragCoefficient(
      cl,
      wing.aspectRatio,
      wing.oswaldEfficiency
    );
  }

  const cd = inputs.stalled
    ? postStallDrag(alphaRad, cdParasitic + flapDrag)
    : cdParasitic + flapDrag + cdInduced;

  return {
    alphaRad,
    cl,
    cd,
    cdInduced,
    cdParasitic,
    liftToDrag: cd > 0 ? cl / cd : 0,
    reynolds,
    mach,
    stalled: inputs.stalled ?? false,
  };
}

