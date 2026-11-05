/**
 * Doodle Walk screen.
 *
 * Rendering: a JS-thread requestAnimationFrame loop asks the engine to draw
 * into an SvgPen, then hands the SVG path strings to Skia. If profiling shows
 * dropped frames, move the loop to the UI thread (Reanimated useFrameCallback +
 * shared values feeding the same <Path>s).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, PanResponder, Pressable, StyleSheet, Text, View, useColorScheme,
  type LayoutChangeEvent,
} from 'react-native';
import { Canvas, Fill, Path } from '@shopify/react-native-skia';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SvgPen, lerp } from '../draw/doodle';
import { WalkEngine } from './engine';
import { WindDown } from '../session/windDown';
import { useSettings } from '../settings/settings';
import { HAND, dark, light, mix, rgba } from '../theme/colors';

const EMPTY = 'M0 0';

interface Frame { bg: string; ink: string; inkD: string; dotsD: string }

function useFade(on: boolean, ms: number) {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: on ? 1 : 0, duration: ms, useNativeDriver: true }).start();
  }, [on, ms, v]);
  return v;
}

export default function WalkScreen() {
  const scheme = useColorScheme();
  const pal = scheme === 'dark' ? dark : light;
  const insets = useSafeAreaInsets();
  const { settings, walkId } = useSettings();

  const pen = useMemo(() => new SvgPen(), []);
  const engine = useMemo(() => new WalkEngine(pen, new WindDown(settings.lengthSec, Date.now())), [pen]);

  const size = useRef({ W: 0, H: 0 });
  const palRef = useRef(pal);
  palRef.current = pal;

  const [frame, setFrame] = useState<Frame | null>(null);
  const [tally, setTally] = useState({ meters: 0, cats: 0 });
  const [ended, setEnded] = useState(false);
  const [hintVisible, setHintVisible] = useState(true);
  const [endNote, setEndNote] = useState<string | null>(null);

  const tallyOpacity = useFade(!ended, 1000);
  const hintOpacity = useFade(hintVisible, 1500);
  const endOpacity = useFade(ended, ended ? 2500 : 0);

  useEffect(() => {
    engine.session.lengthSec = settings.lengthSec;
    engine.session.heaviness = settings.heaviness;
    engine.session.dusk = settings.dusk;
    engine.setSketchy(settings.style === 'sketchy');
  }, [engine, settings]);

  useEffect(() => {
    if (walkId) restart(true);
  }, [walkId]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(v => { engine.reduceMotion = v; });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', v => { engine.reduceMotion = v; });
    return () => sub.remove();
  }, [engine]);

  // the walk pauses while another screen (settings) is on top, and that time doesn't count
  const hiddenAt = useRef(0);
  useFocusEffect(useCallback(() => {
    if (hiddenAt.current) engine.resume(Date.now() - hiddenAt.current);
    hiddenAt.current = 0;
    let raf = 0, lastTally = 0;
    const loop = () => {
      const now = Date.now(), { W, H } = size.current;
      if (engine.step(now)) setEnded(true);
      const p = palRef.current, ep = engine.session.duskLevel(now);
      pen.reset();
      engine.draw(W, H, now);
      setFrame({
        bg: rgba(mix(p.paper, p.dusk, ep)),
        ink: rgba(p.ink, lerp(0.9, 0.5, ep)),
        inkD: pen.ink.join('') || EMPTY,
        dotsD: pen.dots.join('') || EMPTY,
      });
      if (now - lastTally > 250) {
        setTally({ meters: engine.meters, cats: engine.catsMet });
        if (engine.offset > 100) setHintVisible(false);
        lastTally = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); hiddenAt.current = Date.now(); };
  }, [engine, pen]));

  const responder = useMemo(() => {
    let lastY = 0, down = { x: 0, y: 0, at: 0 };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // a threshold, so the small wiggle in a tap doesn't steal it from a button
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6,
      onPanResponderGrant: (e, g) => {
        lastY = g.y0;
        down = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY, at: Date.now() };
        engine.beginDrag();
      },
      onPanResponderMove: (_, g) => { engine.drag(lastY - g.moveY, Date.now()); lastY = g.moveY; },
      onPanResponderRelease: (_, g) => {
        engine.release(-g.vy, Date.now());
        if (Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8 && Date.now() - down.at < 350) engine.tap(down.x, down.y);
      },
      onPanResponderTerminate: (_, g) => engine.release(-g.vy, Date.now()),
    });
  }, [engine]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    size.current = { W: width, H: height };
  };

  const restart = (resetPath: boolean) => {
    const now = Date.now();
    engine.restart(now, resetPath);
    // restarted from settings while hidden: the pause starts now, not when settings opened
    if (hiddenAt.current) hiddenAt.current = now;
    if (resetPath) setTally({ meters: 0, cats: 0 });
    setEnded(false); setEndNote(null);
  };

  const s = styles(pal);
  const { meters, cats } = tally;

  return (
    <View style={s.root} onLayout={onLayout} {...responder.panHandlers}>
      <Canvas style={StyleSheet.absoluteFill}>
        {frame && <>
          <Fill color={frame.bg} />
          <Path path={frame.inkD} color={frame.ink} style="stroke" strokeWidth={1.6} strokeCap="round" strokeJoin="round" />
          <Path path={frame.dotsD} color={frame.ink} />
        </>}
      </Canvas>

      <Animated.View style={[s.tally, { top: insets.top + 10, opacity: tallyOpacity }]} pointerEvents={ended ? 'none' : 'box-none'}>
        <Text style={s.hand}>{meters} m</Text>
        <Pressable onPress={() => router.push('/settings')} style={s.settingsBtn} accessibilityRole="button" accessibilityLabel="Settings">
          <Text style={s.hand}>settings</Text>
        </Pressable>
        <Text style={s.hand}>{cats === 1 ? '1 cat met' : `${cats} cats met`}</Text>
      </Animated.View>

      <Animated.Text style={[s.hand, s.hint, { bottom: insets.bottom + 24, opacity: hintOpacity }]} pointerEvents="none">
        swipe up to walk
      </Animated.Text>

      <Animated.View style={[s.overlay, { opacity: endOpacity }]} pointerEvents={ended ? 'auto' : 'none'}>
        <View style={s.inner}>
          <Text style={s.title}>The light's fading</Text>
          <Text style={s.body}>
            {endNote ?? `You walked ${meters} m and met ${cats === 1 ? 'one cat' : `${cats} cats`}. ` +
              (cats ? "They're curling up for the night." : 'The cats are already asleep.')}
          </Text>
          <View style={s.row}>
            <Pressable style={[s.btn, s.ghost]} onPress={() => restart(false)}><Text style={s.ghostText}>Walk a bit more</Text></Pressable>
            {/* TODO: close the app / return home once the interception flow exists */}
            <Pressable style={s.btn} onPress={() => setEndNote('In the real app this would close and take you back to your home screen.')}>
              <Text style={s.btnText}>Head home</Text>
            </Pressable>
          </View>
        </View>
      </Animated.View>

    </View>
  );
}

const styles = (p: typeof light) => StyleSheet.create({
  root: { flex: 1, backgroundColor: rgba(p.paper) },
  hand: { fontFamily: HAND, fontSize: 18, color: p.muted },
  tally: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  settingsBtn: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: p.muted, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 2 },
  hint: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontSize: 19 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  inner: { maxWidth: 320, width: '100%', gap: 14, alignItems: 'center' },
  title: { fontFamily: HAND, fontSize: 32, color: p.text, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, color: p.muted, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  btn: { flex: 1, backgroundColor: p.accent, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: p.surface, fontWeight: '700', textAlign: 'center' },
  ghost: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: p.muted },
  ghostText: { color: p.text, textAlign: 'center' },
});
