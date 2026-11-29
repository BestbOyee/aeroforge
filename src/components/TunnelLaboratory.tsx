'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import {
  AlertTriangle,
  Compass,
  Crosshair,
  Gauge,
  Layers,
  RotateCcw,
  Sigma,
  SlidersHorizontal,
  Waves,
  Wind,
} from 'lucide-react';
import katex from 'katex';
import WindTunnelStage from './viewport/WindTunnelStage';
import { isaAtmosphere } from '@/engine/aero/atmosphere';
import { deflectFlap } from '@/engine/aero/flap';
import { TUNNEL_FIELD_COLS, TUNNEL_FIELD_ROWS } from '@/engine/aero/field';
import { camberLineAt, naca4Coordinates, parseNaca4 } from '@/engine/aero/naca';
import { buildTunnelContour, solvePanelMethod } from '@/engine/aero/panel';
import { parasiticDragCoefficient } from '@/engine/aero/polar';
import { DEFAULT_STALL_ANGLE_RAD } from '@/engine/aero/stall';
import { degToRad } from '@/engine/lib/math';

const AIRFOILS = ['0012', '2412', '4412', '0015'];
const TUNNEL_CHORD_M = 1;
const SAMPLE_STATIONS = 84;
const WING_AREA_M2 = 16;
const AIRCRAFT_MASS_KG = 1200;
const REQUIRED_LIFT_N = AIRCRAFT_MASS_KG * 9.80665;
const AERODYNAMIC_CENTRE_FRACTION = 0.25;

