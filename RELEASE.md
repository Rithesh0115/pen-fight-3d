# Pen Fight 3D 1.0 • Private release candidate

## Quick start
Open dist/index.html in a current WebGL 2 browser for offline play. The same build is supplied separately as PenFight-Phase7.html. Sound starts muted. Use the gear button to adjust it. For a first match, select Local and take turns on one device. Pull back from Blue toward yourself and release. The white arrow points in the launch direction.

For two browser windows, install Node 24 and run these commands from the extracted folder.

    npm ci
    npm start

Open http://127.0.0.1:4173/ twice. See START-HERE.md for joining and reconnecting. Run npm run build to regenerate the included HTML after editing the source.

## Private deployment
The server serves both the game and Socket.IO on one port. Use a single persistent Node process. The included Dockerfile builds from source. Example for local Docker on a machine with Docker installed

    docker build -t penfight .
    docker run --rm -p 127.0.0.1:4173:4173 penfight

For a private HTTPS deployment, use an access-controlled host with WebSocket forwarding and set ORIGIN to the exact external origin including https and no trailing slash. Set HOST to 0.0.0.0 inside the container. Check /healthz and play one round in two browsers before inviting players. Room codes are invitations, not account authentication. No public deployment, persistent database, analytics or hosting subscription is included. Restarting the server clears rooms.

## Verification
Run npm run lint for formatting, npm run typecheck, npm test, npm run build and npm run test:e2e. With a local server at port 4173 run npm run rooms and npm run duel. Browser automation uses Linux headless Chromium. Keep the same local HTML path or server origin for saved Arcade stars. Results can vary by browser for local files.
