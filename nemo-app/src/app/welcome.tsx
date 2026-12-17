import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Nemo, { type Mood } from '@/components/Nemo';
import { Btn, ErrorNote, Press, T, tap } from '@/components/ui';
import { startDemo } from '@/lib/demo';
import { useApp } from '@/lib/store';
import { C } from '@/lib/theme';

const W = Dimensions.get('window').width;

const SLIDES: { mood: Mood; jar?: boolean; title: string; body: string; chips: string[] }[] = [
  { mood: 'wave', title: "Hi, I'm Nemo 👋", body: 'I turn your paycheck into a plan you can actually follow — no spreadsheets, no guilt.', chips: ['Where did my money go?', 'Am I saving enough?'] },
  { mood: 'thinking', title: 'Drop in a statement', body: 'I read your bank statement, sort every rupee into categories and show you the real picture.', chips: ['42 transactions found', 'Food · Rent · Bills'] },
  { mood: 'joy', jar: true, title: 'Ask me anything', body: '“Can I afford this?” “How much should I save?” I answer from your real numbers, never guesses.', chips: ['Safe to spend today', 'Goals on track 🎯'] },
];

export default function Welcome() {
  const { reload } = useApp();
  const [i, setI] = useState(0);
  const [demoLoading, setDemoLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<any>(null);

  const tryDemo = async () => {
    setErr(null);
    setDemoLoading(true);
    try {
      await startDemo();
      await reload();
      router.replace('/home');
    } catch (e: any) {
      setErr(/fetch|network/i.test(e?.message ?? '') ? "Can't reach Nemo's servers. Check your internet." : 'Could not start the demo right now. Please try again.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const n = Math.round(e.nativeEvent.contentOffset.x / W);
          if (n !== i) tap();
          setI(n);
        }}
      >
        {SLIDES.map((s, k) => (
          <View key={k} style={{ width: W, alignItems: 'center', paddingHorizontal: 28, paddingTop: 36 }}>
            <View style={styles.stage}>
              <View style={styles.blob} />
              <Nemo size={200} mood={s.mood} jar={s.jar} />
              {s.chips.map((c, j) => (
                <Animated.View key={c} entering={FadeInUp.delay(300 + j * 180)} style={[styles.float, j === 0 ? { left: 0, top: 26 } : { right: 0, bottom: 34 }]}>
                  <T v="bodyB" style={{ fontSize: 13 }}>{c}</T>
                </Animated.View>
              ))}
            </View>
            <T v="h1" center style={{ marginTop: 24 }}>{s.title}</T>
            <T v="sub" center style={{ marginTop: 10, fontSize: 15.5, lineHeight: 23 }}>{s.body}</T>
          </View>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {SLIDES.map((_, k) => (
          <Press key={k} haptic={false} onPress={() => ref.current?.scrollTo({ x: k * W, animated: true })} style={[styles.dot, k === i && styles.dotOn]}>
            <View />
          </Press>
        ))}
      </View>

      <Animated.View entering={FadeInDown.delay(200)} style={{ paddingHorizontal: 22, paddingBottom: 18, gap: 10 }}>
        {err ? <ErrorNote message={err} onRetry={tryDemo} /> : null}
        <Btn title="Create my free account" onPress={() => router.push('/auth?mode=signup')} />
        <Btn title="I already have an account" kind="outline" onPress={() => router.push('/auth?mode=login')} />
        <Btn title="Just exploring? Try the live demo" kind="ghost" icon="play-circle" loading={demoLoading} onPress={tryDemo} />
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  stage: { width: W - 56, height: 270, alignItems: 'center', justifyContent: 'center' },
  blob: { position: 'absolute', width: 250, height: 250, borderRadius: 125, backgroundColor: '#DDF5EF' },
  float: {
    position: 'absolute',
    backgroundColor: C.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    elevation: 2,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 18 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#DAD3C7' },
  dotOn: { width: 24, backgroundColor: C.ink },
});
