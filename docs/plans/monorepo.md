# Monorepo: the app and the docs site

Goal: the docs site does not depend on the FediTap app. `docs/` at the root is content only.

- [ ] `apps/fedi-tap`: the app, its tests, mock server and tools
- [ ] `apps/docs`: the docs build and the Social Web page
- [ ] npm workspaces; both build into the root `dist/`, so the published addresses do not change
- [ ] CI, Docker, Biome and the docs' paths follow
