# AeroForge Architecture

**Product frame:** a browser aerospace lab for high-school engineering, built on
_Explore First, Formalize Second_. Students manipulate a live system, watch it
fail, then open the equations behind the failure.

**Phase 1 flagship:** Track 01 — Aerodynamics & Virtual Wind Tunnel (NACA
airfoils, ISA atmosphere, polar solver, flight stability). Tracks 02 (rocketry)
and 03 (orbital mechanics) reuse the same engine/viewport contracts.

> **Current direction (adopted 2026-11-29):** the guided Khan-style tutor plan
> and the v2 roadmap at the end of this file govern all remaining UI work. The
> engine boundaries, determinism contract and data-driven campaign rules below
> still apply. `docs/AGENTS.md` is the practical code map and contract reference.

## Tech decisions

| Concern    | Choice                            | Why                                                                 |
| ---------- | --------------------------------- | ------------------------------------------------------------------- |
| App        | Next.js 16 App Router, React 19   | Static-first delivery on Vercel, no backend needed for Phase 1      |
| Language   | TypeScript 5.9, strict            | Engine correctness is the product; types are the test surface       |
| Styling    | Tailwind CSS 4 (CSS-first tokens) | Fast iteration on the HUD without a component library               |
| Viewport   | **PixiJS 8 (WebGL 2)**            | Planar fields, particle streamlines, shader filters, 120 fps budget |
| Math       | KaTeX 0.19                        | Static render of live equations, no CMS or rich-text layer          |
| Tests      | Vitest 5 (node environment)       | Solver tests run without a browser or React                         |

### Why PixiJS rather than Three.js / React Three Fiber

Phase 1 is fundamentally **2D field visualization**: a chordwise pressure
distribution, thousands of streamlines, a polar plot, and vectors. PixiJS gives
batched 2D rendering, `ParticleContainer`, and custom fragment-shader filters
without a 3D scene graph, camera rig, or React reconciler in the hot path. Three
is the better tool when true 3D becomes central (orbital insertion, 3D wing
planforms, thrust-vector landing). To keep that door open, the viewport is
treated as a **renderer port**: engine snapshots are plain typed arrays, so a
Three-backed renderer can be added for Track 02/03 without touching physics.

## Boundaries

```
src/
  app/                     routes: / course home, /lab laboratory, metadata
  components/
    HomeScreen.tsx         course home, progress CTA, seven lesson links
    TunnelLaboratory.tsx   R2 orchestrator: lesson/lab state, solve, shell
    lab/                   course drawer, lesson pane, workspace bar, Explorer,
                           readiness card, polar plots, controls, formatting
    viewport/              PixiJS host; reads engine snapshots, owns RAF
  engine/                  pure TypeScript, no React, no DOM, no Pixi
    aero/                  naca, atmosphere, polar, stall, panel, field, flap
    flight/                stability.ts, integrator.ts, replay.ts     (done)
    levels/                mission specs as data
    types.ts               shared engine contracts
  lib/                     units, formatting, palette (shared, framework-free)
  workers/                 tunnel field/streamline adapter (off-main-thread)
```

Rules:

1. `engine/` may import only `engine/`, `lib/` and standard JS. No React, no
   `window`, no renderer types.
2. Viewport code may import engine types and read snapshots. It must not run
   solver math inside a React render.
3. Mission specs are data, not components, so pass/fail rules stay testable.
4. Every failure state is derived from a deterministic frame sequence; replay is
   a cursor over that sequence, never a re-simulation with different timing.

## Determinism contract

- Fixed simulation step (proposed `Δt = 1/240 s`), accumulator-driven.
- All forces, stall hysteresis and replay snapshots are functions of state and
  time only; no wall-clock, no `Math.random` in the engine.
- Slow motion scales presentation time, not integration time.
- Telemetry decimation is a pure view of the recorded ring buffer.

## Milestone gates

1. **Step 01 — scaffold (done):** pinned toolchain, app shell, PixiJS renderer
   proof, docs. `npm install && npm run build` must pass.
2. **Step 02 — engine + tests (done):** NACA generator, ISA model, thin-airfoil
   and finite-wing polar solver, post-stall model, stability + flight
   integrator, replay ring buffer. 42 tests pass, including published NACA
   2412 zero-lift angle, standard-atmosphere rows and trim-flight checks.
3. **Step 03 — viewport (done):** Hess–Smith panel solution, Cp field texture,
   RK2 streamlines with particles, force vectors, α/CG/flap handles, pan/zoom.
   Field and streamline generation run in a worker so the Pixi render loop and
   control updates stay on the main thread. 63 tests pass, including NACA 0012
   lift slope, camber lift, flap lift and field/worker integration.
4. **Step 04 — campaign (in progress):** seven progressive missions, guided
   experimentation, telemetry plots, flight tests, slow-motion replay, expanded
   KaTeX manual, quizzes and local progress. Supabase/leaderboards only after the
   solver is server-verifiable.

## Step 04 revised implementation plan

### Product frame

Step 04 turns the tunnel into a progressive 3-zone learning workspace: a top
mission/mode bar, a guided left control rail, a dominant centre viewport, and a
contextual right inspector. The campaign is data-driven; mission copy, targets,
presets, quizzes and manual equations live in `src/engine/levels/`, never in UI
components.

Modes:

