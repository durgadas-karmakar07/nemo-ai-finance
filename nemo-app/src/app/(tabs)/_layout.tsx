import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Nemo from '@/components/Nemo';
import { tap } from '@/components/ui';
import { useApp } from '@/lib/store';
import { C, F, shadow } from '@/lib/theme';

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap, string]> = {
  home: ['home', 'home-outline', 'Home'],
  money: ['wallet', 'wallet-outline', 'Money'],
  plan: ['pie-chart', 'pie-chart-outline', 'Plan'],
  me: ['person-circle', 'person-circle-outline', 'Me'],
};

function TabBar({ state }: any) {
  const insets = useSafeAreaInsets();
  const { summary } = useApp();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes.map((r: any, i: number) => {
        const on = state.index === i;
        const go = () => {
          tap();
          // expo-router navigation works the same on Android, iOS and web
          if (!on) router.navigate(`/${r.name}` as any);
        };
        if (r.name === 'nemo')
          return (
            <Pressable key={r.key} onPress={go} style={styles.center} accessibilityLabel="Talk to Nemo">
              <View style={[styles.nemoWrap, on && { borderColor: C.mint }]}>
                <Nemo size={56} mood={on ? 'happy' : summary.mood === 'worried' ? 'worried' : 'happy'} interactive={false} />
              </View>
              <Text style={[styles.lbl, { color: on ? C.ink : C.faint, marginTop: 2 }]}>Nemo</Text>
            </Pressable>
          );
        const [a, b, label] = ICONS[r.name] ?? ['ellipse', 'ellipse-outline', r.name];
        return (
          <Pressable key={r.key} onPress={go} style={styles.item} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <Ionicons name={on ? a : b} size={23} color={on ? C.ink : C.faint} />
            <Text style={[styles.lbl, { color: on ? C.ink : C.faint }]}>{label}</Text>
            {on ? <View style={styles.pip} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, animation: 'shift' }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="money" />
      <Tabs.Screen name="nemo" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: C.card,
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingTop: 8,
    alignItems: 'flex-end',
    ...shadow,
  },
  item: { flex: 1, alignItems: 'center', paddingBottom: 2 },
  center: { flex: 1, alignItems: 'center', marginTop: -30 },
  nemoWrap: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#E5F8F3',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: C.card,
    ...shadow,
  },
  lbl: { fontFamily: F.s, fontSize: 11, marginTop: 3 },
  pip: { width: 4, height: 4, borderRadius: 2, backgroundColor: C.mint, marginTop: 3 },
});
