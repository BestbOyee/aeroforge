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
structural change done. The suite is currently **100 tests across 18 files**.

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
  app/                       Next App Router: / course home, /lab laboratory
  components/
    HomeScreen.tsx           course home, progress CTA, seven lesson links
    TunnelLaboratory.tsx     R2 orchestrator: lesson/lab state, solve, shell
    lab/
      CourseDrawer.tsx       lessons, progress, badges, Sandbox switch
      LessonPane.tsx         step progress, tutor copy, prediction, goal meter
      WorkspaceBar.tsx       Home link, mission context, Lessons/Explorer toggles
      ExplorerPanel.tsx      slide-over with the full cockpit and telemetry
      MissionPanel.tsx       brief, presets, prediction
      ControlRail.tsx        gated controls
      ReadinessCard.tsx      live target checks and next mission
      PolarPlots.tsx         CL–α and CL–CD SVGs
      format.ts / ui.tsx     metrics, control labels, shared section label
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
      tutor.ts               tutor conditions, callouts, goal and step completion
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
`neutralPointFraction`, optional `prediction`, `flight`, `manual`, `quizzes`
and optional `tutor`.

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

### Tutor contract (R0/R1, additive)

`MissionDefinition.tutor?: readonly TutorStep[]` carries the guided lesson
graph. Missions without it keep the existing lab-only flow; Missions 02–07 are
currently undefined so the UI must handle both cases.

Step kinds:

- `try` — one control-focused prompt with optional `demo` (partial `LabState` for
  "Show Me") and optional `completeWhen`.
- `predict` — renders the mission's `prediction` question.
- `observe` — free exploration with reactive callouts and an optional
  `completeWhen` gate (Mission 01 uses it for "lift beats weight").
- `equation` — points at `manual[manualSectionIndex].equations[manualEquationIndex]`.
- `goal` — owns `targets: readonly ReadinessTarget[]` plus optional `demo`.
- `flight` — hands off to the Flight Test view (no mission uses it until R6).
- `recap` — closing step with authored `points[]`; always advanceable, and the
  footer offers "Next lesson" when a following mission exists.

`TutorCondition` is a serializable `{ metric, comparator, value }` comparison
over `LabMetrics`, or an `all`/`any` composition. `TutorCallout` adds a `tone`
and plain-English `text`. Use the helpers in `src/engine/levels/tutor.ts`:
`evaluateTutorCondition`, `activeTutorCallouts`, `tutorStepTargets`,
`tutorStepChecks`, `tutorStepComplete`. Do not reimplement thresholds in React.

Quiz types now also accept optional `hints?: readonly string[]` and
`solution?: string`; the original `hint`/`explanation` remains the first
fallback. Mission 01
authors all three quiz hint sets as the reference.

Mission 01 has a six-step script (`tilt → predict → observe → equation → goal →
recap`). Its goal targets reuse the mission's `ROTATION_TARGETS`, so readiness
and tutor completion cannot drift. The observe gate is the same lift threshold
as the goal, so the takeoff step can open already satisfied — treat it as the
formal confirmation of the mission gate, not a fresh task.

### Progress

`src/lib/progress.ts` persists under `aeroforge.track01.progress.v1`:

```ts
{ labCleared: number[]; flightPassed: number[]; quizMastery: string[] }
```

Only `markLabCleared` exists today. Flight pass and quiz mastery are represented
in the record but still need write helpers when those modes ship. Sandbox
sessions are intentionally **not** recorded.

## Current UI state (R2 shell + R3 slice)

- `/` renders `HomeScreen`: a calm course intro, a Continue/Start CTA based on
  `loadProgress`, and seven lesson links to `/lab?mission=N`. The header opens
  the current next lesson, not a bare lab. `/lab` renders `TunnelLaboratory`;
  it reads `?mission=` once on mount and accepts only integer ids 1–7.
- `TunnelLaboratory.tsx` is the orchestrator. It owns the selected mission,
  `LabState`, full `TrackProgress`, sandbox, preset/prediction selection, step
  index, layer toggles, desktop/mobile drawer state, Explorer state, Escape and
  scroll-lock behavior, the Show Me animation controller, and the Pixi reset
  signal. The course drawer starts closed so the first view is the lesson and
  tunnel.
- `WorkspaceBar` is the top strip: an explicit Home link, mission context,
  Lessons toggle and Explorer toggle. There is no Flight/Manual mode switch;
  those views stay absent until R6/R7 rather than appearing as disabled tabs.
  On narrow screens the lesson title is hidden to keep the three controls
  readable; the lesson pane already names the mission.
- `CourseDrawer` is the left course list: lesson rows, lab-clear checks, step
  pips for the active lesson, Flight/Quiz badges, overall progress and the
  Sandbox switch. Closed by default. It is static at 1280px and above; below
  that it opens as a fixed overlay so a 1024px laptop keeps the full stage.
