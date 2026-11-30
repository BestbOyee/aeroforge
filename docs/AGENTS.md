# AeroForge — agent notes

Operational notes for any new chat working on AeroForge. Read this file and
`docs/architecture.md` before changing code. `architecture.md` owns product and
system design; this file owns the practical map, contracts, commands and traps.

## What the project is

A browser aerospace lab for high-school engineering, built on _Explore First,
Formalize Second_. Track 01 is aerodynamics and a virtual wind tunnel with a
seven-mission campaign. The current product direction is a calm, Khan
Academy–style guided lesson experience, not a cockpit full of unlabelled
sliders.

## Commands

```bash
npm install
npm run dev        # Next.js 16 dev server
npm test           # Vitest, node environment
npm run typecheck  # tsc --noEmit
npm run build      # Next production build (Turbopack)
```

Run `npm test`, `npm run typecheck` and `npm run build` before calling a
structural change done. The suite is currently **88 tests across 17 files**.

## Hard architecture rules

1. `src/engine/` is pure TypeScript. It may import only `engine/`, `lib/` and
   standard JS. No React, no DOM, no PixiJS, no `window`, no worker globals.
2. `src/engine/` must stay deterministic: no `Date.now()`, no `Math.random()`,
   no wall-clock timing in solvers. Fixed-step integration and recorded frames
   are the replay contract.
3. Engine modules use SI units and radians internally. Convert to degrees and
   display units only at the UI edge.
4. Mission copy, defaults, presets, targets, flight scenarios, manual equations
   and quizzes live in `src/engine/levels/` as data. Never copy pass/fail rules
   or physics into a React component.
5. The viewport reads engine snapshots and owns rendering/RAF only. Solver math
   must not run inside a React render.
6. Preserve existing public contracts and tests. New tutor/quiz fields must be
   optional and additive unless a migration is explicitly planned.
7. Use the existing Tailwind tokens (`signal`, `amber`, `alert`, `ink`,
   `ink-dim`, `ink-faint`, `deck`, `void`, `raised`, `line`) and the existing
   dark lab visual language. Do not add a component library.

## Directory map

```
src/
  app/                       Next App Router shell, metadata, global CSS
  components/
    TunnelLaboratory.tsx     campaign orchestrator: mission/lab state, solve, layout
    lab/                     campaign bar, mission panel, control rail,
                             readiness card, polar plots, formatting helpers
    viewport/
      WindTunnelStage.tsx    PixiJS 8 host; RAF loop, handles, worker bridge
  engine/                    pure TS
    aero/                    naca, atmosphere, polar, stall, panel, field,
                             flap, flapEffects, curves
    flight/                  stability, integrator, replay, gusts,
                             controlSchedule
    levels/                  campaign data + graders (source of truth)
      missions/              01-why-wings.ts … 07-efficiency.ts
      types.ts               LabState, MissionDefinition, quiz/manual types
      aircraft.ts            track constants, wing/atmosphere/flight-spec builders
      evaluateLab.ts         LabMetrics + readiness checks
      evaluateFlight.ts      flight metrics, verdict, failure diagnosis
      evaluateQuiz.ts        numeric/choice/lab grading
      index.ts               CAMPAIGN, missionById, preset helpers, re-exports
  lib/                       units, formatting, palette, progress storage
  workers/                   tunnel field/streamline worker adapter
docs/
  architecture.md            design, phase history, current plan + roadmap
  AGENTS.md                  this file
```

## Core data contracts

### Lab state

`LabState` (`src/engine/levels/types.ts`):

```ts
{
  airfoilCode: string;   // NACA 4-digit, e.g. '2412'
  alphaDeg: number;
  speedMps: number;
  flapDeg: number;
  altitudeM: number;
  cgFraction: number;    // fraction of chord, e.g. 0.32
}
```

`TRACK01_AIRCRAFT` is fixed at 1,200 kg, 8 m span, 2 m chord, 16 m² area,
1,800 kg·m² pitch inertia. Required lift is `mass × g ≈ 11.8 kN`.

### Mission definition

`MissionDefinition` contains `id`, `slug`, `title`, `eyebrow`, `scenario`,
`objective`, `unlockedControls`, `defaults`, `presets`, `targets`,
`neutralPointFraction`, optional `prediction`, `flight`, `manual`, `quizzes`.

- `unlockedControls` is the gating contract for the lab.
- `presets[].state` is a **partial** `LabState`; merge it over
  `mission.defaults` with `stateForPreset`.
- Every mission currently uses `neutralPointFraction: 0.42`.
- `staticMarginPct = (neutralPointFraction - cgFraction) × 100`.
- `missionById` throws on an unknown id; campaign ids are 1–7.

### Graders

- `evaluateLab(mission, state)` → `{ metrics, checks, passed }`. The UI must use
  this instead of recomputing readiness. `LabMetrics` includes lift, drag, CL,
  CD, L/D, static margin, stall margin, density ratio, wing loading, `stalled`.
