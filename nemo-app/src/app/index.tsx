import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Nemo from '@/components/Nemo';
import { supabase } from '@/lib/supabase';
import { C, F } from '@/lib/theme';

/** Animated splash: Nemo drops in, catches a coin, then we route. */
export default function Splash() {
  const drop = useSharedValue(-260);
  const glow = useSharedValue(0);
  const [mood, setMood] = useState<'surprised' | 'joy' | 'happy'>('surprised');

  useEffect(() => {
    drop.value = withSpring(0, { damping: 9, stiffness: 120 });
    glow.value = withDelay(300, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
    const t1 = setTimeout(() => setMood('joy'), 650);
    const t2 = setTimeout(() => setMood('happy'), 1500);
    const t3 = setTimeout(async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return router.replace('/welcome');
      const { data: p } = await supabase.from('profiles').select('onboarding_complete').eq('id', data.session.user.id).maybeSingle();
      router.replace(p?.onboarding_complete ? '/home' : '/onboarding');
    }, 2100);
    return () => [t1, t2, t3].forEach(clearTimeout);
  }, []);

  const nemoStyle = useAnimatedStyle(() => ({ transform: [{ translateY: drop.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value * 0.9, transform: [{ scale: 0.6 + glow.value * 0.5 }] }));

  return (
    <LinearGradient colors={['#E6F8F3', C.bg, '#FFF6E4']} style={styles.root}>
      <Animated.View style={[styles.glow, glowStyle]} />
      <Animated.View style={nemoStyle}>
        <Nemo size={190} mood={mood} jar interactive={false} />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(500).springify()} style={{ alignItems: 'center', marginTop: 18 }}>
        <Text style={styles.logo}>nemo</Text>
        <Text style={styles.tag}>Your money, finally making sense.</Text>
      </Animated.View>
      <Animated.Text entering={FadeIn.delay(1100)} style={styles.foot}>
        Budget · Save · Ask anything
      </Animated.Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 320, height: 320, borderRadius: 200, backgroundColor: '#C9F1E7', top: '22%' },
  logo: { fontFamily: F.x, fontSize: 46, letterSpacing: -2, color: C.ink },
  tag: { fontFamily: F.m, fontSize: 15, color: C.sub, marginTop: 2 },
  foot: { position: 'absolute', bottom: 56, fontFamily: F.s, fontSize: 13, color: C.faint, letterSpacing: 0.5 },
});
