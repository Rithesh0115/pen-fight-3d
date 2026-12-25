# Pen Fight 3D • Online rooms

## Play over the internet

Open the [deployed web game](https://pen-fight-3d-oi4q.onrender.com) on two devices and select Online, then Online rooms. The first player creates a room and shares its code privately; the second joins using that code. Both press Ready.

## Run locally
Use Node 24. Clone or extract the project and open a terminal in the folder containing package.json. Run these commands in order.

    npm ci
    npm run build
    npm start

Open http://127.0.0.1:4173/ in two browser windows. Select Online and press Online rooms in both. Blue creates a room and shares the eight-character code privately. Red enters the code and joins. Both press Ready. Use aim, power and the strike point buttons, then Flick. Blue aims toward Red at 0°, Red toward Blue at 180°. Both confirm each next round or rematch. End room closes it for both.

The downloadable HTML alone runs offline modes. Online requires the Node server. For two devices on a trusted home network, start with HOST set to 0.0.0.0 and open the computer's LAN IP on port 4173 on both devices. Windows PowerShell example

    $env:HOST="0.0.0.0"
    npm start

For internet access deploy one persistent Node process behind HTTPS with Socket.IO support, HOST=0.0.0.0, PORT supplied by the host and ORIGIN set to the full public HTTPS origin without a trailing slash. The owner has deployed the game on Render at the link above. Avoid publishing private codes. Rooms are in memory. Restarting loses them. Brief disconnections in the same tab can resume for up to two minutes. Reloading loses the seat token. Connected rooms expire after 15 minutes without a command. The server runs fixed physics ticks and sends poses at about 30 Hz. No interpolation, matchmaking or public production load testing yet.

With the server running on the default port, run npm run rooms in a second terminal for protocol tests. Run npm run duel for the two-browser flow on Linux. Run npm test for physics, scoring, AI and arcade tests.