- **Wind Tunnel Lab:** sculpt and observe the section.
- **Flight Test & Black Box:** run the deterministic integrator and scrub the
  recorded frame sequence.
- **Field Manual & Quiz:** equations, worked examples and mastery checks.

### Phase 1 — engine additions and campaign data (complete)

1. Additive engine helpers, with all 63 existing tests preserved:
   - `aero/flapEffects.ts`: flap lift, zero-lift shift, CLmax change and drag
     penalty for the polar/flight path. The existing panel geometry remains the
     visual source of truth.
   - `flight/gusts.ts`: deterministic vertical-gust model (amplitude, frequency,
     phase; no wall clock or randomness).
   - Optional control schedules and gust support in `simulateFlight`; existing
     constant-control calls remain valid.
   - `aero/curves.ts`: pure CL–alpha and drag-polar sweeps shared by plots and
     quizzes.
2. Campaign contracts in `src/engine/levels/`:
   - `types.ts`: `LabState`, `MissionDefinition`, `ReadinessTarget`,
     `ExperimentPreset`, `FlightScenario`, `QuizQuestion`, `ManualSection`.
   - `aircraft.ts`: track constants, wing/atmosphere construction, flight-spec
     construction and trim helpers.
   - `evaluateLab.ts`: canonical `LabMetrics` and data-driven readiness checks.
   - `evaluateFlight.ts`: pass/fail verdict, failure frame/time, metrics and
     plain-English post-mortem.
   - `evaluateQuiz.ts`: numeric tolerance, choice, visual and live-lab grading.
   - `missions/01-why-wings.ts` through `06-balance.ts` and
     `07-efficiency.ts`.
   - `index.ts`: stable campaign exports.
3. Each mission declares `unlockedControls`, defaults, presets, readiness
   targets, a flight scenario, an optional intuition prediction, manual sections
   and 2–3 quizzes.
4. Solvability gate: tests must prove the naive/default state fails, the
   documented solution preset passes, each flight scenario yields the intended
   verdict, and every quiz grades correctly. No UI work starts until this gate is
   green.

**Phase 1 status:** complete. The seven missions, presets, readiness targets,
flight scenarios, manual equations and 21 quizzes are implemented as engine
data. The solvability suite covers every default failure, every solution preset,
all seven flight verdicts, quiz grading and a diagnosed aft-CG divergence. At
Phase 2 completion the suite had 88 tests across 17 files, with typecheck and
production build passing.

### Phase 2 — shell and guided laboratory

- Refactor `TunnelLaboratory.tsx` into an orchestrator and extract the mission
  bar, mode switch, control rail, presets, readiness card, plots and guidance.
- Show only mission-unlocked controls; provide a Sandbox / Unlock All switch.
- Add plain-English labels, units, safe/danger bands and ready-made experiments.
- Extend the Pixi viewport with NP/CG warnings, weight/moment callouts and a
  mission micro-task banner. A compact pressure legend exists after the
  post-R2 polish.
- Add the right-hand readiness card and live CL–alpha / CL–CD plots.
- Persist `Flight Pass` and `Quiz Mastery` per lesson under
  `aeroforge.track01.progress.v1`.

**Phase 2 status:** the R2 shell is complete. `/` is a calm course home with a
Continue/Start CTA and all seven lesson links; `/lab` is the campaign-driven
laboratory and accepts `?mission=N`. The course drawer selects among all seven
missions, defaults come from `mission.defaults`, controls are gated by
`unlockedControls` (with a non-recording Sandbox override), presets apply
authored states, readiness checks and the CL–α / CL–CD plots read
`evaluateLab` and `sweepPolar`, and cleared missions persist under
`aeroforge.track01.progress.v1`. The centre is a calm lesson pane plus stage;
the full cockpit lives behind Explorer. Still open: NP/CG viewport warnings
and the mission micro-task banner (R4), and the Flight Test and Field Manual
modes (R6/R7).

### Phase 3 — Flight Test and Black Box

- Build the aircraft spec from the current lab state and mission NP.
- Run deterministic flight scenarios with scripted controls and optional gust.
- Render an accessible SVG flight profile (altitude, attitude, stall/failure
  markers) and drive a replay cursor over the recorded frames.
- Add play/pause, 0.25x/0.5x/1x, frame scrubbing and Jump to Failure.
- Add a post-mortem card with exact numbers, cause and remedy.

### Phase 4 — Field Manual and mastery

- Data-driven manual sections and clickable KaTeX terms; each term shows its
  definition, units, current live value and related control.
- Numeric, choice, visual-diagnosis and live-lab quiz challenges.
- Mastery requires all quiz questions correct; flight pass requires the mission
  verdict to pass.

### Phase 5 — verification

- Keep the original 63 tests green; add flap, gust, schedule, curve, campaign,
  solvability and quiz tests.
- Run `npm test`, `npm run typecheck` and `npm run build`.
- Browser-check desktop, laptop and mobile: mode switching, progressive controls,
  presets, readiness, flight replay, post-mortem, quizzes and persistence.
- Update this file and `src/engine/README.md` when Step 04 ships.

## Near-term non-goals

- No 3D engine, no WebGPU-only path, no account system, no leaderboard.
- No empirical coefficients invented in the UI layer; all aero data originates
  in `engine/` and is covered by tests.

## Guiding plan v2 — "Khan Academy meets live wind tunnel"