function Micro({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`font-mono text-[9px] uppercase tracking-[0.22em] text-ink-faint ${className}`}
    >
      {children}
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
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
    </label>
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
        <Icon className={`h-3.5 w-3.5 ${active ? 'text-signal' : 'text-ink-faint'}`} strokeWidth={1.6} />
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

export default function TunnelLaboratory() {
  const [code, setCode] = useState('2412');
  const [alphaDeg, setAlphaDeg] = useState(4);
  const [speedMps, setSpeedMps] = useState(32);
  const [flapDeg, setFlapDeg] = useState(0);
  const [cgFraction, setCgFraction] = useState(0.22);
  const [showPressure, setShowPressure] = useState(true);
  const [showStreamlines, setShowStreamlines] = useState(true);
  const [showForces, setShowForces] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);

  const atmosphere = useMemo(() => isaAtmosphere(0), []);
  const geometry = useMemo(
    () => naca4Coordinates(parseNaca4(code), SAMPLE_STATIONS),
    [code]
  );
  const alphaRad = degToRad(alphaDeg);
  const flapRad = degToRad(flapDeg);

  const flappedGeometry = useMemo(
    () => deflectFlap(geometry, { deflectionRad: flapRad }),
    [geometry, flapRad]
  );
  const contour = useMemo(
    () => buildTunnelContour(flappedGeometry, alphaRad),
    [flappedGeometry, alphaRad]
  );
  const solution = useMemo(
    () => solvePanelMethod(contour, 0, speedMps),
    [contour, speedMps]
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

  const q = 0.5 * atmosphere.densityKgM3 * speedMps * speedMps;
  const reynolds =
    (atmosphere.densityKgM3 * speedMps * TUNNEL_CHORD_M) /
    atmosphere.dynamicViscosityPaS;
  const mach = speedMps / atmosphere.speedOfSoundMps;
  const profileCd = parasiticDragCoefficient(
    flappedGeometry.spec.thickness,
    reynolds
  );
  const cdTotal = profileCd + Math.abs(solution.cd);
  const liftPerM = q * TUNNEL_CHORD_M * solution.cl;
  const dragPerM = q * TUNNEL_CHORD_M * cdTotal;
  const liftToDrag = cdTotal > 1e-9 ? solution.cl / cdTotal : 0;
  const wingLiftN = q * WING_AREA_M2 * solution.cl;
  const wingLiftKN = wingLiftN / 1000;
  const requiredLiftKN = REQUIRED_LIFT_N / 1000;
  const separated = Math.abs(alphaRad) >= DEFAULT_STALL_ANGLE_RAD;
  const missionMet =
    wingLiftN >= REQUIRED_LIFT_N && alphaDeg < 14 && !separated;
  const wingLiftPct = Math.min(
    100,
    Math.max(0, (wingLiftN / REQUIRED_LIFT_N) * 100)
  );
  const cpFraction = Number.isFinite(solution.centerOfPressureFraction)
    ? solution.centerOfPressureFraction
    : 0.25;
  const staticMargin =
    (AERODYNAMIC_CENTRE_FRACTION - cgFraction) * 100;
  const marginTone =
    staticMargin >= 3 ? 'signal' : staticMargin >= 0 ? 'amber' : 'alert';

  const mathHtml = useMemo(
    () =>
      katex.renderToString(
        String.raw`C_l=\frac{2\Gamma}{Vc}\qquad \Gamma=\oint \gamma\,ds`,
        { throwOnError: false, displayMode: false }
      ),
    []
  );

  return (
    <main className="grid flex-1 grid-cols-1 gap-px bg-line/70 lg:min-h-0 lg:grid-cols-[264px_minmax(0,1fr)_302px] lg:overflow-hidden">
      <aside className="flex flex-col bg-deck lg:min-h-0 lg:overflow-y-auto">
        <section className="border-b border-line p-4">
          <div className="flex items-center justify-between">
            <Micro>Mission 01</Micro>
            <span className="rounded border border-amber/30 bg-amber/10 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.16em] text-amber">
              DRAFT BRIEF
            </span>
          </div>
          <h1 className="mt-2 text-[17px] font-semibold leading-tight tracking-tight text-ink">
            Lift at Rotation
          </h1>
          <p className="mt-2 text-[11.5px] leading-relaxed text-ink-dim">
            A 1,200 kg trainer must unstick at 32 m/s on a 220 m strip. Shape a
            16 m² wing that produces 11.8 kN of lift before 14° of attack.
          </p>
          <dl className="mt-3 grid grid-cols-3 gap-1.5">
            {[
              ['Mass', '1.2 t'],
              ['V rotate', '32 m/s'],
              ['Wing area', '16 m²'],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded border border-line/80 bg-void/50 px-2 py-1.5"
              >
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
                  {label}
                </dt>
                <dd className="mt-0.5 font-mono text-[11px] text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-3 rounded border border-line/80 bg-void/50 px-2.5 py-2">
            <div className="flex items-baseline justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.12em]">
              <span className="text-ink-faint">Wing lift @ {speedMps} m/s</span>
              <span className={missionMet ? 'text-signal' : 'text-amber'}>
                {wingLiftKN.toFixed(1)} / {requiredLiftKN.toFixed(1)} kN
              </span>
            </div>
            <div
              className="mt-1.5 h-1 overflow-hidden rounded-full bg-line/80"
              role="progressbar"
              aria-label="Wing lift toward rotation target"
              aria-valuemin={0}
              aria-valuemax={requiredLiftKN}
              aria-valuenow={Math.min(
                requiredLiftKN,
                Math.max(0, wingLiftKN)
              )}
            >
              <div
                className={`h-full transition-[width] ${missionMet ? 'bg-signal' : 'bg-amber'}`}
                style={{ width: `${wingLiftPct}%` }}
              />
            </div>
            <p className="mt-1 text-[9px] leading-snug text-ink-faint">
              {missionMet
                ? 'Rotation lift target met inside the 14° brief.'
                : separated
                  ? 'Stalled before the target is usable; reduce angle.'
                  : wingLiftN >= REQUIRED_LIFT_N
                    ? 'Target lift reached outside the 14° brief.'
                    : `Need ${(requiredLiftKN - wingLiftKN).toFixed(1)} kN more at this speed.`}
            </p>
          </div>
        </section>

        <section className="hidden border-b border-line p-4 lg:block">
          <Micro>Lesson loop</Micro>
          <ol className="mt-3 space-y-2.5">
            {[
              ['01', 'Visual challenge', 'Mission brief with hard constraints', 'done'],
              ['02', 'Interactive sandbox', 'Direct manipulation + live field', 'active'],
              ['03', 'Stress test & replay', 'Gusts, stall, slow motion', 'queued'],
              ['04', 'Under-the-hood math', 'KaTeX bound to the geometry', 'queued'],
            ].map(([id, title, note, state]) => (
              <li key={id} className="flex gap-2.5">
                <span
                  className={`mt-0.5 font-mono text-[10px] ${
                    state === 'active'
                      ? 'text-signal'
                      : state === 'done'
                        ? 'text-ink-dim'
                        : 'text-ink-faint'
                  }`}
                >
                  {state === 'done' ? '✓' : id}
                </span>
                <div>
                  <div
                    className={`text-[11.5px] font-medium ${
                      state === 'queued' ? 'text-ink-dim' : 'text-ink'
                    }`}
                  >
                    {title}
                  </div>
                  <div className="text-[10px] leading-snug text-ink-faint">{note}</div>
                </div>
              </li>
            ))}
          </ol>
        </section>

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
              <span className="font-mono text-[#ff8fab]">CG diamond</span> — slide the
              mass centre along the chord; watch the static margin.
            </li>
            <li>
              <span className="font-mono text-amber">flap knob</span> — swing the
              trailing-edge knob to deflect the control surface.
            </li>
            <li className="text-ink-faint">
              Scroll to zoom, drag empty space to pan, double-click to reset the
              view.
            </li>
          </ul>
        </section>

        <section className="hidden p-4 lg:block">
          <Micro>Model scope</Micro>
          <p className="mt-2 text-[10.5px] leading-relaxed text-ink-faint">
            Potential flow with a Kutta condition: thickness, camber and flap
            deflection are real, viscosity is not. The red vortex cue appears
            when the empirical stall angle is crossed; it is not a separated-flow
            solve.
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
            cgFraction={cgFraction}
            hingeBody={hingeBody}
            flapKnobBody={flapKnobBody}
            dragCoefficient={cdTotal}
            showPressure={showPressure}
            showStreamlines={showStreamlines}
            showForces={showForces}
            separated={separated}
            onAlphaChange={setAlphaDeg}
            onCgChange={setCgFraction}
            onFlapChange={setFlapDeg}
            resetSignal={resetSignal}
          />
        </div>

        <div className="mt-2 grid grid-cols-3 gap-1.5 md:grid-cols-6">
          <Metric label="Cl panel" value={solution.cl.toFixed(3)} tone="signal" />
          <Metric label="Cd total" value={cdTotal.toFixed(4)} />
          <Metric label="L / D" value={liftToDrag.toFixed(1)} />
          <Metric
            label="Wing lift"
            value={(wingLiftN / 1000).toFixed(1)}
            unit="kN"
            tone={missionMet ? 'signal' : 'amber'}
          />
          <Metric
            label="CP"
            value={`${(cpFraction * 100).toFixed(1)}% c`}
          />
          <Metric
            label="Static margin"
            value={`${staticMargin >= 0 ? '+' : ''}${staticMargin.toFixed(1)}% c`}
            tone={marginTone}
          />
        </div>
        <p className="mt-1.5 px-1 font-mono text-[9px] leading-snug text-ink-faint">
          Static margin = x_AC − x_CG, with the aerodynamic centre at 25% c.
          The moving CP is the lift centroid, not the stability reference.
        </p>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-line/70 bg-deck/60 px-3 py-2">
          <div className="flex items-center gap-2">
            <Sigma className="h-3.5 w-3.5 text-ink-faint" />
            <span className="text-[10.5px] text-ink-dim">
              Hess–Smith solve on every control change; field and streamlines are
              derived caches.
            </span>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-faint">
            {solution.midpoints.length} panels · {flapDeg.toFixed(1)}° flap
          </span>
        </div>
      </section>

      <aside className="flex flex-col bg-deck lg:min-h-0 lg:overflow-y-auto">
        <section className="border-b border-line p-4">
          <div className="flex items-center justify-between">
            <Micro>Controls</Micro>
            <button
              type="button"
              onClick={() => setResetSignal((value) => value + 1)}
              className="flex items-center gap-1 rounded border border-line px-1.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint transition-colors hover:border-signal/40 hover:text-signal"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.7} />
              Reset view
            </button>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-1">
            {AIRFOILS.map((airfoil) => (
              <button
                key={airfoil}
                type="button"
                aria-pressed={code === airfoil}
                onClick={() => setCode(airfoil)}
                className={`rounded border px-1 py-1.5 font-mono text-[10px] transition-colors ${
                  code === airfoil
                    ? 'border-signal/40 bg-signal/10 text-signal'
                    : 'border-line/80 bg-void/40 text-ink-dim hover:border-line'
                }`}
              >
                {airfoil}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3.5">
            <Slider
              label="Angle of attack"
              value={alphaDeg}
              min={-8}
              max={18}
              step={0.1}
              display={`${alphaDeg.toFixed(1)}°`}
              onChange={setAlphaDeg}
            />
            <Slider
              label="Tunnel speed"
              value={speedMps}
              min={12}
              max={58}
              step={1}
              display={`${speedMps} m/s`}
              onChange={setSpeedMps}
            />
            <Slider
              label="Flap deflection"
              value={flapDeg}
              min={-12}
              max={28}
              step={0.5}
              display={`${flapDeg.toFixed(1)}°`}
              onChange={setFlapDeg}
            />
            <Slider
              label="Centre of gravity"
              value={cgFraction}
              min={0.12}
              max={0.45}
              step={0.005}
              display={`${(cgFraction * 100).toFixed(1)}% c`}
              onChange={setCgFraction}
            />
          </div>
        </section>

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
              <span className="text-ink-dim">{solution.gamma.toExponential(3)}</span>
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

        <section className="p-4">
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
              ['SM ref', 'x_AC = 0.25c'],
              ['Streamlines', showStreamlines ? '≤16 traces' : 'off'],
              ['Kutta', 'closed TE'],
              ['Viscosity', 'inviscid'],
            ].map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-2">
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
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-alert" strokeWidth={1.7} />
              <p className="text-[10px] leading-snug text-alert/90">
                At {alphaDeg.toFixed(1)}°, the empirical stall angle (15°) is
                crossed. The field is still attached potential flow; use the
                vortex cue as a qualitative warning.
              </p>
            </div>
          )}
        </section>

        <section className="border-t border-line p-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-ink-faint" strokeWidth={1.6} />
            <Micro>Engine contract</Micro>
          </div>
          <ul className="mt-2 space-y-1.5 text-[10px] leading-snug text-ink-faint">
            <li>Pure-TS solver · no React or DOM imports.</li>
            <li>Deterministic panels, fixed sample grid.</li>
            <li>GPU draws typed snapshots, never JSX state.</li>
          </ul>
        </section>
      </aside>
    </main>
  );
}
