# V3 release checks

Tested the production browser bundle locally with the Node.js 24 server, Playwright and headless Chromium. The gallery contains real browser captures taken during the V3 regression run. GitHub Actions independently runs a clean dependency install, formatting, type checking, Vitest and the production build.

## Results

| Check | Outcome | Coverage |
| --- | --- | --- |
| Formatting and TypeScript | Pass | Prettier and strict TypeScript |
| Vitest | 16 passed | Six model checks, 36 ordered matchups, input validation, spin, boosts, practice, draw, match lock, deterministic replay, AI isolation and aiming in four viewport sizes |
| Room integration | Pass | Full room, wrong player, invalid power, duplicate command, shared state, disconnect and rejoin, knockout, next-round votes and leave |
| Chromium walkthrough | Pass | Mouse drag, touchscreen drag, local play, overhead camera, pause, inspection and zoom, environment and light changes, arcade, settings, practice and online play in two pages |
| Production build | Pass | Vite transformed 72 modules. The large physics chunk triggers a size warning. |
| Visual checks | Pass on sampled screens | Full-viewport canvas, no page scrolling, controls inside screen bounds, reviewed nine captured views |

The browser tests used reduced motion for stable captures. The room test checks temporary connection loss with a valid seat token. It does not cover a server restart, which clears rooms. Pen stability checks do not establish equal win rates.

## Browser gallery

| CSS viewport | Screens |
| --- | --- |
| 1366 × 768 | [Opening menu](images/home.jpg) · [Desk](images/match.jpg) · [Overhead](images/overhead.jpg) |
| 390 × 844 | [Opening menu](images/portrait-menu.jpg) · [Match](images/portrait.jpg) · [Collection](images/collection.jpg) · [Lab](images/lab.jpg) |
| 844 × 390 | [Arcade](images/landscape.jpg) |
| 768 × 1024 | [Practice](images/tablet.jpg) |

## Performance and limitations

- Two 24-frame aiming samples at 1366 × 768 measured **1.95 and 0.90 frames per second** using ANGLE with Vulkan SwiftShader, a CPU renderer. The second run overlapped other local tests. Both samples are slow. They are measurements of this test environment, and cannot establish hardware GPU performance.
- The targets of 60 FPS on capable desktops and 30 FPS on mid-range phones remain unverified. The mobile checks emulate viewport dimensions and touch input. No physical phone, tablet or hardware GPU was available for timing.
- The largest compressed bundle is Rapier at roughly 830 kB gzip, followed by Three.js at 131 kB and the client at 101 kB. The two WebP textures total approximately 268 KiB. The server sends gzip for supported text assets.
- Reproduce the sample on Linux with `npm run build` and `BENCH=1 npm run test:e2e`. To benchmark hardware, use a browser with GPU acceleration enabled and measure active play, including turns, collisions, camera changes and a sustained match. Report the device, browser, resolution and quality preset with any results.
- The app needs WebGL 2. Unsupported clients see a match preview and recovery message. Room state and reconnect tickets are temporary. The renderer uses stylized real-time geometry, approximate shadows and a cached classroom pass. The concept illustration is an art direction reference.