**Status:** adopted 2026-11-29. This plan supersedes the UI shape described in
Phases 2–5 above wherever they conflict. The engine boundaries, determinism
contract, data-driven mission rules and verification gates remain in force.

The pure-TS aero/flight engines, panel + Cp-field worker, PixiJS viewport, unit
tests and the Phase 2 campaign data layer are complete. The frontend still needs
to become an **extremely easy-to-use, Khan Academy–style interactive learning
experience** that actively teaches the student. It must never dump a wall of
sliders and assume the student understands aerospace engineering.

### Pre-change audit requirement

Before editing UI files, inspect `src/engine/levels/`, `src/engine/`,
`src/workers/`, `src/components/` and `src/app/` and confirm the exact mission,
preset, quiz and solver contracts. Preserve every architectural rule:
`engine/` stays pure TypeScript with no React/DOM/Pixi, replay stays
deterministic over recorded frames, and all existing tests keep passing. If the
Khan-style flow needs step prompts, "Show Me" demo targets or progressive
hints, add them **cleanly and additively** to `src/engine/levels/` without
breaking existing mission or quiz tests.

### 1. Core UX philosophy

A student with zero aerospace background should open the app and immediately
know what to do: calm pacing, clear explanations, and interactives embedded
naturally inside the lesson.

#### 1.1 Calm, uncluttered two-pane lesson layout (not a crowded cockpit)

- **Collapsible course drawer (left):** clean Khan-style unit list showing
  Lessons 1–7, step checkmarks, `Flight Pass` and `Quiz Mastery` badges, and
  overall progress.
- **Active tutor and lesson pane (left/centre):** walks the student through
  **one bite-sized step at a time**, with a simple progress bar such as
  `Step 2 of 6`, plus `Back` and `Next` buttons.
- **Embedded interactive viewport (right/main):** displays the live 60 fps
  PixiJS wind tunnel or flight test, showing **only the control(s) locked or
  needed for the current step**, with plain-English labels such as "Wing Tilt
  (Angle of Attack)" instead of "α (rad)" and clear safe/danger range markers.
- Keep raw engineering charts and the full multi-slider control set behind an
  optional **"Explorer / Full Telemetry"** toggle, so beginners are never
  overwhelmed while curious students can still tinker freely.

#### 1.2 How the app actively teaches (tutor mechanics)

Guide each of the seven existing lessons through a conversational,
active-teaching loop powered by the `src/engine/levels/` data:

- **Step A — Spark curiosity ("Try This"):** start with a one-sentence
  plain-English prompt and one or two relevant controls, e.g. "Drag the Wing
  Tilt slider up to 8° and watch what happens to the air above the wing."
  Include a **"Show Me"** button or one-click preset demo that smoothly
  animates the control for a student who wants to watch first.
- **Step B — Reactive tutor callouts:** watch the live solver state and react in
  real time with friendly explanations. When lift exceeds weight, show a green
  callout: "Lift just beat Gravity! Notice the dark blue low-pressure suction
  pulling up on the top of the wing." When alpha crosses alpha-crit, show an
  alert callout near the wing: "Whoa — Stall! Look at the swirling red eddies
  behind the wing. Tilting too steep broke the smooth airflow."
- **Step C — Pre-flight prediction / quick intuition check:** ask a five-second
  Khan-style check question ("If you double airspeed, what happens to lift?")
  with instant encouraging explanations — not just "Wrong", but why the chosen
  option does not happen and what to observe in the tunnel.
- **Step D — Gentle formula walkthrough ("Meet the Equation"):** only after the
  student sees the physics happen, show the KaTeX formula cleanly. Make
  variables (`ρ`, `v²`, `S`, `C_L`, `C_D0`, `AR`, `SM`) clickable to reveal
  plain-English meanings, units, the student's current craft values plugged in
  live, and a highlight on the matching control in the lab.
- **Step E — Interactive flight test and friendly crash coach:** wire
  `engine/flight/` (`stability.ts`, `integrator.ts`, `replay.ts`) into a clean
  visual **Flight Test** where the student flies their design. Include a
  **Black Box Replay Scrubber** (`Play/Pause`, `0.25x / 0.5x / 1x` slow motion,
  frame slider, **"Jump to Failure"** marker) and a **Friendly Flight Coach
  Diagnosis** explaining in plain English plus exact numbers what happened and
  what to adjust next.
- **Step F — Practice quizzes with progressive hints:** render the quiz
  challenges from `src/engine/levels/` (prediction, equation calculation with
  tolerance, visual diagnosis, and engine-graded interactive lab challenges)
  with a Khan-style **"Stuck? Get a Hint"** button that reveals step-by-step
  hints before showing the full solution. Persist progress and mastery in
  `localStorage`.

### 2. Self-explanatory viewport and visual polish

- **Plain-English on-canvas legend:** always make colors and arrows obvious
  (Blue = suction pulling up · Orange = pressure pushing · Green arrow = lift ·
  Red arrow = drag), plus clear **CG** and **NP (Neutral Point)** markers when
  stability is active.
