import type { Vec2 } from '@/engine/types';
import {
  cpFieldToImage,
  sampleCpField,
  seedStreamlines,
  TUNNEL_FIELD_BOUNDS,
} from '@/engine/aero/field';
import { solvePanelMethod } from '@/engine/aero/panel';

export interface TunnelDerivedRequest {
  id: number;
  contour: Vec2[];
  speedMps: number;
  pressure: boolean;
  streamlines: boolean;
  cols: number;
  rows: number;
  lineCount: number;
}

export interface TunnelDerivedResponse {
  id: number;
  panels: number;
  bounds: typeof TUNNEL_FIELD_BOUNDS;
  cols: number;
  rows: number;
  pixels: Uint8ClampedArray | null;
  minCp: number;
  maxCp: number;
  streamlines: Vec2[][];
  error?: string;
}

interface WorkerScope {
  onmessage: ((event: MessageEvent<TunnelDerivedRequest>) => void) | null;
  postMessage: (message: TunnelDerivedResponse, transfer?: Transferable[]) => void;
}

/**
 * Pure compute path shared by the worker and its tests. The panel solve is
 * repeated here so the main thread never waits on field sampling.
 */
export function computeTunnelDerived(
  request: TunnelDerivedRequest
): TunnelDerivedResponse {
  const solution = solvePanelMethod(request.contour, 0, request.speedMps);

  let pixels: Uint8ClampedArray | null = null;
  let minCp = 0;
  let maxCp = 0;

  if (request.pressure) {
    const field = sampleCpField(
      solution,
      TUNNEL_FIELD_BOUNDS,
      request.cols,
      request.rows
    );
    pixels = cpFieldToImage(field);
    minCp = field.minCp;
    maxCp = field.maxCp;
  }

  const streamlines = request.streamlines
    ? seedStreamlines(solution, TUNNEL_FIELD_BOUNDS, request.lineCount)
    : [];

  return {
    id: request.id,
    panels: solution.midpoints.length,
    bounds: TUNNEL_FIELD_BOUNDS,
    cols: request.cols,
    rows: request.rows,
    pixels,
    minCp,
    maxCp,
    streamlines,
  };
}

const scope =
  typeof self !== 'undefined' ? (self as unknown as WorkerScope) : null;

if (scope) {
  scope.onmessage = (event) => {
    const request = event.data;
    try {
      const response = computeTunnelDerived(request);
      scope.postMessage(response, response.pixels ? [response.pixels.buffer as ArrayBuffer] : []);
    } catch (error) {
      scope.postMessage({
        id: request.id,
        panels: 0,
        bounds: TUNNEL_FIELD_BOUNDS,
        cols: request.cols,
        rows: request.rows,
        pixels: null,
        minCp: 0,
        maxCp: 0,
        streamlines: [],
        error: error instanceof Error ? error.message : String(error),
      });
    }
  };
}
