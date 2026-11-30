import { degToRad } from '../../lib/math';
import { REQUIRED_LIFT_N } from '../aircraft';
import type { MissionDefinition } from '../types';
import { TRACK_BASE_STATE } from './shared';

export const mission05: MissionDefinition = {
  id: 5,
  slug: 'thin-air',
  title: 'Thin Air',
  eyebrow: 'Mission 05 · Density altitude',
  scenario:
    'The same trainer is operating from a high desert strip at 3,000 m. The wing has not changed, but every cubic metre of air now carries less mass.',
  objective:
    'At 3,000 m, recover 11.8 kN of lift without exceeding 14° alpha or the stall. Use speed to make up for thin air.',
  unlockedControls: ['alpha', 'speed', 'altitude'],
  defaults: {
    ...TRACK_BASE_STATE,
    alphaDeg: 4,
    speedMps: 32,
    altitudeM: 3000,
  },
  presets: [
    {
      id: 'sea-level-speed',
      label: 'Sea-level speed',
      description: 'The familiar 32 m/s setting, now at altitude.',
      state: { alphaDeg: 4, speedMps: 32, altitudeM: 3000 },
    },
    {
      id: 'thin-air-cruise',
      label: 'Thin-air cruise',
      description: 'Higher true airspeed restores dynamic pressure.',
      state: { alphaDeg: 9, speedMps: 60, altitudeM: 3000 },
    },
    {
      id: 'thin-air-max',
      label: 'Thin-air max lift',
      description: 'More alpha and more speed near the operating ceiling.',
      state: { alphaDeg: 11, speedMps: 64, altitudeM: 3000 },
    },
  ],
  targets: [
    {
      metric: 'altitudeM',
      comparator: 'min',
      value: 3000,
      label: 'High-altitude strip',
      unit: 'm',
    },
    {
      metric: 'liftN',
      comparator: 'min',
      value: REQUIRED_LIFT_N,
      label: 'Lift in thin air',
      unit: 'kN',
    },
    {
      metric: 'alphaDeg',
      comparator: 'max',
      value: 14,
      label: 'Alpha at or below 14°',
      unit: '°',
    },
    {
      metric: 'stalled',
      comparator: 'eq',
      value: false,
      label: 'Attached flow',
    },
    {
      metric: 'densityRatio',
      comparator: 'max',
      value: 0.9,
      label: 'Thin-air density ratio',
    },
  ],
  neutralPointFraction: 0.42,
  flight: {
    title: 'Density-Altitude Takeoff',
    summary:
      'Start at 3,000 m and 60 m/s. The wing has to make lift with less than three-quarters of sea-level density.',
    durationSec: 6,
    initialOverrides: { altitudeM: 3000, speedMps: 60, gammaRad: 0 },
    controls: { elevatorRad: 0, throttle: 1 },
    passRules: [
      {
        metric: 'altitudeGainM',
        comparator: 'min',
        value: -10,
        label: 'Climb or hold altitude',
        unit: 'm',
      },
      {
        metric: 'maxAlphaRad',
        comparator: 'max',
        value: degToRad(15),
        label: 'Stay below stall',
        unit: '°',
      },
      {
        metric: 'minAltitudeM',
        comparator: 'min',
        value: 2950,
        label: 'Do not sink into the terrain',
        unit: 'm',
      },
    ],
  },
  manual: [
    {
      title: 'Density altitude',
      body: [
        'At altitude the pressure and density fall. Indicated airspeed can look normal while true airspeed is much higher, because the wing needs a greater volume of thin air to produce the same dynamic pressure.',
        'The lift equation is unchanged; ρ is simply smaller. To recover the lost lift you can fly faster, fly at a higher CL, or add wing area. There is no fourth option that ignores density.',
      ],
      equations: [
        {
          latex: String.raw`q=\tfrac12\rho V^2`,
          caption: 'Dynamic pressure is the product of density and speed squared.',
          terms: [
            {
              symbol: String.raw`\rho`,
              name: 'Density',
              unit: 'kg/m³',
              definition: 'Falls with altitude in the standard atmosphere.',
              valueMetric: 'densityRatio',
              control: 'altitude',
            },
            {
              symbol: 'V',
              name: 'True airspeed',
              unit: 'm/s',
              definition: 'Actual speed through the local air mass.',
              valueMetric: 'speedMps',
              control: 'speed',
            },
            {
              symbol: 'q',
              name: 'Dynamic pressure',
              unit: 'Pa',
              definition: 'The pressure available to make aerodynamic force.',
            },
          ],
        },
        {
          latex: String.raw`L=qSC_L`,
          caption: 'With thinner air, q must be restored by speed or CL.',
          terms: [
            {
              symbol: String.raw`C_L`,
              name: 'Lift coefficient',
              unit: '—',
              definition: 'Dimensionless lift at the current angle of attack.',
              valueMetric: 'cl',
              control: 'alpha',
            },
          ],
        },
      ],
    },
  ],
  quizzes: [
    {
      kind: 'numeric',
      id: 'm5-density-ratio',
      prompt: 'At 3,000 m the density is about 0.74 kg/m³. What is the density ratio σ?',
      answer: 0.60,
      tolerance: 0.03,
      unit: 'σ',
      hint: 'σ = ρ / ρ0 = 0.74 / 1.225 ≈ 0.604.',
    },
    {
      kind: 'choice',
      id: 'm5-tas',
      prompt: 'At high density altitude, what must true airspeed do to keep the same dynamic pressure?',
      options: ['Increase', 'Decrease', 'Stay exactly the same'],
      correctIndex: 0,
      explanation:
        'q = ½ρV². When ρ falls, V must rise to hold q constant.',
    },
    {
      kind: 'lab',
      id: 'm5-lab-altitude',
      prompt: 'At 3,000 m, restore 11.8 kN of lift without stalling.',
      targets: [
        {
          metric: 'altitudeM',
          comparator: 'min',
          value: 3000,
          label: 'Altitude',
          unit: 'm',
        },
        {
          metric: 'liftN',
          comparator: 'min',
          value: REQUIRED_LIFT_N,
          label: 'Lift',
          unit: 'kN',
        },
        {
          metric: 'stalled',
          comparator: 'eq',
          value: false,
          label: 'Attached flow',
        },
      ],
    },
  ],
};
