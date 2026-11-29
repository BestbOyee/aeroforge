import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STALL_ANGLE_RAD,
  StallTracker,
  postStallDrag,
  postStallLift,
} from './stall';
import { degToRad } from '../lib/math';

describe('post-stall model', () => {
  it('starts at CLmax and decays to zero at 90 degrees', () => {
    const clMax = 1.4;
    expect(postStallLift(DEFAULT_STALL_ANGLE_RAD, clMax)).toBeCloseTo(clMax, 10);
    expect(postStallLift(degToRad(90), clMax)).toBeCloseTo(0, 10);

    let previous = clMax;
    for (let angle = 16; angle <= 90; angle += 1) {
      const cl = postStallLift(degToRad(angle), clMax);
      expect(cl).toBeLessThanOrEqual(previous + 1e-12);
      previous = cl;
    }
  });

  it('is symmetric for negative angles', () => {
    const positive = postStallLift(degToRad(30), 1.3);
    const negative = postStallLift(degToRad(-30), 1.3);
    expect(negative).toBeCloseTo(-positive, 10);
  });

  it('rises to the flat-plate drag at 90 degrees', () => {
    expect(postStallDrag(degToRad(90), 0.01)).toBeCloseTo(1.91, 6);
    expect(postStallDrag(degToRad(15), 0.01)).toBeGreaterThan(0.1);
  });

  it('keeps separation latched until the recovery angle', () => {
    const tracker = new StallTracker();

    expect(tracker.update(degToRad(10))).toBe(false);
    expect(tracker.update(degToRad(16))).toBe(true);
    expect(tracker.update(degToRad(13))).toBe(true);
    expect(tracker.update(degToRad(11.2))).toBe(true);
    expect(tracker.update(degToRad(11))).toBe(false);
    expect(tracker.update(degToRad(10))).toBe(false);
    expect(tracker.update(degToRad(14.9))).toBe(false);
    expect(tracker.update(degToRad(15))).toBe(true);
  });
});
