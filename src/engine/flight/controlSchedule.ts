import type { FlightControls } from './integrator';

export interface ControlSchedulePoint extends FlightControls {
  timeSec: number;
}

export function validateControlSchedule(
  schedule: readonly ControlSchedulePoint[]
): void {
  if (schedule.length === 0) {
    throw new Error('Control schedule must contain at least one point.');
  }

  let previous = -Infinity;
  for (const point of schedule) {
    if (!Number.isFinite(point.timeSec) || point.timeSec < 0) {
      throw new Error('Control schedule times must be finite and non-negative.');
    }
    if (point.timeSec < previous) {
      throw new Error('Control schedule points must be ordered by time.');
    }
    if (
      !Number.isFinite(point.elevatorRad) ||
      !Number.isFinite(point.throttle) ||
      point.throttle < 0 ||
      point.throttle > 1
    ) {
      throw new Error('Control schedule values are outside the valid range.');
    }
    previous = point.timeSec;
  }
}

/**
 * Step-held schedule lookup: the most recent point at or before the requested
 * time wins. Before the first point, the fallback controls are used.
 */
export function controlsAtTime(
  schedule: readonly ControlSchedulePoint[] | undefined,
  timeSec: number,
  fallback: FlightControls
): FlightControls {
  if (!schedule || schedule.length === 0) return fallback;

  let active = fallback;
  for (const point of schedule) {
    if (point.timeSec > timeSec) break;
    active = {
      elevatorRad: point.elevatorRad,
      throttle: point.throttle,
    };
  }
  return active;
}
