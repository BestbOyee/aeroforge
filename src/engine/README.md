# Engine contract

Pure TypeScript. No React, no DOM, no PixiJS imports. Everything here must run
under `vitest` in a node environment and produce identical output for identical
inputs.

Modules implemented through Step 03 (63 passing tests):

| File                | Responsibility                                                |
| ------------------- | ------------------------------------------------------------- |
| `aero/naca.ts`      | NACA 4-digit camber/thickness geometry, chordwise sampling     |
| `aero/atmosphere.ts`| ISA density, temperature, pressure vs altitude                 |
| `aero/polar.ts`     | Thin-airfoil + finite-wing lift slope, induced + parasitic drag |
| `aero/stall.ts`     | Post-stall lift collapse and separation hysteresis             |
| `aero/panel.ts`     | Hess–Smith source-vortex panel solve + tunnel contour            |
| `aero/field.ts`     | Cp grid sampling, shared palette, RK2 streamline integration    |
| `aero/flap.ts`      | Trailing-edge flap deflection about the camber-line hinge       |
| `flight/stability.ts`| CG, neutral point, static margin                             |
| `flight/integrator.ts`| Fixed-step longitudinal flight test                         |
| `flight/replay.ts`  | Deterministic frame buffer and cursor                          |

The `src/workers/tunnelWorker.ts` adapter owns the worker global; it imports this
engine but no engine module imports it. That keeps the engine runnable under
plain `vitest` and free of renderer or worker globals.

Rules:

- SI units at module boundaries (`m`, `kg`, `s`, `Pa`, `N`, `rad` internally).
- Angles in radians inside the engine; UI converts at the edge.
- No `Date.now()` or `Math.random()` in solvers.
- Every exported calculation gets a test with a textbook reference value.
