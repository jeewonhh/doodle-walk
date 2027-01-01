# Doodle Walk

A calm, hand-drawn walk to scroll instead of doom scrolling. Every walk winds down into evening and ends.

A web app (PWA) built with Vite, TypeScript and Canvas 2D. Install it from the browser on Android or iOS; it works
offline once loaded. Nothing leaves the device.

## Run it

Requirements: Node.js LTS.

```bash
npm install
npm run dev        # http://localhost:5173, with hot reload
```

To try it on a phone, open the Network address that `npm run dev` prints while on the same Wi-Fi.

```bash
npm test           # logic tests
npm run build      # production build in dist/, ready for any static host
npm run preview    # serve the build locally (offline support only works here, not in dev)
```

## Deploy

Every push to `main` builds the app, runs the tests and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`). To redeploy without a new commit: on GitHub, Actions > Deploy to GitHub Pages >
Run workflow, or from a terminal:

```bash
gh workflow run deploy.yml
```

One-time setup: the repo's Settings > Pages > Source must be "GitHub Actions".

## Working with Claude Code

Open this folder and run `claude`. `CLAUDE.md` holds the product rules, code map and roadmap.
