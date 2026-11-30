'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Crosshair,
  Gauge,
  Layers,
  Sigma,
  Waves,
  Wind,
} from 'lucide-react';
import katex from 'katex';
import WindTunnelStage from './viewport/WindTunnelStage';
import CampaignBar from './lab/CampaignBar';
import ControlRail from './lab/ControlRail';
import MissionPanel from './lab/MissionPanel';
import PolarPlots from './lab/PolarPlots';
import ReadinessCard from './lab/ReadinessCard';
import { formatMetricValue } from './lab/format';
import { Micro } from './lab/ui';
import { TUNNEL_FIELD_COLS, TUNNEL_FIELD_ROWS } from '@/engine/aero/field';
import { deflectFlap } from '@/engine/aero/flap';
import { camberLineAt, naca4Coordinates, parseNaca4 } from '@/engine/aero/naca';
import { buildTunnelContour, solvePanelMethod } from '@/engine/aero/panel';
import { parasiticDragCoefficient } from '@/engine/aero/polar';
import { radToDeg, degToRad } from '@/engine/lib/math';
import {
  CAMPAIGN,
  atmosphereForState,
  evaluateLab,
  missionById,
  stateForPreset,
  wingForState,
  type ControlKey,
  type LabState,
} from '@/engine/levels';
import { loadProgress, markLabCleared } from '@/lib/progress';

const TUNNEL_CHORD_M = 1;
const SAMPLE_STATIONS = 84;
const ALL_CONTROLS: readonly ControlKey[] = [
  'shape',
  'alpha',
  'speed',
  'flap',
  'altitude',
  'cg',
];

function Metric({
  label,
  value,
  unit,
  tone = 'ink',
}: {
  label: string;
  value: string;
  unit?: string;
  tone?: 'ink' | 'signal' | 'amber' | 'alert';
}) {
  const toneClass =
    tone === 'signal'
      ? 'text-signal'
      : tone === 'amber'
        ? 'text-amber'
        : tone === 'alert'
          ? 'text-alert'
          : 'text-ink';

  return (
    <div className="rounded border border-line/70 bg-void/40 px-2.5 py-2">
      <div className="font-mono text-[9px] uppercase tracking-[0.15em] text-ink-faint">
        {label}
      </div>
      <div className={`mt-0.5 font-mono text-[13px] leading-tight ${toneClass}`}>
        {value}
        {unit && <span className="ml-1 text-[9px] text-ink-faint">{unit}</span>}
      </div>
    </div>
  );
}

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

