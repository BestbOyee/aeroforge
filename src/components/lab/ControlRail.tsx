'use client';

import type { CSSProperties } from 'react';
import { Lock, RotateCcw } from 'lucide-react';
import {
  CAMPAIGN,
  type ControlKey,
  type LabMetrics,
  type LabState,
} from '@/engine/levels';
import { controlLabel, formatMetricValue } from './format';
import { SectionLabel } from './ui';

const AIRFOILS = [
  { code: '0012', description: 'symmetric' },
  { code: '2412', description: 'lightly curved' },
  { code: '4412', description: 'strongly curved' },
  { code: '0015', description: 'thick symmetric' },
];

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
        <span className="text-[11px] font-medium text-ink-dim">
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
        <p className="mt-1 text-[10px] leading-snug text-ink-faint">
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
        <span className="text-[11px] font-medium text-ink-faint/80">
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
  const selectedAirfoil = AIRFOILS.find(
    (airfoil) => airfoil.code === state.airfoilCode
  );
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
        <SectionLabel>Controls</SectionLabel>
        <button
          type="button"
          onClick={onResetView}
          className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[10px] text-ink-faint transition-colors hover:border-signal/40 hover:text-signal"
        >
          <RotateCcw className="h-3 w-3" strokeWidth={1.7} />
          Reset view
        </button>
      </div>

      <div className="mt-3 space-y-3.5">
        {unlocked.includes('shape') ? (
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-medium text-ink-dim">
                {controlLabel('shape')}
              </span>
              <span className="font-mono text-[11px] text-ink">
                {state.airfoilCode}
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-1">
              {AIRFOILS.map((airfoil) => (
                <button
                  key={airfoil.code}
                  type="button"
                  aria-label={`NACA ${airfoil.code}, ${airfoil.description}`}
                  title={`NACA ${airfoil.code} — ${airfoil.description}`}
                  aria-pressed={state.airfoilCode === airfoil.code}
                  onClick={() => onChange({ airfoilCode: airfoil.code })}
                  className={`rounded border px-1 py-1.5 font-mono text-[10px] transition-colors ${
                    state.airfoilCode === airfoil.code
                      ? 'border-signal/40 bg-signal/10 text-signal'
                      : 'border-line/80 bg-void/40 text-ink-dim hover:border-line'
                  }`}
                >
                  {airfoil.code}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[10px] leading-snug text-ink-faint">
              {selectedAirfoil
                ? `${selectedAirfoil.description[0].toUpperCase()}${selectedAirfoil.description.slice(1)} shape · `
                : ''}
              More curve can make lift at a flatter angle, but it usually adds
              drag.
            </p>
          </div>
        ) : (
          <LockedControl
            label={controlLabel('shape')}
            value={state.airfoilCode}
            unlock={unlockLabel('shape')}
          />
        )}

        {unlocked.includes('alpha') ? (
          <Slider
            label={controlLabel('alpha')}
            value={state.alphaDeg}
            min={-8}
            max={18}
            step={0.1}
            display={`${state.alphaDeg.toFixed(1)}°`}
            hint={
              metrics.stallMarginDeg >= 0
                ? `${metrics.stallMarginDeg.toFixed(1)}° before the stall point`
                : `${Math.abs(metrics.stallMarginDeg).toFixed(1)}° past the stall point`
            }
            onChange={(alphaDeg) => onChange({ alphaDeg })}
          />
        ) : (
          <LockedControl
            label={controlLabel('alpha')}
            value={`${state.alphaDeg.toFixed(1)}°`}
            unlock={unlockLabel('alpha')}
          />
        )}

        {unlocked.includes('speed') ? (
          <Slider
            label={controlLabel('speed')}
            value={state.speedMps}
            min={12}
            max={75}
            step={1}
            display={`${state.speedMps} m/s`}
            hint={`Double speed gives 4× lift · ${formatMetricValue('liftN', metrics.liftN)} now`}
            onChange={(speedMps) => onChange({ speedMps })}
          />
        ) : (
          <LockedControl
            label={controlLabel('speed')}
            value={`${state.speedMps} m/s`}
            unlock={unlockLabel('speed')}
          />
        )}

        {unlocked.includes('flap') ? (
          <Slider
            label={controlLabel('flap')}
            value={state.flapDeg}
            min={-12}
            max={28}
            step={0.5}
            display={`${state.flapDeg.toFixed(1)}°`}
            hint={`More flap adds lift and drag · CL ${metrics.cl.toFixed(2)}`}
            onChange={(flapDeg) => onChange({ flapDeg })}
          />
        ) : (
          <LockedControl
            label={controlLabel('flap')}
            value={`${state.flapDeg.toFixed(1)}°`}
            unlock={unlockLabel('flap')}
          />
        )}

        {unlocked.includes('altitude') ? (
          <Slider
            label={controlLabel('altitude')}
            value={state.altitudeM}
            min={0}
            max={3500}
            step={50}
            display={`${state.altitudeM.toLocaleString('en-US')} m`}
            hint={`Air is ${(metrics.densityRatio * 100).toFixed(0)}% as thick as sea level`}
            onChange={(altitudeM) => onChange({ altitudeM })}
          />
        ) : (
          <LockedControl
            label={controlLabel('altitude')}
            value={`${state.altitudeM.toLocaleString('en-US')} m`}
            unlock={unlockLabel('altitude')}
          />
        )}

        {unlocked.includes('cg') ? (
          <Slider
            label={controlLabel('cg')}
            value={state.cgFraction}
            min={0.12}
            max={0.5}
            step={0.005}
            display={`${(state.cgFraction * 100).toFixed(1)}% c`}
            hint={`Positive margin means stable · ${formatMetricValue('staticMarginPct', metrics.staticMarginPct)}`}
            onChange={(cgFraction) => onChange({ cgFraction })}
          />
        ) : (
          <LockedControl
            label={controlLabel('cg')}
            value={`${(state.cgFraction * 100).toFixed(1)}% c`}
            unlock={unlockLabel('cg')}
          />
        )}
      </div>

      <p className="mt-3 flex items-center justify-between gap-2 text-[10.5px]">
        <span className="text-ink-faint">Balance check</span>
        <span className={spacingTone}>
          {metrics.staticMarginPct >= 0 ? 'Stable' : 'Unstable'} ·{' '}
          {formatMetricValue('staticMarginPct', metrics.staticMarginPct)}
        </span>
      </p>
      <p className={`mt-1 text-[10.5px] ${marginTone}`}>
        {metrics.stallMarginDeg >= 0
          ? `${metrics.stallMarginDeg.toFixed(1)}° before the stall point`
          : `Stalled by ${Math.abs(metrics.stallMarginDeg).toFixed(1)}°`}
      </p>
    </section>
  );
}
