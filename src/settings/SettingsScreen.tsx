import { router } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from './settings';
import { HEAVINESS_LEVELS, SESSION_LENGTHS } from '../session/windDown';
import { HAND, dark, light } from '../theme/colors';

type Styles = ReturnType<typeof styles>;

function Chips<T extends string | number>({ options, value, onChange, s }: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange(v: T): void;
  s: Styles;
}) {
  return (
    <View style={s.chips}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable key={String(o.value)} onPress={() => onChange(o.value)} style={[s.chip, on && s.chipOn]}
            accessibilityRole="button" accessibilityState={{ selected: on }}>
            <Text style={[s.chipText, on && s.chipTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function SettingsScreen() {
  const pal = useColorScheme() === 'dark' ? dark : light;
  const insets = useSafeAreaInsets();
  const { settings, update, newWalk } = useSettings();
  const s = styles(pal);

  return (
    <ScrollView style={s.root} contentContainerStyle={[s.content, {
      // iOS shows this as a sheet below the status bar; Android shows it full screen
      paddingTop: Platform.OS === 'ios' ? 20 : insets.top + 20,
      paddingBottom: insets.bottom + 24,
    }]}>
      <View style={s.header}>
        <Text style={s.title}>settings</Text>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
          <Text style={s.done}>done</Text>
        </Pressable>
      </View>

      <View style={s.section}>
        <Text style={s.label}>WALK LENGTH</Text>
        <Text style={s.body}>The walk ends after this long. Time spent on this page doesn't count.</Text>
        <Chips s={s} value={settings.lengthSec} onChange={v => update({ lengthSec: v })}
          options={SESSION_LENGTHS.map(o => ({ value: o.seconds as number, label: o.label }))} />
      </View>

      <View style={s.section}>
        <View style={s.switchRow}>
          <Text style={s.label}>DUSK</Text>
          <Switch value={settings.dusk} onValueChange={v => update({ dusk: v })} trackColor={{ true: pal.accent }}
            accessibilityLabel="Dusk" />
        </View>
        <Text style={s.body}>The page slowly dims toward evening as the walk goes on.</Text>
      </View>

      <View style={s.section}>
        <Text style={s.label}>HEAVINESS</Text>
        <Text style={s.body}>How much heavier each swipe gets near the end.</Text>
        <Chips s={s} value={settings.heaviness} onChange={v => update({ heaviness: v })}
          options={HEAVINESS_LEVELS.map(h => ({ value: h, label: h }))} />
      </View>

      <View style={s.section}>
        <Text style={s.label}>DRAWING</Text>
        <Text style={s.body}>Clean, steady lines or a looser pencil sketch.</Text>
        <Chips s={s} value={settings.style} onChange={v => update({ style: v })}
          options={[{ value: 'clean', label: 'clean' }, { value: 'sketchy', label: 'sketchy' }] as const} />
      </View>

      <Pressable style={s.btn} onPress={() => { newWalk(); router.back(); }} accessibilityRole="button">
        <Text style={s.btnText}>Start a new walk</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = (p: typeof light) => StyleSheet.create({
  root: { flex: 1, backgroundColor: p.surface },
  content: { paddingHorizontal: 22, gap: 28 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: HAND, fontSize: 30, color: p.text },
  done: { fontFamily: HAND, fontSize: 20, color: p.accent },
  section: { gap: 10 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 12, letterSpacing: 1, color: p.muted },
  body: { fontSize: 15, lineHeight: 22, color: p.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { borderWidth: 1, borderColor: p.muted, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: p.accent, borderColor: p.accent },
  chipText: { color: p.text, fontSize: 14 },
  chipTextOn: { color: p.surface },
  btn: { backgroundColor: p.accent, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  btnText: { color: p.surface, fontWeight: '700' },
});
