import { describe, expect, it } from 'vitest';
import { computeTunnelDerived } from './tunnelWorker';
import { naca4Coordinates, parseNaca4 } from '@/engine/aero/naca';
import { buildTunnelContour } from '@/engine/aero/panel';
import { degToRad } from '@/engine/lib/math';

const geometry = naca4Coordinates(parseNaca4('2412'), 60);
const contour = buildTunnelContour(geometry, degToRad(4));

describe('tunnel field worker', () => {
  it('returns an RGBA field and streamlines for the current contour', () => {
    const response = computeTunnelDerived({
      id: 7,
      contour,
      speedMps: 30,
      pressure: true,
      streamlines: true,
      cols: 48,
      rows: 32,
      lineCount: 8,
    });

    expect(response.id).toBe(7);
    expect(response.panels).toBe(120);
    expect(response.pixels).toHaveLength(48 * 32 * 4);
    expect(response.minCp).toBeLessThan(-0.2);
    expect(response.streamlines.length).toBeGreaterThan(3);
    expect(response.error).toBeUndefined();
  });

  it('skips disabled layers', () => {
    const response = computeTunnelDerived({
      id: 8,
      contour,
      speedMps: 30,
      pressure: false,
      streamlines: false,
      cols: 48,
      rows: 32,
      lineCount: 8,
    });

    expect(response.pixels).toBeNull();
    expect(response.streamlines).toEqual([]);
    expect(response.panels).toBe(120);
  });
});
