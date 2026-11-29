import { describe, expect, it } from 'vitest';
import { isaAtmosphere } from './atmosphere';

describe('ISA atmosphere', () => {
  it('matches sea-level standard conditions', () => {
    const seaLevel = isaAtmosphere(0);
    expect(seaLevel.temperatureK).toBeCloseTo(288.15, 2);
    expect(seaLevel.pressurePa).toBeCloseTo(101325, 0);
    expect(seaLevel.densityKgM3).toBeCloseTo(1.225, 3);
    expect(seaLevel.speedOfSoundMps).toBeCloseTo(340.29, 1);
    expect(seaLevel.dynamicViscosityPaS).toBeCloseTo(1.789e-5, 7);
  });

  it('matches the 5 km standard atmosphere row', () => {
    const state = isaAtmosphere(5000);
    expect(state.temperatureK).toBeCloseTo(255.65, 2);
    expect(state.pressurePa).toBeCloseTo(54019.9, -1);
    expect(state.densityKgM3).toBeCloseTo(0.7364, 3);
  });

  it('matches the 11 km tropopause row', () => {
    const state = isaAtmosphere(11000);
    expect(state.temperatureK).toBeCloseTo(216.65, 2);
    expect(state.pressurePa).toBeCloseTo(22632.1, -1);
    expect(state.densityKgM3).toBeCloseTo(0.3639, 3);
  });

  it('matches the 20 km stratosphere row', () => {
    const state = isaAtmosphere(20000);
    expect(state.temperatureK).toBeCloseTo(216.65, 2);
    expect(state.pressurePa).toBeCloseTo(5474.9, -1);
    expect(state.densityKgM3).toBeCloseTo(0.08803, 4);
  });

  it('decreases density monotonically and handles the upper model', () => {
    let previous = Infinity;
    for (let altitude = 0; altitude <= 32000; altitude += 500) {
      const state = isaAtmosphere(altitude);
      expect(state.densityKgM3).toBeLessThan(previous);
      previous = state.densityKgM3;
    }
    expect(isaAtmosphere(32000).temperatureK).toBeCloseTo(228.65, 2);
  });

  it('rejects altitudes outside the model', () => {
    expect(() => isaAtmosphere(-1)).toThrow();
    expect(() => isaAtmosphere(32001)).toThrow();
  });
});
