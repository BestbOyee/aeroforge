import { mission01 } from './missions/01-why-wings';
import { mission02 } from './missions/02-edge-of-stall';
import { mission03 } from './missions/03-shaping-the-wing';
import { mission04 } from './missions/04-high-lift';
import { mission05 } from './missions/05-thin-air';
import { mission06 } from './missions/06-balance';
import { mission07 } from './missions/07-efficiency';
import type { ExperimentPreset, LabState, MissionDefinition } from './types';

export const CAMPAIGN: readonly MissionDefinition[] = [
  mission01,
  mission02,
  mission03,
  mission04,
  mission05,
  mission06,
  mission07,
];

export function missionById(id: number): MissionDefinition {
  const mission = CAMPAIGN.find((item) => item.id === id);
  if (!mission) throw new Error(`Unknown mission: ${id}`);
  return mission;
}

export function stateForPreset(
  mission: MissionDefinition,
  preset: ExperimentPreset
): LabState {
  return { ...mission.defaults, ...preset.state };
}

export function stateForPresetId(
  mission: MissionDefinition,
  presetId: string
): LabState {
  const preset = mission.presets.find((item) => item.id === presetId);
  if (!preset) throw new Error(`Unknown preset: ${mission.slug}/${presetId}`);
  return stateForPreset(mission, preset);
}

export * from './types';
export * from './aircraft';
export * from './evaluateLab';
export * from './evaluateFlight';
export * from './evaluateQuiz';
export * from './tutor';
