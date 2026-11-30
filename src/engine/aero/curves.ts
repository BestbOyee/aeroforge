import type { AtmosphereState, WingSpec } from '../types';
import { degToRad, radToDeg } from '../lib/math';
import { solvePolar } from './polar';

export interface PolarCurvePoint {
  alphaRad: number;
  alphaDeg: number;
  cl: number;
  cd: number;
  liftToDrag: number;
  stalled: boolean;
}

export interface PolarCurveOptions {
  alphaMinRad?: number;
  alphaMaxRad?: number;
  steps?: number;
}

/**
 * Samples the same empirical polar used by flight. Above the stall angle the
 * post-stall branch is used so the plotted CL peak and collapse are real.
 */
export function sweepPolar(
  wing: WingSpec,
  atmosphere: AtmosphereState,
  speedMps: number,
  options: PolarCurveOptions = {}
): PolarCurvePoint[] {
  const alphaMinRad = options.alphaMinRad ?? degToRad(-8);
  const alphaMaxRad = options.alphaMaxRad ?? degToRad(20);
  const steps = Math.max(2, Math.round(options.steps ?? 57));

  if (!(alphaMaxRad > alphaMinRad)) {
    throw new Error('Polar sweep needs alphaMaxRad greater than alphaMinRad.');
  }

  const points: PolarCurvePoint[] = [];
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    const alphaRad = alphaMinRad + (alphaMaxRad - alphaMinRad) * t;
    const stalled = Math.abs(alphaRad) >= wing.stallAngleRad;
    const polar = solvePolar(wing, alphaRad, {
      speedMps,
      atmosphere,
      stalled,
    });

    points.push({
      alphaRad,
      alphaDeg: radToDeg(alphaRad),
      cl: polar.cl,
      cd: polar.cd,
      liftToDrag: polar.liftToDrag,
      stalled,
    });
  }

  return points;
}
