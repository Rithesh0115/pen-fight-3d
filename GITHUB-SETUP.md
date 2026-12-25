# Private GitHub setup

The intended repository is Rithesh0115/pen-fight-3d. Create it with Private visibility and no starter README, license or Git ignore if pushing the complete source using Git. Alternatively initialize with a README for web upload.

The included GitHub Actions workflow runs lint, typecheck, physics/AI/arcade unit tests and production build. The generated web artifact is stored within the repository's Actions run for seven days. The workflow never deploys to GitHub Pages or changes repository visibility. Repository access and Actions usage are controlled by the owner. Enable Actions only if desired. The final checks were run locally; the remote workflow has not yet run.

## Using the GitHub web interface

Create a private repository at https://github.com/new. The name is pen-fight-3d. Grant the ChatGPT GitHub connection access to this repository if its installation only allows selected repositories. Return the repository URL to the assistant to complete the upload. No GitHub token or password needs to be pasted into chat.

For manual upload, extract this ZIP and upload the source at the repository root. Include hidden files and the .github/workflows directory. The dist folder is prebuilt for convenient local use; it need not be committed, since the build workflow regenerates it. No node_modules folder or credentials are included.

## Hosting note

GitHub Pages is static hosting. Offline AI, Local, Arcade and Practice can run from the built HTML. The online room server requires a separately hosted persistent Node process. The packaged Dockerfile and RELEASE.md describe a single-host full-game deployment. Keep the repository and any deployed game access-controlled unless explicitly authorized otherwise. There is intentionally no Pages publishing workflow.
