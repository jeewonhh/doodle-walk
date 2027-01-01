# Doodle Walk

A mobile app that helps people doom scroll less. It gives the thumb something
calm to scroll, then gently ends the session. Think nicotine gum for scrolling:
satisfy the motion, starve the novelty.

## Stack

- **A web app (PWA)**: Vite, TypeScript, Canvas 2D. No framework. Installable on Android and iOS from the browser,
  works offline once loaded (service worker in `src/pwa/`, filled in by `vite.config.ts` at build time).
- Google Play later via a Trusted Web Activity (Bubblewrap) around the hosted PWA.
- The earlier Expo / React Native app is in git history (last in `46731eb`), and a newer copy is in
  `~/Projects/doodle-walk`. It is the visual reference for the scene: shapes, numbers and timings here mirror it.

## Commands

```bash
npm install
npm run dev         # dev server with hot reload, also on your LAN for a phone (http://<your-ip>:5173)
npm run build       # typecheck, then build to dist/
npm run preview     # serve dist/ (the service worker only runs in a build)
npm run typecheck
npm test
gh workflow run deploy.yml   # redeploy to GitHub Pages (also runs on every push to main)
```

## Code map

| Path | What it is |
|---|---|
| `index.html` | The page: canvas, top bar, hint, end card, settings `<dialog>` |
| `src/main.ts` | Wires settings, the walk, the canvas, overlays and the frame loop |
| `src/sketch/math.ts` | Deterministic `hash(...)`, `lerp`, `clamp` |
| `src/sketch/pen.ts` | `Pen` interface and `Pencil`: squiggly lines (straight segments between wobbled points, 1.1 px), hand-drawn loops, paper-filled solid shapes, dots, and a temporary warp (bend, squash, rotate) for rubbery motion. Collected as Path2D layers |
| `src/world/layout.ts` | Where everything stands: path curve, two lanes of scenery per side (the far one trees only), crowding rules, cats every 1100 px, ponds every 12 cats. Pure |
| `src/world/things.ts` | Drawings: trees, apple trees, pines, bushes, mushrooms, grass, flowers, rocks, reeds, ducks, cats, birds. Pure |
| `src/world/walk.ts` | `Walk`: scrolling and momentum, wind-down, taps and their fixed reactions, pond ducks, birds, drawing a frame into a `Pen`. No DOM |
| `src/world/session.ts` | `Session`: walk time, eased progress, dusk level, light and heavy scroll feel |
| `src/settings.ts` | `Settings` (walk length, dusk shown as "sunset", heaviness, appearance: system, light or dark), localStorage |
| `src/ui/*` | Canvas renderer, theme colours from CSS, input (touch, mouse, wheel, keys), settings sheet, end card |
| `src/style.css` | Palette (light and dark) and all page styles |
| `tests/` | Vitest: wind-down, layout, walk, drawings, settings |

### How rendering works
Each frame the walk draws into a `Pencil`, which collects Path2D layers. A solid shape (canopy, pine, bush, cat body)
starts a new layer whose paper fill hides what is behind it. The canvas then draws each layer in a few calls. Drawing
is deterministic, so lines wobble but hold still. Keep scene logic out of the DOM (`src/world`) and the UI thin.

## Product rules (do not break these)

These came out of the design discussion. They are the point of the app.

1. **No variable rewards.** Nothing random that pays off. No rare items, loot, surprise unlocks. Rewards are predictable
   (in Doodle Walk a cat appears every 27.5 m, alternating sides). Chance is fine for ambience (which ducks are at a
   pond). The one deliberate exception among tap reactions: 1 in 7 trees rolls off instead of walking.
2. **No streaks, badges, points or stats screens.** At most a gentle summary at the end ("You walked 75 m and met 3 cats").
3. **Every session winds down.** The walk always ends at its time limit with an ending screen. On the way, scrolling gets
   heavier (less drag, faster momentum decay, lower max speed) and visuals fade toward dusk. See `Session.feel()`. The
   heaviness is eased so it arrives late. Users can turn sunset (dusk) and heaviness on or off in settings, but
   there is no "no limit" option.
4. **Calm sensory design.** Muted palette, slow motion, no sound by default, no or soft haptics. Respect Reduce Motion
   (`Walk.still` turns off sway, tail swish, swimming and birds).
5. **Reasons to come back, not to stay.** Progress may persist between visits but a single visit is capped.
6. **Privacy first.** No screen reading, no accounts, data stays on device. Interception, when built, uses Apple's
   Screen Time API (FamilyControls / DeviceActivity, app never sees which apps) and Android usage access, both optional.
7. **Premium never makes the app more scrollable.** Paid extras are cosmetic or content (new plants, themes, walk
   routes). The wind-down, limits and interception stay free.

## Concepts

- **Doodle Walk** (built here): an endless hand-drawn forest trail with swaying trees and plants and predictable cats.
  Scrolling moves forward, like a feed. Birds cross overhead every 20 s, alternating a small flock and 1-2 plump birds.
  Halfway between two cats, every 12 cats, there is a pond. Its ducks are chance, fresh each walk: one always swims,
  with 0-3 ducklings, and 0-2 rest or doze on the bank. A tapped duck wiggles; three taps send a duck on the bank
  flying over the path or waddling off, by a fixed rule. Birds and ducks are ambience, never counted. A tree tapped 8
  times walks off; 1 in 7 first squishes into a ball and rolls.
- **Stillfeed**: a fake browser feed of grey placeholder posts that never load. Self-aware, good marketing hook. Its
  prototype is in git history: `git show df89cf9:prototypes/stillfeed.html`.

## Roadmap

1. Hosted on GitHub Pages (`.github/workflows/deploy.yml`). Try it installed on real phones, tune feel (drag curve,
   momentum).
2. Google Play: wrap the hosted PWA as a Trusted Web Activity (Bubblewrap), with Digital Asset Links.
3. Port Stillfeed as another screen.
4. Interception: a web app cannot see or limit other apps. Start with an iOS Shortcuts / Android routine guide in
   onboarding (zero permissions). Screen Time or usage access would need a native wrapper later. All optional.
5. Later a one-time premium unlock (cosmetic content only).

## Conventions

- TypeScript strict. Keep drawing and game logic out of the DOM (`src/world`) so it stays testable and portable.
- Drawing must stay deterministic: use `hash(seed)`, never `Math.random()`, so a drawing looks identical every frame.
- Sizes are in CSS px. Stroke width 1.6. Match the iOS app's shapes and numbers unless asked otherwise.
- Copy is plain and calm. Lowercase handwritten labels on the scene ("swipe up to walk").
