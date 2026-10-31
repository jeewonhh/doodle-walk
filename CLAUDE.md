# Still Garden

A mobile app that helps people doom scroll less. It gives the thumb something
calm to scroll, then gently ends the session. Think nicotine gum for scrolling:
satisfy the motion, starve the novelty.

@AGENTS.md

## Project overrides (these win over AGENTS.md)

- **No Expo Router yet.** Single screen, entry is `App.tsx`. Add Expo Router when a second screen appears.
- **Builds are local, not EAS cloud.** Use `npx expo run:ios` / `npx expo run:android`. Release: `npx expo prebuild` then Xcode Archive / `./gradlew bundleRelease`, or `eas build --local`.
- **Development build, not Expo Go.** The project uses native modules (Skia, and later Screen Time).
- `ios/` and `android/` are generated and git-ignored. Native changes go in config plugins.

## Commands

```bash
npm install
npx expo run:ios            # first native build + simulator (Mac only)
npx expo run:ios --device   # on a plugged-in iPhone
npx expo run:android        # emulator or USB phone
npm start                   # dev server for an already installed dev build
npm run typecheck
```

## Code map

| Path | What it is |
|---|---|
| `src/garden/doodle.ts` | Hand-drawn primitives (`Doodle`), deterministic `hash`, `SvgPen` that turns strokes/fills into SVG path strings |
| `src/garden/plants.ts` | Pots, baskets, shelf, rail and 7 plants. Each plant is a pure function of growth `g` (0..1) and sway `s` |
| `src/garden/engine.ts` | `GardenEngine`: layout, growth, rustle, momentum, per-frame step and draw. No React, no Skia |
| `src/session/windDown.ts` | `WindDown`: session progress and the heavier-over-time feel parameters |
| `src/garden/GardenScreen.tsx` | Screen: rAF loop, touch (PanResponder), Skia `<Canvas>` with 3 `<Path>`s, overlays |
| `src/storage/gardenStore.ts` | AsyncStorage persistence of growth and session length |
| `src/theme/colors.ts` | Light and dark palettes |
| `prototypes/*.html` | The three original web prototypes. Open in a browser. They are the visual reference |

### How rendering works
Each frame the engine draws into `SvgPen`, which collects three layers (leaf wash, clay wash, pencil ink) as SVG
path strings. Skia draws each layer with one `<Path>`. This keeps the drawing code a near 1:1 port of the web
prototypes. Line wobble ("boil") changes 3-4 times a second via `Doodle.boil`.

Fills are batched per colour, so all washes are drawn under all ink. Fill polygons are normalised to one winding
direction so overlapping washes merge instead of punching holes.

**Performance plan:** the loop runs on the JS thread. If a real device drops frames, move it to the UI thread
(Reanimated `useFrameCallback` + shared values feeding the same `<Path>` props; mark drawing functions as worklets).
Reanimated and Worklets are already installed for this. Measure on a real phone before optimising.

## Product rules (do not break these)

These came out of the design discussion. They are the point of the app.

1. **No variable rewards.** Nothing random that pays off. No rare items, loot, surprise unlocks. Rewards are predictable
   (in Doodle Walk a cat appears every ~25 m, alternating sides).
2. **No streaks, badges, points or stats screens.** At most a gentle summary at the end ("23 new leaves").
3. **Every session winds down.** Scrolling gets heavier (less drag, faster momentum decay, lower max speed), visuals fade
   toward dusk, then an ending screen. See `WindDown.feel()`. The heaviness is eased so it arrives late.
4. **Calm sensory design.** Muted palette, slow motion, no sound by default, no or soft haptics. Respect Reduce Motion
   (`engine.reduceMotion` turns off sway, rustle and boil).
5. **Reasons to come back, not to stay.** Progress persists between visits (garden growth) but a single visit is capped.
   Full growth takes several visits.
6. **Privacy first.** No screen reading, no accounts, data stays on device. Interception, when built, uses Apple's
   Screen Time API (FamilyControls / DeviceActivity, app never sees which apps) and Android usage access, both optional.
7. **Premium never makes the app more scrollable.** Paid extras are cosmetic or content (new plants, pots, themes,
   walk routes). The wind-down, limits and interception stay free.

## Concepts

- **Doodle Garden** (built here): one fixed scene. Hanging baskets on a rail, a shelf of pots, bigger pots on the floor.
  Swiping does not scroll. It waters every plant a little and makes them rustle toward the thumb.
- **Doodle Walk** (`prototypes/doodle-walk.html`): an endless hand-drawn path with swaying trees and plants and
  predictable cats. Scrolling moves forward, like a feed.
- **Stillfeed** (`prototypes/stillfeed.html`): a fake browser feed of grey placeholder posts that never load. Self-aware,
  good marketing hook.
- Combined idea for later: walk the path, meet cats, cats settle into a garden that grows over weeks.

## Roadmap

1. Run on a real phone, tune feel (drag curve, rustle, growth rate `WATER_PER_DP` in `engine.ts`).
2. Haptics: a very soft tick when a leaf appears, off by default (expo-haptics).
3. Port Doodle Walk as a second screen (add Expo Router then).
4. Interception: iOS Shortcuts guide in onboarding first (zero permissions), then a Screen Time native module
   (needs Apple's Family Controls entitlement approval) and Android usage access. All optional.
5. Store release: free. Later a one-time premium unlock via RevenueCat (cosmetic content only).

## Conventions

- TypeScript strict. Keep drawing and game logic out of React components so it stays testable and portable.
- Drawing must stay deterministic: use `hash(seed)`, never `Math.random()`, so a plant looks identical every frame.
- Sizes are in dp. Stroke width 1.6.
- Copy is plain and calm. Lowercase handwritten labels on the scene ("garden", "swipe up or down to water your plants").
