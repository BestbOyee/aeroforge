'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import WindTunnelStage from './viewport/WindTunnelStage';
import CourseDrawer from './lab/CourseDrawer';
import LessonPane from './lab/LessonPane';
import WorkspaceBar from './lab/WorkspaceBar';
import ExplorerPanel from './lab/ExplorerPanel';
import { formatMetricValue } from './lab/format';
import { deflectFlap } from '@/engine/aero/flap';
import { camberLineAt, naca4Coordinates, parseNaca4 } from '@/engine/aero/naca';
import { buildTunnelContour, solvePanelMethod } from '@/engine/aero/panel';
import { parasiticDragCoefficient } from '@/engine/aero/polar';
import { degToRad } from '@/engine/lib/math';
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
import {
  loadProgress,
  markLabCleared,
  type TrackProgress,
} from '@/lib/progress';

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
const EMPTY_PROGRESS: TrackProgress = {
  labCleared: [],
  flightPassed: [],
  quizMastery: [],
};
const DEMO_DURATION_MS = 800;

type NumericLabKey =
  | 'alphaDeg'
  | 'speedMps'
  | 'flapDeg'
  | 'altitudeM'
  | 'cgFraction';

const DEMO_NUMERIC_KEYS: readonly NumericLabKey[] = [
  'alphaDeg',
  'speedMps',
  'flapDeg',
  'altitudeM',
  'cgFraction',
];

function roundDemoValue(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function Stat({
  label,
  value,
  tone = 'ink',
}: {
  label: string;
  value: string;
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
    <div className="bg-deck px-3 py-2.5">
      <div className="text-[10px] text-ink-faint">{label}</div>
      <div className={`mt-0.5 text-[15px] font-medium ${toneClass}`}>
        {value}
      </div>
    </div>
  );
}

function isWideViewport(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(min-width: 1280px)').matches
  );
}

