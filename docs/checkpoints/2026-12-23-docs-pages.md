# Docs pages (2026-12-23)

- `npm run validate` builds a page for every Markdown file under `docs/` except the checkpoints and plans. Its link check found three stale links in older docs, now fixed.
- The built pages and the dev server were opened in Chromium at 360 px wide: images load, nothing scrolls the page sideways and the console is clean.
- The app and the docs site are separate workspaces (`apps/fedi-tap`, `apps/docs`) that build into one `dist/`. The published addresses are the same as before the split.
