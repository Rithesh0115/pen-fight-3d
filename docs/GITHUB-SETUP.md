# Private GitHub setup

The source is maintained in the private repository [Rithesh0115/pen-fight-3d](https://github.com/Rithesh0115/pen-fight-3d). Keep repository visibility private unless the owner explicitly approves a change.

## Get the source

Clone the repository using Git with your authorized GitHub account, or use Code → Download ZIP from the private repository.

    git clone https://github.com/Rithesh0115/pen-fight-3d.git
    cd pen-fight-3d
    npm ci
    npm run build
    npm start

The root README explains the source structure. Do not commit node_modules, dist or credentials.

## Build checks

GitHub Actions runs dependency installation, formatting checks, TypeScript checks, unit tests and the production build. On success, the Actions run includes a private pen-fight-web artifact, retained for seven days. The workflow does not publish the game or change permissions. Review the latest run in the repository's Actions tab.

## Hosting

GitHub Pages is static hosting. Offline AI, Local, Arcade and Practice can run from the built HTML. Online multiplayer requires the persistent Node server. See [RELEASE.md](RELEASE.md) for deployment details. The owner has deployed a playable web service on [Render](https://pen-fight-3d-oi4q.onrender.com). The repository remains private, but the Render game link is publicly reachable unless separate access controls are configured. Room codes are invitations, not authentication. The GitHub Actions workflow checks the build rather than publishing the website; Render handles deployment from the linked repository.
