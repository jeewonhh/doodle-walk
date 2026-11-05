# Still Garden

A mobile app that helps people doom scroll less. It gives the thumb something
calm to scroll, then gently ends the session. Think nicotine gum for scrolling:
satisfy the motion, starve the novelty.

@AGENTS.md

## Project overrides (these win over AGENTS.md)

- **Expo Router, routes in `src/app/`.** `index` is the walk, `settings` is presented as a modal. Route files only re-export screens that live elsewhere in `src/`.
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
| `src/app/_layout.tsx` | Root layout: loads the handwriting font, `SettingsProvider`, the Stack (settings as a modal) |
| `src/app/index.tsx`, `src/app/settings.tsx` | Routes. Re-export `WalkScreen` and `SettingsScreen` |
| `src/draw/doodle.ts` | Hand-drawn primitives (`Doodle` lines and loops, `sketchy` or clean), deterministic `hash`, `SvgPen` that turns strokes/dots into SVG path strings |
| `src/walk/scenery.ts` | Trees, pines, bushes, grass, flowers, rocks, the cat and birds. Pure drawing functions |
| `src/walk/engine.ts` | `WalkEngine`: path, scenery layout (light overlaps allowed; mostly-hidden items, piles of three and items on a cat are dropped), cat and bird schedules, momentum, per-frame step and draw. No React, no Skia |
| `src/walk/WalkScreen.tsx` | Screen: rAF loop, touch (PanResponder), Skia `<Canvas>` with 2 `<Path>`s, tally, end screen. Pauses while settings is open (`useFocusEffect`) |
| `src/settings/settings.tsx` | `Settings` (walk length, dusk, heaviness, drawing style), AsyncStorage persistence, `SettingsProvider` / `useSettings`, `newWalk()` |
| `src/settings/SettingsScreen.tsx` | Settings page |
| `src/session/windDown.ts` | `WindDown`: session progress, dusk level, the heavier-over-time feel per heaviness level, walk lengths |
| `src/theme/colors.ts` | Light and dark palettes, `HAND` font name |
| `prototypes/*.html` | The two original web prototypes. Open in a browser. They are the visual reference |

### How rendering works
Each frame the engine draws into `SvgPen`, which collects two layers (pencil strokes, filled dots for eyes) as SVG
path strings. Skia draws each layer with one `<Path>`. This keeps the drawing code a near 1:1 port of the web
prototypes. Lines get a fixed hand-drawn wobble (`Doodle.amp`: 0.3 dp in the default clean style, 1.1 dp when sketchy); unlike the prototypes it does not change between
frames ("line boil" was removed because it shivered too much on a phone). Keep scene logic in a plain class
(no React, no Skia) and the screen component thin: rAF loop, touch, `<Canvas>`, overlays.

**Performance plan:** the loop runs on the JS thread. If a real device drops frames, move it to the UI thread
(Reanimated `useFrameCallback` + shared values feeding the same `<Path>` props; mark drawing functions as worklets).
Reanimated and Worklets are already installed for this. Measure on a real phone before optimising.

## Product rules (do not break these)

These came out of the design discussion. They are the point of the app.

1. **No variable rewards.** Nothing random that pays off. No rare items, loot, surprise unlocks. Rewards are predictable
   (in Doodle Walk a cat appears every ~25 m, alternating sides).
2. **No streaks, badges, points or stats screens.** At most a gentle summary at the end ("You walked 75 m and met 3 cats").
3. **Every session winds down.** The walk always ends at its time limit with an ending screen. On the way, scrolling gets
   heavier (less drag, faster momentum decay, lower max speed) and visuals fade toward dusk. See `WindDown.feel()`. The
   heaviness is eased so it arrives late. Users can set dusk on/off and heaviness off/gentle/normal/firm in settings, but
   there is no "no limit" option.
4. **Calm sensory design.** Muted palette, slow motion, no sound by default, no or soft haptics. Respect Reduce Motion
   (`WalkEngine.reduceMotion` turns off sway and tail swish).
5. **Reasons to come back, not to stay.** Progress may persist between visits but a single visit is capped.
6. **Privacy first.** No screen reading, no accounts, data stays on device. Interception, when built, uses Apple's
   Screen Time API (FamilyControls / DeviceActivity, app never sees which apps) and Android usage access, both optional.
7. **Premium never makes the app more scrollable.** Paid extras are cosmetic or content (new plants, themes, walk
   routes). The wind-down, limits and interception stay free.

## Concepts

- **Doodle Walk** (built here, `prototypes/doodle-walk.html`): an endless hand-drawn path with swaying trees and plants and
  predictable cats. Scrolling moves forward, like a feed. Birds cross overhead every 20 s, alternating a small flock and
  1-2 plump birds (ambience only, never counted; off with Reduce Motion).
- **Stillfeed** (`prototypes/stillfeed.html`): a fake browser feed of grey placeholder posts that never load. Self-aware,
  good marketing hook.

## Roadmap

1. Run on a real phone, tune feel (drag curve, momentum).
2. Haptics: a very soft tick when a cat appears, off by default (expo-haptics).
3. Port Stillfeed as another screen.
4. Interception: iOS Shortcuts guide in onboarding first (zero permissions), then a Screen Time native module
   (needs Apple's Family Controls entitlement approval) and Android usage access. All optional.
5. Store release: free. Later a one-time premium unlock via RevenueCat (cosmetic content only).

## Conventions

- TypeScript strict. Keep drawing and game logic out of React components so it stays testable and portable.
- Drawing must stay deterministic: use `hash(seed)`, never `Math.random()`, so a drawing looks identical every frame.
- Sizes are in dp. Stroke width 1.6.
- Copy is plain and calm. Lowercase handwritten labels on the scene ("swipe up to walk").