export default function TunnelLaboratory() {
  const [missionId, setMissionId] = useState(1);
  const mission = missionById(missionId);
  const [labState, setLabState] = useState<LabState>(() => missionById(1).defaults);
  const [sandbox, setSandbox] = useState(false);
  const [presetId, setPresetId] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<number | null>(null);
  const [cleared, setCleared] = useState<number[]>([]);
  const [showPressure, setShowPressure] = useState(true);
  const [showStreamlines, setShowStreamlines] = useState(true);
  const [showForces, setShowForces] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);

  const atmosphere = useMemo(() => atmosphereForState(labState), [labState]);
  const wing = useMemo(() => wingForState(labState), [labState]);
  const evaluation = useMemo(
    () => evaluateLab(mission, labState),
    [mission, labState]
  );
  const { metrics } = evaluation;
  const unlocked = sandbox ? ALL_CONTROLS : mission.unlockedControls;

  useEffect(() => {
    setCleared(loadProgress().labCleared);
  }, []);

  useEffect(() => {
    if (sandbox || !evaluation.passed) return;
    setCleared(markLabCleared(mission.id));
  }, [evaluation.passed, mission.id, sandbox]);

  const geometry = useMemo(
    () =>
      naca4Coordinates(
        parseNaca4(labState.airfoilCode),
        SAMPLE_STATIONS
      ),
    [labState.airfoilCode]
  );
  const alphaRad = degToRad(labState.alphaDeg);
  const flapRad = degToRad(labState.flapDeg);

  const flappedGeometry = useMemo(
    () => deflectFlap(geometry, { deflectionRad: flapRad }),
    [geometry, flapRad]
  );
  const contour = useMemo(
    () => buildTunnelContour(flappedGeometry, alphaRad),
    [flappedGeometry, alphaRad]
  );
  const solution = useMemo(
    () => solvePanelMethod(contour, 0, labState.speedMps),
    [contour, labState.speedMps]
  );

  const hingeBody = useMemo(
    () => ({ x: 0.7, y: camberLineAt(geometry.spec, 0.7).y }),
    [geometry]
  );
  const flapKnobBody = useMemo(() => {
    const base = {
      x: 0.94,
      y: camberLineAt(geometry.spec, 0.94).y + 0.008,
    };
    const angle = -flapRad;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const dx = base.x - hingeBody.x;
    const dy = base.y - hingeBody.y;
    return {
      x: hingeBody.x + dx * cos - dy * sin,
      y: hingeBody.y + dx * sin + dy * cos,
    };
  }, [geometry, flapRad, hingeBody]);

  const reynolds =
    (atmosphere.densityKgM3 * labState.speedMps * TUNNEL_CHORD_M) /
    atmosphere.dynamicViscosityPaS;
  const mach = labState.speedMps / atmosphere.speedOfSoundMps;
  const profileCd = parasiticDragCoefficient(
    flappedGeometry.spec.thickness,
    reynolds
  );
  const panelCd = profileCd + Math.abs(solution.cd);
  const q = 0.5 * atmosphere.densityKgM3 * labState.speedMps * labState.speedMps;
  const liftPerM = q * TUNNEL_CHORD_M * solution.cl;
  const dragPerM = q * TUNNEL_CHORD_M * panelCd;
  const separated = metrics.stalled;
  const stallDeg = radToDeg(wing.stallAngleRad);
  const cpFraction = Number.isFinite(solution.centerOfPressureFraction)
    ? solution.centerOfPressureFraction
    : 0.25;

  const mathHtml = useMemo(
    () =>
      katex.renderToString(
        String.raw`C_l=\frac{2\Gamma}{Vc}\qquad \Gamma=\oint \gamma\,ds`,
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  const liftTone: 'signal' | 'amber' =
    metrics.liftN >= metrics.requiredLiftN ? 'signal' : 'amber';
  const marginTone =
    metrics.staticMarginPct >= 5
      ? 'signal'
      : metrics.staticMarginPct >= 0
        ? 'amber'
        : 'alert';

  function selectMission(id: number) {
    const next = missionById(id);
    setMissionId(id);
    setLabState({ ...next.defaults });
    setPresetId(null);
    setPrediction(null);
    setSandbox(false);
    setResetSignal((value) => value + 1);
  }

  function updateState(patch: Partial<LabState>) {
    setLabState((state) => ({ ...state, ...patch }));
    setPresetId(null);
  }

  const nextMission = CAMPAIGN.find((item) => item.id === mission.id + 1);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CampaignBar
        missions={CAMPAIGN}
        activeId={missionId}
        clearedIds={cleared}
        sandbox={sandbox}
        onSelect={selectMission}
        onSandboxChange={setSandbox}
      />

      <main className="grid flex-1 grid-cols-1 gap-px bg-line/70 lg:min-h-0 lg:grid-cols-[264px_minmax(0,1fr)_302px] lg:overflow-hidden">
        <aside className="flex flex-col bg-deck lg:min-h-0 lg:overflow-y-auto">
          <MissionPanel
            mission={mission}
            evaluation={evaluation}
            presetId={presetId}
            prediction={prediction}
            onApplyPreset={(preset) => {
              setLabState(stateForPreset(mission, preset));
              setPresetId(preset.id);
            }}
            onPredict={setPrediction}
          />

          <section className="hidden border-b border-line p-4 lg:block">
            <div className="flex items-center gap-2">
              <Compass className="h-3.5 w-3.5 text-signal" strokeWidth={1.6} />
              <Micro className="text-signal">Direct manipulation</Micro>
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
          </section>

          <section className="hidden p-4 lg:block">
            <Micro>Model scope</Micro>
            <p className="mt-2 text-[10.5px] leading-relaxed text-ink-faint">
              Potential flow with a Kutta condition: thickness, camber and flap
              deflection are real, viscosity is not. The red vortex cue appears
              when the empirical stall angle is crossed; it is not a
              separated-flow solve.
            </p>
          </section>
        </aside>

        <section className="flex min-h-[520px] flex-col bg-void p-3 lg:min-h-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-ink-faint">
              <span className="h-1 w-1 rounded-full bg-signal" />
              Wind tunnel · test section A
            </div>
            <div className="flex items-center gap-3 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
              <span>Re {Math.round(reynolds).toLocaleString('en-US')}</span>
              <span>M {mach.toFixed(2)}</span>
              <span
                className={`rounded border px-1.5 py-0.5 ${
                  separated
                    ? 'border-alert/40 bg-alert/10 text-alert'
                    : 'border-signal/30 bg-signal/10 text-signal'
                }`}
              >
                {separated ? 'Separated' : 'Attached'}
              </span>
            </div>
          </div>

          <div className="relative min-h-[420px] flex-1 lg:min-h-0">
            <WindTunnelStage
              solution={solution}
              contour={contour}
              alphaRad={alphaRad}
              flapRad={flapRad}
              cgFraction={labState.cgFraction}
              hingeBody={hingeBody}
              flapKnobBody={flapKnobBody}
              dragCoefficient={panelCd}
              showPressure={showPressure}
              showStreamlines={showStreamlines}
              showForces={showForces}
              separated={separated}
              alphaEnabled={unlocked.includes('alpha')}
              cgEnabled={unlocked.includes('cg')}
              flapEnabled={unlocked.includes('flap')}
              onAlphaChange={(alphaDeg) => updateState({ alphaDeg })}
              onCgChange={(cgFraction) => updateState({ cgFraction })}
              onFlapChange={(flapDeg) => updateState({ flapDeg })}
              resetSignal={resetSignal}
            />
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1.5 md:grid-cols-6">
            <Metric label="CL polar" value={metrics.cl.toFixed(3)} tone="signal" />
            <Metric label="CD total" value={metrics.cd.toFixed(4)} />
            <Metric label="L / D" value={metrics.liftToDrag.toFixed(1)} />
            <Metric
              label="Wing lift"
              value={(metrics.liftN / 1000).toFixed(1)}
              unit="kN"
              tone={liftTone}
            />
            <Metric
              label="CP"
              value={`${(cpFraction * 100).toFixed(1)}% c`}
            />
            <Metric
              label="Static margin"
              value={formatMetricValue(
                'staticMarginPct',
                metrics.staticMarginPct
              )}
              tone={marginTone}
            />
          </div>
          <p className="mt-1.5 px-1 font-mono text-[9px] leading-snug text-ink-faint">
            Static margin = x_NP − x_CG, with the mission neutral point at{' '}
            {(mission.neutralPointFraction * 100).toFixed(0)}% c. The moving CP
            is the lift centroid, not the stability reference.
          </p>

          <div className="mt-2">
            <PolarPlots
              wing={wing}
              atmosphere={atmosphere}
              speedMps={labState.speedMps}
              alphaDeg={labState.alphaDeg}
              cl={metrics.cl}
              cd={metrics.cd}
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-line/70 bg-deck/60 px-3 py-2">
            <div className="flex items-center gap-2">
              <Sigma className="h-3.5 w-3.5 text-ink-faint" />
              <span className="text-[10.5px] text-ink-dim">
                Hess–Smith solve on every control change; the polar plots read
                the same empirical model the flight test will use.
              </span>
            </div>
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
              {solution.midpoints.length} panels · {labState.flapDeg.toFixed(1)}°
              flap
            </span>
          </div>
        </section>

        <aside className="flex flex-col bg-deck lg:min-h-0 lg:overflow-y-auto">
          <ReadinessCard
            mission={mission}
            evaluation={evaluation}
            sandbox={sandbox}
            nextMission={nextMission}
            onSelectMission={selectMission}
          />

          <ControlRail
            state={labState}
            metrics={metrics}
            unlocked={unlocked}
            onChange={updateState}
            onResetView={() => setResetSignal((value) => value + 1)}
          />

          <section className="border-b border-line p-4">
            <Micro>Layers</Micro>
            <div className="mt-2.5 space-y-1.5">
              <Toggle
                active={showPressure}
                label="Pressure field"
                icon={Layers}
                onClick={() => setShowPressure((value) => !value)}
              />
              <Toggle
                active={showStreamlines}
                label="Streamlines"
                icon={Waves}
                onClick={() => setShowStreamlines((value) => !value)}
              />
              <Toggle
                active={showForces}
                label="Force vectors"
                icon={Crosshair}
                onClick={() => setShowForces((value) => !value)}
              />
            </div>
          </section>

          <section className="border-b border-line p-4">
            <div className="flex items-center gap-2">
              <Wind className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.6} />
              <Micro>Live model</Micro>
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
              <Micro>Solver telemetry</Micro>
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
                ['NP ref', `${(mission.neutralPointFraction * 100).toFixed(0)}% c`],
                ['Streamlines', showStreamlines ? '≤16 traces' : 'off'],
                ['Kutta', 'closed TE'],
                ['Viscosity', 'inviscid'],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-baseline justify-between gap-2"
                >
                  <dt className="uppercase tracking-[0.12em]">{label}</dt>
                  <dd className="text-right text-ink-dim">{value}</dd>
                </div>
              ))}
            </dl>

            {separated && (
              <div
                role="status"
                className="mt-3 flex gap-2 rounded border border-alert/30 bg-alert/10 p-2"
              >
                <AlertTriangle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-alert"
                  strokeWidth={1.7}
                />
                <p className="text-[10px] leading-snug text-alert/90">
                  At {labState.alphaDeg.toFixed(1)}°, the empirical stall angle
                  ({stallDeg.toFixed(1)}°) is crossed. The field is still
                  attached potential flow; use the vortex cue as a qualitative
                  warning.
                </p>
              </div>
            )}
          </section>

          <section className="p-4">
            <Micro>Engine contract</Micro>
            <ul className="mt-2 space-y-1.5 text-[10px] leading-snug text-ink-faint">
              <li>Pure-TS solver · no React or DOM imports.</li>
              <li>Deterministic panels, fixed sample grid.</li>
              <li>Mission specs stay data; readiness is computed, never copied.</li>
            </ul>
          </section>
        </aside>
      </main>
    </div>
  );
}