- **Live goal meter:** when a step asks the student to hit a target ("Reach
  12 kN of lift" or "Fly smoothly without stalling"), show a single clear
  readiness bar inside the step card that turns green when met.

### 3. Remaining execution plan from the brief

1. **Quick audit first:** inspect `src/engine/levels/` and `src/components/` and
   summarize the existing mission/quiz/evaluator schemas and any small additive
   fields needed for guided tutor steps and progressive hints.
2. **Step 3 — Guided Khan-style UI and plain-English viewport:** redesign
   `TunnelLaboratory.tsx` and supporting components into the calm two-pane
   lesson experience with progressive single-control steps, "Show Me" demos and
   presets, reactive tutor callouts, plain-English canvas legends, and the
   optional "Explorer / Full Telemetry" toggle.
3. **Step 4 — Flight Test view, Black Box replay, Flight Coach, interactive
   KaTeX and hint-based quizzes:** wire `engine/flight/` to the animated Flight
   Test plus slow-mo scrubber and Crash Coach diagnosis, clickable KaTeX Field
   Manual, and progressive-hint Quiz panel with `localStorage` persistence.
4. **Step 5 — Final verification:** add or update tests if data helpers were
   extended, and verify `npm test` and `npm run build` pass with zero errors.

## Execution roadmap v2

This roadmap turns the plan above into shippable, test-gated milestones. The
sequence is deliberate: define the additive tutor contract first, prove the
whole loop on Mission 01, then scale content and build the Flight/Manual modes.
Estimates are engineer-days for one developer and assume the existing engine and
campaign data are not rewritten.

### Baseline at adoption

| Area | What already exists |
| ---- | ------------------- |
| Aero engine | NACA geometry, ISA atmosphere, polar/stall, panel solve, Cp field, flap effects, curves |
| Flight engine | stability, deterministic integrator, replay buffer, gusts, control schedules |
| Campaign data | 7 missions with defaults, presets, readiness targets, flight scenarios, manual sections, 21 quizzes |
| Graders | `evaluateLab`, `runFlightScenario` + `evaluateFlight`, `gradeQuiz` |
| Lab shell | mission bar, mode switch placeholder, gated control rail, presets, prediction, readiness card, polar plots, progress persistence |
| Verification | 100 tests across 18 files after R3.5; typecheck and production build pass |

### What is missing versus what already supports it

| Planned feature | Already available | Needs adding |
| --------------- | ----------------- | ------------ |
| Bite-sized tutor steps | mission copy, presets, readiness targets, manual sections | additive `TutorStep`/callout schema and authored step content |
| "Show Me" demos | presets and target states | animation controller that interpolates one control safely |
| Reactive callouts | `LabMetrics`, `ReadinessCheck`, stall state | declarative condition schema and presentation layer |
| Goal meter | `ReadinessTarget` + `evaluateLab` | step-card meter component wired to existing checks |
| Flight Test view | `runFlightScenario`, `evaluateFlight`, recorded `frames` | SVG profile, aircraft animation, replay UI |
| Black Box scrubber | deterministic `frames` and `failure.frameIndex` | play/pause, speed control, frame slider, jump-to-failure |
| Flight Coach | `failure.explanation`, `failure.advice`, exact metrics | plain-English presentation and next-action link |
| Interactive KaTeX manual | `ManualSection`, `ManualEquation`, `ManualTerm.valueMetric/control` | clickable term UI and live-value binding |
| Progressive hints | numeric `hint`, choice `explanation`, lab targets | optional `hints[]`/worked solution fields and hint UI |
| Flight/quiz progress | progress record already has the arrays | `markFlightPassed` and `markQuizMastery` write helpers |

### Milestones

| ID | Milestone | Depends on | Estimate | Exit gate |
| -- | --------- | ---------- | -------- | --------- |
| R0 | Contract audit and tutor schema decision | — | 0.5 day | Written field inventory; no code or behavior change; no test regressions |
| R1 | Additive lesson-graph data + Mission 01 steps | R0 | 1–1.5 days | Optional tutor fields compile; existing mission/quiz tests untouched and green; step tests added |
| R2 | Calm course-drawer shell and Explorer toggle | R1 | 2–3 days | Lab remains fully usable through Explorer; gating, presets and persistence preserved |
| R3 | Guided single-control loop (Mission 01 vertical slice) | R2 | 2–3 days | A new user can finish Mission 01 using only step prompts, Show Me, callouts and the goal meter |
| R4 | Plain-English viewport layer | R2 | 1–2 days | Legend, NP/CG warnings, pressure legend and micro-task banner are readable at all target widths |
| R5 | Tutor steps for Missions 02–07 | R3 | 2–3 days | Every mission has a complete step flow whose authored solution passes its lab gate |
| R6 | Flight Test + Black Box + Flight Coach | R2 | 3–4 days | All seven solution-preset flights pass; aft-CG flight shows a jump-to-failure frame and advice |
| R7 | Field Manual + quiz panel + mastery | R2 | 2–3 days | All 21 quizzes grade through `gradeQuiz`; hints reveal progressively; mastery persists |
| R8 | Final verification and polish | R1–R7 | 1–2 days | `npm test`, `npm run typecheck`, `npm run build` pass; desktop/laptop/mobile and reduced-motion checks recorded |

**Total:** roughly 14–20 engineer-days. R5 and R6/R7 can overlap once R2 and the
Mission 01 slice are stable; they touch different surfaces.

**Roadmap status (2026-11-29):** R0, R1 and R2 are complete. The additive tutor
contract, Mission 01 lesson graph, progressive quiz hints and pure tests are in
place; the suite is 100 tests across 18 files. The calm course drawer, lesson
pane, workspace bar and Explorer shell are wired, and the post-R2 polish split
`/` home from `/lab` with mission deep links and a trimmed viewport HUD. R3 and
R3.5 are delivered: Show Me, a gated prediction, live callouts, a gated observe
step, a recap close and the Goal met/Cleared badge. The shell was
browser-verified at 1366×768, 1280×768, 1024×768 and 390×844 with no horizontal
overflow.

A second browser pass on 2026-11-29 (1440×900, 1280×800, 1024×768, 390×844,
all six Mission 01 steps) found the gaps that shaped R3.5 and R4. They are
recorded, with the revised scope, in "Revised plan after browser review" at the
end of this file. R3.5 is delivered except the phone stage-above-fold item,
which moves into R4.

### Milestone detail

#### R0 — Contract audit and schema decision

- Inventory the existing types and UI seams listed in `docs/AGENTS.md`.
- Decide the smallest additive tutor contract, likely:
  - `TutorStep`: stable id, title, short body, optional focus control, optional
    target state/preset, optional callout conditions, completion rule.
  - `TutorCallout`: condition over live `LabMetrics`/`ReadinessCheck`/stall
    state, tone, plain-English text.
  - Quiz additions: optional ordered `hints[]` and an optional worked solution
    while keeping the existing single `hint` valid.
- Record the decision in this file and `docs/AGENTS.md`. Do not change runtime
  behavior in this milestone.

#### R1 — Additive lesson graph and the Mission 01 script

- Add optional tutor fields under `src/engine/levels/` without changing existing
  required fields. All seven mission object literals must remain valid.
- Author the complete Mission 01 step script as the reference implementation:
  curiosity, prediction, observation, equation reveal, lab goal, flight preview.
- Add pure tests for step resolution, callout conditions and hint fallback.
- Keep the existing tests green before touching presentation.

**R1 delivered contract (additive):**

- `MissionDefinition.tutor?: readonly TutorStep[]`; missions without it keep the
  lab-only flow, and Missions 02–07 intentionally leave it undefined for now.
- Step kinds: `try` (optional `demo` and `completeWhen`), `predict`, `observe`,
  `equation` (manual section/equation indexes), `goal` (readiness targets and
  optional `demo`) and `flight`.
- `TutorCondition` is a serializable metric comparison, composable with
  `all`/`any`. `TutorCallout` pairs a condition with a tone and plain-English
  text.
- `src/engine/levels/tutor.ts` exposes `evaluateTutorCondition`,
  `activeTutorCallouts`, `tutorStepTargets`, `tutorStepChecks` and
  `tutorStepComplete`, all reading canonical `LabMetrics`.
- `NumericQuiz`, `ChoiceQuiz` and `LabQuiz` gained optional `hints[]` and
  `solution`; the existing single `hint`/`explanation` remains the first
  fallback.
- Mission 01 now has a six-step script: tilt, prediction, observe lift versus
  weight, equation reveal, rotation-lift goal, flight preview. Its goal step
  reuses the mission's `ROTATION_TARGETS`, so the lab gate and tutor gate cannot
  drift.

#### R2 — Calm shell

- Replace the current three-column cockpit with:
  - collapsible `CourseDrawer` (missions, checkmarks, Flight/Quiz badges,
    overall progress, Sandbox switch);
  - `LessonPane` (step progress, Back/Next, tutor copy, goal meter);
  - dominant stage area;
  - `ExplorerPanel` toggle that reveals today's mission panel, control rail,
    readiness card, plots and telemetry.
- Do not render a Flight/Manual mode switch yet. Those views become real
  top-level modes in R6/R7 rather than disabled tabs.
- Mobile stacks lesson above stage; the drawer becomes an overlay sheet.
- Preserve mission selection reset semantics: restore `mission.defaults`, clear
  preset/prediction, turn sandbox off, reset the viewport.

**R2 delivered contract:**

- `CourseDrawer` renders the seven lessons, lab-clear checks, step pips for the
  active lesson, Flight/Quiz badges from `TrackProgress`, overall progress and
  the Sandbox switch. It is static at 1280px and above; below that it is a fixed
  overlay so a 1024px laptop does not lose most of the stage.
- `LessonPane` is the centre-left lesson column: `Step n of m`, progress bar,
  Back/Explorer/Next/Review, tutor copy, mission prediction, equation reveal,
  the goal meter, Show Me when a step authors `demo`, and gated Next for
  `try`/`goal` steps. Missions without a tutor field fall back to a one-step
  brief built from `mission.objective` and `mission.targets`.
- `WorkspaceBar` owns the explicit Home link, mission context, Lessons toggle
  and Explorer toggle. There is no Flight/Manual mode switch until R6/R7.
- `ExplorerPanel` is a slide-over containing `MissionPanel`, `ReadinessCard`,
  `ControlRail`, `PolarPlots`, layer toggles, live-model stats, solver telemetry,
  direct-manipulation notes and model scope. The stage keeps only the viewport,
  a four-stat row and a compact live-airflow label.
- `TunnelLaboratory` now owns full `TrackProgress`, desktop/mobile drawer state,
  Explorer state, step index, Escape/scroll-lock behavior and mission reset
  semantics. `CampaignBar` was replaced by `CourseDrawer`.
- `controlLabel` in `lab/format.ts` provides the first plain-English control
  names; the rail and viewport labels still need R4 polish.

**Post-R2 home/shell polish (2026-11-29):**

- Split the app into `/` (`HomeScreen`) and `/lab` (`TunnelLaboratory`). Home
  reads `loadProgress`, points the primary CTA at the next uncleared lesson and
  deep-links every course row with `/lab?mission=N`; the lab validates and
  applies that id once on mount.
- The course drawer starts closed. `WorkspaceBar` now has an explicit Home
  control plus lesson context, Lessons and Explorer; the old Flight/Manual mode
  switch is gone. The static drawer breakpoint is 1280px; below it opens as an
  overlay.
- The lesson pane was de-densified: wider desktop column, normal small text,
  no scenario box, focus-control chips or footer note.
- The stage HUD is now a four-stat row, a compact airflow label, a small
  pressure legend and zoom controls. FPS/WebGL/DPR/solver badges, corner
  brackets, long drag hints and the per-second telemetry re-render were removed.
- Typecheck, 98 tests and the production build pass. Visual verification
  (2026-11-29): `/` and `/lab` were checked at 1366×768,
  1280×768, 1024×768 and 390×844 with headless Chrome and CDP mobile emulation.
  Every check reported `scrollWidth === innerWidth` and no overflowing elements.
  At 1024 the course drawer overlays instead of squeezing the stage; at 1280 it
  is static and the four-stat row still fits. Explorer at 1366 overlays the
  right side of the stage without page overflow.

#### R3 — Guided loop and Mission 01 vertical slice

- Complete the step controller: enforce completion for gated steps, preserve
  `Step n of m` continuity and reset the step index on mission change. R2
  already provides the Back/Next/Review navigation and progress bar.
- Implement **Show Me** as a short interpolation from the current control value
  to the authored target; respect `prefers-reduced-motion` by jumping directly.
- Render reactive callouts from live `evaluateLab` output and authored
  conditions; no callout may restate a hardcoded threshold that is absent from
  mission data.
- Use the existing R2 goal meter for step gating and the green ready state.

**R3 partial delivery (2026-11-29):** (superseded in part by the browser review
below — callouts, prediction gating and the step-6 stub move to R3.5.)

- Show Me interpolates the authored numeric `demo` fields over 800ms with cubic
  easing; non-numeric fields apply immediately. User input, step changes and
  mission changes cancel the animation. `prefers-reduced-motion: reduce` applies
  the demo immediately.
- Next is disabled for gated `try`/`goal` steps until `tutorStepComplete` is
  true. A footer note explains the lock.
- Every authored demo target has a pure test proving it satisfies its own step
  gate; the suite is 98 tests across 18 files.
- Browser-verified at 1366×768 and 390×844 with no horizontal overflow: step 1
  locks, Show Me reaches 8° and unlocks Next; the goal step locks at 2/3 and
  unlocks at 3/3 after its demo. The reduced-motion path jumps immediately at
  100ms.
- Reactive callouts remain.
- Gate the stage and rail so only the step's focus control is emphasised; other
  controls stay visible but secondary where the mission allows them.
- Do not mark a mission cleared merely by advancing steps; lab clear still comes
  from `evaluateLab(...).passed` outside sandbox.

#### R4 — Plain-English viewport layer

- Add a persistent, collapsible legend that names suction, pressure, lift, drag,
  CG, NP and the stall cue in plain English.
- Show NP and CG markers together whenever CG is relevant; explain static margin
  in one sentence next to the warning state.
- Add a mission micro-task banner over the stage (one sentence, dismissible) and
  make the pressure legend toggleable.
- Keep overlays clear of handles at mobile widths and behind the Explorer toggle
  for dense telemetry.

#### R5 — Tutor content for Missions 02–07

- Reuse the Mission 01 step grammar; each mission gets four to seven steps from
  its existing scenario, presets, targets and manual sections.
- Every step target must be reachable with the controls unlocked at that point.
- Add a data test that each mission has a non-empty, uniquely identified step
  list and that the documented solution preset satisfies the final step.
- Content review pass: one-sentence prompts, no unexplained symbols before the
  equation step.

#### R6 — Flight Test, Black Box and Coach

- Build the flight spec with `aircraftForState`; run once with
  `runFlightScenario` and evaluate once with `evaluateFlight`.
- Render an accessible SVG flight profile (altitude and attitude vs time) with
  stall, crash and rule-failure markers derived from the recorded frames.
- The replay cursor is presentation-only: scrubbing must never re-simulate or
  use wall-clock time. Support play/pause, 0.25x/0.5x/1x, frame slider and
  **Jump to Failure** using `verdict.failure.frameIndex`.
- Coach card shows `failure.title`, plain-English `explanation`, exact numbers
  and `advice`, with a button back to the responsible control.
- Persist a passing verdict with a new `markFlightPassed` helper; sandbox runs
  remain unrecorded.

#### R7 — Field Manual and quiz mastery

- Render `mission.manual` sections with KaTeX. Terms with `valueMetric` show the
  live `LabMetrics` value; terms with `control` highlight and focus that control.
- Quiz panel renders numeric, choice and live-lab questions and grades only via
  `gradeQuiz` with the current `LabMetrics` context.
- Add progressive disclosure: first attempt → "Stuck? Get a Hint" → ordered
  hints → full worked solution. Keep the existing `hint`/`explanation` fields as
  the first fallback.
- Add `markQuizMastery`; a mission's mastery badge requires every quiz correct at
  least once. Progress stays under `aeroforge.track01.progress.v1`.

#### R8 — Final verification and polish

- Keep all existing engine tests green; add tests only for new pure helpers and
  data invariants.
- Run `npm test`, `npm run typecheck` and `npm run build`.
- Browser-check desktop, laptop and mobile: drawer, step navigation, Show Me,
  callouts, goal meter, Explorer toggle, flight replay, Jump to Failure, coach,
  KaTeX terms, hints, quizzes and persistence after reload.
- Check keyboard focus order, reduced motion, colour contrast and that locked
  controls are announced as locked.
- Update this plan's status, `docs/AGENTS.md` and `src/engine/README.md`.

### Sequencing rules

1. Do not start R2 before R1 lands; the shell must render real step data, not a
   placeholder step component that later changes shape.
2. Land the Mission 01 vertical slice (R1–R3) before authoring content for the
   other six missions. It is the template and the usability proof.
3. R6 and R7 may run in parallel after R2 because they do not share components
   beyond the mode switch and progress store.
4. Every milestone ends with the full test/typecheck/build trio. A milestone
   that only looks right but breaks the engine contract is not complete.
5. No new runtime dependency is expected: KaTeX, lucide-react, PixiJS and
   Tailwind already cover the planned UI.

### Definition of done for plan v2

- A student with no aerospace background can complete Mission 01 without
  external help, using only the lesson pane and the embedded viewport.
- All seven missions have guided steps, a flight test with replay/coach, a Field
  Manual and quizzes.
- Every readiness, flight and quiz result still comes from the engine graders;
  the UI owns presentation and sequencing only.
- Lab, flight and quiz progress survives a reload; sandbox runs do not record.
- Existing engine determinism and all tests remain intact; desktop, laptop and
  mobile layouts are browser-verified.

### Main risks

- **Content authoring is the long pole.** Mitigate with the Mission 01 vertical
  slice and a reusable step grammar rather than bespoke UI per mission.
- **Rule duplication.** Any UI-side threshold will drift from the tested engine.
  Callouts and goals must read `LabMetrics`, `ReadinessCheck` and `FlightVerdict`.
- **Animation scope.** "Show Me" and flight replay can grow into a second
  simulation. Keep replay a cursor over recorded frames and animations short.
- **Small-screen density.** The three-pane shell must collapse to a single
  reading column with the stage directly beneath the active step.

## Revised plan after browser review (2026-11-29)

**Status:** adopted 2026-11-29 after driving `/` and `/lab` in headless Chrome
at 1440×900, 1280×800, 1024×768 and 390×844, covering all six Mission 01 steps,
Show Me, gated Next, the goal meter, the course drawer, Explorer and Missions
02/03. It replaces nothing in the engine contract or R6–R8; it inserts **R3.5**
before R4 and re-scopes R4 around the evidence below.

### What the pass confirmed

- The core loop reads well. Show Me animates α from 4° to 8° in about 800 ms,
  "Your turn" becomes "Nice work", Next unlocks, and the goal meter goes
  2 of 3 → 3 of 3 with **Cleared** in the header.
- The course drawer, Explorer and the 1024/1280 breakpoints behave as designed;
  no page exceeded its viewport width at any tested size.

### What the pass exposed

| #  | Finding | Evidence |
| -- | ------- | -------- |
| B1 | Prediction is decorative and duplicated | Step 2 shows the question in the lesson and again in Explorer under "Predict first". Next is enabled before an answer (`nextDisabled: false`), so the check can be skipped. |
| B2 | Authored callouts never render | Mission 01 authors three callouts on `m1-observe-lift` and one on `m1-goal-rotation`; `activeTutorCallouts` is tested but imported by no component. The only stall feedback is an 11 px stage chip. |
| B3 | Mission 01 ends on a stub | Step 6 reads "The flight test is not open yet." while the header already says **Cleared** from step 5, so the first lesson's finale is a promise the build cannot keep. |
| B4 | The phone separates prompt from wing | At 390×844 the lesson pane ends at 525 px and the canvas starts at 578 px (676 px on the goal step), so the student is told to watch lift while the wing is below the fold. |
| B5 | The desktop lesson pane is mostly empty | The pane is 390 × 844, content ends between 350 and 600 px, and the nav is pinned at 822 px — 200–450 px of dead column on every step. |
| B6 | Wing annotations collide | CP%, CG%, the drag arrow and the flap knob converge on the trailing edge; at 1024 and 390 the CP label sits on the chord and close to CG. The α-handle line also crosses the lift arrow. |
| B7 | Type is small at laptop distance | Stat labels are 10 px mono uppercase; the stage status chip and pressure legend are 11 px. |
| B8 | Missions 02–07 speak in internal voice | The fallback step says "This lesson is in brief mode for now." and shows `Step 1 of 1` with Review. Their prediction only exists inside Explorer. |

### Revised order

| ID  | Milestone | Change | Estimate |
| --- | --------- | ------ | -------- |
| R3.5 | Make Mission 01 honest | new, before R4 | 1 day |
| R4 | Viewport legibility | re-scoped with B4–B7 | 2 days |
| R5 | Tutor content for Missions 02–07 | unchanged scope plus B8 copy cleanup | 2–3 days |
| R6 | Flight Test, Black Box, Flight Coach | unchanged; also replaces R3.5's recap | 3–4 days |
| R7 | Field Manual, quizzes, mastery | unchanged | 2–3 days |
| R8 | Verification | adds the R3.5/R4 checks | 1–2 days |

### R3.5 — Make Mission 01 honest

1. **One prediction surface.** Extract the prediction UI into a single
   `PredictionCheck`; render it for the `predict` step and for tutor-less
   fallback briefs. Delete the Explorer copy in `MissionPanel` so one question
   is never asked in two places. Keep `prediction` state in `TunnelLaboratory`.
2. **Gate the prediction.** Next stays disabled until `prediction !== null`.
   Keep the current reveal, and allow one retry rather than a dead end. This is
   a UI gate only; no engine or grader change.
3. **Render callouts.** Under the step body, render
   `activeTutorCallouts(step, evaluation.metrics)` as a compact tone-coloured
   strip (signal / amber / alert). Do not float them over the canvas: the stage
   is already dense and a strip cannot collide with handles.
4. **Make step 3 a task.** Give `m1-observe-lift` a `completeWhen` (for example
   `liftN ≥ 8 kN` while attached) and gate Next, so "watch lift beat weight" is
   something the student does, not a paragraph they read.
5. **Replace the step-6 stub.** Until R6 lands, close Mission 01 with a recap
   step (lift, angle, suction, stall) plus "Next: The Edge of Stall". No "not
   open yet" copy in a final step.
6. **Keep prompt and wing together on phones.** Below `lg`, collapse the lesson
   body to title, two lines and one action, or pin the stage above the step
   actions, so the canvas top is within the first 400 px at 390×844. Make the
   footer action row sticky while the stage is on screen.
7. **Decide the Cleared moment.** `evaluateLab(...).passed` stays the only
   source of lab clear, but the course badge should not read **Cleared** before
   the final step while that step still has content. Simplest: show "Goal met"
   until the last step, then "Cleared".

**Exit gate:** at 1440 and 390, a new student can finish Mission 01 with one
prediction answer, a callout that changes at stall, a gated observe step and a
real closing step; Next never bypasses a prediction; no step shows the same
question twice.

### R4 — Viewport legibility (revised)

- De-collide wing annotations: CP and CG share one callout rail with leader
  lines, or CP fades while CG is highlighted; hide the drag arrow and flap-knob
  labels unless the active step unlocks that control.
- Default framing: chord at about 40% of stage width at 1280 and above
  (currently about 30%), with the α track and handles inside a 24 px inset.
- Stall cue: keep the chip, add a short red callout and a stronger visual on the
  separated flow, and pull the eye to it the moment `metrics.stalled` flips.
- Focus-control emphasis: the active step's `controls[]` are emphasised
  everywhere; open Explorer automatically only when the step needs a rail-only
  control (speed, altitude, shape).
- Legend: one plain-English line (suction pulls up, orange pushes, red means
  broken airflow) plus the toggleable pressure ramp, at 11 px minimum.
- Stat row labels from 10 px to 11 px sentence case; mono reserved for values.

**Exit gate:** no overlapping wing labels at 390, 1024 or 1440; chord at least
40% of stage width at 1280; stall read as obvious within a second without
reading the chip; each step's focus control identifiable at a glance.

### R5–R8 deltas

- **R5:** also remove "brief mode" copy, give tutor-less lessons their
  prediction inside the lesson, and give the fallback step a real start action
  instead of Review.
- **R6:** on landing, replace the R3.5 recap step with the real Flight Test hand-off.
- **R7:** unchanged.
- **R8:** add checks for prediction gating, callout tone changes, stage-above-fold
  at 390×844, annotation collision and "one question, one place".

### Decisions

- Callouts live in the lesson column, never over the canvas.
- One prediction component with one owner; Explorer never asks a question.
- Animations stay 800 ms, cancellable and reduced-motion aware. No second
  simulation is introduced for Show Me, the recap or the stall cue.
- The stage stays the visual source of truth; no duplicate numeric readouts are
  added to the lesson pane.

### R3.5 delivery (2026-11-29)

- `TutorRecapStep` (`kind: 'recap'`, `points[]`) was added to the additive
  contract; `TutorObserveStep` gained the same optional `completeWhen` as a try
  step. No existing field changed.
- `PredictionCheck` is the only prediction surface: the `predict` step and the
  tutor-less fallback brief. `MissionPanel` no longer asks it. Next is locked
  while the answer is `null`; a wrong answer reveals the explanation and offers
  "Try another answer", which clears the answer and re-locks Next.
- Callouts render from `activeTutorCallouts` as a tone strip under the step
  body, and are suppressed when a completed step already shows `successText`.
- `m1-observe-lift` gates on `liftN ≥ 11.8 kN` while attached, so step 3 is a
  task. Because that equals the mission goal, `m1-goal-rotation` can open at
  3 of 3; it is the formal confirmation of the gate rather than a new push.
- Step 6 is the authored recap with four points. The footer becomes "Next
  lesson" → Mission 02. The `flight` kind stays in the contract for R6 but is
  unused.
- The lesson badge reads **Goal met** until the final step, then **Cleared**.
- Verified with 100 tests across 18 files, `npm run typecheck` and
  `npm run build`. A 1440×900 browser run covered the lock, a wrong answer, the
  retry, the observe callout at 12.6°, the already-met goal step, the recap and
  the Mission 02 hand-off; 390×844 still has no horizontal overflow.
- **Still open:** the phone stage-above-fold layout (item 6 above). It is folded
  into R4 rather than claimed as delivered.
