import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, type ToastMsg } from '@/lib/store';
import { C, shadow } from '@/lib/theme';
import Nemo from './Nemo';
import { T } from './ui';

/** Nemo pops in from the top to react to what just happened. */
export default function Toast() {
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const [cur, setCur] = useState<ToastMsg | null>(null);

  useEffect(() => {
    if (!toast) return;
    setCur(toast);
    const t = setTimeout(() => setCur((c) => (c?.id === toast.id ? null : c)), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  if (!cur) return null;
  const border = cur.tone === 'warn' ? C.coral : cur.tone === 'good' ? C.mint : C.line;
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8 }]}>
      <Animated.View key={cur.id} entering={FadeInUp.springify().damping(14)} exiting={FadeOutUp.duration(200)} layout={LinearTransition}>
        <Pressable onPress={() => setCur(null)} style={[styles.box, { borderColor: border }]}>
          <View style={{ marginLeft: -6, marginVertical: -6 }}>
            <Nemo size={54} mood={cur.mood ?? 'happy'} interactive={false} />
          </View>
          <View style={{ flex: 1, marginLeft: 6 }}>
            <T v="bodyB" numberOfLines={2}>{cur.title}</T>
            {cur.body ? <T v="sub" numberOfLines={3} style={{ fontSize: 13, lineHeight: 18 }}>{cur.body}</T> : null}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginHorizontal: 14,
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    ...shadow,
  },
});
