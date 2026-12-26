# Last Bell · V3 architecture

The first view is a player's seat in a classroom in coastal Karnataka. Honey teak, blue ink, warm window light and mint aiming marks are the palette. A single viewport stays mounted from the opening shot to the result. The HUD sits in screen space. The aim guide belongs on the wood.

- **World** owns the Three.js render loop, cameras, procedural art, materials and GPU resources. The room can be cached behind a moving pair of pens. World units are decimetres. Y is up. The origin is the centre of the desktop.
- **Game** owns a fixed-step Rapier simulation shared by local play, AI previews and the room server. It has no DOM or renderer dependency.
- **Session** bridges player actions, the simulation and the HUD. The server decides turns and scores for online matches. Clients only send intentions.
- **Shell** uses React for the overlay, accessibility and preferences. Input rays use the actual live camera and the tabletop plane.
- **Release** uses a single Node process for static production assets, room authority and health checks. Keep main on the previous release until the browser, simulation, integration and CI checks succeed.

## Rendering

The client mounts a single WebGL 2 canvas under the React interface. A perspective camera interpolates between the introduction, menu, desk, overhead view and inspection position. The desk camera fits projected corners to the screen. Portrait play looks down the length of the table so the long edge fits the phone. The inspect screen reuses the selected mesh. Reduced motion jumps immediately to the requested camera.

Three.js builds the room from instanced components, including bevelled furniture, lights, books and architectural details. Two original generated WebP textures supply the timber grain and the campus beyond the windows. Canvas textures supply the writing, plaster, tiles, reflection environment and material maps. The grain drives the desktop normal and roughness maps. The camera renders a colour and depth pass, then caches the room with a depth-based blur. The dynamic layer draws the pens, projected contact shadows and aim guide. A change of view, room, resolution or light invalidates the cache.

Graphics levels change the pixel ratio ceiling, shadow resolution and pen tessellation. Low omits distant props, shadows from the sun and depth blur. The local simulation samples moving frames and can adjust render scale from 66% to 100% after a shot. This keeps gesture coordinates in CSS pixels. Static views skip new renders until state changes.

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
| src/world | Geometry, materials, camera, picking, rendering and disposal |
| src/game | Headless simulation, model parameters and AI |
| src/sound.ts | Original synthesized room noise, UI clicks, rolling and contact sounds |
| server/index.mjs | Same-origin assets, health response, rooms and match authority |
| tests | Vitest, room protocol integration and Chromium interaction tests |
