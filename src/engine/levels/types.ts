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

export interface NumericQuiz {
  kind: 'numeric';
  id: string;
  prompt: string;
  answer: number;
  tolerance: number;
  unit: string;
  hint: string;
}

export interface ChoiceQuiz {
  kind: 'choice';
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  visual?: 'stall-polar' | 'pressure' | 'static-margin';
}

export interface LabQuiz {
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
}
