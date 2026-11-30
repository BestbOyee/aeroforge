import { degToRad } from '../../lib/math';
import { REQUIRED_LIFT_N } from '../aircraft';
import type { MissionDefinition, ReadinessTarget } from '../types';
import { TRACK_BASE_STATE } from './shared';

const ROTATION_TARGETS: ReadinessTarget[] = [
  {
    metric: 'liftN',
    comparator: 'min',
    value: REQUIRED_LIFT_N,
    label: 'Enough lift to take off',
    unit: 'kN',
  },
  {
    metric: 'alphaDeg',
    comparator: 'max',
    value: 14,
    label: 'Wing tilt at or below 14°',
    unit: '°',
  },
  {
    metric: 'stalled',
    comparator: 'eq',
    value: false,
    label: 'Smooth airflow (not stalled)',
  },
];

export const mission01: MissionDefinition = {
  id: 1,
  slug: 'why-wings-fly',
  title: 'Why Wings Fly',
  eyebrow: 'Mission 01 · Lift',
  scenario:
    'A small 1,200 kg training plane needs to take off from a short 220 m runway. Its wing has 16 m² of area and a curved shape. Can it make enough lift before it runs out of runway?',
  objective:
    "Make at least 11.8 kN of lift — about the plane's weight — while keeping Wing Tilt at or below 14°.",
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
      description:
        'Wing almost level, high speed: efficient, but not enough lift to take off.',
      state: { alphaDeg: 4, speedMps: 45 },
    },
    {
      id: 'max-lift',
      label: 'Max lift',
      description:
        'More tilt near the stall point: extra lift, extra drag.',
      state: { alphaDeg: 12.5, speedMps: 32 },
    },
    {
      id: 'too-slow',
      label: 'Too slow',
      description: 'Not enough speed for the wing to carry the plane.',
      state: { alphaDeg: 10, speedMps: 24 },
    },
  ],
  targets: ROTATION_TARGETS,
  neutralPointFraction: 0.42,
  prediction: {
    prompt:
      'Before you test it: if the air moves twice as fast, what happens to lift?',
    options: ['It doubles', 'It becomes 4× larger', 'It becomes 8× larger'],
    correctIndex: 1,
    reveal:
      'Lift grows with speed squared. Double the speed and you get 2 × 2 = 4 times as much lift.',
  },
  flight: {
    title: 'Takeoff Run',
    summary:
      'Hold this wing setting and release the brakes. See whether the wing can lift the plane before it stalls.',
    durationSec: 6,
    initialOverrides: { altitudeM: 10 },
    controls: { elevatorRad: 0, throttle: 0.9 },
    passRules: [
      {
        metric: 'maxAlphaRad',
        comparator: 'max',
        value: degToRad(15),
        label: 'Keep the wing below its stall point',
        unit: '°',
      },
      {
        metric: 'minAltitudeM',
        comparator: 'min',
        value: 8,
        label: 'Stay above the runway',
        unit: 'm',
      },
      {
        metric: 'finalSpeedMps',
        comparator: 'min',
        value: 28,
        label: 'Keep enough speed to fly',
        unit: 'm/s',
      },
    ],
  },
  manual: [
    {
      title: 'Lift comes from a pressure difference',
      body: [
        'A wing pushes air down. The air pushes back up — that push is lift. The push comes from pressure: air moving faster over the top of the wing has lower pressure, while slower air underneath has higher pressure.',
        'If you double the speed, lift becomes four times larger. That is why a short runway needs more speed, more wing tilt, or a bigger wing.',
      ],
      equations: [
        {
          latex: String.raw`L=\tfrac12\rho V^2 S C_L`,
          caption:
            'Lift depends on air thickness, speed squared, wing area and the lift coefficient.',
          terms: [
            {
              symbol: String.raw`\rho`,
              name: 'Air density',
              unit: 'kg/m³',
              definition:
                'How much air is packed into each cubic metre. It drops as you climb.',
              valueMetric: 'densityRatio',
            },
            {
              symbol: 'V',
              name: 'Airspeed',
              unit: 'm/s',
              definition: 'How fast the air moves past the wing.',
              valueMetric: 'speedMps',
              control: 'speed',
            },
            {
              symbol: 'S',
              name: 'Wing area',
              unit: 'm²',
              definition:
                'The area of both wings seen from above. This plane has 16 m².',
            },
            {
              symbol: String.raw`C_L`,
              name: 'Lift coefficient',
              unit: '—',
              definition:
                'A number that says how strongly this wing shape makes lift at the current tilt.',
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
        'Use the lift equation with air density 1.225 kg/m³, airspeed 32 m/s, wing area 16 m² and lift coefficient 0.90. How much lift does the wing make? Give newtons.',
      answer: 9032,
      tolerance: 40,
      unit: 'N',
      hint: 'Use L = ½ × density × speed² × wing area × lift coefficient, with density 1.225 kg/m³.',
      hints: [
        'First find the dynamic pressure: q = ½ × density × speed².',
        'At sea level and 32 m/s, q is about 627 Pa.',
        'Multiply q by wing area (16 m²) and lift coefficient (0.90).',
      ],
      solution:
        'L = 0.5 × 1.225 × 32² × 16 × 0.90 ≈ 9,032 N. The wing is making about 9.0 kN, below the 11.8 kN takeoff target.',
    },
    {
      kind: 'choice',
      id: 'm1-speed-scaling',
      prompt:
        'If the air moves twice as fast, what happens to lift at the same tilt and air thickness?',
      options: ['It doubles', 'It becomes four times larger', 'It stays the same'],
      correctIndex: 1,
      explanation:
        'Lift grows with speed squared, so doubling speed multiplies lift by 2 × 2 = 4.',
      hints: [
        'Look at where airspeed appears in the lift equation.',
        'Airspeed is squared, so multiply the change in speed by itself.',
      ],
      solution:
        'Double the speed and lift becomes 2 × 2 = 4 times larger.',
    },
    {
      kind: 'lab',
      id: 'm1-lab-lift',
      prompt:
        'Set Wing Tilt and Airspeed until lift reaches 11.8 kN without going past 14° of tilt.',
      targets: ROTATION_TARGETS,
      hints: [
        'The plane needs 11.8 kN of lift, about its own weight. At 32 m/s and low tilt, the wing is not there yet.',
        'Try more Wing Tilt, more Airspeed, or both.',
        'The Max lift preset sits at 12.5° and 32 m/s, just inside the 14° limit.',
      ],
      solution:
        'Set Wing Tilt near 12.5° at 32 m/s, or add airspeed until lift clears 11.8 kN while the wing stays at or below 14°.',
    },
  ],
  tutor: [
    {
      id: 'm1-try-tilt',
      kind: 'try',
      title: 'Tilt the wing',
      body: 'Drag Wing Tilt up to 8° and watch the blue low-pressure patch grow on top of the wing.',
      controls: ['alpha'],
      demo: { alphaDeg: 8 },
      completeWhen: { metric: 'alphaDeg', comparator: 'min', value: 7.5 },
      successText:
        'You just changed the pressure around the wing. More tilt turns the air downward harder, so the wing pushes up harder.',
      callouts: [
        {
          id: 'm1-tilt-suction',
          when: { metric: 'alphaDeg', comparator: 'min', value: 7.5 },
          tone: 'signal',
          text: 'The dark blue patch is low pressure. It is pulling the wing upward.',
        },
      ],
    },
    {
      id: 'm1-predict-speed',
      kind: 'predict',
      title: 'Predict before you test',
      body:
        'Make a quick guess before you touch the controls. Then watch what the air does.',
    },
    {
      id: 'm1-observe-lift',
      kind: 'observe',
      title: 'Watch lift beat weight',
      body:
        "Keep raising Wing Tilt until Wing lift passes the plane's 11.8 kN weight. Stop before the airflow breaks away.",
      controls: ['alpha'],
      completeWhen: {
        all: [
          { metric: 'liftN', comparator: 'min', value: REQUIRED_LIFT_N },
          { metric: 'stalled', comparator: 'eq', value: false },
        ],
      },
      callouts: [
        {
          id: 'm1-lift-beats-weight',
          when: { metric: 'liftN', comparator: 'min', value: REQUIRED_LIFT_N },
          tone: 'signal',
          text: "Lift just beat gravity! The low-pressure air on top is now pulling up harder than the plane's weight is pulling down.",
        },
        {
          id: 'm1-near-stall',
          when: { metric: 'stallMarginDeg', comparator: 'max', value: 2 },
          tone: 'amber',
          text: 'You are close to the stall point. Watch how lift stops growing even as you tilt more.',
        },
        {
          id: 'm1-stalled',
          when: { metric: 'stalled', comparator: 'eq', value: true },
          tone: 'alert',
          text: 'Whoa — stall! The smooth airflow has broken away from the wing. Lower Wing Tilt to get it back.',
        },
      ],
    },
    {
      id: 'm1-equation-lift',
      kind: 'equation',
      title: 'Meet the lift equation',
      body:
        'Now that you have seen lift change, here is the equation that connects air thickness, speed, wing area and wing shape.',
      controls: ['alpha', 'speed'],
      manualSectionIndex: 0,
      manualEquationIndex: 0,
    },
    {
      id: 'm1-goal-rotation',
      kind: 'goal',
      title: 'Reach takeoff lift',
      body:
        "Set Wing Tilt and Airspeed so the wing makes at least 11.8 kN of lift — about the plane's weight — without going past 14° of tilt.",
      controls: ['alpha', 'speed'],
      demo: { alphaDeg: 12.5, speedMps: 32 },
      targets: ROTATION_TARGETS,
      successText:
        'That is enough lift to take off, and the air is still flowing smoothly over the wing.',
      callouts: [
        {
          id: 'm1-goal-met',
          when: {
            all: [
              { metric: 'liftN', comparator: 'min', value: REQUIRED_LIFT_N },
              { metric: 'alphaDeg', comparator: 'max', value: 14 },
              { metric: 'stalled', comparator: 'eq', value: false },
            ],
          },
          tone: 'signal',
          text: 'All three checks are green: there is enough lift, the wing is below 14°, and the airflow is still smooth.',
        },
      ],
    },
    {
      id: 'm1-recap',
      kind: 'recap',
      title: 'What you just learned',
      body:
        'You can now explain why a wing lifts, and what happens when you ask it to tilt too far.',
      points: [
        'Tilting the wing turns the air downward, and the wing is pushed up.',
        'The dark blue patch on top is low pressure; that suction does the lifting.',
        'Lift climbs with speed squared: twice the airspeed gives four times the lift.',
        'Past the stall point the airflow breaks away and lift stops keeping up.',
      ],
    },
  ],
};
