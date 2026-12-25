# Pen Fight 3D
Open the generated `dist/index.html` in a WebGL 2 browser. Choose Easy, Medium or Hard to play Blue against the red AI. Medium is the default. Local shares one screen between two people. Switching modes resets scores. Blue starts. Pull backward from your pen and release. Pull from either end for spin. Alternatively adjust the angle (0° toward the far edge), power and contact point, then Flick. A short tap cancels. Wait for motion to finish.

An exit gives the other player a point. Two exits draw. Round starters alternate. First to three wins. Rematch and Reset clear scores. Practice starts a fresh session and allows switching pens. Top view changes the camera. Colliders displays approximate physical shapes.

## Development
Node 24, npm ci, npm run dev. npm run build embeds assets in dist/index.html. Run npm run typecheck, npm run lint (format check), npm test and npm run test:e2e (Linux Chromium via Sparticuz). Read [the release and deployment guide](docs/RELEASE.md) for build and deployment steps.

React Three Fiber draws the scene. Direct Rapier WASM owns the simulation in `src/game/physics.ts`. Flat-sided box contacts approximate the barrel. Decorative clips and tips are visual. `src/game/rules.ts` resolves settled shots. The game runs locally without accounts.

Easy and Medium vary angle error and shot strength. Hard evaluates up to seven candidate shots from copied poses in temporary worlds, favoring opponent exits and avoiding self exits. These predictions use a bounded simulation horizon and are approximate. The live game applies one legal center strike. No competitor gets extra force.

## Arcade
Choose Arcade in the mode menu for a shared-device match. Both sides use the selected gear. Changing either selector starts a new match. Classroom uses standard friction, Neon rink slides further, Felt club has higher friction. Sprint is lighter, Titan heavier. Each player may arm either Boost (25% extra impulse) or Brake (higher linear damping until the next shot) once per round. Tap again to disarm before firing.

Each scored Arcade round adds a shared star. One unlocks Titan and two unlock Felt club. Draws give no stars. Progress uses localStorage key pf.stars.v1. Browsers may isolate local HTML files by path or deny persistence. Keep the file in place and use the same browser. No cloud sync.

Phase 7 adds rounded tabletop geometry, material and grip detail, shadows and an impact ring. Open the gear menu for impact volume and reduced motion. Sound starts muted. The bundled `src/assets/impact.wav` is original generated foley from Sound. The ring uses Rapier contacts and respects the system reduced-motion preference by default. Settings apply to the current session. See [the online-room guide](docs/START-HERE.md) for online room setup.

## Repository structure

| Directory | Responsibility |
| --- | --- |
| `src/client/` | 3D scene, controls, interface, styling and sound playback |
| `src/game/` | Rapier physics, rules, AI strategy and arcade configuration |
| `src/assets/` | Original impact sound and asset type declarations |
| `server/` | Authoritative Socket.IO multiplayer server |
| `tests/unit/` | Physics, rules, AI and arcade tests |
| `tests/integration/` | Room protocol and reconnect checks |
| `tests/e2e/` | Desktop, mobile-width and two-browser gameplay checks |
| `docs/` | GitHub setup, online play and deployment guides |
| `.github/workflows/` | Automated build and test checks |

Generated output lives in `dist/` and dependencies in `node_modules/`. Neither is committed.

## Run locally

```sh
npm ci
npm run build
npm start
```

Visit http://127.0.0.1:4173/. Two windows can create and join a private Online room. Alternatively, `npm run dev` enables frontend-only Vite development.

## Documentation

- [Online-room setup](docs/START-HERE.md)
- [Release and hosting](docs/RELEASE.md)
- [Private GitHub setup](docs/GITHUB-SETUP.md)
