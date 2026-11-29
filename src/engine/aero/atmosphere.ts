import { AtmosphereState } from '../types';

export const G0 = 9.80665;
export const R_AIR = 287.05287;
export const GAMMA_AIR = 1.4;

const T0 = 288.15;
const P0 = 101325;
const RHO0 = 1.225;
const LAPSE_TROPOSPHERE = 0.0065;
const H_TROPOPAUSE = 11000;
const T_TROPOPAUSE = 216.65;
const H_STRATOSPHERE_TOP = 20000;
const H_MODEL_TOP = 32000;
const LAPSE_STRATOSPHERE = 0.001;

const P_TROPOPAUSE =
  P0 * Math.pow(T_TROPOPAUSE / T0, G0 / (LAPSE_TROPOSPHERE * R_AIR));

const T_20KM = T_TROPOPAUSE;
const P_20KM =
  P_TROPOPAUSE *
  Math.exp((-G0 * (H_STRATOSPHERE_TOP - H_TROPOPAUSE)) / (R_AIR * T_TROPOPAUSE));

const SUTHERLAND_MU0 = 1.7894e-5;
const SUTHERLAND_S = 110.4;

export function isaAtmosphere(altitudeM: number): AtmosphereState {
  if (!Number.isFinite(altitudeM) || altitudeM < 0 || altitudeM > H_MODEL_TOP) {
    throw new Error(
      `ISA model supports altitudes from 0 to ${H_MODEL_TOP} m, received ${altitudeM}.`
    );
  }

  let temperatureK: number;
  let pressurePa: number;

  if (altitudeM <= H_TROPOPAUSE) {
    temperatureK = T0 - LAPSE_TROPOSPHERE * altitudeM;
    pressurePa =
      P0 * Math.pow(temperatureK / T0, G0 / (LAPSE_TROPOSPHERE * R_AIR));
  } else if (altitudeM <= H_STRATOSPHERE_TOP) {
    temperatureK = T_TROPOPAUSE;
    pressurePa =
      P_TROPOPAUSE *
      Math.exp((-G0 * (altitudeM - H_TROPOPAUSE)) / (R_AIR * T_TROPOPAUSE));
  } else {
    temperatureK =
      T_20KM + LAPSE_STRATOSPHERE * (altitudeM - H_STRATOSPHERE_TOP);
    pressurePa =
      P_20KM *
      Math.pow(
        temperatureK / T_20KM,
        -G0 / (LAPSE_STRATOSPHERE * R_AIR)
      );
  }

  const densityKgM3 = pressurePa / (R_AIR * temperatureK);
  const speedOfSoundMps = Math.sqrt(GAMMA_AIR * R_AIR * temperatureK);
  const dynamicViscosityPaS =
    SUTHERLAND_MU0 *
    Math.pow(temperatureK / T0, 1.5) *
    ((T0 + SUTHERLAND_S) / (temperatureK + SUTHERLAND_S));

  return {
    altitudeM,
    temperatureK,
    pressurePa,
    densityKgM3,
    speedOfSoundMps,
    dynamicViscosityPaS,
  };
}

/** Sea-level reference density, used for density-ratio scaling. */
export const SEA_LEVEL_DENSITY = RHO0;
