# Pen Fight 3D V2 • Release and hosting

## Quick start
Run npm ci and npm run build, then open dist/index.html in a current WebGL 2 browser for offline play. Sound starts muted. Use the gear button to adjust it. For a first match, select 2 players and press Start game and take turns on one device. Pull back from Blue toward yourself and release. The white arrow points in the launch direction.

For two browser windows, install Node 24 and run these commands from the extracted folder.

    npm ci
    npm run build
    npm start

Open http://127.0.0.1:4173/ twice. See START-HERE.md for joining and reconnecting. Run npm run build to regenerate the built HTML after editing the source.

## Hosted deployment
The server serves both the game and Socket.IO on one port. Use a single persistent Node process. The included Dockerfile builds from source. Example for local Docker on a machine with Docker installed

    docker build -t penfight .
    docker run --rm -p 127.0.0.1:4173:4173 penfight

The owner deployed the game at [https://pen-fight-3d-oi4q.onrender.com](https://pen-fight-3d-oi4q.onrender.com) using a Render Web Service. Select Docker, branch main, build context `.`, Dockerfile `./Dockerfile`, and health check `/healthz`. Set `HOST=0.0.0.0`, `PORT=10000` (or the port supplied by your provider), and `ORIGIN=https://pen-fight-3d-oi4q.onrender.com`. For a different domain, use the exact external HTTPS origin without a trailing slash.

Check `/healthz` and play one round in two browsers before inviting players. Room codes are invitations, not account authentication. The source repository is private, but the public web service needs additional protection to restrict access. No persistent database or analytics is included. Restarting or sleeping the server clears rooms.

## Verification
Run npm run lint for formatting, npm run typecheck, npm test, npm run build and npm run test:e2e and node tests/e2e/aim.mjs. With a local server at port 4173 run npm run rooms and npm run duel. Browser automation uses Linux headless Chromium. Keep the same local HTML path or server origin for saved Arcade stars. Results can vary by browser for local files.
