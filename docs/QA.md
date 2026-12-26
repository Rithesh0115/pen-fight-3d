# V4.1 release checks

Tested the production browser bundle locally with the Node.js 24 server, Playwright and headless Chromium. The gallery contains real browser captures taken during the V4.1 regression run. GitHub Actions independently runs a clean dependency install, formatting, type checking, Vitest and the production build.

## Results

| Check | Outcome | Coverage |
| --- | --- | --- |
| Formatting and TypeScript | Pass | Prettier and strict TypeScript |
| Vitest | 34 passed | Six model checks, 36 ordered matchups, input validation, spin, boosts, practice, draw, match lock, deterministic replay, AI isolation, aiming in four viewport sizes, orbit projection, movement, jump, crouch, flight bounds, chair stops, seat clearance, live match controls, trajectories, target contact, replay isolation, knockout scoring, hand timing, upgrade gates and bracket advancement |
| Room integration | Pass | Full room, wrong player, invalid power, duplicate command, shared state, disconnect and rejoin, knockout, next-round votes and leave |
| Chromium walkthrough | Pass | Mouse drag, touchscreen drag, local play, overhead camera, pause, inspection and zoom, environment and light changes, arcade, settings, practice and online play in two pages with one in flight |
| Desktop navigation | Pass | Approach the desk with W, sit and stand with E, fly, reset, start from a seat, orbit, focus, switch sides, right-drag and return from a spectator view |
| Mobile navigation | Pass | Move with the joystick, switch to flight, rotate the viewport, swipe to look, cancel a pending shot with a pinch, drag in Move view without firing, then close the panel and shoot from the new angle |
| Offline features | Pass | Validate entries, restart a semifinal, toggle Practice paths, break a target, replay and return, score a knockout, check the saved Arcade ability and confirm a replay cannot earn a second point |
| Production build | Pass | Vite transformed 77 modules. The large physics chunk triggers a size warning. |
| Visual checks | Pass on sampled screens | Full-viewport canvas, no page scrolling, controls inside screen bounds, gallery below |

The main and navigation suites used reduced motion for stable captures. The feature suite kept animations enabled and used Low graphics. Tournament advancement is covered in unit tests. The browser walkthrough started and restarted a semifinal. The movement tests also exercise acceleration, deceleration and landing with smoothing enabled. The collision sweep samples four elevations, 49 azimuths and 28 camera radii in each of the three rooms. Pointer projection tests cover head, centre and tail strikes on both pens over multiple turns of the camera. The room server has no camera actions. The spectator receives the next turn normally when the other player takes a shot.

The desktop and touch navigation suites run in separate Chromium processes. The packaged single-process browser exited when a first attempt closed its only context before starting the touch suite. Both tests exercise the production bundle. A second desktop pass on the final build checks that dragging in Move view cannot fire and confirms a pointer release from that angle passes the turn. The room test checks temporary connection loss with a valid seat token. It does not cover a server restart, which clears rooms. Pen stability checks do not establish equal win rates.

## Browser gallery

| CSS viewport | Screens |
| --- | --- |
| 1366 × 768 | [Opening menu](images/home.jpg) · [Desk](images/match.jpg) · [Overhead](images/overhead.jpg) |
| 1280 × 720 | [Walking](images/walk.jpg) · [Seated](images/seated.jpg) · [Flying](images/flight.jpg) · [Live match](images/live-match-camera.jpg) · [Camera panel](images/live-camera-panel.jpg) |
| 390 × 844 | [Opening menu](images/portrait-menu.jpg) · [Match](images/portrait.jpg) · [Collection](images/collection.jpg) · [Lab](images/lab.jpg) · [Touch controls](images/walk-mobile.jpg) |
| 844 × 390 | [Arcade](images/landscape.jpg) · [Touch flight](images/flight-mobile.jpg) · [Move view](images/live-camera-mobile.jpg) |
| 768 × 1024 | [Practice](images/tablet.jpg) |
| 960 × 600 | [Tournament](images/tournament.jpg) · [Practice](images/practice-paths.jpg) · [Replay](images/slow-replay.jpg) · [Knockout](images/knockout.jpg) · [Arcade](images/arcade-upgrades.jpg) |

## Performance and limitations

Chromium reported ANGLE with Vulkan SwiftShader. These are short software-renderer measurements. We ran the V4.1 and V4 production bundles separately using the same Linux Chromium, dimensions, default High graphics and reduced motion. Both tests wait for WebGL to finish drawing. Orbit changes the full scene, while aiming reuses cached colour and depth.

| Workload | Sample | V4 FPS | V4.1 FPS, runs 1 / 2 |
| --- | --- | --- | --- |
| Aim from a still camera at 1366 × 768 | 24 frames after 4 warmup frames | 3.6 | 2.94 / 6.29 |
| Rotate around the desk at 844 × 390 | 10 frames | 1.3 | 1.28 / 2.94 |

Run order was V4.1, V4, then V4.1. The first V4.1 run coincided with file transfers. The broader run recorded 0.56 FPS over ten walking frames at 844 × 390. Other work shared the test machine during that run. Use the isolated samples above for the two-version comparison. These samples are too short to establish a reliable hardware regression percentage.

- The targets of 60 FPS on capable desktops and 30 FPS on mid-range phones remain unverified. The mobile checks emulate viewport dimensions and touch input. No physical phone, tablet or hardware GPU was available for timing.
- The largest compressed bundle is Rapier at roughly 830 kB gzip, followed by Three.js at 133 kB and the client at 113 kB. The two WebP textures total approximately 268 KiB. The server sends gzip for supported text assets.
- Reproduce the sample on Linux with `npm run build` followed by `NAV=benchmark npm run test:e2e` for aim and orbit or `NAV=desktop BENCH=1 npm run test:e2e` for walking. To benchmark hardware, use a browser with GPU acceleration enabled and measure active play, including turns, collisions, camera changes and a sustained match. Report the device, browser, resolution and quality preset with any results.
- The app needs WebGL 2. Unsupported clients see a match preview and recovery message. Room state and reconnect tickets are temporary. The renderer uses stylized real-time geometry, approximate shadows and a cached classroom pass. The concept illustration is an art direction reference.

- Furniture collision uses conservative bounding boxes. A player can stop a little short of a rounded or angled surface. Jumping keeps the footprint grounded for collision and does not let you climb onto desks. Doors and windows are boundaries. Scenery beyond the modeled trees and railings is a distant campus texture.
- Browser mouse lock, fullscreen permissions and performance on physical mobile devices still need device-specific testing. Captures come from the locally served production build. Check the live version and commit independently with the Render health endpoint.
