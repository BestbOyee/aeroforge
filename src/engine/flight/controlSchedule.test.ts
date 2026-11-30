import { describe, expect, it } from 'vitest';
import { controlsAtTime, validateControlSchedule } from './controlSchedule';

const fallback = { elevatorRad: 0.1, throttle: 0.6 };

describe('step-held control schedule', () => {
  it('uses the most recent point and the fallback before the first point', () => {
    const schedule = [
      { timeSec: 1, elevatorRad: -0.2, throttle: 0.4 },
      { timeSec: 3, elevatorRad: 0.3, throttle: 0.9 },
    ];

    expect(controlsAtTime(schedule, 0, fallback)).toEqual(fallback);
    expect(controlsAtTime(schedule, 1, fallback)).toEqual({
      elevatorRad: -0.2,
      throttle: 0.4,
    });
    expect(controlsAtTime(schedule, 2.9, fallback)).toEqual({
      elevatorRad: -0.2,
      throttle: 0.4,
    });
    expect(controlsAtTime(schedule, 3, fallback)).toEqual({
      elevatorRad: 0.3,
      throttle: 0.9,
    });
    expect(controlsAtTime(schedule, 10, fallback)).toEqual({
      elevatorRad: 0.3,
      throttle: 0.9,
    });
    expect(controlsAtTime(undefined, 10, fallback)).toEqual(fallback);
  });

  it('rejects unsorted, negative and out-of-range schedules', () => {
    expect(() =>
      validateControlSchedule([
        { timeSec: 2, elevatorRad: 0, throttle: 1 },
        { timeSec: 1, elevatorRad: 0, throttle: 1 },
      ])
    ).toThrow();
    expect(() =>
      validateControlSchedule([{ timeSec: -1, elevatorRad: 0, throttle: 1 }])
    ).toThrow();
    expect(() =>
      validateControlSchedule([{ timeSec: 0, elevatorRad: 0, throttle: 1.2 }])
    ).toThrow();
    expect(() =>
      validateControlSchedule([{ timeSec: 0, elevatorRad: NaN, throttle: 1 }])
    ).toThrow();
  });
});
