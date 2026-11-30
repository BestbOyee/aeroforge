'use client';

import { useMemo } from 'react';
import { sweepPolar } from '@/engine/aero/curves';
import { radToDeg } from '@/engine/lib/math';
import type { AtmosphereState, WingSpec } from '@/engine/types';

const WIDTH = 320;
const HEIGHT = 124;
const PAD = { left: 30, right: 10, top: 10, bottom: 18 };
const ALPHA_MIN = -8;
const ALPHA_MAX = 20;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function scale(
  value: number,
  domainMin: number,
  domainMax: number,
  rangeMin: number,
  rangeMax: number
): number {
  if (domainMax === domainMin) return rangeMin;
  return (
    rangeMin +
    ((value - domainMin) / (domainMax - domainMin)) * (rangeMax - rangeMin)
  );
}

function pathFor(points: Array<{ x: number; y: number }>): string {
  return points
    .map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(' ');
}

export default function PolarPlots({
  wing,
  atmosphere,
  speedMps,
  alphaDeg,
  cl,
  cd,
}: {
  wing: WingSpec;
  atmosphere: AtmosphereState;
  speedMps: number;
  alphaDeg: number;
  cl: number;
  cd: number;
}) {
  const curve = useMemo(
    () => sweepPolar(wing, atmosphere, speedMps),
    [wing, atmosphere, speedMps]
  );

  const { clMin, clMax, cdMax } = useMemo(() => {
    const clValues = curve.map((point) => point.cl);
    const cdValues = curve.map((point) => point.cd);
    return {
      clMin: Math.min(-0.4, ...clValues),
      clMax: Math.max(1.6, ...clValues),
      cdMax: Math.max(0.08, ...cdValues) * 1.02,
    };
  }, [curve]);

  const innerWidth = WIDTH - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const xAlpha = (value: number) =>
    scale(value, ALPHA_MIN, ALPHA_MAX, PAD.left, PAD.left + innerWidth);
  const yCl = (value: number) =>
    scale(value, clMin, clMax, PAD.top + innerHeight, PAD.top);
  const xCd = (value: number) =>
    scale(value, 0, cdMax, PAD.left, PAD.left + innerWidth);

  const clAlphaPath = pathFor(
    curve.map((point) => ({ x: xAlpha(point.alphaDeg), y: yCl(point.cl) }))
  );
  const clCdPath = pathFor(
    curve.map((point) => ({ x: xCd(point.cd), y: yCl(point.cl) }))
  );

  const stallDeg = radToDeg(wing.stallAngleRad);
  const stallBandStart = clamp(xAlpha(stallDeg), PAD.left, PAD.left + innerWidth);
  const clTicks = [0, 0.8, 1.6, 2.4].filter(
    (tick) => tick >= clMin && tick <= clMax
  );
  const alphaTicks = [-8, 0, 8, 16].filter(
    (tick) => tick >= ALPHA_MIN && tick <= ALPHA_MAX
  );
  const cdTicks = [0, cdMax / 2, cdMax];

  return (
    <div className="grid gap-1.5 md:grid-cols-2">
      <figure className="rounded border border-line/70 bg-void/40 p-2">
        <figcaption className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.14em] text-ink-faint">
          <span>CL · alpha</span>
          <span className="text-signal">live sweep</span>
        </figcaption>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="Lift coefficient versus angle of attack, with the post-stall branch and current operating point."
          className="mt-1 w-full"
        >
          {clTicks.map((tick) => (
            <g key={`cl-${tick}`}>
              <line
                x1={PAD.left}
                x2={PAD.left + innerWidth}
                y1={yCl(tick)}
                y2={yCl(tick)}
                stroke="rgba(26,39,64,0.9)"
                strokeWidth={0.6}
              />
              <text
                x={PAD.left - 4}
                y={yCl(tick) + 2.4}
                textAnchor="end"
                className="fill-ink-faint font-mono"
                fontSize={7}
              >
                {tick.toFixed(1)}
              </text>
            </g>
          ))}

          <rect
            x={stallBandStart}
            y={PAD.top}
            width={Math.max(0, PAD.left + innerWidth - stallBandStart)}
            height={innerHeight}
            fill="rgba(255,107,129,0.09)"
          />
          <line
            x1={PAD.left}
            x2={PAD.left + innerWidth}
            y1={yCl(0)}
            y2={yCl(0)}
            stroke="rgba(129,146,170,0.45)"
            strokeWidth={0.8}
          />
          <polyline
            points={clAlphaPath}
            fill="none"
            stroke="var(--color-signal)"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <circle
            cx={xAlpha(clamp(alphaDeg, ALPHA_MIN, ALPHA_MAX))}
            cy={yCl(cl)}
            r={2.8}
            fill="var(--color-amber)"
            stroke="var(--color-void)"
            strokeWidth={1}
          />

          {alphaTicks.map((tick) => (
            <text
              key={`alpha-${tick}`}
              x={xAlpha(tick)}
              y={HEIGHT - 7}
              textAnchor="middle"
              className="fill-ink-faint font-mono"
              fontSize={7}
            >
              {tick}°
            </text>
          ))}
          <text
            x={PAD.left + innerWidth}
            y={PAD.top + 7}
            textAnchor="end"
            className="fill-ink-faint font-mono"
            fontSize={7}
          >
            stall {stallDeg.toFixed(1)}°
          </text>
        </svg>
      </figure>

      <figure className="rounded border border-line/70 bg-void/40 p-2">
        <figcaption className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.14em] text-ink-faint">
          <span>CL · CD polar</span>
          <span className="text-beam">drag cost</span>
        </figcaption>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="Lift coefficient versus drag coefficient polar, with the current operating point."
          className="mt-1 w-full"
        >
          {clTicks.map((tick) => (
            <g key={`cd-cl-${tick}`}>
              <line
                x1={PAD.left}
                x2={PAD.left + innerWidth}
                y1={yCl(tick)}
                y2={yCl(tick)}
                stroke="rgba(26,39,64,0.9)"
                strokeWidth={0.6}
              />
              <text
                x={PAD.left - 4}
                y={yCl(tick) + 2.4}
                textAnchor="end"
                className="fill-ink-faint font-mono"
                fontSize={7}
              >
                {tick.toFixed(1)}
              </text>
            </g>
          ))}

          <polyline
            points={clCdPath}
            fill="none"
            stroke="var(--color-beam)"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <circle
            cx={xCd(clamp(cd, 0, cdMax))}
            cy={yCl(cl)}
            r={2.8}
            fill="var(--color-amber)"
            stroke="var(--color-void)"
            strokeWidth={1}
          />

          {cdTicks.map((tick) => (
            <text
              key={`cd-${tick}`}
              x={xCd(tick)}
              y={HEIGHT - 7}
              textAnchor="middle"
              className="fill-ink-faint font-mono"
              fontSize={7}
            >
              {tick.toFixed(3)}
            </text>
          ))}
          <text
            x={PAD.left + innerWidth}
            y={PAD.top + 7}
            textAnchor="end"
            className="fill-ink-faint font-mono"
            fontSize={7}
          >
            L/D {cd > 1e-9 ? (cl / cd).toFixed(1) : '—'}
          </text>
        </svg>
      </figure>
    </div>
  );
}
