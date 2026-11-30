'use client';

import { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Gauge,
  Layers,
  RotateCcw,
  Sigma,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import type { PanelSolution } from '@/engine/aero/panel';
import { TUNNEL_FIELD_COLS, TUNNEL_FIELD_ROWS } from '@/engine/aero/field';
import { radToDeg } from '@/engine/lib/math';
import type { AtmosphereState, WingSpec } from '@/engine/types';
import type {
  ControlKey,
  ExperimentPreset,
  LabEvaluation,
  LabMetrics,
  LabState,
  MissionDefinition,
} from '@/engine/levels';
import MissionPanel from './MissionPanel';
import ReadinessCard from './ReadinessCard';
import ControlRail from './ControlRail';
import PolarPlots from './PolarPlots';
import { formatMetricValue } from './format';
import { SectionLabel } from './ui';

function Toggle({
  active,
  label,
  icon: Icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: typeof Layers;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center justify-between gap-2 rounded border px-2.5 py-2 text-left transition-colors ${
        active
          ? 'border-signal/35 bg-signal/10 text-ink'
          : 'border-line/80 bg-void/40 text-ink-dim hover:border-line'
      }`}
    >
      <span className="flex items-center gap-2">
        <Icon
          className={`h-3.5 w-3.5 ${active ? 'text-signal' : 'text-ink-faint'}`}
          strokeWidth={1.6}
        />
        <span className="text-[11px]">{label}</span>
      </span>
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active ? 'bg-signal shadow-[0_0_7px_rgba(70,227,194,0.6)]' : 'bg-line'
        }`}
      />
    </button>
  );
}

