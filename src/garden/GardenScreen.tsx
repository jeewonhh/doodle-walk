/**
 * Doodle Garden screen.
 *
 * Rendering: a JS-thread requestAnimationFrame loop asks the engine to draw
 * into an SvgPen, then hands three SVG path strings (leaf wash, clay wash,
 * pencil ink) to Skia. That keeps the drawing code a 1:1 port of the web
 * prototype. If profiling shows dropped frames, move the loop to the UI thread
 * (Reanimated useFrameCallback + shared values feeding the same <Path>s).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo, AppState, PanResponder, Pressable, StyleSheet, Text, View, useColorScheme,
  type LayoutChangeEvent,
} from 'react-native';
import { Canvas, Fill, Path } from '@shopify/react-native-skia';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SvgPen, lerp } from './doodle';
import { GardenEngine } from './engine';
import { SESSION_LENGTHS, WindDown } from '../session/windDown';
import { dark, light, mix, rgba } from '../theme/colors';
import { loadGrowth, loadSessionLength, saveGrowth, saveSessionLength } from '../storage/gardenStore';

const HAND = 'PatrickHand_400Regular';
const EMPTY = 'M0 0';

interface Frame { bg: string; ink: string; leaf: string; clay: string; inkD: string; leafD: string; clayD: string }

export default function GardenScreen() {
  const scheme = useColorScheme();
  const pal = scheme === 'dark' ? dark : light;
  const insets = useSafeAreaInsets();

  const pen = useMemo(() => new SvgPen(), []);
  const engine = useMemo(() => new GardenEngine(pen, new WindDown(180, Date.now())), [pen]);

  const size = useRef({ W: 0, H: 0 });
  const palRef = useRef(pal);
  palRef.current = pal;

  const [frame, setFrame] = useState<Frame | null>(null);
  const [leaves, setLeaves] = useState(0);
  const [ended, setEnded] = useState(false);
  const [hintVisible, setHintVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lengthSec, setLengthSec] = useState(180);
  const [endNote, setEndNote] = useState<string | null>(null);

  // ---------- load saved garden + settings ----------
  useEffect(() => {
    let alive = true;
    (async () => {
      const [g, len] = await Promise.all([loadGrowth(), loadSessionLength(180)]);
      if (!alive) return;
      engine.growth = g;
      engine.session.lengthSec = len;
      engine.restart(Date.now());
      setLengthSec(len);
    })();
    return () => { alive = false; };
  }, [engine]);

  // ---------- reduce motion ----------
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(v => { engine.reduceMotion = v; });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', v => { engine.reduceMotion = v; });
    return () => sub.remove();
  }, [engine]);

  // ---------- save when the app goes to the background ----------
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s !== 'active') saveGrowth(engine.growth); });
    return () => sub.remove();
  }, [engine]);

  // ---------- frame loop ----------
  useEffect(() => {
    let raf = 0, lastTally = 0, lastSave = 0;
    const loop = () => {
      const now = Date.now();
      const { W, H } = size.current;
      if (engine.step(now)) { saveGrowth(engine.growth); setEnded(true); }
      if (W > 0) {
        const p = palRef.current, ep = engine.session.eased(now);
        pen.reset();
        engine.draw(W, H, now);
        setFrame({
          bg: rgba(mix(p.paper, p.dusk, ep)),
          ink: rgba(p.ink, lerp(0.85, 0.5, ep)),
          leaf: rgba(p.leaf, lerp(0.55, 0.3, ep)),
          clay: rgba(p.clay, lerp(0.5, 0.28, ep)),
          inkD: pen.ink.join('') || EMPTY,
          leafD: pen.leaf.join('') || EMPTY,
          clayD: pen.clay.join('') || EMPTY,
        });
      }
      if (now - lastTally > 300) { setLeaves(engine.newLeaves); lastTally = now; }
      if (now - lastSave > 5000) { saveGrowth(engine.growth); lastSave = now; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [engine, pen]);

  // ---------- touch: a swipe waters the plants, nothing scrolls ----------
  const watered = useRef(0);
  const lastY = useRef(0);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (_, g) => { lastY.current = g.y0; engine.beginDrag(); },
    onPanResponderMove: (_, g) => {
      const dy = lastY.current - g.moveY;
      lastY.current = g.moveY;
      engine.drag(dy, Date.now());
      watered.current += Math.abs(dy);
      if (watered.current > 600) setHintVisible(false);
    },
    onPanResponderRelease: (_, g) => engine.release(-g.vy, Date.now()),
    onPanResponderTerminate: (_, g) => engine.release(-g.vy, Date.now()),
  }), [engine]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    size.current = { W: width, H: height - insets.bottom };
  };

  const restartVisit = (resetLeaves: boolean) => {
    if (resetLeaves) { engine.newLeaves = 0; setLeaves(0); }
    engine.restart(Date.now());
    setEnded(false); setEndNote(null);
  };

  const chooseLength = (sec: number) => {
    setLengthSec(sec);
    engine.session.lengthSec = sec;
    saveSessionLength(sec);
  };

  const s = styles(pal);
  const leafWord = leaves === 1 ? 'leaf' : 'leaves';

  return (
    <View style={s.root} onLayout={onLayout} {...responder.panHandlers}>
      <Canvas style={StyleSheet.absoluteFill}>
        {frame && <>
          <Fill color={frame.bg} />
          <Path path={frame.leafD} color={frame.leaf} />
          <Path path={frame.clayD} color={frame.clay} />
          <Path path={frame.inkD} color={frame.ink} style="stroke" strokeWidth={1.6} strokeCap="round" strokeJoin="round" />
        </>}
      </Canvas>

      {!ended && (
        <View style={[s.tally, { top: insets.top + 8 }]} pointerEvents="box-none">
          <Text style={s.hand}>{leaves} new {leafWord}</Text>
          <Pressable onPress={() => setSettingsOpen(true)} style={s.gardenBtn} accessibilityRole="button" accessibilityLabel="Garden settings">
            <Text style={s.hand}>garden</Text>
          </Pressable>
        </View>
      )}

      {hintVisible && !ended && (
        <Text style={[s.hand, s.hint, { bottom: insets.bottom + 40 }]} pointerEvents="none">swipe up or down to water your plants</Text>
      )}

      {ended && (
        <View style={s.overlay}>
          <View style={s.card}>
            <Text style={s.title}>Evening in the garden</Text>
            <Text style={s.body}>
              {endNote ?? (leaves
                ? `Your plants grew ${leaves} new ${leafWord} while you were here. They'll rest now and be waiting next time.`
                : 'The plants are resting now. They will be here next time.')}
            </Text>
            <View style={s.row}>
              <Pressable style={[s.btn, s.ghost]} onPress={() => restartVisit(false)}><Text style={s.ghostText}>Stay a bit longer</Text></Pressable>
              {/* TODO: close the app / return home once the interception flow exists */}
              <Pressable style={s.btn} onPress={() => setEndNote('In the real app this would close and take you back to your home screen.')}><Text style={s.btnText}>Close the garden</Text></Pressable>
            </View>
          </View>
        </View>
      )}

      {settingsOpen && (
        <Pressable style={s.sheetBg} onPress={() => setSettingsOpen(false)}>
          <Pressable style={[s.sheet, { paddingBottom: insets.bottom + 22 }]} onPress={() => {}}>
            <Text style={s.title}>Garden visit</Text>
            <Text style={s.body}>Every swipe waters the plants a little, and your garden is kept on this device between visits. Scrolling gets heavier as evening comes.</Text>
            <Text style={s.label}>EVENING ARRIVES AFTER</Text>
            <View style={s.chips}>
              {SESSION_LENGTHS.map(o => (
                <Pressable key={o.seconds} onPress={() => chooseLength(o.seconds)} style={[s.chip, lengthSec === o.seconds && s.chipOn]}
                  accessibilityRole="button" accessibilityState={{ selected: lengthSec === o.seconds }}>
                  <Text style={[s.chipText, lengthSec === o.seconds && s.chipTextOn]}>{o.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.row}>
              <Pressable style={[s.btn, s.ghost]} onPress={() => { engine.growth = {}; saveGrowth({}); setSettingsOpen(false); restartVisit(true); }}>
                <Text style={s.ghostText}>Replant from seeds</Text>
              </Pressable>
              <Pressable style={s.btn} onPress={() => { setSettingsOpen(false); restartVisit(true); }}>
                <Text style={s.btnText}>New visit</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      )}
    </View>
  );
}

const styles = (p: typeof light) => StyleSheet.create({
  root: { flex: 1, backgroundColor: rgba(p.paper) },
  hand: { fontFamily: HAND, fontSize: 19, color: p.muted },
  tally: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gardenBtn: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: p.muted, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 1, backgroundColor: rgba(p.paper) },
  hint: { position: 'absolute', left: 0, right: 0, textAlign: 'center' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  card: { maxWidth: 340, width: '100%', gap: 14, alignItems: 'center', backgroundColor: rgba(p.paper, 0.85), borderRadius: 20, padding: 22 },
  title: { fontFamily: HAND, fontSize: 30, color: p.text, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, color: p.muted, textAlign: 'center' },
  label: { fontSize: 12, letterSpacing: 1, color: p.muted },
  row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  btn: { flex: 1, backgroundColor: p.accent, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: p.surface, fontWeight: '700', textAlign: 'center' },
  ghost: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: p.muted },
  ghostText: { color: p.text, textAlign: 'center' },
  sheetBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end', backgroundColor: rgba(p.paper, 0.55) },
  sheet: { backgroundColor: p.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 22, gap: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: p.muted, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: p.accent, borderColor: p.accent },
  chipText: { color: p.text },
  chipTextOn: { color: p.surface },
});
