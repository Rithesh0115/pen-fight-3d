# Pen Fight 3D · Last Bell

[Play the game](https://pen-fight-3d-oi4q.onrender.com/) · [Architecture](docs/ARCHITECTURE.md) · [Test and performance report](docs/QA.md) · [Service health](https://pen-fight-3d-oi4q.onrender.com/healthz)

Pull back a pen and send your opponent over the edge of a classroom desk. The first player to score three knockouts wins. Both pens fall on the same turn? Neither player gets a point.

![A local match on the teak desk, rendered in Chromium](docs/images/match.jpg)

## Start a match

Choose a difficulty and press **Start match** for a solo duel. **Local duel** lets two players share a screen. In **Play online**, one player creates a room and shares the six-character code with a friend. **Practice** gives you every turn. **Arcade** adds a single boost per player each round.

| Action | Mouse or touchscreen | Keyboard |
| --- | --- | --- |
| Aim | Tap the target or pull back from the pen | Left and right |
| Power | Change the pull distance or move the slider | Up and down |
| Spin | Grab the barrel off-centre or choose Back, Center or Tip | Tab to the strike selector |
| Shoot | Release the drag or press Flick | Space with the play surface focused |
| Change view | Camera button | C |
| Match menu | Pause button | Escape |

Local play pauses in the match menu. Online matches stay live. If the connection drops, leave the same tab open while it reconnects.

## Make it yours

Choose either player in **Pen collection** to change their name, colour and model. Drag to inspect the pen and use the zoom controls to see the nib, grip and clip. A ballpoint, gel pen, fountain pen, mechanical pencil, marker and rollerball each have their own mass, grip, length and balance.

The room button opens Teak Hall, College Studio and Science Lab. Choose morning, afternoon, rain or evening. The settings menu includes four graphics levels, reduced motion, volume and mute. Preferences stay in this browser.

| Opening menu | Tactical camera |
| --- | --- |
| ![Menu in Teak Hall](docs/images/home.jpg) | ![Overhead camera](docs/images/overhead.jpg) |

<p align="center">
  <img alt="Portrait match" src="docs/images/portrait.jpg" width="29%">
  <img alt="Fountain pen inspection" src="docs/images/collection.jpg" width="29%">
  <img alt="Science lab in rainy light" src="docs/images/lab.jpg" width="29%">
</p>

All screenshots show the running game. WebGL 2 is required. If the room does not open, check hardware acceleration and restart your browser. The free hosting instance may need time to wake up.

## Run locally

Use Node.js 24 and npm. The production server serves the built client and Socket.IO on the same port.

```sh
npm ci
npm run build
npm start
```

Open [localhost:4173](http://localhost:4173/). For hot reload, keep the production server running and run `npm run dev` in a second terminal. Leave `ORIGIN` unset for local development.

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run rooms
npm run build
npm run test:e2e
```

The integration and browser suites start isolated local servers. The browser test uses bundled Linux Chromium with SwiftShader. Set `CAPTURE=1` to refresh the gallery or `BENCH=1` to include a short aim benchmark.

## Deploy on Render

Use the repository root and the multi-stage Dockerfile on the main branch. Set `HOST=0.0.0.0`, use the service's `PORT` and set `ORIGIN` to `https://pen-fight-3d-oi4q.onrender.com`. The health check is `/healthz`. Compare its build field against the first twelve characters of the deployed commit.

Run one instance. Rooms are in memory and expire after inactivity or a server restart. The game is publicly playable while this source repository stays private. V1 and V2 remain in the Git history.
