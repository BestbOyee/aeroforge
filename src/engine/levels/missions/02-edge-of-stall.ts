import { degToRad } from '../../lib/math';
import type { MissionDefinition } from '../types';
import { TRACK_BASE_STATE } from './shared';

export const mission02: MissionDefinition = {
  id: 2,
  slug: 'edge-of-stall',
  title: 'The Edge of Stall',
  eyebrow: 'Mission 02 · Separation',
  scenario:
    'The trainer is climbing out when the pilot pulls too hard. The wing exceeds its critical angle and the boundary layer lets go.',
  objective:
    'Push the section past 15°, watch CL collapse and drag rise, then recover before the aircraft loses the runway.',
  unlockedControls: ['alpha'],
  defaults: {
    ...TRACK_BASE_STATE,
    alphaDeg: 4,
    speedMps: 32,
  },
  presets: [
    {
      id: 'attach',
      label: 'Attached climb',
      description: 'Healthy lift before the critical angle.',
      state: { alphaDeg: 10, speedMps: 32 },
    },
    {
      id: 'deep-stall',
      label: 'Trigger deep stall',
      description: 'Cross 15° and watch the polar fall off the cliff.',
      state: { alphaDeg: 18, speedMps: 30 },
    },
    {
      id: 'recover',
      label: 'Recovery setup',
      description: 'Lower alpha and add speed before trying the flight test.',
      state: { alphaDeg: 8, speedMps: 36 },
    },
  ],
  targets: [
    {
      metric: 'alphaDeg',
      comparator: 'min',
      value: 15,
      label: 'Cross the 15° stall angle',
      unit: '°',
    },
    {
      metric: 'stalled',
      comparator: 'eq',
      value: true,
      label: 'Separated flow established',
    },
  ],
  neutralPointFraction: 0.42,
  prediction: {
    prompt: 'As alpha passes the critical angle, what happens to lift?',
    options: ['It keeps rising linearly', 'It peaks and then collapses', 'It becomes zero instantly'],
    correctIndex: 1,
    reveal:
      'Lift peaks near the critical angle and then falls as the boundary layer separates. Drag keeps rising.',
  },
  flight: {
    title: 'Stall Recovery',
    summary:
      'Start stalled at 22° alpha with 900 m of altitude. The script pushes forward after 1.2 s; recover to attached flow.',
    durationSec: 8,
    initialOverrides: { altitudeM: 900, thetaRad: degToRad(22), speedMps: 30 },
    controls: { elevatorRad: 0, throttle: 1 },
    controlSchedule: [
      { timeSec: 0, elevatorRad: 0, throttle: 1 },
      { timeSec: 1.2, elevatorRad: 0.3, throttle: 0.85 },
      { timeSec: 2.6, elevatorRad: 0.12, throttle: 0.9 },
    ],
    passRules: [
      {
        metric: 'finalAlphaRad',
        comparator: 'max',
        value: degToRad(11),
        label: 'Recover below the 11° hysteresis angle',
        unit: '°',
      },
      {
        metric: 'minAltitudeM',
        comparator: 'min',
        value: 400,
        label: 'Keep at least 400 m',
        unit: 'm',
      },
      {
        metric: 'maxPitchRad',
        comparator: 'max',
        value: degToRad(40),
        label: 'Avoid pitch divergence',
        unit: '°',
      },
      {
        metric: 'stallSeconds',
        comparator: 'max',
        value: 2.5,
        label: 'Recover within 2.5 s of stall',
        unit: 's',
      },
    ],
  },
  manual: [
    {
      title: 'The critical angle',
      body: [
        'Below the critical angle the flow follows the upper surface and lift grows nearly linearly with alpha. Past it, the boundary layer separates, suction collapses and pressure drag rises.',
        'The recovery angle is lower than the stall angle. That hysteresis is why a stall does not disappear the instant the nose comes down a little.',
      ],
      equations: [
        {
          latex: String.raw`C_{L,\max}=a(\alpha_{\mathrm{crit}}-\alpha_{L0})`,
          caption: 'Attached-flow lift peak for a finite wing.',
          terms: [
            {
              symbol: 'a',
              name: 'Lift slope',
              unit: '1/rad',
              definition: 'How much CL changes per radian of alpha.',
            },
            {
              symbol: String.raw`\alpha_{\mathrm{crit}}`,
              name: 'Critical angle',
              unit: '°',
              definition: 'Angle where the boundary layer can no longer stay attached.',
              valueMetric: 'alphaDeg',
              control: 'alpha',
            },
            {
              symbol: String.raw`\alpha_{L0}`,
              name: 'Zero-lift angle',
              unit: '°',
              definition: 'Camber decides the alpha where CL is zero.',
            },
          ],
        },
      ],
    },
  ],
  quizzes: [
    {
      kind: 'numeric',
      id: 'm2-stall-margin',
      prompt: 'If the stall angle is 15° and alpha is 18°, what is the stall margin in degrees?',
      answer: -3,
      tolerance: 0.2,
      unit: '°',
      hint: 'Stall margin = stall angle − |alpha|. 15° − 18° = −3°.',
    },
    {
      kind: 'choice',
      id: 'm2-recovery',
      prompt: 'The wing is stalled. What is the most direct recovery input?',
      options: ['Pull harder', 'Reduce angle of attack and add power', 'Raise the flaps further'],
      correctIndex: 1,
      explanation:
        'Unload the wing by reducing alpha, then add power and rebuild speed before increasing lift again.',
    },
    {
      kind: 'lab',
      id: 'm2-lab-stall',
      prompt: 'Use the alpha control to cross the stall angle and establish separated flow.',
      targets: [
        {
          metric: 'alphaDeg',
          comparator: 'min',
          value: 15,
          label: 'Alpha past 15°',
          unit: '°',
        },
        {
          metric: 'stalled',
          comparator: 'eq',
          value: true,
          label: 'Stalled state',
        },
      ],
    },
  ],
};
