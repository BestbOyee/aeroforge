'use client';

import type { CSSProperties } from 'react';
import { Lock, RotateCcw } from 'lucide-react';
import {
  CAMPAIGN,
  type ControlKey,
  type LabMetrics,
  type LabState,
} from '@/engine/levels';
import { formatMetricValue } from './format';
import { Micro } from './ui';

const AIRFOILS = ['0012', '2412', '4412', '0015'];

function unlockLabel(key: ControlKey): string {
  const source = CAMPAIGN.find((mission) =>
    mission.unlockedControls.includes(key)
  );
  if (!source) return 'Not part of this campaign';
  return `Opens in Mission ${String(source.id).padStart(2, '0')} · ${source.title}`;
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  hint?: string;
  onChange: (value: number) => void;
}) {
  const progress = ((value - min) / (max - min)) * 100;

  return (
    <label className="block">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
          {label}
        </span>
        <span className="font-mono text-[11px] text-ink">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={display}
        className="aero-slider mt-1.5 w-full"
        style={{ '--slider-fill': `${progress}%` } as CSSProperties}
      />
      {hint && (
        <p className="mt-0.5 font-mono text-[8.5px] leading-snug text-ink-faint">
          {hint}
        </p>
      )}
    </label>
  );
}

function LockedControl({
  label,
  value,
  unlock,
}: {
  label: string;
  value: string;
  unlock: string;
}) {
  return (
    <div className="rounded border border-line/60 bg-void/25 px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint/80">
          {label}
        </span>
        <span className="flex items-center gap-1.5 font-mono text-[10px] text-ink-faint">
          {value}
          <Lock className="h-3 w-3" strokeWidth={1.7} />
        </span>
      </div>
      <p className="mt-0.5 text-[9.5px] leading-snug text-ink-faint/80">{unlock}</p>
    </div>
  );
}

export default function ControlRail({
  state,
  metrics,
  unlocked,
  onChange,
  onResetView,
}: {
  state: LabState;
  metrics: LabMetrics;
  unlocked: readonly ControlKey[];
  onChange: (patch: Partial<LabState>) => void;
  onResetView: () => void;
}) {
  const marginTone =
    metrics.stallMarginDeg < 0
      ? 'text-alert'
      : metrics.stallMarginDeg < 2
        ? 'text-amber'
        : 'text-ink-faint';
  const spacingTone =
    metrics.staticMarginPct >= 5
      ? 'text-signal'
      : metrics.staticMarginPct >= 0
        ? 'text-amber'
        : 'text-alert';

  return (
    <section className="border-b border-line p-4">
      <div className="flex items-center justify-between">
        <Micro>Controls</Micro>
        <button
          type="button"
          onClick={onResetView}
          className="flex items-center gap-1 rounded border border-line px-1.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint transition-colors hover:border-signal/40 hover:text-signal"
        >
          <RotateCcw className="h-3 w-3" strokeWidth={1.7} />
          Reset view
        </button>
      </div>

      <div className="mt-3 space-y-3.5">
        {unlocked.includes('shape') ? (
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
                Wing section
              </span>
              <span className="font-mono text-[11px] text-ink">
                {state.airfoilCode}
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-1">
              {AIRFOILS.map((airfoil) => (
                <button
                  key={airfoil}
                  type="button"
                  aria-pressed={state.airfoilCode === airfoil}
                  onClick={() => onChange({ airfoilCode: airfoil })}
                  className={`rounded border px-1 py-1.5 font-mono text-[10px] transition-colors ${
                    state.airfoilCode === airfoil
                      ? 'border-signal/40 bg-signal/10 text-signal'
                      : 'border-line/80 bg-void/40 text-ink-dim hover:border-line'
                  }`}
                >
                  {airfoil}
                </button>
              ))}
            </div>
            <p className="mt-0.5 font-mono text-[8.5px] leading-snug text-ink-faint">
              Camber trades zero-alpha lift against drag.
            </p>
          </div>
        ) : (
          <LockedControl
            label="Wing section"
            value={state.airfoilCode}
            unlock={unlockLabel('shape')}
          />
        )}

        {unlocked.includes('alpha') ? (
          <Slider
            label="Angle of attack"
            value={state.alphaDeg}
            min={-8}
            max={18}
            step={0.1}
            display={`${state.alphaDeg.toFixed(1)}°`}
            hint={`Stall margin ${metrics.stallMarginDeg.toFixed(1)}°`}
            onChange={(alphaDeg) => onChange({ alphaDeg })}
          />
        ) : (
          <LockedControl
            label="Angle of attack"
            value={`${state.alphaDeg.toFixed(1)}°`}
            unlock={unlockLabel('alpha')}
          />
        )}

        {unlocked.includes('speed') ? (
          <Slider
            label="Airspeed"
            value={state.speedMps}
            min={12}
            max={75}
            step={1}
            display={`${state.speedMps} m/s`}
            hint={`Lift scales with V² · ${formatMetricValue('liftN', metrics.liftN)} now`}
            onChange={(speedMps) => onChange({ speedMps })}
          />
        ) : (
          <LockedControl
            label="Airspeed"
            value={`${state.speedMps} m/s`}
            unlock={unlockLabel('speed')}
          />
        )}

        {unlocked.includes('flap') ? (
          <Slider
            label="Flap deflection"
            value={state.flapDeg}
            min={-12}
            max={28}
            step={0.5}
            display={`${state.flapDeg.toFixed(1)}°`}
            hint={`Lift coefficient ${metrics.cl.toFixed(2)}`}
            onChange={(flapDeg) => onChange({ flapDeg })}
          />
        ) : (
          <LockedControl
            label="Flap deflection"
            value={`${state.flapDeg.toFixed(1)}°`}
            unlock={unlockLabel('flap')}
          />
        )}

        {unlocked.includes('altitude') ? (
          <Slider
            label="Density altitude"
            value={state.altitudeM}
            min={0}
            max={3500}
            step={50}
            display={`${state.altitudeM.toLocaleString('en-US')} m`}
            hint={`Density ${(metrics.densityRatio * 100).toFixed(0)}% of sea level`}
            onChange={(altitudeM) => onChange({ altitudeM })}
          />
        ) : (
          <LockedControl
            label="Density altitude"
            value={`${state.altitudeM.toLocaleString('en-US')} m`}
            unlock={unlockLabel('altitude')}
          />
        )}

        {unlocked.includes('cg') ? (
          <Slider
            label="Centre of gravity"
            value={state.cgFraction}
            min={0.12}
            max={0.5}
            step={0.005}
            display={`${(state.cgFraction * 100).toFixed(1)}% c`}
            hint={`Static margin ${formatMetricValue('staticMarginPct', metrics.staticMarginPct)}`}
            onChange={(cgFraction) => onChange({ cgFraction })}
          />
        ) : (
          <LockedControl
            label="Centre of gravity"
            value={`${(state.cgFraction * 100).toFixed(1)}% c`}
            unlock={unlockLabel('cg')}
          />
        )}
      </div>

      <p className="mt-3 flex items-center justify-between gap-2 font-mono text-[8.5px] uppercase tracking-[0.12em]">
        <span className="text-ink-faint">Stability read</span>
        <span className={spacingTone}>
          {metrics.staticMarginPct >= 0 ? 'stable' : 'unstable'} ·{' '}
          {formatMetricValue('staticMarginPct', metrics.staticMarginPct)}
        </span>
      </p>
      <p className={`mt-1 font-mono text-[8.5px] uppercase tracking-[0.12em] ${marginTone}`}>
        Stall margin {metrics.stallMarginDeg.toFixed(1)}°
      </p>
    </section>
  );
}
