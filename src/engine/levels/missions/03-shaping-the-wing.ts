import { REQUIRED_LIFT_N } from '../aircraft';
import type { MissionDefinition } from '../types';
import { TRACK_BASE_STATE } from './shared';

export const mission03: MissionDefinition = {
  id: 3,
  slug: 'shaping-the-wing',
  title: 'Shaping the Wing',
  eyebrow: 'Mission 03 · Geometry',
  scenario:
    'The trainer needs level-flight lift at zero angle of attack, where the fuselage is least draggy. Camber and thickness are the only shape levers.',
  objective:
    'Choose a NACA section that carries 11.8 kN at 0° and 70 m/s while keeping L/D at least 18.',
  unlockedControls: ['shape'],
  defaults: {
    ...TRACK_BASE_STATE,
    airfoilCode: '0012',
    alphaDeg: 0,
    speedMps: 70,
  },
  presets: [
    {
      id: 'symmetric',
      label: 'Symmetric 0012',
      description: 'No camber: zero lift at zero alpha.',
      state: { airfoilCode: '0012', alphaDeg: 0, speedMps: 70 },
    },
    {
      id: 'moderate-camber',
      label: 'Moderate camber 2412',
      description: 'Some zero-alpha lift, but not enough for the mission.',
      state: { airfoilCode: '2412', alphaDeg: 0, speedMps: 70 },
    },
    {
      id: 'high-camber',
      label: 'High camber 4412',
      description: 'More zero-alpha lift at a small drag cost.',
      state: { airfoilCode: '4412', alphaDeg: 0.2, speedMps: 70 },
    },
  ],
  targets: [
    {
      metric: 'liftN',
      comparator: 'min',
      value: REQUIRED_LIFT_N,
      label: 'Zero-alpha lift',
      unit: 'kN',
    },
    {
      metric: 'liftToDrag',
      comparator: 'min',
      value: 18,
      label: 'Efficient shape',
      unit: 'L/D',
    },
    {
      metric: 'alphaDeg',
      comparator: 'max',
      value: 0.2,
      label: 'Hold alpha at 0°',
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
    title: 'Zero-Alpha Cruise',
    summary:
      'Release at 1,000 m and 70 m/s. A shape with enough zero-alpha lift should hold or gain altitude.',
    durationSec: 5,
    initialOverrides: { altitudeM: 1000, speedMps: 70, gammaRad: 0 },
    controls: { elevatorRad: 0, throttle: 0.7 },
    passRules: [
      {
        metric: 'altitudeGainM',
        comparator: 'min',
        value: -1,
        label: 'Hold altitude within 1 m',
        unit: 'm',
      },
      {
        metric: 'maxAlphaRad',
        comparator: 'max',
        value: 0.26,
        label: 'Stay below stall',
        unit: 'rad',
      },
      {
        metric: 'minAltitudeM',
        comparator: 'min',
        value: 900,
        label: 'Keep a safe altitude',
        unit: 'm',
      },
    ],
  },
  manual: [
    {
      title: 'Camber makes lift at zero alpha',
      body: [
        'Camber tilts the mean line so the section is already working when the chord is level. That is why a cambered wing can carry weight at alpha = 0.',
        'Thickness mostly buys structure and leading-edge radius, but it also adds wetted-area and form drag. The design question is not “more camber is better”; it is “how much lift do I need at the least drag?”',
      ],
      equations: [
        {
          latex: String.raw`C_L=a(\alpha-\alpha_{L0}),\qquad \alpha_{L0}<0\ \text{for positive camber}`,
          caption: 'Camber shifts the lift line so CL is positive at zero alpha.',
          terms: [
            {
              symbol: String.raw`\alpha_{L0}`,
              name: 'Zero-lift angle',
              unit: '°',
              definition: 'Camber moves this angle negative.',
            },
            {
              symbol: String.raw`\alpha`,
              name: 'Angle of attack',
              unit: '°',
              definition: 'Geometric angle between chord and freestream.',
              valueMetric: 'alphaDeg',
              control: 'alpha',
            },
            {
              symbol: String.raw`C_L`,
              name: 'Lift coefficient',
              unit: '—',
              definition: 'Lift normalized by dynamic pressure and area.',
              valueMetric: 'cl',
            },
          ],
        },
      ],
    },
  ],
  quizzes: [
    {
      kind: 'numeric',
      id: 'm3-zero-alpha-lift',
      prompt:
        'At 70 m/s, sea level, 16 m² and CL = 0.30, what lift does the 4412 generate? Give kilonewtons to one decimal.',
      answer: 14.4,
      tolerance: 0.4,
      unit: 'kN',
      hint: 'L = ½ × 1.225 × 70² × 16 × 0.30 ≈ 14,400 N = 14.4 kN.',
    },
    {
      kind: 'choice',
      id: 'm3-camber-trade',
      prompt: 'What does adding camber usually do at a fixed alpha?',
      options: [
        'Raises lift and may raise drag',
        'Reduces lift and removes all drag',
        'Only changes thickness',
      ],
      correctIndex: 0,
      explanation:
        'Camber shifts the lift curve upward; the extra circulation and wetted area usually cost some drag.',
    },
    {
      kind: 'lab',
      id: 'm3-lab-shape',
      prompt: 'Select a shape that makes the zero-alpha lift target at 70 m/s with L/D ≥ 18.',
      targets: [
        {
          metric: 'liftN',
          comparator: 'min',
          value: REQUIRED_LIFT_N,
          label: 'Lift at alpha 0',
          unit: 'kN',
        },
        {
          metric: 'liftToDrag',
          comparator: 'min',
          value: 18,
          label: 'L/D',
        },
      ],
    },
  ],
};
