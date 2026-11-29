# AeroForge Architecture

**Product frame:** a browser aerospace lab for high-school engineering, built on
_Explore First, Formalize Second_. Students manipulate a live system, watch it
fail, then open the equations behind the failure.

**Phase 1 flagship:** Track 01 — Aerodynamics & Virtual Wind Tunnel (NACA
airfoils, ISA atmosphere, polar solver, flight stability). Tracks 02 (rocketry)
and 03 (orbital mechanics) reuse the same engine/viewport contracts.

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
  app/                     route shell, metadata, global tokens
  components/
    TunnelLaboratory.tsx   interactive lab: controls, readouts, mission rail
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
4. **Step 04 — campaign:** 6–8 missions, telemetry plots, slow-motion replay,
   expanded KaTeX inspector, local progress. Supabase/leaderboards only after the
   solver is server-verifiable.

## Near-term non-goals

- No 3D engine, no WebGPU-only path, no account system, no leaderboard.
- No empirical coefficients invented in the UI layer; all aero data originates
  in `engine/` and is covered by tests.