export default function TunnelLaboratory() {
  const [missionId, setMissionId] = useState(1);
  const mission = missionById(missionId);
  const [labState, setLabState] = useState<LabState>(() => missionById(1).defaults);
  const [sandbox, setSandbox] = useState(false);
  const [presetId, setPresetId] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<number | null>(null);
  const [progress, setProgress] = useState<TrackProgress>(EMPTY_PROGRESS);
  const [showPressure, setShowPressure] = useState(true);
  const [showStreamlines, setShowStreamlines] = useState(true);
  const [showForces, setShowForces] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [demoRunning, setDemoRunning] = useState(false);
  const demoRafRef = useRef<number | null>(null);
  const [isWide, setIsWide] = useState(true);
  const [desktopDrawerOpen, setDesktopDrawerOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [explorerOpen, setExplorerOpen] = useState(false);

  const atmosphere = useMemo(() => atmosphereForState(labState), [labState]);
  const wing = useMemo(() => wingForState(labState), [labState]);
  const evaluation = useMemo(
    () => evaluateLab(mission, labState),
    [mission, labState]
  );
  const { metrics } = evaluation;
  const unlocked = sandbox ? ALL_CONTROLS : mission.unlockedControls;

  useEffect(() => {
    setProgress(loadProgress());
  }, []);

  useEffect(
    () => () => {
      if (demoRafRef.current !== null) {
        cancelAnimationFrame(demoRafRef.current);
      }
    },
    []
  );

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1280px)');
    const sync = () => setIsWide(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const requested = Number(
      new URLSearchParams(window.location.search).get('mission')
    );
    if (
      Number.isInteger(requested) &&
      requested >= 1 &&
      requested <= CAMPAIGN.length
    ) {
      selectMission(requested);
    }
    // The mission should be applied once, from the incoming URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (sandbox || !evaluation.passed) return;
    const labCleared = markLabCleared(mission.id);
    setProgress((current) =>
      current.labCleared.includes(mission.id)
        ? current
        : { ...current, labCleared }
    );
  }, [evaluation.passed, mission.id, sandbox]);

  useEffect(() => {
    if (isWide || (!mobileDrawerOpen && !explorerOpen)) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isWide, mobileDrawerOpen, explorerOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (explorerOpen) {
        setExplorerOpen(false);
        return;
      }
      if (mobileDrawerOpen) setMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [explorerOpen, mobileDrawerOpen]);

  const geometry = useMemo(
    () =>
      naca4Coordinates(parseNaca4(labState.airfoilCode), SAMPLE_STATIONS),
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
  const profileCd = parasiticDragCoefficient(
    flappedGeometry.spec.thickness,
    reynolds
  );
  const panelCd = profileCd + Math.abs(solution.cd);
  const q = 0.5 * atmosphere.densityKgM3 * labState.speedMps * labState.speedMps;
  const liftPerM = q * TUNNEL_CHORD_M * solution.cl;
  const dragPerM = q * TUNNEL_CHORD_M * panelCd;
  const separated = metrics.stalled;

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
  const stallTone: 'ink' | 'amber' | 'alert' =
    metrics.stallMarginDeg < 0
      ? 'alert'
      : metrics.stallMarginDeg < 2
        ? 'amber'
        : 'ink';
  const marginTone: 'signal' | 'amber' | 'alert' =
    metrics.staticMarginPct >= 5
      ? 'signal'
      : metrics.staticMarginPct >= 0
        ? 'amber'
        : 'alert';

  const drawerActive = isWide ? desktopDrawerOpen : mobileDrawerOpen;
  const activeStepCount = mission.tutor?.length ?? 0;
  const nextMission = CAMPAIGN.find((item) => item.id === mission.id + 1);

  function cancelDemo() {
    if (demoRafRef.current !== null) {
      cancelAnimationFrame(demoRafRef.current);
      demoRafRef.current = null;
    }
    setDemoRunning(false);
  }

  function runDemo(demo: Partial<LabState>) {
    cancelDemo();
    setPresetId(null);

    const immediate: Partial<LabState> = {};
    if (demo.airfoilCode !== undefined) {
      immediate.airfoilCode = demo.airfoilCode;
    }

    const targets: { key: NumericLabKey; from: number; to: number }[] = [];
    for (const key of DEMO_NUMERIC_KEYS) {
      const to = demo[key];
      if (typeof to === 'number') {
        targets.push({ key, from: labState[key], to });
      }
    }

    if (Object.keys(immediate).length > 0) {
      setLabState((state) => ({ ...state, ...immediate }));
    }
    if (targets.length === 0) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reduceMotion) {
      setLabState((state) => {
        const next = { ...state };
        for (const { key, to } of targets) next[key] = to;
        return next;
      });
      return;
    }

    const start = performance.now();
    setDemoRunning(true);

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / DEMO_DURATION_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      setLabState((state) => {
        const next = { ...state };
        for (const { key, from, to } of targets) {
          next[key] =
            progress >= 1 ? to : roundDemoValue(from + (to - from) * eased);
        }
        return next;
      });

      if (progress < 1) {
        demoRafRef.current = requestAnimationFrame(tick);
      } else {
        demoRafRef.current = null;
        setDemoRunning(false);
      }
    };

    demoRafRef.current = requestAnimationFrame(tick);
  }

  function changeStep(index: number) {
    cancelDemo();
    setStepIndex(index);
  }

  function selectMission(id: number) {
    cancelDemo();
    const next = missionById(id);
    setMissionId(id);
    setLabState({ ...next.defaults });
    setPresetId(null);
    setPrediction(null);
    setSandbox(false);
    setStepIndex(0);
    setResetSignal((value) => value + 1);
    setMobileDrawerOpen(false);
    setExplorerOpen(false);
  }

  function updateState(patch: Partial<LabState>) {
    cancelDemo();
    setLabState((state) => ({ ...state, ...patch }));
    setPresetId(null);
  }

  function applyPreset(preset: (typeof mission.presets)[number]) {
    cancelDemo();
    setLabState(stateForPreset(mission, preset));
    setPresetId(preset.id);
  }

  function toggleDrawer() {
    if (isWideViewport()) {
      setDesktopDrawerOpen((open) => !open);
      return;
    }
    if (mobileDrawerOpen) {
      setMobileDrawerOpen(false);
      return;
    }
    setExplorerOpen(false);
    setMobileDrawerOpen(true);
  }

  function closeDrawer() {
    if (isWideViewport()) {
      setDesktopDrawerOpen(false);
      return;
    }
    setMobileDrawerOpen(false);
  }

  function openExplorer() {
    setExplorerOpen(true);
    setMobileDrawerOpen(false);
  }

  function toggleExplorer() {
    if (explorerOpen) {
      setExplorerOpen(false);
      return;
    }
    openExplorer();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <WorkspaceBar
        mission={mission}
        sandbox={sandbox}
        drawerActive={drawerActive}
        explorerOpen={explorerOpen}
        onToggleDrawer={toggleDrawer}
        onToggleExplorer={toggleExplorer}
      />

      <div className="relative flex min-h-0 flex-1 lg:overflow-hidden">
        {mobileDrawerOpen && (
          <button
            type="button"
            aria-label="Close course drawer"
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 z-40 bg-void/70 backdrop-blur-[2px] xl:hidden"
          />
        )}

        <CourseDrawer
          missions={CAMPAIGN}
          activeId={missionId}
          progress={progress}
          activeStep={stepIndex}
          activeStepCount={activeStepCount}
          sandbox={sandbox}
          desktopOpen={desktopDrawerOpen}
          mobileOpen={mobileDrawerOpen}
          onSelect={selectMission}
          onSandboxChange={setSandbox}
          onClose={closeDrawer}
        />

        <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <LessonPane
            mission={mission}
            evaluation={evaluation}
            stepIndex={stepIndex}
            prediction={prediction}
            demoRunning={demoRunning}
            nextMission={nextMission}
            onStepIndexChange={changeStep}
            onPredict={setPrediction}
            onOpenExplorer={openExplorer}
            onSelectMission={selectMission}
            onRunDemo={runDemo}
          />

          <section className="flex min-h-[440px] flex-1 flex-col bg-void p-4 lg:min-h-0">
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <span className="text-[11px] font-medium text-ink-faint">
                Live wind tunnel
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  separated
                    ? 'bg-alert/10 text-alert'
                    : 'bg-signal/10 text-signal'
                }`}
              >
                {separated ? 'Airflow broken away' : 'Smooth airflow'}
              </span>
            </div>

            <div className="relative min-h-[360px] flex-1 lg:min-h-0">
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

            <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line/60 bg-line/60 sm:grid-cols-4">
              <Stat
                label="Lift"
                value={`${(metrics.liftN / 1000).toFixed(1)} kN`}
                tone={liftTone}
              />
              <Stat
                label="Lift coefficient"
                value={metrics.cl.toFixed(3)}
                tone="signal"
              />
              <Stat
                label="Before stall"
                value={formatMetricValue(
                  'stallMarginDeg',
                  metrics.stallMarginDeg
                )}
                tone={stallTone}
              />
              <Stat
                label="Balance margin"
                value={formatMetricValue(
                  'staticMarginPct',
                  metrics.staticMarginPct
                )}
                tone={marginTone}
              />
            </div>
          </section>
        </main>

        <ExplorerPanel
          open={explorerOpen}
          onClose={() => setExplorerOpen(false)}
          mission={mission}
          evaluation={evaluation}
          presetId={presetId}
          onApplyPreset={applyPreset}
          state={labState}
          metrics={metrics}
          unlocked={unlocked}
          onChange={updateState}
          onResetView={() => setResetSignal((value) => value + 1)}
          wing={wing}
          atmosphere={atmosphere}
          panelCd={panelCd}
          liftPerM={liftPerM}
          dragPerM={dragPerM}
          solution={solution}
          mathHtml={mathHtml}
          nextMission={nextMission}
          onSelectMission={selectMission}
          showPressure={showPressure}
          showStreamlines={showStreamlines}
          showForces={showForces}
          onTogglePressure={() => setShowPressure((value) => !value)}
          onToggleStreamlines={() => setShowStreamlines((value) => !value)}
          onToggleForces={() => setShowForces((value) => !value)}
          sandbox={sandbox}
        />
      </div>
    </div>
  );
}
