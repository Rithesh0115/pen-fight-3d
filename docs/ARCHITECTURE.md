# Last Bell · V4.1 architecture

The first view is a player's seat in a classroom in coastal Karnataka. Honey teak, blue ink, warm window light and mint aiming marks are the palette. A single viewport stays mounted from the opening shot to the result. The HUD sits in screen space. The aim guide belongs on the wood.

- **World** owns the Three.js render loop, cameras, procedural art, materials and GPU resources. The room can be cached behind a moving pair of pens. World units are decimetres. Y is up. The origin is the centre of the desktop.
- **Game** owns a fixed-step Rapier simulation shared by local play, AI previews and the room server. It has no DOM or renderer dependency.
- **Session** bridges player actions, the simulation and the HUD. The server decides turns and scores for online matches. Clients only send intentions.
- **Shell** uses React for the overlay, accessibility and preferences. Input rays use the actual live camera and the tabletop plane.
- **Release** uses a single Node process for static production assets, room authority and health checks. Keep main on the previous release until the browser, simulation, integration and CI checks succeed.

## Navigation and interaction

`world/movement.ts` stores the traveller independently of the match. The eye starts 158 cm above the floor. A walking envelope extends down to the floor even during a jump, so players cannot jump through a table. Flyers use a smaller camera clearance. The controller resolves one axis at a time in steps of at most 2.2 cm. Conservative world-aligned bounds from the placed meshes include rotated furniture and fixtures. Room limits close the windows and door to traversal. No character body enters the Rapier world.

Walking uses horizontal yaw and flight follows pitch. Speed, standing height and turn sensitivity persist with existing preferences. A seat remembers the previous walking position. Separate camera positions use a short fade, while orbit and zoom use interpolation. Reduced motion snaps. The orbit envelope keeps the lens above nearby chair backs. Focus pen looks at a snapshot of the active pen. It does not track the pen through a shot.

`world/controls.ts` owns a pointer sequence until release or cancellation. Right drag, Move view and navigation gestures bypass the shot handler. A second contact discards the pending shot. Wheel input, camera switches, loss of capture, blur and resize cancel drags. The on-screen stick and movement buttons have their own pointer capture. The browser may reject mouse lock or fullscreen, in which case regular dragging and viewport sizing still work.

During a match, navigation only changes the local camera and controls. Local simulation, CPU turns and server snapshots continue. Returning to the desk restores a gameplay view. Walking after a finished online match leaves the room explicitly. Camera positions and gestures never enter the Socket.IO protocol.

## Camera and local shot effects

During a turn, A and D move around the vertical axis. W and S change the horizontal radius and Q and E change lens height. The spherical limits retain clearance above the surrounding chairs. The on-screen controls send the same inputs. Beginning a shot freezes a custom camera at its displayed position so both pointer samples project onto the same plane. Opening Move view routes drags to rotation and retains the current world-space aim for Flick.

An offline windup holds a copy of the shot for 200 ms and applies one impulse at contact. The procedural hand moves along the impulse direction and retracts as the pens slide. Reduced motion and online play skip the windup. The last offline shot stores up to 601 pairs of poses at 120 Hz. Slow motion samples those poses while the live simulation and CPU timer wait. A separate camera renders the fall directly into the viewport, leaving the player's projection and the cached room intact. Scores, upgrades and other simulation events run only on the original shot.

Practice calculates two approximate paths by running a disposable Rapier world from the current poses. The result is cached until a pen pose, model or shot changes. The preview starts from rest and does not copy the solver contact history. Instanced dots show the paths. A barrel-to-target distance check at each physics tick records when a chalk stick breaks, so the same fragments scatter on replay. Chalk has no impulse response.

The tournament bracket wraps three local duels and advances only on a finished match. Arcade stores points and the equipped ability in local preferences. Boost multipliers apply only to Arcade. The server still creates an Online duel and accepts the original shot schema.

## Rendering

The client mounts a single WebGL 2 canvas under the React interface. A perspective camera follows spherical arcs between desk viewpoints and interpolates its point of interest. Exploration and flight use independent yaw, pitch, height and lens settings. The desk camera fits projected corners to the screen. Portrait play looks down the length of the table so the long edge fits the phone. The inspect screen reuses the selected mesh. Reduced motion jumps immediately to the requested camera.

Three.js builds the room from instanced components, including bevelled furniture, lights, books and architectural details. Two original generated WebP textures supply the timber grain and the campus beyond the windows. Canvas textures supply the writing, plaster, tiles, reflection environment and material maps. The grain drives the desktop normal and roughness maps. The camera renders a colour and depth pass, then caches the room with a depth-based blur. The dynamic layer draws the pens, projected contact shadows and aim guide. A change of view, room, resolution or light invalidates the cache. During play the fullscreen pass restores cached depth before drawing the pens. The collection preview clears depth so the enlarged pen can rotate independently. Walk, seated and flight views bypass the cache and draw both scenes into the same depth buffer. The outdoor campus texture sits beyond separate window bays, railings, trees and exterior ground. The interior uses actual meshes on every side.

Graphics levels change the pixel ratio ceiling, shadow resolution and pen tessellation. Low omits distant props, shadows from the sun and depth blur. The local simulation samples moving frames and can adjust render scale from 66% to 100% after a shot. This keeps gesture coordinates in CSS pixels. Static views skip new renders until state changes. Navigation samples consecutive active frames and can reduce resolution to 52% of the preset pixel ratio. The match scale is restored on return. Large instance batches are grouped by row for frustum culling. Distant groups of rounded furniture use lower-detail geometry with hysteresis.

## Physics and input

The table measures 64 × 42 cm and its top is at Y = 0. Each pen uses one continuous-collision capsule aligned with the model's long axis. Its principal inertia and shifted centre of mass determine the spin produced by off-centre impulses. The decorative clip and tip are excluded from collision geometry. The simulation uses a fixed 120 Hz step and up to four CCD substeps.

The input handler projects pointer coordinates onto the active pen's horizontal plane. The drag direction is reversed and distance is clamped to legal power. A tap selects an aim point or changes the strike position. The same angle, power and signed offset feed local and online play.

A match moves from aim to motion, then to the next turn, a round result or a finished match. The simulation waits for remaining pens to settle before it awards a point. A motion timeout bounds each simulation. Hard AI evaluates up to twelve candidate shots using separate Rapier worlds, leaving the current game untouched.

## Room lifecycle

A six-character room code admits two seats. A separate per-seat token allows the current tab to resume after a transport interruption. The server keeps the token out of shared snapshots. Clients submit an angle, power, strike offset, match identifier and command serial. The server checks seat, phase, identifier, serial and ranges before applying one impulse. Four physics steps produce a 30 Hz snapshot while the pens move.

Both players must vote to advance a round or restart a completed match. A dropped connection suspends motion for up to 45 seconds. Leaving explicitly, missing that grace period, or 20 minutes of room inactivity closes the room. Reloading a tab discards its token. Horizontal scaling would require shared room ownership and routing.

## Repository map

| Path | Responsibility |
| --- | --- |
| src/main.tsx and src/style.css | React overlays, controls, accessibility and startup recovery |
| src/session.ts | Local loop, mode transitions, preferences and socket client |
| src/navigation.tsx | Exploration HUD, fullscreen, touch joystick and hold controls |
| src/world | Geometry, materials, camera, picking, rendering and disposal |
| src/game | Headless simulation, model parameters and AI |
| src/sound.ts | Original synthesized room noise, UI clicks, rolling and contact sounds |
| server/index.mjs | Same-origin assets, health response, rooms and match authority |
| tests | Vitest, room protocol integration and Chromium interaction tests |
