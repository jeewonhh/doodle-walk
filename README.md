# Still Garden

A calm, hand-drawn garden to scroll instead of doom scrolling. Swipes water the plants, and every visit winds down
into evening.

Built with Expo (SDK 58), React Native, TypeScript and React Native Skia.

## Run it

Requirements: Node.js LTS, and for iOS a Mac with Xcode and CocoaPods, for Android Android Studio with JDK 17.

```bash
npm install
npx expo run:ios        # or: npx expo run:android
```

The first run builds the native app (a few minutes). After that, JS changes reload instantly. To run on your iPhone,
plug it in and use `npx expo run:ios --device` (select your Apple team in Xcode once for signing).

This is a development build, so Expo Go won't work. The app uses native modules.

## Working with Claude Code

Open this folder and run `claude`. `CLAUDE.md` holds the product rules, code map and roadmap.

## Prototypes

`prototypes/` has the original web versions of Doodle Garden, Doodle Walk and Stillfeed. Open them in a browser.
