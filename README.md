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

## Working with Claude Code

Open this folder and run `claude`. `CLAUDE.md` holds the product rules, code map and roadmap.

## Prototypes

`prototypes/` has the original web versions of Doodle Walk and Stillfeed. Open them in a browser.
