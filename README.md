# Pen Fight 3D · Last Bell V4.1

[Play the game](https://pen-fight-3d-oi4q.onrender.com/) · [Architecture](docs/ARCHITECTURE.md) · [Test and performance report](docs/QA.md) · [Service health](https://pen-fight-3d-oi4q.onrender.com/healthz)

Pull back a pen and send your opponent over the edge of a classroom desk. The first player to score three knockouts wins. Both pens fall on the same turn? Neither player gets a point.

![A local match on the teak desk, rendered in Chromium](docs/images/match.jpg)

## Explore the classroom

Choose **Explore classroom** to enter on foot. Walk forward to the desk with the red and blue pens, press **E** or tap **Sit at match desk**, then choose **Start match** for a solo duel. Approach another chair to try its view. Press **E** again to stand. The main menu still starts every game mode directly.

![Walking through Teak Hall](docs/images/walk.jpg)

| Action | Desktop | Touch |
| --- | --- | --- |
| Walk or fly | W A S D, hold Shift to sprint | Left stick, hold Sprint |
| Look around | Drag, or click for mouse lock where available. Esc releases it | Swipe on the scene |
| Jump or crouch | Space or hold C while walking | Jump or hold Crouch |
| Fly up or down | E / Q or Space / C | Up / Down |
| Switch walk and flight | F or Walk / Fly | Walk / Fly |
| Zoom | Mouse wheel | Pinch |
| Reset | R or reset button | Reset button |
| Fullscreen | Corner icon where supported | Corner icon where supported |

Adjust eye height, speed and look sensitivity under **Settings**. **Walk** returns from flight to your walking anchor. Free movement stays inside the room.

## Line up a shot from any side

Move the camera while the match is running. Release the movement controls and shoot from the angle you chose. The desk and overhead button still gives you two quick views.

| Action | Desktop | Touch |
| --- | --- | --- |
| Circle the desk and change tilt | Hold the right mouse button and drag | Slide two fingers together |
| Orbit left or right | A / D | Open **Move view**, then drag with one finger or hold the arrows |
| Approach or back away | W / S or mouse wheel | Pinch or hold + / − |
| Lower or raise the camera | Q / E | Hold ↓ / ↑ |
| Open or close the camera controls | O or **Move view** | **Move view** or × |
| Inspect a shot | **Focus pen** or **Swap sides** | Same buttons |
| Reset the view | R | ↺ |

While **Move view** is open, dragging the scene moves the camera. You can still press **Flick**. Close the panel to aim by tapping or pulling the pen. Starting a two-finger gesture cancels a pending shot. **Fly** is for watching the action. Use **← Match** to return to play.

| Across the desk | Touch controls |
| --- | --- |
| ![Looking over the opponent's pen during a turn](docs/images/live-match-camera.jpg) | ![Moving around a live duel on a phone](docs/images/live-camera-mobile.jpg) |

## New ways to play

- **Practice** gives you every turn. Break all three coloured chalk sticks with the barrel or tip. Tap **Paths** to toggle the mint and gold dots that estimate how both pens will move. The chalk scatters on impact without deflecting a pen.
- **Tournament** is a four-player local knockout competition. Enter four different names, then pass the device between players for two semifinals and a final. Each match is first to three. A restart replays the current tie. Leaving the tournament clears the bracket.
- **Arcade** awards one point when you score a round. Open **Upgrades** to equip an ability. Boost adds 18% speed. One point unlocks Turbo (+32%) and three unlock Brake (−28%) for short controlled shots. Activate your ability once per round. Progress stays in this browser.
- **Replay** shows the last offline shot at 0.35×. A separate knockout camera follows the fall. Skip the cutaway, or press Escape to return. Reduced motion disables automatic camera cuts and the 3D flick animation. Both effects can also be switched off individually in Settings.

| Practice paths | Arcade abilities |
| --- | --- |
| ![The two projected pen paths and chalk targets](docs/images/practice-paths.jpg) | ![Turbo equipped in the Arcade menu](docs/images/arcade-upgrades.jpg) |

## Start a match

Choose a difficulty and press **Start match** for a solo duel. **Local duel** lets two players share a screen. In **Play online**, one player creates a room and shares the six-character code with a friend. Replays, abilities, predictions and the tournament bracket stay local. Camera movement is available online.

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
  <img alt="Walking controls" src="docs/images/walk-mobile.jpg" width="29%">
  <img alt="Fountain pen inspection" src="docs/images/collection.jpg" width="29%">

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
NAV=desktop npm run test:e2e
NAV=mobile npm run test:e2e
NAV=features npm run test:e2e
NAV=benchmark npm run test:e2e
```

The integration and browser suites start isolated local servers. The browser test uses bundled Linux Chromium with SwiftShader. Set `CAPTURE=1` to refresh the gallery or `BENCH=1` to include the aim or walk benchmark. Run each browser suite separately on Linux.

## Deploy on Render

Use the repository root and the multi-stage Dockerfile on the main branch. Set `HOST=0.0.0.0`, use the service's `PORT` and set `ORIGIN` to `https://pen-fight-3d-oi4q.onrender.com`. The health check is `/healthz`. Compare its build field against the first twelve characters of the deployed commit.

Run one instance. Rooms are in memory and expire after inactivity or a server restart. The game is publicly playable while this source repository stays private. V1 through V4 remain in Git history. [V3 baseline](https://github.com/Rithesh0115/pen-fight-3d/tree/7bbe71e3b2e3bb5757c130ed49e0a3ed338216a4).