- `LessonPane` is the centre-left lesson column (`lg:w-[390px]`): `Step n of m`,
  progress bar, tutor title/body, a live callout strip, prediction choices,
  KaTeX equation reveal, goal meter, recap points, Show Me when a step authors
  `demo`, and Back/Explorer/Next/Review/Next lesson. Next is disabled for gated
  `try`/`observe`/`goal` steps until `tutorStepComplete` is true, and for an
  unanswered `predict` step; a short footer note says which. It intentionally
  has no scenario box or focus-control chips; type is normal small text rather
  than micro mono labels. For Missions 02–07 it falls back to a single `goal`
  step built from `mission.objective`/`mission.targets`, with their prediction
  rendered in the same column.
- `ExplorerPanel` is the slide-over cockpit: `MissionPanel`, `ReadinessCard`,
  `ControlRail`, `PolarPlots`, layer toggles, live-model stats, solver telemetry,
  direct-manipulation notes and model scope. The main stage keeps only the
  viewport, a four-stat row and a compact live-airflow label.
- `MissionPanel` renders the brief, readiness progress and presets. It does
  **not** render the prediction; that lives only in `LessonPane`. `ControlRail`
  gates all six controls by `unlockedControls` and names the unlocking mission
  on locked rows; `ReadinessCard` renders target actual vs required from
  `evaluateLab` plus the next-mission button.
- `WindTunnelStage` accepts optional `alphaEnabled`, `cgEnabled`, `flapEnabled`;
  locked handles are inert. It owns zoom/pan, the field worker, particles and
  the α/CG/flap handles. Its HUD is only a small pressure legend and the zoom
  controls; FPS/WebGL/DPR/solver badges, corner brackets and long drag hints
  were removed, and it no longer re-renders on a telemetry timer.
- Flight Test, Black Box, Field Manual and quizzes have **no UI yet**. The
  engine data and graders for them are complete.
- Mission 01 renders a gated prediction (with retry), live callouts, the
  equation, the goal meter, Show Me, the recap and completion gating. The
  badge reads **Goal met** until the final step, then **Cleared**.
- Visual verification (2026-11-29): headless Chrome plus CDP mobile emulation
  checked `/` and `/lab` at 1366×768, 1280×768, 1024×768 and 390×844. All
  reported `scrollWidth === innerWidth` with no overflowing elements. The open
  drawer was also checked at 1024 (overlay), 1280 (static) and 390 (sheet),
  plus Explorer at 1366. Show Me and gated Next were checked at 1366 and 390
  with no horizontal overflow. Re-run this when changing shell breakpoints.

### Browser review (2026-11-29, 1440×900 / 1280×800 / 1024×768 / 390×844)

A second pass drove all six Mission 01 steps, Show Me, the gated Next, the goal
meter, the drawer, Explorer and Missions 02/03. The shell is stable and calm;
what is missing is a teaching loop that closes and a viewport that stays
readable. Full rationale is in "Revised plan after browser review" in
`docs/architecture.md`.

- **Prediction is asked twice and can be skipped.** Mission 01 step 2 renders
  it in `LessonPane` (`PredictionCheck`) and again in `MissionPanel` under
  "Predict first". Next is enabled before an answer because only `try`/`goal`
  steps are gated. Missions 02–07 have their prediction only inside Explorer.
- **Callouts are authored but not rendered.** `m1-observe-lift` has
  `m1-lift-beats-weight`, `m1-near-stall` and `m1-stalled`; `m1-goal-rotation`
  has `m1-goal-met`. `activeTutorCallouts` is exported and tested but no
  component imports it. The only stall feedback is the stage chip
  ("Airflow broken away", red) at `TunnelLaboratory.tsx`.
- **Mission 01 step 6 is a stub.** It reads "The flight test is not open yet."
  and `evaluation.passed` already shows **Cleared** from step 5, so the lesson
  ends on an unavailable feature.
- **Phones separate the prompt from the wing.** At 390×844 the lesson pane ends
  at 525 px, the canvas starts at 578 px (676 px on the goal step) and ends at
  936 px, so the tunnel is below the fold while the student is told to watch it.
- **The desktop pane is underfilled.** 390 px pane, content ending 350–600 px,
  nav pinned near the bottom: 200–450 px of empty column at 1440×900.
- **Wing labels collide.** CP%, CG%, the drag arrow and the flap knob crowd the
  trailing edge; at 1024 and 390 the CP label overlaps the chord and comes
  within a few pixels of CG. The α-handle line crosses the lift arrow.
- **Small type.** Stat labels are 10 px mono uppercase; stage status and the
  pressure legend are 11 px.
- **Internal voice survives.** Tutor-less missions show "This lesson is in
  brief mode for now." with `Step 1 of 1` and Review.

**R3.5 delivered (2026-11-29):**

