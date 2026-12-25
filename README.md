<div align="center">

# Pen Fight 3D · Classroom Edition

**After school, the desk becomes an arena.**

Flick a pen, control your shot, and knock your opponent off the desk.
Play against AI, challenge someone beside you, or share an online room code.

[**Play the game ↗**](https://pen-fight-3d-oi4q.onrender.com) · [How to play](#how-to-play) · [Run locally](#run-locally)

`React` · `TypeScript` · `Three.js` · `Rapier` · `Socket.IO`

</div>

![Classroom Edition match setup with a live desk preview](docs/images/classroom.jpg)

## What's new in V2

Choose Daylight or Sunset in a 3D classroom, then dress each pen in a different color and design. Ballpoint, Gel, Fountain and Pencil share the same competitive hitbox. Arcade gear still determines mass. Local names, finishes and lighting are session preferences. Online players keep their Blue and Red seats, and each browser renders its own finishes.

![A sunset duel with a fountain pen and a ballpoint](docs/images/gameplay-desktop.jpg)

Eco mode lowers pixel density on high-resolution screens and disables dynamic shadows. Turn on Room sound for a synthesized fan hum. Switch between angled and overhead cameras during local play. The reduced-motion setting skips the camera transition.

## About the game

Pen Fight 3D is a browser-based physics game inspired by the classic tabletop pen-fighting pastime. It combines real-time 3D rendering, simulated collisions, strategic AI, touch-friendly controls and room-based multiplayer in one project.

The objective is simple: **knock your opponent's pen off the table before yours falls.** The first player to win three rounds wins the match.

## Game modes

| Mode | Experience |
| :--- | :--- |
| **AI** | Play against the computer on Easy, Medium or Hard difficulty. |
| **Local** | Two players take turns on the same screen. |
| **Arcade** | Experiment with different arenas, pen types, power-ups and unlocks. |
| **Practice** | Experiment freely with aim, power, contact points and both pens. |
| **Online** | Create or join a room and play against a friend on another device. |

## Highlights

- **Physics-driven gameplay:** simulated pen collisions, friction, momentum, rotation and table exits.
- **Three difficulty levels:** Hard AI evaluates candidate shots with its own simulated physics worlds.
- **Arcade progression:** three arena surfaces, three pen types, single-use Boost or Brake per round and locally saved unlocks.
- **Responsive controls:** pointer or touch flicks, adjustable angle, power and strike point, and an alternate top-down camera.
- **Real-time multiplayer:** Socket.IO rooms, ready states, a server-authoritative simulation, round synchronization and brief same-tab reconnects.
- **Polished presentation:** detailed pen geometry, shadows, an impact effect, sound volume and reduced-motion controls.

## Mobile experience

<table>
<tr>
<td width="36%"><img src="docs/images/gameplay-mobile-v2.jpg" alt="Actual mobile gameplay in a 390-pixel-wide browser" width="300"></td>
<td>
<h3>Play on a phone or desktop</h3>
<p>The game has an adaptive interface and touch-friendly aiming, power and flick controls. The mobile-width and desktop browser gameplay flows were tested at 390 × 844 and 1366 × 768.</p>
<p>A modern WebGL 2-capable browser is required. Actual performance depends on your device.</p>
</td>
</tr>
</table>

## How to play

1. Open the [live game](https://pen-fight-3d-oi4q.onrender.com) and choose a game mode, then press **Start game** or **Online rooms**.
2. Pull backward from your pen and release to flick; pull from either end to apply spin. Alternatively use the angle, power and contact-point controls, then press **Flick**.
3. Wait for both pens to stop moving. Knock the other pen off the table to earn a point.
4. The first to three points wins. If both pens fall, the round is a draw. Round starters alternate; **Rematch** or **Reset** clears the score.

<details>
<summary><strong>Online multiplayer</strong></summary>

Open Online mode on both devices. One player creates a room and shares the eight-character room code privately. The other joins with that code. Both players press Ready before the duel starts. Blue takes the first turn; the server resolves shots and synchronizes the result. Read the [online-room guide](docs/START-HERE.md) for connection and reconnect behavior.

</details>

<details>
<summary><strong>Arcade and progression</strong></summary>

Classroom uses standard friction; Neon rink slides farther; Felt club has higher friction. Sprint is lighter and Titan heavier. Both players use identical selected gear. Each player can arm either Boost (25% extra impulse) or Brake (higher damping until the next shot) once per round; tap again to disarm before firing. Each scored round awards a shared star, one unlocks Titan and two unlock Felt club. Draws award no stars. Progress is stored in your browser's localStorage and is not cloud-synced.

</details>

<details>
<summary><strong>Controls and simulation notes</strong></summary>

A short tap cancels a flick. With manual aiming, 0° points toward the far edge; use the contact point to control rotation. Practice lets you switch pens. Changing modes or selected Arcade gear resets the match. The Colliders view shows approximate physical shapes. Flat-sided box contacts approximate the barrel, while clips and tips are visual decorations. Easy and Medium vary shot strength and angle error. Hard evaluates up to seven candidate shots over a bounded horizon using copied poses; predictions are approximate, and no competitor receives extra force. The settings menu controls session impact volume (initially muted) and reduced motion (respects system preferences by default). The bundled impact sound is original generated foley.

</details>

## Technology stack

| Layer | Tools |
| :--- | :--- |
| Frontend | React, TypeScript, CSS, Vite |
| 3D rendering | Three.js, React Three Fiber |
| Physics simulation | Rapier WASM |
| Realtime backend | Node.js, Socket.IO |
| Testing | Vitest, Playwright, headless Chromium |
| Build and deployment | GitHub Actions, Docker, Render |

### Architecture

The client renders the 3D arena and handles controls. Offline modes simulate physics locally. For online matches, the server accepts legal actions, owns the authoritative physics and broadcasts state and results to both clients. Shared physics and rules live under `src/game/`.

```text
  Client A ─── Socket.IO ───┐
                              ├── Node server ─── Shared physics & rules
  Client B ─── Socket.IO ───┘

  Offline client ──────────────── Shared physics & rules (local)
```

## Run locally

**Prerequisites:** Node.js 24, npm and a modern WebGL 2 browser.

```bash
git clone https://github.com/Rithesh0115/pen-fight-3d.git
cd pen-fight-3d
npm ci
npm run build
npm start
```

Visit **http://127.0.0.1:4173**. This serves both the game and the multiplayer server. Open two browser windows to test Online mode locally.

For frontend development only, use `npm run dev`. For offline play after building, open `dist/index.html` directly in a WebGL 2 browser. The standalone HTML does not provide the multiplayer server.

## Project structure

```text
pen-fight-3d/
├── src/
│   ├── client/          # 3D scene, UI, audio and controls
│   ├── game/            # Physics, AI, arcade config and rules
│   └── assets/          # Original sound assets
├── server/              # Socket.IO multiplayer engine
├── tests/
│   ├── unit/            # Physics, AI, arcade and rules
│   ├── integration/     # Room protocol and reconnection
│   └── e2e/             # Browser and multiplayer duels
├── docs/                # Guides and gameplay screenshots
├── .github/workflows/   # Automated build checks
├── Dockerfile
├── index.html
├── package.json
└── vite.config.ts
```

The build output (`dist/`) and installed dependencies (`node_modules/`) are excluded from Git.

## Tests and quality checks

```bash
npm run lint          # Formatting
npm run typecheck     # TypeScript
npm test              # 17 unit tests
npm run build         # Production bundle
npm run test:e2e      # Mobile and desktop browser flows
node tests/e2e/aim.mjs # Touch shots in both camera views
```

With the local server running on port 4173:

```bash
npm run rooms         # Multiplayer room integration tests
npm run duel          # Two-browser online match
```

GitHub Actions runs installation, formatting, type checking, unit tests and production builds on pushes and pull requests to `main`. [View build checks](https://github.com/Rithesh0115/pen-fight-3d/actions).

## Deployment and documentation

The [live game](https://pen-fight-3d-oi4q.onrender.com) is hosted as a Render Node web service using the repository's Dockerfile. It serves the frontend and Socket.IO from the same origin. If deploying to a free service, the first visit after inactivity may take time to start.

For HTTPS multiplayer, set `ORIGIN` to the exact external website origin (no trailing slash), `HOST=0.0.0.0`, and use the hosting provider's `PORT`. The health-check endpoint is `/healthz`.

| Guide | Details |
| :--- | :--- |
| [Online room setup](docs/START-HERE.md) | Joining, reconnecting and testing rooms |
| [Release and hosting](docs/RELEASE.md) | Build, Docker and hosting configuration |
| [GitHub setup](docs/GITHUB-SETUP.md) | Source access and automated checks |

### Current limitations

Multiplayer rooms are in memory and are cleared when the server restarts. Room codes are invitations, not account authentication; there is no public matchmaking, database, account system or cloud-synced Arcade progression. A private source repository does not make a public deployment access-controlled.

---

<div align="center">

Built as an original web game project by **Rithesh**.

[Play Pen Fight 3D](https://pen-fight-3d-oi4q.onrender.com)

</div>
