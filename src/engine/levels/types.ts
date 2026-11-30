import type { ControlSchedulePoint } from '../flight/controlSchedule';
import type { GustOptions } from '../flight/gusts';
import type {
  FlightControls,
  FlightInitialState,
} from '../flight/integrator';

export type ControlKey =
  | 'alpha'
  | 'speed'
  | 'shape'
  | 'flap'
  | 'altitude'
  | 'cg';

export interface LabState {
  airfoilCode: string;
  alphaDeg: number;
  speedMps: number;
  flapDeg: number;
  altitudeM: number;
  cgFraction: number;
}

export interface AircraftConfig {
  massKg: number;
  spanM: number;
  chordM: number;
  areaM2: number;
  pitchInertiaKgM2: number;
}

export interface LabMetrics {
  massKg: number;
  wingAreaM2: number;
  requiredLiftN: number;
  liftN: number;
  dragN: number;
  cl: number;
  cd: number;
  liftToDrag: number;
  staticMarginPct: number;
  stallMarginDeg: number;
  stalled: boolean;
  alphaDeg: number;
  speedMps: number;
  altitudeM: number;
  densityRatio: number;
  wingLoadingNm2: number;
  neutralPointFraction: number;
  flapDeg: number;
  cgFraction: number;
}

export type LabMetricKey = Exclude<keyof LabMetrics, 'massKg' | 'wingAreaM2'>;

export type TargetComparator = 'min' | 'max' | 'eq';

export interface ReadinessTarget {
  metric: LabMetricKey;
  comparator: TargetComparator;
  value: number | boolean;
  label: string;
  unit?: string;
}

export interface ExperimentPreset {
  id: string;
  label: string;
  description: string;
  state: Partial<LabState>;
}

export interface PredictionQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  reveal: string;
}

export interface QuizHintFields {
  /** Ordered progressive hints; the existing `hint`/`explanation` stays first. */
  hints?: readonly string[];
  /** Full worked solution shown only after the progressive hints. */
  solution?: string;
}

export interface NumericQuiz extends QuizHintFields {
  kind: 'numeric';
  id: string;
  prompt: string;
  answer: number;
  tolerance: number;
  unit: string;
  hint: string;
}

export interface ChoiceQuiz extends QuizHintFields {
  kind: 'choice';
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  visual?: 'stall-polar' | 'pressure' | 'static-margin';
}

export interface LabQuiz extends QuizHintFields {
  kind: 'lab';
  id: string;
  prompt: string;
  targets: ReadinessTarget[];
}

export type QuizQuestion = NumericQuiz | ChoiceQuiz | LabQuiz;

export type QuizResponse = number | null;

export interface QuizResult {
  correct: boolean;
  expected: string;
  explanation: string;
}

export type TutorStepKind =
  | 'try'
  | 'predict'
  | 'observe'
  | 'equation'
  | 'goal'
  | 'flight'
  | 'recap';

/**
 * Declarative condition over the canonical lab metrics. `all`/`any` compose so
 * callouts and step gates stay data, never UI-side threshold logic.
 */
export type TutorCondition =
  | {
      metric: LabMetricKey;
      comparator: TargetComparator;
      value: number | boolean;
    }
  | { all: readonly TutorCondition[] }
  | { any: readonly TutorCondition[] };

export interface TutorCallout {
  id: string;
  when: TutorCondition;
  tone: 'signal' | 'amber' | 'alert';
  text: string;
}

export interface TutorStepBase {
  id: string;
  title: string;
  body: string;
  /** Controls the step should emphasise; everything else stays secondary. */
  controls?: readonly ControlKey[];
  callouts?: readonly TutorCallout[];
  successText?: string;
}

export interface TutorTryStep extends TutorStepBase {
  kind: 'try';
  /** Partial lab state used by the "Show Me" animation. */
  demo?: Partial<LabState>;
  completeWhen?: TutorCondition;
}

export interface TutorPredictStep extends TutorStepBase {
  kind: 'predict';
}

export interface TutorObserveStep extends TutorStepBase {
  kind: 'observe';
  /** Optional live-lab gate, same contract as a try step. */
  completeWhen?: TutorCondition;
}

export interface TutorEquationStep extends TutorStepBase {
  kind: 'equation';
  manualSectionIndex: number;
  manualEquationIndex: number;
}

export interface TutorGoalStep extends TutorStepBase {
  kind: 'goal';
  targets: readonly ReadinessTarget[];
  demo?: Partial<LabState>;
}

export interface TutorFlightStep extends TutorStepBase {
  kind: 'flight';
}

/** Closing step: short takeaways, then the next lesson. */
export interface TutorRecapStep extends TutorStepBase {
  kind: 'recap';
  points: readonly string[];
}

export type TutorStep =
  | TutorTryStep
  | TutorPredictStep
  | TutorObserveStep
  | TutorEquationStep
  | TutorGoalStep
  | TutorFlightStep
  | TutorRecapStep;

export type FlightMetricKey =
  | 'crashed'
  | 'maxPitchRad'
  | 'maxPitchRateRadps'
  | 'maxAlphaRad'
  | 'minAltitudeM'
  | 'stallSeconds'
  | 'finalAlphaRad'
  | 'finalSpeedMps'
  | 'altitudeGainM'
  | 'maxGustMps';

export interface FlightRule {
  metric: FlightMetricKey;
  comparator: TargetComparator;
  value: number;
  label: string;
  unit?: string;
}

export interface FlightScenario {
  title: string;
  summary: string;
  durationSec: number;
  controls: FlightControls;
  initialOverrides?: Partial<FlightInitialState>;
  controlSchedule?: ControlSchedulePoint[];
  gust?: GustOptions;
  maxThrustN?: number;
  passRules: FlightRule[];
}

export interface ManualTerm {
  symbol: string;
  name: string;
  unit: string;
  definition: string;
  valueMetric?: LabMetricKey;
  control?: ControlKey;
}

export interface ManualEquation {
  latex: string;
  caption: string;
  terms: ManualTerm[];
}

export interface ManualSection {
  title: string;
  body: string[];
  equations: ManualEquation[];
}

export interface MissionDefinition {
  id: number;
  slug: string;
  title: string;
  eyebrow: string;
  scenario: string;
  objective: string;
  unlockedControls: ControlKey[];
  defaults: LabState;
  presets: ExperimentPreset[];
  targets: ReadinessTarget[];
  neutralPointFraction: number;
  prediction?: PredictionQuestion;
  flight: FlightScenario;
  manual: ManualSection[];
  quizzes: QuizQuestion[];
  /** Additive guided lesson graph. Missions without it keep the lab-only flow. */
  tutor?: readonly TutorStep[];
}
