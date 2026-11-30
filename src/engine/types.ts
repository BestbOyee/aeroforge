export interface Vec2 {
  x: number;
  y: number;
}

export interface AirfoilSpec {
  /** Normalized 4-digit designation, e.g. "2412". */
  code: string;
  /** Maximum camber as a fraction of chord (first digit / 100). */
  maxCamber: number;
  /** Chordwise position of maximum camber as a fraction of chord. */
  camberPosition: number;
  /** Maximum thickness as a fraction of chord (last two digits / 100). */
  thickness: number;
}

export interface AirfoilGeometry {
  spec: AirfoilSpec;
  /** Upper surface, leading edge to trailing edge. */
  upper: Vec2[];
  /** Lower surface, leading edge to trailing edge. */
  lower: Vec2[];
  /** Mean camber line, leading edge to trailing edge. */
  meanLine: Vec2[];
  /** Leading-edge radius as a fraction of chord (1.1019 t^2). */
  leadingEdgeRadius: number;
}

export interface AtmosphereState {
  altitudeM: number;
  temperatureK: number;
  pressurePa: number;
  densityKgM3: number;
  speedOfSoundMps: number;
  dynamicViscosityPaS: number;
}

export interface WingSpec {
  airfoil: AirfoilSpec;
  spanM: number;
  chordM: number;
  areaM2: number;
  aspectRatio: number;
  oswaldEfficiency: number;
  zeroLiftAngleRad: number;
  liftSlopePerRad: number;
  stallAngleRad: number;
  recoveryAngleRad: number;
  /** Optional plain-flap deflection used by the polar/flight path. */
  flapDeflectionRad?: number;
  /** Hinge position as a fraction of chord; panel geometry uses the same value. */
  flapHingeFraction?: number;
}

export interface PolarPoint {
  alphaRad: number;
  cl: number;
  cd: number;
  cdInduced: number;
  cdParasitic: number;
  liftToDrag: number;
  reynolds: number;
  mach: number;
  stalled: boolean;
}

export interface PolarInputs {
  speedMps: number;
  atmosphere: AtmosphereState;
  stalled?: boolean;
}