- `runFlightScenario(mission, state)` → deterministic `{ result, spec, initial }`.
- `evaluateFlight(mission, state, run)` → `{ passed, metrics, checks, failure?,
  frames, initial, spec }`. `failure` already carries `code`, `title`,
  `timeSec`, `frameIndex`, `explanation` and `advice`; use it for the Black Box
  "Jump to Failure" and Flight Coach instead of re-deriving a diagnosis.
- `gradeQuiz(question, response, context)` handles numeric tolerance, choice
  questions and live-lab targets. Numeric responses are `number`; choice
  responses are the option index; unanswered is `null`.

### Progress

`src/lib/progress.ts` persists under `aeroforge.track01.progress.v1`:

```ts
{ labCleared: number[]; flightPassed: number[]; quizMastery: string[] }
```

Only `markLabCleared` exists today. Flight pass and quiz mastery are represented
in the record but still need write helpers when those modes ship. Sandbox
sessions are intentionally **not** recorded.

## Current UI state

- `TunnelLaboratory.tsx` is the campaign shell. It owns the selected mission,
  `LabState`, sandbox, preset/prediction selection, layer toggles and the
  Pixi reset signal.
- `CampaignBar` renders the seven mission chips, the mode switch and the
  Sandbox/Unlock All toggle. Flight and Manual tabs are disabled placeholders
  labelled P3/P4.
- `MissionPanel` renders the brief, readiness progress, presets and the
  intuition prediction.
- `ControlRail` renders all six controls, gated by `unlockedControls`. Locked
  rows name the mission that unlocks them.
- `ReadinessCard` renders per-target actual vs required from `evaluateLab` and
  the next-mission button.
- `PolarPlots` renders CL–α and CL–CD SVGs from `sweepPolar` with the current
  point marked.
- `WindTunnelStage` accepts optional `alphaEnabled`, `cgEnabled`, `flapEnabled`;
  locked handles are inert. It owns zoom/pan, the field worker, particles and
  the α/CG/flap handles.
- Flight Test, Black Box, Field Manual and quizzes have **no UI yet**. The
  engine data and graders for them are complete.

## Numeric and UI gotchas

- Control ranges: α `-8..18`, speed `12..75 m/s`, altitude `0..3500 m`, flap
  `-12..28`, CG rail `0.12..0.5`. The viewport CG drag clamps to `0.12..0.45`,
  so Mission 6's `aft-cargo` preset (`cgFraction: 0.5`) can be applied by preset
  but not dragged to in the canvas.
- `densityRatio` is density relative to sea level; it is not the same as
  altitude.
- `stalled` targets use `comparator: 'eq'` with a boolean value; all numeric
  comparisons are `min`/`max`/`eq`.
- A mission's default state is required to fail at least one readiness target.
  The documented solution preset is required to pass both the lab and flight
  gates. `campaign.test.ts` enforces this through its `SOLUTIONS` map.
- Flight rules are expressed in base units (radians, metres, m/s) even when the
  label shows degrees.
- `WindTunnelStage` uses fixed visual handles for α, CG and flap only. Shape,
  speed and altitude are rail-only controls.
- The pressure field and streamlines run in `src/workers/tunnelWorker.ts`; the
  engine never imports the worker.
- `prefers-reduced-motion` is already respected in the viewport particle loop.
  Any new "Show Me" animation must respect it too.
- Progress storage swallows quota/private-mode errors by design.

## Testing conventions

- Vitest runs in node; there is no DOM test environment configured. Test pure
  helpers, graders and data invariants rather than React rendering unless the
  setup is deliberately extended.
- Prefer textbook/reference values and deterministic assertions.
- When adding a mission: add it to `CAMPAIGN`, give it a unique sequential id and
  slug, make defaults fail, provide a solution preset, make its flight scenario
  pass, ensure quizzes grade correctly, and update `SOLUTIONS` in
  `campaign.test.ts`.
- When adding a tutor/quiz field: make it optional, add a test for the fallback
  path, and keep all existing mission object literals valid.

## Documentation rule

Anything a new chat needs to know about the code or project belongs in
`docs/AGENTS.md`. Structural or product decisions, phase status and the roadmap
belong in `docs/architecture.md`. Update both when a phase ships; do not leave
status claims in either file stale.

## Current phase

- Phases 1 and 2 (engine + campaign data + lab shell) are implemented.
- Phase 2 is visually incomplete: NP/CG viewport warnings, the pressure legend
  and the mission micro-task banner are still open, and the layout has not been
  browser-verified at desktop and mobile widths.
- The adopted v2 plan replaces the remaining Phase 2–5 UI assumptions with a
  guided Khan-style tutor flow. See "Guiding plan v2" and "Execution roadmap v2"
  in `docs/architecture.md`.
