# Last Bell · V3 architecture

The first view is a player's seat in a classroom in coastal Karnataka. Honey teak, blue ink, warm window light and mint aiming marks are the palette. A single viewport stays mounted from the opening shot to the result. The HUD sits in screen space. The aim guide belongs on the wood.

- **World** owns the Three.js render loop, cameras, procedural art, materials and GPU resources. The room can be cached behind a moving pair of pens. World units are decimetres. Y is up. The origin is the centre of the desktop.
- **Game** owns a fixed-step Rapier simulation shared by local play, AI previews and the room server. It has no DOM or renderer dependency.
- **Session** bridges player actions, the simulation and the HUD. The server decides turns and scores for online matches. Clients only send intentions.
- **Shell** uses React for the overlay, accessibility and preferences. Input rays use the actual live camera and the tabletop plane.
- **Release** uses a single Node process for static production assets, room authority and health checks. Keep main on the previous release until the browser, simulation, integration and CI checks succeed.
