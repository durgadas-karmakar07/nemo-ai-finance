import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Nemo, { type Mood } from '@/components/Nemo';
import { Btn, ErrorNote, Field, Header, T, tap } from '@/components/ui';
import { register } from '@/lib/demo';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';

const friendly = (m: string) => {
  if (/invalid login/i.test(m)) return "That email and password don't match. Try again?";
  if (/already registered|already exists/i.test(m)) return 'You already have an account with this email — log in instead.';
  if (/email not confirmed/i.test(m)) return 'Please confirm your email first, then log in.';
  if (/password/i.test(m) && /least/i.test(m)) return 'Use at least 6 characters for your password.';
  if (/fetch|network/i.test(m)) return "Can't reach Nemo's servers. Check your internet.";
  if (/rate limit/i.test(m)) return 'Too many attempts. Please wait a minute and try again.';
  return m;
};

export default function Auth() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'signup' | 'login'>(params.mode === 'login' ? 'login' : 'signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});

  const mood: Mood = err ? 'worried' : focus === 'pw' && !show ? 'sleepy' : loading ? 'thinking' : focus ? 'happy' : 'wave';

  const submit = async () => {
    const fe: Record<string, string> = {};
    if (mode === 'signup' && !name.trim()) fe.name = 'What should Nemo call you?';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) fe.email = 'Enter a valid email address.';
    if (pw.length < 6) fe.pw = 'At least 6 characters.';
    setFieldErr(fe);
    if (Object.keys(fe).length) return tap('warning');
    setErr(null);
    setLoading(true);
    try {
      if (mode === 'signup') {
        await register(email.trim(), pw, name.trim());
        tap('success');
        router.replace('/onboarding');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) throw error;
        const { data: p } = await supabase.from('profiles').select('onboarding_complete').eq('id', data.user.id).maybeSingle();
        tap('success');
        router.replace(p?.onboarding_complete ? '/home' : '/onboarding');
      }
    } catch (e: any) {
      tap('warning');
      setErr(friendly(e?.message ?? 'Something went wrong.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <Header />
          <View style={{ alignItems: 'center', marginTop: 4 }}>
            <Nemo size={130} mood={mood} />
          </View>
          <Animated.View key={mode} entering={FadeInDown.springify()}>
            <T v="h1" center style={{ marginTop: 10 }}>{mode === 'signup' ? "Let's get you set up" : 'Welcome back'}</T>
            <T v="sub" center style={{ marginTop: 6, marginBottom: 24 }}>
              {mode === 'signup' ? 'Free forever. Your money questions come next — skip any you like.' : 'Nemo kept your numbers safe while you were away.'}
            </T>
          </Animated.View>
          {mode === 'signup' && (
            <Field label="Your name" placeholder="e.g. Riya" value={name} onChangeText={setName} autoCapitalize="words" error={fieldErr.name} onFocus={() => setFocus('name')} onBlur={() => setFocus(null)} />
          )}
          <Field
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            error={fieldErr.email}
            onFocus={() => setFocus('email')}
            onBlur={() => setFocus(null)}
          />
          <View>
            <Field
              label="Password"
              placeholder="At least 6 characters"
              value={pw}
              onChangeText={setPw}
              secureTextEntry={!show}
              autoCapitalize="none"
              error={fieldErr.pw}
              onFocus={() => setFocus('pw')}
              onBlur={() => setFocus(null)}
              onSubmitEditing={submit}
            />
            <Pressable onPress={() => setShow((v) => !v)} hitSlop={10} style={{ position: 'absolute', right: 16, top: 43 }}>
              <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={C.sub} />
            </Pressable>
          </View>
          {err ? <ErrorNote message={err} /> : null}
          <Btn title={mode === 'signup' ? 'Create account' : 'Log in'} onPress={submit} loading={loading} style={{ marginTop: 8 }} />
          <Pressable
            onPress={() => {
              setMode((m) => (m === 'signup' ? 'login' : 'signup'));
              setErr(null);
              setFieldErr({});
            }}
            style={{ marginTop: 20, alignItems: 'center' }}
            hitSlop={10}
          >
            <T v="sub">
              {mode === 'signup' ? 'Already have an account? ' : 'New to Nemo? '}
              <T v="bodyB" color={C.mintDark}>{mode === 'signup' ? 'Log in' : 'Create one'}</T>
            </T>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 28, gap: 6 }}>
            <Ionicons name="lock-closed" size={13} color={C.faint} />
            <T v="caption">Bank-grade encryption. Nemo never sells your data.</T>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
