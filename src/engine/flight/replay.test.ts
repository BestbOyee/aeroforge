import { describe, expect, it } from 'vitest';
import { ReplayBuffer } from './replay';

interface Frame {
  timeSec: number;
  value: number;
}

function frame(timeSec: number): Frame {
  return { timeSec, value: Math.round(timeSec * 100) };
}

describe('replay buffer', () => {
  it('drops the oldest frames once capacity is exceeded', () => {
    const buffer = new ReplayBuffer<Frame>(3);
    for (let i = 0; i < 5; i += 1) buffer.push(frame(i / 10));

    expect(buffer.length).toBe(3);
    expect(buffer.first()?.timeSec).toBeCloseTo(0.2, 10);
    expect(buffer.last()?.timeSec).toBeCloseTo(0.4, 10);
    expect(buffer.isFull).toBe(true);
    expect(buffer.at(0)?.value).toBeCloseTo(20, 10);
  });

  it('finds the nearest recorded frame for a scrub time', () => {
    const buffer = new ReplayBuffer<Frame>(16);
    for (let i = 0; i <= 10; i += 1) buffer.push(frame(i / 10));

    expect(buffer.indexAtTime(0)).toBe(0);
    expect(buffer.indexAtTime(0.14)).toBe(1);
    expect(buffer.indexAtTime(0.16)).toBe(2);
    expect(buffer.indexAtTime(0.96)).toBe(10);
    expect(buffer.indexAtTime(4)).toBe(10);
    expect(buffer.indexAtTime(-1)).toBe(0);
  });

  it('handles empty buffers and out-of-range indices safely', () => {
    const buffer = new ReplayBuffer<Frame>(4);
    expect(buffer.indexAtTime(1)).toBe(-1);
    expect(buffer.at(0)).toBeUndefined();
    expect(buffer.last()).toBeUndefined();

    buffer.push(frame(0));
    expect(buffer.at(-1)).toBeUndefined();
    expect(buffer.at(1)).toBeUndefined();
    expect(buffer.at(0.5)).toBeUndefined();
  });

  it('resets to an empty sequence', () => {
    const buffer = new ReplayBuffer<Frame>(4);
    buffer.push(frame(0));
    buffer.reset();
    expect(buffer.length).toBe(0);
    expect(buffer.isFull).toBe(false);
  });

  it('validates capacity', () => {
    expect(() => new ReplayBuffer<Frame>(1)).toThrow();
    expect(() => new ReplayBuffer<Frame>(2.5)).toThrow();
  });
});