export default function ExplorerPanel({
  open,
  onClose,
  mission,
  evaluation,
  presetId,
  prediction,
  onApplyPreset,
  onPredict,
  state,
  metrics,
  unlocked,
  onChange,
  onResetView,
  wing,
  atmosphere,
  panelCd,
  liftPerM,
  dragPerM,
  solution,
  mathHtml,
  nextMission,
  onSelectMission,
  showPressure,
  showStreamlines,
  showForces,
  onTogglePressure,
  onToggleStreamlines,
  onToggleForces,
  sandbox,
}: {
  open: boolean;
  onClose: () => void;
  mission: MissionDefinition;
  evaluation: LabEvaluation;
  presetId: string | null;
  prediction: number | null;
  onApplyPreset: (preset: ExperimentPreset) => void;
  onPredict: (index: number) => void;
  state: LabState;
  metrics: LabMetrics;
  unlocked: readonly ControlKey[];
  onChange: (patch: Partial<LabState>) => void;
  onResetView: () => void;
  wing: WingSpec;
  atmosphere: AtmosphereState;
  panelCd: number;
  liftPerM: number;
  dragPerM: number;
  solution: PanelSolution;
  mathHtml: string;
  nextMission?: MissionDefinition;
  onSelectMission: (missionId: number) => void;
  showPressure: boolean;
  showStreamlines: boolean;
  showForces: boolean;
  onTogglePressure: () => void;
  onToggleStreamlines: () => void;
  onToggleForces: () => void;
  sandbox: boolean;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  if (!open) return null;

  const cpFraction = Number.isFinite(solution.centerOfPressureFraction)
    ? solution.centerOfPressureFraction
    : 0.25;
  const stallDeg = radToDeg(wing.stallAngleRad);

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-void/70 backdrop-blur-[2px] lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        id="explorer-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Explorer and full telemetry"
        className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[430px] flex-col border-l border-line bg-deck shadow-[-18px_0_50px_rgba(0,0,0,0.45)] lg:absolute"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line p-4">
          <div>
            <SectionLabel>Explorer</SectionLabel>
            <h2 className="mt-1 text-[16px] font-semibold tracking-tight text-ink">
              Full controls &amp; telemetry
            </h2>
            <p className="mt-1 text-[11px] leading-snug text-ink-faint">
              The lesson stays behind this panel. Close it when you want the
              tunnel back.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close Explorer"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-line/80 text-ink-faint transition-colors hover:border-signal/40 hover:text-signal"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <MissionPanel
            mission={mission}
            evaluation={evaluation}
            presetId={presetId}
            prediction={prediction}
            onApplyPreset={onApplyPreset}
            onPredict={onPredict}
          />

          <ReadinessCard
            mission={mission}
            evaluation={evaluation}
            sandbox={sandbox}
            nextMission={nextMission}
            onSelectMission={onSelectMission}
          />

          <ControlRail
            state={state}
            metrics={metrics}
            unlocked={unlocked}
            onChange={onChange}
            onResetView={onResetView}
          />

          <section className="border-b border-line p-4">
            <div className="flex items-center justify-between gap-2">
              <SectionLabel>Polar plots</SectionLabel>
              <span className="text-[10px] font-medium text-signal">
                Live sweep
              </span>
            </div>
            <div className="mt-2.5">
              <PolarPlots
                wing={wing}
                atmosphere={atmosphere}
                speedMps={state.speedMps}
                alphaDeg={state.alphaDeg}
                cl={metrics.cl}
                cd={metrics.cd}
              />
            </div>
          </section>

          <section className="border-b border-line p-4">
            <SectionLabel>Layers</SectionLabel>
            <div className="mt-2.5 space-y-1.5">
              <Toggle
                active={showPressure}
                label="Pressure field"
                icon={Layers}
                onClick={onTogglePressure}
              />
              <Toggle
                active={showStreamlines}
                label="Streamlines"
                icon={Waves}
                onClick={onToggleStreamlines}
              />
              <Toggle
                active={showForces}
                label="Force vectors"
                icon={Crosshair}
                onClick={onToggleForces}
              />
            </div>
          </section>

          <section className="border-b border-line p-4">
            <div className="flex items-center gap-2">
              <Wind className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.6} />
              <SectionLabel>Live model</SectionLabel>
            </div>
            <div
              className="mt-2 text-[12px] text-ink-dim [&_.katex]:text-ink"
              dangerouslySetInnerHTML={{ __html: mathHtml }}
            />
            <div className="mt-2 space-y-1 font-mono text-[9.5px] text-ink-faint">
              <div className="flex justify-between gap-3">
                <span>Circulation Γ</span>
                <span className="text-ink-dim">
                  {solution.gamma.toExponential(3)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Pressure lift</span>
                <span className="text-ink-dim">
                  {solution.clPressure.toFixed(3)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Section lift</span>
                <span className="text-ink-dim">{Math.round(liftPerM)} N/m</span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Moment c/4</span>
                <span className="text-ink-dim">
                  {solution.cmQuarterChord.toFixed(4)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Normal drag</span>
                <span className="text-ink-dim">{dragPerM.toFixed(1)} N/m</span>
              </div>
            </div>
          </section>

          <section className="border-b border-line p-4">
            <div className="flex items-center gap-2">
              <Gauge className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.6} />
              <SectionLabel>Solver telemetry</SectionLabel>
            </div>
            <dl className="mt-2 space-y-1.5 font-mono text-[9.5px] text-ink-faint">
              {[
                ['Panels', solution.midpoints.length.toString()],
                [
                  'Field',
                  showPressure
                    ? `${TUNNEL_FIELD_COLS} × ${TUNNEL_FIELD_ROWS} Cp`
                    : 'off',
                ],
                [
                  'NP ref',
                  `${(mission.neutralPointFraction * 100).toFixed(0)}% c`,
                ],
                [
                  'CP centroid',
                  `${(cpFraction * 100).toFixed(1)}% c`,
                ],
                ['Streamlines', showStreamlines ? '≤16 traces' : 'off'],
                ['Drag / m', `${dragPerM.toFixed(1)} N/m · CD ${panelCd.toFixed(4)}`],
                ['Kutta', 'closed TE'],
                ['Viscosity', 'inviscid'],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-baseline justify-between gap-2"
                >
                  <dt>{label}</dt>
                  <dd className="text-right text-ink-dim">{value}</dd>
                </div>
              ))}
            </dl>

            {metrics.stalled && (
              <div
                role="status"
                className="mt-3 flex gap-2 rounded border border-alert/30 bg-alert/10 p-2"
              >
                <AlertTriangle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-alert"
                  strokeWidth={1.7}
                />
                <p className="text-[10px] leading-snug text-alert/90">
                  At {metrics.alphaDeg.toFixed(1)}°, the empirical stall angle
                  ({stallDeg.toFixed(1)}°) is crossed. The field is still
                  attached potential flow; use the vortex cue as a qualitative
                  warning.
                </p>
              </div>
            )}
          </section>

          <section className="border-b border-line p-4">
            <div className="flex items-center gap-2">
              <Sigma className="h-3.5 w-3.5 text-ink-faint" />
              <SectionLabel>Direct manipulation</SectionLabel>
            </div>
            <ul className="mt-2.5 space-y-2 text-[10.5px] leading-snug text-ink-dim">
              <li>
                <span className="font-mono text-signal">α ring</span> — drag the
                green ring around the section to change incidence.
              </li>
              <li>
                <span className="font-mono text-[#ff8fab]">CG diamond</span> —
                slide the mass centre along the chord; watch the static margin.
              </li>
              <li>
                <span className="font-mono text-amber">flap knob</span> — swing
                the trailing-edge knob to deflect the control surface.
              </li>
              <li className="text-ink-faint">
                Locked handles stay inert until the mission opens that control.
              </li>
            </ul>
            <p className="mt-3 text-[10px] text-ink-faint">
              Static margin = x_NP − x_CG · NP{' '}
              {(mission.neutralPointFraction * 100).toFixed(0)}% c
            </p>
          </section>

          <section className="p-4">
            <div className="flex items-center gap-2">
              <RotateCcw className="h-3.5 w-3.5 text-ink-faint" />
              <SectionLabel>Model scope</SectionLabel>
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-ink-faint">
              Potential flow with a Kutta condition: thickness, camber and flap
              deflection are real, viscosity is not. The red vortex cue appears
              when the empirical stall angle is crossed; it is not a
              separated-flow solve.
            </p>
            <p className="mt-3 text-[10px] leading-snug text-ink-faint">
              {formatMetricValue('wingLoadingNm2', metrics.wingLoadingNm2)} wing
              loading · {formatMetricValue('densityRatio', metrics.densityRatio)}{' '}
              density ratio
            </p>
          </section>
        </div>
      </aside>
    </>
  );
}
