import { degToRad } from '../../lib/math';
import { REQUIRED_LIFT_N } from '../aircraft';
import type { MissionDefinition } from '../types';
import { TRACK_BASE_STATE } from './shared';

export const mission01: MissionDefinition = {
  id: 1,
  slug: 'why-wings-fly',
  title: 'Why Wings Fly',
  eyebrow: 'Mission 01 · Lift',
  scenario:
    'A 1,200 kg bush-plane trainer must unstick at 32 m/s on a 220 m strip. The wing has 16 m² of area and a fixed NACA 4412 section.',
  objective:
    'Produce at least 11.8 kN of lift before 14° of attack, then prove the same setup in a rotation flight test.',
  unlockedControls: ['alpha', 'speed'],
  defaults: {
    ...TRACK_BASE_STATE,
    airfoilCode: '4412',
    alphaDeg: 4,
    speedMps: 32,
  },
  presets: [
    {
      id: 'smooth-cruise',
      label: 'Smooth cruise',
      description: 'Low angle, high speed: efficient, but not enough lift for rotation.',
      state: { alphaDeg: 4, speedMps: 45 },
    },
    {
      id: 'max-lift',
      label: 'Max lift',
      description: 'Trade drag for lift near the stall margin.',
      state: { alphaDeg: 12.5, speedMps: 32 },
    },
    {
      id: 'too-slow',
      label: 'Too slow',
      description: 'The wing is not flying fast enough to carry the aircraft.',
      state: { alphaDeg: 10, speedMps: 24 },
    },
  ],
  targets: [
    {
      metric: 'liftN',
      comparator: 'min',
      value: REQUIRED_LIFT_N,
      label: 'Lift at rotation',
      unit: 'kN',
    },
    {
      metric: 'alphaDeg',
      comparator: 'max',
      value: 14,
      label: 'Before the 14° brief limit',
      unit: '°',
    },
    {
      metric: 'stalled',
      comparator: 'eq',
      value: false,
      label: 'Wing attached',
    },
  ],
  neutralPointFraction: 0.42,
  prediction: {
    prompt: 'If you double airspeed from 30 m/s to 60 m/s, lift will become:',
    options: ['2× larger', '4× larger', '8× larger'],
    correctIndex: 1,
    reveal:
      'Lift is proportional to V². Doubling speed multiplies dynamic pressure by four, so lift becomes 4× larger.',
  },
  flight: {
    title: 'Rotation Run',
    summary:
      'Hold the current alpha and speed, release the brakes, and see whether the wing can rotate before the stall margin.',
    durationSec: 6,
    initialOverrides: { altitudeM: 10 },
    controls: { elevatorRad: 0, throttle: 0.9 },
    passRules: [
      {
        metric: 'maxAlphaRad',
        comparator: 'max',
        value: degToRad(15),
        label: 'Stay below the stall angle',
        unit: '°',
      },
      {
        metric: 'minAltitudeM',
        comparator: 'min',
        value: 8,
        label: 'Keep the wheels off the ground',
        unit: 'm',
      },
      {
        metric: 'finalSpeedMps',
        comparator: 'min',
        value: 28,
        label: 'Preserve flying speed',
        unit: 'm/s',
      },
    ],
  },
  manual: [
    {
      title: 'Lift is a pressure difference',
      body: [
        'A wing turns air downward. The equal-and-opposite reaction is lift, but the local story is pressure: faster air over the top means lower pressure, while slower air below means higher pressure.',
        'At a fixed shape, lift rises with the square of airspeed. That is why a short runway demands either more speed, more angle, or more wing area.',
      ],
      equations: [
        {
          latex: String.raw`L=\tfrac12\rho V^2 S C_L`,
          caption: 'Lift from dynamic pressure, wing area and lift coefficient.',
          terms: [
            {
              symbol: String.raw`\rho`,
              name: 'Air density',
              unit: 'kg/m³',
              definition: 'Mass of air per cubic metre. Density falls with altitude.',
              valueMetric: 'densityRatio',
            },
            {
              symbol: 'V',
              name: 'True airspeed',
              unit: 'm/s',
              definition: 'Speed through the air, not over the ground.',
              valueMetric: 'speedMps',
              control: 'speed',
            },
            {
              symbol: 'S',
              name: 'Wing area',
              unit: 'm²',
              definition: 'Planform area of both wings. Fixed at 16 m² for this aircraft.',
            },
            {
              symbol: String.raw`C_L`,
              name: 'Lift coefficient',
              unit: '—',
              definition: 'Dimensionless lift produced by the section at this angle.',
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
      id: 'm1-lift-32',
      prompt:
        'At sea level, 32 m/s, 16 m² and CL = 0.90, how much lift does the wing make? Give newtons.',
      answer: 9032,
      tolerance: 40,
      unit: 'N',
      hint: 'Use L = ½ ρ V² S CL with ρ = 1.225 kg/m³. ½ × 1.225 × 32² × 16 × 0.90.',
    },
    {
      kind: 'choice',
      id: 'm1-speed-scaling',
      prompt: 'Airspeed doubles. What happens to lift at the same angle and density?',
      options: ['It doubles', 'It becomes four times larger', 'It stays the same'],
      correctIndex: 1,
      explanation:
        'Lift depends on V², so doubling speed multiplies lift by 2² = 4.',
    },
    {
      kind: 'lab',
      id: 'm1-lab-lift',
      prompt: 'Set the lab to produce the rotation lift without crossing 14° alpha.',
      targets: [
        {
          metric: 'liftN',
          comparator: 'min',
          value: REQUIRED_LIFT_N,
          label: 'Lift at rotation',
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
    },
  ],
};
