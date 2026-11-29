export interface TimeStamped {
  timeSec: number;
}

/**
 * Fixed-capacity frame ring. Frames are appended, oldest frames are dropped,
 * and lookup is a pure function of the stored sequence, so scrubbing never
 * re-simulates.
 */
export class ReplayBuffer<T extends TimeStamped> {
  private readonly frames: T[] = [];

  constructor(readonly capacity: number = 4096) {
    if (!Number.isInteger(capacity) || capacity < 2) {
      throw new Error('Replay capacity must be an integer of at least 2.');
    }
  }

  get length(): number {
    return this.frames.length;
  }

  get isFull(): boolean {
    return this.frames.length >= this.capacity;
  }

  push(frame: T): void {
    this.frames.push(frame);
    if (this.frames.length > this.capacity) {
      this.frames.shift();
    }
  }

  at(index: number): T | undefined {
    if (!Number.isInteger(index) || index < 0 || index >= this.frames.length) {
      return undefined;
    }
    return this.frames[index];
  }

  first(): T | undefined {
    return this.frames[0];
  }

  last(): T | undefined {
    return this.frames[this.frames.length - 1];
  }

  /** Nearest frame index to a presentation time. */
  indexAtTime(timeSec: number): number {
    if (this.frames.length === 0) return -1;
    let low = 0;
    let high = this.frames.length - 1;

    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (this.frames[mid].timeSec < timeSec) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }

    if (low === 0) return 0;
    const before = this.frames[low - 1];
    const after = this.frames[low];
    return timeSec - before.timeSec <= after.timeSec - timeSec ? low - 1 : low;
  }

  reset(): void {
    this.frames.length = 0;
  }

  toArray(): readonly T[] {
    return this.frames;
  }
}
