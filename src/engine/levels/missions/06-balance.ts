import { degToRad } from '../../lib/math';
import { REQUIRED_LIFT_N } from '../aircraft';
import type { MissionDefinition } from '../types';
import { TRACK_BASE_STATE } from './shared';

export const mission06: MissionDefinition = {
  id: 6,
  slug: 'balance-point',
  title: 'Balance Point',
  eyebrow: 'Mission 06 · Stability',
  scenario:
    'The cargo pod is loaded aft of the wing. The aircraft still makes lift, but the centre of gravity has moved close to the neutral point.',
  objective:
    'Set a CG that provides at least +5% static margin and 11 kN of lift, then survive a gusty flight test without pitch divergence.',
  unlockedControls: ['alpha', 'speed', 'cg'],
  defaults: {
    ...TRACK_BASE_STATE,
    alphaDeg: 8,
    speedMps: 40,
    cgFraction: 0.44,
  },
  presets: [
    {
      id: 'aft-cargo',
      label: 'Aft cargo',
      description: 'CG far behind the neutral point: the aircraft is pitch-unstable.',
      state: { alphaDeg: 8, speedMps: 40, cgFraction: 0.5 },
    },
    {
      id: 'neutral',
      label: 'Neutral point',
      description: 'CG at the NP: static margin is zero.',
      state: { alphaDeg: 8, speedMps: 40, cgFraction: 0.42 },
    },
    {
      id: 'stable-cg',
      label: 'Stable CG',
      description: 'Forward CG restores a positive static margin.',
      state: { alphaDeg: 8, speedMps: 40, cgFraction: 0.32 },
    },
  ],
  targets: [
    {
      metric: 'staticMarginPct',
      comparator: 'min',
      value: 5,
      label: 'Static margin ≥ 5% c',
      unit: '% c',
    },
    {
      metric: 'liftN',
      comparator: 'min',
      value: 11000,
      label: 'Lift target',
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
  ],
  neutralPointFraction: 0.42,
  flight: {
    title: 'Gust Response',
    summary:
      'A deterministic 6 m/s gust hits at 900 m while the aircraft is released 8° above trim. Stability is the difference between a damped response and a pitch divergence.',
    durationSec: 12,
    initialOverrides: {
      altitudeM: 900,
      speedMps: 40,
      gammaRad: 0,
      thetaRad: degToRad(16),
    },
    controls: { elevatorRad: 0, throttle: 0.9 },
    gust: { amplitudeMps: 6, frequencyHz: 0.7, phaseRad: 0.2 },
    passRules: [
      {
        metric: 'maxPitchRad',
        comparator: 'max',
        value: degToRad(30),
        label: 'Keep pitch excursions under 30°',
        unit: '°',
      },
      {
        metric: 'maxPitchRateRadps',
        comparator: 'max',
        value: 0.9,
        label: 'Keep pitch rate bounded',
        unit: 'rad/s',
      },
      {
        metric: 'minAltitudeM',
        comparator: 'min',
        value: 700,
        label: 'Keep at least 700 m',
        unit: 'm',
      },
    ],
  },
  manual: [
    {
      title: 'Static margin is a distance',
      body: [
        'The neutral point is the aerodynamic centre of the whole aircraft: the CG location where a small alpha change produces no pitching moment. Static margin is how far the CG sits ahead of that point, as a fraction of mean chord.',
        'Positive static margin means a disturbance in alpha creates a restoring moment. Negative static margin means the disturbance grows. Elevator trim can hold an unstable aircraft for a while, but it cannot make it stable.',
      ],
      equations: [
        {
          latex: String.raw`\mathrm{SM}=\frac{x_{\mathrm{NP}}-x_{\mathrm{CG}}}{\bar c}`,
          caption: 'Static margin as a fraction of mean aerodynamic chord.',
          terms: [
            {
              symbol: String.raw`x_{\mathrm{NP}}`,
              name: 'Neutral point',
              unit: '% c',
              definition: 'Aerodynamic centre of the complete aircraft.',
              valueMetric: 'neutralPointFraction',
            },
            {
              symbol: String.raw`x_{\mathrm{CG}}`,
              name: 'Centre of gravity',
              unit: '% c',
              definition: 'Mass centre measured from the leading edge.',
              valueMetric: 'cgFraction',
              control: 'cg',
            },
            {
              symbol: String.raw`\mathrm{SM}`,
              name: 'Static margin',
              unit: '% c',
              definition: 'Positive means pitch-stable.',
              valueMetric: 'staticMarginPct',
            },
          ],
        },
      ],
    },
  ],
  quizzes: [
    {
      kind: 'numeric',
      id: 'm6-static-margin',
      prompt: 'CG is at 38% chord and the neutral point is at 42%. What is the static margin in % chord?',
      answer: 4,
      tolerance: 0.3,
      unit: '% c',
      hint: 'SM = (42 − 38) / 100 × 100 = +4% c.',
    },
    {
      kind: 'choice',
      id: 'm6-unstable',
      prompt: 'What does a CG behind the neutral point do to pitch stability?',
      options: [
        'Makes it more stable',
        'Makes it neutral or unstable',
        'Changes only roll stability',
      ],
      correctIndex: 1,
      explanation:
        'With the CG behind the NP, an alpha increase produces a nose-up moment that increases alpha further.',
    },
    {
      kind: 'lab',
      id: 'm6-lab-cg',
      prompt: 'Shift the CG until the static margin is at least +5% c with 11 kN of lift.',
      targets: [
        {
          metric: 'staticMarginPct',
          comparator: 'min',
          value: 5,
          label: 'Static margin',
          unit: '% c',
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