- Prediction has one surface: `PredictionCheck` renders on the `predict` step
  and in the fallback brief; `MissionPanel` no longer asks it. Next is locked
  until an answer, a wrong answer offers "Try another answer", and answering
  the question is the only way past step 2.
- `activeTutorCallouts` is rendered as a tone-coloured strip under the step
  body. It is suppressed when a completed step already shows `successText`, so
  the goal and tilt steps do not stack two green explanations.
- `m1-observe-lift` now has `completeWhen` (`liftN ≥ 11.8 kN` and attached), so
  step 3 is a task. Because that equals the goal, step 5 can open at 3 of 3.
- Step 6 is a `recap` with four authored points and a "Next lesson" footer to
  Mission 02. The `flight` step kind remains for R6 but no mission uses it.
- The lesson badge reads "Goal met" until the last step and "Cleared" on it.
- 100 tests across 18 files, typecheck and build pass; the flow was
  browser-checked end to end at 1440×900.
- **Still open from R3.5:** the phone stage-above-fold change. At 390×844 the
  canvas still starts at 578 px; it is now tracked with R4.

**Next steps, in order** (detail and exit gates in `docs/architecture.md`):

1. **R4 — viewport legibility:** de-collide CP/CG, zoom the default framing to
   a ~40% chord, make the stall state obvious, emphasise the step's focus
   control, lift the stat labels to 11 px, and keep prompt and stage together
   at 390×844.
2. **R5 — missions 02–07:** author four to seven steps each, drop the brief-mode
   copy (the prediction now already sits in the lesson).
3. **R6/R7/R8:** Flight Test and Black Box, Field Manual and quizzes, then the
   full verification pass.

Do not add a floating callout over the canvas, a second prediction UI, or a
second simulation for the stall cue. Keep every threshold in `engine/levels/`.

## Copy style

- Write for a student with **zero aerospace background**. Explain the effect
  before naming the engineering term.
- Use the plain control names from `controlLabel`: Wing Tilt (Angle of Attack),
  Airspeed, Wing Shape, Flap Angle, Flying Altitude, Balance Point (CG).
- Prefer “stall point”, “airflow breaks away” and “low-pressure patch” over
  unexplained “separation”, “alpha” or “dynamic pressure”. Introduce a symbol
  in words before showing its equation.
- Keep tutor step bodies to one or two short sentences. Callouts should say what
  the student is seeing and why it matters.
- Do not expose internal milestone labels (R3/R6), storage keys or “still being
  authored” language in learner-facing UI. Use “coming soon” or “not open yet”.
- Mission 01 is the reference voice; match its tone when authoring Missions
  02–07.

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
- `prefers-reduced-motion` is respected in the viewport particle loop and in
  Show Me: the demo applies immediately instead of animating.
- `evaluation.passed` drives the lesson badge: **Goal met** until the final
  step, **Cleared** on it. `markLabCleared` still records as soon as the mission
  targets pass, which can happen at step 3 once the observe gate is met.
- `PredictionCheck` is the only prediction UI. It renders on a `predict` step
  and in the fallback brief for tutor-less missions. Next is locked while
  `prediction === null` on a `predict` step; "Try another answer" resets the
  answer and re-locks Next. Explorer no longer asks the question.
- At 390×844 the canvas top is 578 px on step 1 and 676 px on the goal step, so
  any new lesson-block content pushes the tunnel further below the fold. Keep
  the mobile block short until the sticky/stage-first layout lands.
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
- Phase 2 is still visually incomplete: NP/CG viewport warnings and the
  mission micro-task banner remain in R4. A compact pressure legend now exists.
- A post-R2 home/shell polish pass added `/` and `/lab`, deep links, a
  closed-by-default course drawer and a trimmed viewport HUD. The engine
  contract is unchanged; the suite is now 100 tests.
- The adopted v2 plan replaces the remaining Phase 2–5 UI assumptions with a
  guided Khan-style tutor flow. See "Guiding plan v2" and "Execution roadmap v2"
  in `docs/architecture.md`.
- **Roadmap v2:** R0 (contract audit), R1 (tutor data + Mission 01 script +
  tests) and R2 (calm course drawer, lesson pane and Explorer shell) are
  complete. R3 and R3.5 are delivered: Show Me, gated prediction, live callouts,
  a gated observe step, the recap close and the Goal met/Cleared badge. The
  suite is 100 tests across 18 files. The shell was browser-verified at
  1366×768, 1280×768, 1024×768 and 390×844 with no horizontal overflow; the
  R3.5 flow was checked end to end at 1440×900.
- **Current order after the 2026-11-29 browser review:** **R4** viewport
  legibility and the remaining phone stage-above-fold work, then R5 content for
  Missions 02–07, then R6–R8. Nothing in the engine contract changes for any of
  these; the work is presentation, sequencing and authored data.
