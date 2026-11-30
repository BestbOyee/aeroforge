import { degToRad } from '../../lib/math';
import { REQUIRED_LIFT_N } from '../aircraft';
import type { MissionDefinition } from '../types';
import { TRACK_BASE_STATE } from './shared';

export const mission04: MissionDefinition = {
  id: 4,
  slug: 'high-lift-on-approach',
  title: 'High Lift on Approach',
  eyebrow: 'Mission 04 · Flaps',
  scenario:
    'The trainer is number two on final. It must fly slowly enough to land on the short strip, but the clean wing cannot make the lift without an unreasonable angle.',
  objective:
    'Deploy at least 20° of flap and reach CL ≥ 1.25 at 30 m/s, while keeping alpha at or below 12° and producing 11 kN of lift.',
  unlockedControls: ['alpha', 'speed', 'flap'],
  defaults: {
    ...TRACK_BASE_STATE,
    alphaDeg: 8,
    speedMps: 30,
    flapDeg: 0,
  },
  presets: [
    {
      id: 'clean-approach',
      label: 'Clean wing',
      description: 'Low drag, but not enough lift for the short field.',
      state: { alphaDeg: 10, speedMps: 30, flapDeg: 0 },
    },
    {
      id: 'partial-flap',
      label: 'Partial flap',
      description: 'A moderate setting: more lift, more drag.',
      state: { alphaDeg: 9, speedMps: 30, flapDeg: 20 },
    },
    {
      id: 'landing-flap',
      label: 'Landing flap',
      description: 'The slow-speed configuration that satisfies the approach brief.',
      state: { alphaDeg: 10, speedMps: 30, flapDeg: 28 },
    },
  ],
  targets: [
    {
      metric: 'cl',
      comparator: 'min',
      value: 1.25,
      label: 'Approach lift coefficient',
    },
    {
      metric: 'flapDeg',
      comparator: 'min',
      value: 20,
      label: 'At least 20° flap',
      unit: '°',
    },
    {
      metric: 'alphaDeg',
      comparator: 'max',
      value: 12,
      label: 'Alpha at or below 12°',
      unit: '°',
    },
    {
      metric: 'liftN',
      comparator: 'min',
      value: 11000,
      label: 'Approach lift',
      unit: 'kN',
    },
    {
      metric: 'stalled',
      comparator: 'eq',
      value: false,
      label: 'Attached flow',
    },
  ],
  neutralPointFraction: 0.42,
  flight: {
    title: 'Short-Field Approach',
    summary:
      'Start at 20 m and 30 m/s. The gear is down and the throttle is fixed; the flap setting decides whether the aircraft settles or sinks.',
    durationSec: 4,
    initialOverrides: { altitudeM: 20, speedMps: 30, gammaRad: 0 },
    controls: { elevatorRad: 0, throttle: 0.8 },
    passRules: [
      {
        metric: 'minAltitudeM',
        comparator: 'min',
        value: 5,
        label: 'Stay above the runway',
        unit: 'm',
      },
      {
        metric: 'finalAlphaRad',
        comparator: 'max',
        value: degToRad(14),
        label: 'Do not over-rotate',
        unit: '°',
      },
      {
        metric: 'finalSpeedMps',
        comparator: 'min',
        value: 24,
        label: 'Preserve approach speed',
        unit: 'm/s',
      },
    ],
  },
  manual: [
    {
      title: 'Flaps change the lift curve',
      body: [
        'A trailing-edge flap increases circulation, shifting the lift curve upward. It also adds drag and usually reduces the stall angle, so the extra lift is not free.',
        'On approach, flaps let you fly slower at the same lift. The pilot pays for that with a steeper glide and more power required.',
      ],
      equations: [
        {
          latex: String.raw`\Delta C_L \approx 0.9\sin\delta_f`,
          caption: 'First-order flap lift increment used by this model.',
          terms: [
            {
              symbol: String.raw`\delta_f`,
              name: 'Flap deflection',
              unit: '°',
              definition: 'Trailing-edge flap angle.',
              valueMetric: 'flapDeg',
              control: 'flap',
            },
            {
              symbol: String.raw`\Delta C_L`,
              name: 'Lift increment',
              unit: '—',
              definition: 'Additional lift coefficient from the flap.',
              valueMetric: 'cl',
            },
          ],
        },
        {
          latex: String.raw`L=\tfrac12\rho V^2SC_L`,
          caption: 'Lower speed can be traded for higher CL.',
          terms: [
            {
              symbol: 'V',
              name: 'Approach speed',
              unit: 'm/s',
              definition: 'Speed through the air on final approach.',
              valueMetric: 'speedMps',
              control: 'speed',
            },
          ],
        },
      ],
    },
  ],
  quizzes: [
    {
      kind: 'numeric',
      id: 'm4-flap-delta',
      prompt: 'Using ΔCL ≈ 0.9 sin δf, what lift increment does a 20° flap add?',
      answer: 0.31,
      tolerance: 0.02,
      unit: 'CL',
      hint: 'sin 20° ≈ 0.342; 0.9 × 0.342 ≈ 0.308.',
    },
    {
      kind: 'choice',
      id: 'm4-flap-cost',
      prompt: 'What is the main cost of a large flap deflection?',
      options: ['Less lift', 'More induced and parasite drag', 'A higher stall angle'],
      correctIndex: 1,
      explanation:
        'Flaps add lift but also add drag and usually lower the stall angle.',
    },
    {
      kind: 'lab',
      id: 'm4-lab-flap',
      prompt: 'Set a landing configuration that makes CL ≥ 1.25 and 11 kN of lift at 30 m/s.',
      targets: [
        {
          metric: 'cl',
          comparator: 'min',
          value: 1.25,
          label: 'CL',
        },
        {
          metric: 'flapDeg',
          comparator: 'min',
          value: 20,
          label: 'Flap',
          unit: '°',
        },
        {
          metric: 'liftN',
          comparator: 'min',
          value: 11000,
          label: 'Lift',
          unit: 'kN',
        },
      ],
    },
  ],
};
