import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from './settings';
import { SESSION_LENGTHS } from '../session/windDown';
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

/** A label, an optional switch beside it, and one line of description. */
function Section({ label, desc, toggle, children, s, pal }: {
  label: string;
  desc: string;
  toggle?: { value: boolean; onChange(v: boolean): void };
  children?: ReactNode;
  s: Styles;
  pal: typeof light;
}) {
  return (
    <View style={s.section}>
      <View style={s.labelRow}>
        <Text style={s.label}>{label.toUpperCase()}</Text>
        {toggle && <Switch value={toggle.value} onValueChange={toggle.onChange} trackColor={{ true: pal.accent }}
          accessibilityLabel={label} />}
      </View>
      <Text style={s.body} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{desc}</Text>
      {children}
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

      <Section s={s} pal={pal} label="Walk length" desc="The walk ends after this long.">
        <Chips s={s} value={settings.lengthSec} onChange={v => update({ lengthSec: v })}
          options={SESSION_LENGTHS.map(o => ({ value: o.seconds as number, label: o.label }))} />
      </Section>

      <Section s={s} pal={pal} label="Dusk" desc="The page dims as the walk goes on."
        toggle={{ value: settings.dusk, onChange: v => update({ dusk: v }) }} />

      <Section s={s} pal={pal} label="Heaviness" desc="Swipes get heavier near the end."
        toggle={{ value: settings.heavy, onChange: v => update({ heavy: v }) }} />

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
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 31 },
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
