import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ring } from '@/components/charts';
import Nemo, { type Mood } from '@/components/Nemo';
import { Bar, Chip, IconBtn, Press, Row, T, tap } from '@/components/ui';
import { MicButton, useVoice } from '@/components/VoiceButton';
import { ApiError, post } from '@/lib/api';
import { aiSnapshot, dataSources } from '@/lib/finance';
import { money } from '@/lib/format';
import { useApp } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { C, F, R } from '@/lib/theme';
import type { ChatCard, Message } from '@/lib/types';

type Reply = { reply: string; mood: Mood; card: any; suggestions: string[]; title: string };

const STARTERS = [
  'How much money do I have left this month?',
  'Where am I spending most of my money?',
  'How much should I save from my paycheck?',
  'Can I afford to spend more this month?',
  'How much am I spending on subscriptions?',
  'How can I reduce my monthly expenses?',
  'What are my biggest financial commitments?',
  'Am I spending more than I earn?',
];

export default function NemoChat() {
  const params = useLocalSearchParams<{ c?: string; q?: string }>();
  const { profile, incomes, txs, goals, summary } = useApp();
  const cur = profile?.currency || 'INR';
  const [convId, setConvId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [failed, setFailed] = useState<{ text: string; msg: string } | null>(null);
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  const scroll = useRef<any>(null);
  const memory = useRef<{ title: string; nemoSaid: string }[] | null>(null);

  // open a saved conversation, or start fresh
  useEffect(() => {
    if (!params.c) return;
    if (params.c === 'new') reset();
    else open(params.c);
    router.setParams({ c: undefined });
  }, [params.c]);

  // a question handed over from the dashboard
  useEffect(() => {
    if (!params.q) return;
    const q = params.q;
    router.setParams({ q: undefined });
    reset();
    setTimeout(() => send(q, null, []), 50);
  }, [params.q]);

  function reset() {
    setConvId(null);
    setMsgs([]);
    setFailed(null);
    memory.current = null;
  }

  async function open(id: string) {
    setConvId(id);
    setFailed(null);
    const { data } = await supabase.from('messages').select('*').eq('conversation_id', id).order('created_at');
    setMsgs((data as Message[]) ?? []);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 60);
  }

  async function loadMemory(exclude: string) {
    if (memory.current) return memory.current;
    const { data: convs } = await supabase.from('conversations').select('id,title').neq('id', exclude).order('updated_at', { ascending: false }).limit(3);
    const out: { title: string; nemoSaid: string }[] = [];
    for (const c of convs ?? []) {
      const { data } = await supabase.from('messages').select('content').eq('conversation_id', c.id).eq('role', 'assistant').order('created_at', { ascending: false }).limit(1);
      if (data?.[0]) out.push({ title: c.title, nemoSaid: data[0].content.slice(0, 300) });
    }
    memory.current = out;
    return out;
  }

  async function send(text: string, cid = convId, history = msgs) {
    const q = text.trim();
    if (!q || thinking) return;
    tap();
    setInput('');
    setFailed(null);
    const userMsg: Message = { id: 'u' + Date.now(), role: 'user', content: q, created_at: new Date().toISOString() };
    const thread = [...history, userMsg];
    setMsgs(thread);
    setThinking(true);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
    try {
      let id = cid;
      if (!id) {
        const { data, error } = await supabase.from('conversations').insert({ title: q.slice(0, 42) }).select().single();
        if (error) throw new Error(error.message);
        id = data.id as string;
        setConvId(id);
      }
      supabase.from('messages').insert({ conversation_id: id, role: 'user', content: q }).then(() => {});
      const mem = await loadMemory(id);
      const r = await post<Reply>('/api/chat', {
        messages: thread.map((m) => ({ role: m.role, content: m.content })),
        snapshot: aiSnapshot(summary, profile, incomes, txs, goals),
        memory: mem,
      });
      const meta = { mood: r.mood, card: r.card, suggestions: r.suggestions, sources: dataSources(profile, txs) };
      const aMsg: Message = { id: 'a' + Date.now(), role: 'assistant', content: r.reply, meta, created_at: new Date().toISOString() };
      setMsgs((m) => [...m, aMsg]);
      tap(r.mood === 'worried' ? 'warning' : 'light');
      supabase.from('messages').insert({ conversation_id: id, role: 'assistant', content: r.reply, meta }).then(() => {});
      supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString(), ...(history.length === 0 && r.title ? { title: r.title } : {}) })
        .eq('id', id)
        .then(() => {});
    } catch (e: any) {
      setFailed({ text: q, msg: e instanceof ApiError ? e.message : "Nemo couldn't answer just now." });
      setMsgs(history);
      tap('warning');
    } finally {
      setThinking(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);
    }
  }

  const voice = useVoice(
    'chat',
    ({ transcript }) => {
      setVoiceErr(null);
      send(transcript);
    },
    (m) => setVoiceErr(m),
  );

  const lastA = [...msgs].reverse().find((m) => m.role === 'assistant');
  const headMood: Mood = voice.recording ? 'listening' : thinking ? 'thinking' : ((lastA?.meta?.mood as Mood) ?? summary.mood);
  const first = profile?.name?.split(' ')[0];
  const sources = dataSources(profile, txs);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={0}>
        <Row style={styles.head}>
          <View style={styles.headAvatar}>
            <Nemo size={46} mood={headMood} level={voice.level} interactive={false} />
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <T v="h3">Nemo</T>
            <Row gap={5}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: thinking ? C.coin : C.mint }} />
              <T v="caption">{voice.recording ? 'Listening…' : thinking ? 'Looking at your numbers…' : 'Your money companion'}</T>
            </Row>
          </View>
          <IconBtn name="time-outline" onPress={() => router.push('/history')} />
          <View style={{ width: 8 }} />
          <IconBtn name="create-outline" onPress={() => { tap(); reset(); }} />
        </Row>

        <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" onContentSizeChange={() => thinking && scroll.current?.scrollToEnd({ animated: true })}>
          {msgs.length === 0 && !thinking ? (
            <Animated.View entering={FadeInDown.springify()} style={{ alignItems: 'center', paddingTop: 8 }}>
              <Nemo size={130} mood="wave" />
              <T v="h2" center style={{ marginTop: 6 }}>Hey{first ? ` ${first}` : ''}! What's on your mind?</T>
              <T v="sub" center style={{ marginTop: 6, maxWidth: 300 }}>
                I answer from your real numbers{sources.length ? ` — ${sources.join(', ').toLowerCase()}` : ''}. No made-up figures, promise.
              </T>
              <View style={styles.starters}>
                {STARTERS.map((s, i) => (
                  <Animated.View key={s} entering={FadeInUp.delay(120 + i * 50)}>
                    <Press onPress={() => send(s)} style={styles.starter}>
                      <T v="bodyB" style={{ fontSize: 13.5 }}>{s}</T>
                    </Press>
                  </Animated.View>
                ))}
              </View>
            </Animated.View>
          ) : null}

          {msgs.map((m, i) =>
            m.role === 'user' ? (
              <Animated.View key={m.id} entering={FadeInUp.duration(220)} style={styles.userBubble}>
                <T color={C.white} style={{ fontFamily: F.m }}>{m.content}</T>
              </Animated.View>
            ) : (
              <Animated.View key={m.id} entering={FadeInDown.springify().damping(16)} style={{ marginBottom: 14 }}>
                <Row style={{ alignItems: 'flex-end' }}>
                  <View style={{ width: 34 }}>{m === lastA ? <Nemo size={34} mood={(m.meta?.mood as Mood) ?? 'happy'} interactive={false} /> : <View style={styles.miniDot} />}</View>
                  <View style={styles.botBubble}>
                    <Rich text={m.content} />
                    {m.meta?.card ? <ChatCardView card={m.meta.card} currency={cur} /> : null}
                    {m.meta?.sources?.length ? (
                      <Row gap={5} style={{ marginTop: 10, flexWrap: 'wrap' }}>
                        <Ionicons name="shield-checkmark-outline" size={12} color={C.faint} />
                        <T v="caption" style={{ fontSize: 11, flex: 1 }}>Based on: {m.meta.sources.join(' · ')}</T>
                      </Row>
                    ) : null}
                  </View>
                </Row>
                {i === msgs.length - 1 && m.meta?.suggestions?.length && !thinking ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingLeft: 42, paddingTop: 10 }}>
                    {m.meta.suggestions.map((s) => <Chip key={s} label={s} onPress={() => send(s)} />)}
                  </ScrollView>
                ) : null}
              </Animated.View>
            ),
          )}

          {thinking ? <Typing /> : null}

          {failed ? (
            <Animated.View entering={FadeInDown} style={styles.fail}>
              <Nemo size={44} mood="worried" interactive={false} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <T v="sub" color={C.coral}>{failed.msg}</T>
                <Pressable onPress={() => send(failed.text)} hitSlop={8}>
                  <T v="bodyB" color={C.coral} style={{ marginTop: 4 }}>Tap to retry</T>
                </Pressable>
              </View>
            </Animated.View>
          ) : null}
        </ScrollView>

        {voiceErr ? <T v="caption" color={C.coral} center style={{ marginBottom: 4 }}>{voiceErr}</T> : null}
        <View style={styles.composer}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={voice.recording ? `Listening… ${voice.seconds}s` : 'Ask Nemo anything…'}
            placeholderTextColor={C.faint}
            style={styles.input}
            multiline
            maxLength={600}
            onSubmitEditing={() => send(input)}
            submitBehavior="submit"
            returnKeyType="send"
          />
          {input.trim() ? (
            <Press onPress={() => send(input)} style={styles.send}>
              <Ionicons name="arrow-up" size={22} color={C.white} />
            </Press>
          ) : (
            <MicButton size={46} recording={voice.recording} busy={voice.busy} onPress={voice.toggle} level={voice.level} />
          )}
        </View>
        <View style={{ height: 92 }} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Minimal **bold** support for Nemo's replies. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <T style={{ lineHeight: 22 }}>
      {parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <T key={i} v="bodyB">{p.slice(2, -2)}</T> : p))}
    </T>
  );
}

function ChatCardView({ card, currency }: { card: ChatCard; currency: string }) {
  const m = (n?: number) => money(n ?? 0, currency);
  const items = (card.items ?? []) as any[];
  if (card.type === 'breakdown') {
    const max = Math.max(1, ...items.map((x) => x.value ?? 0));
    const palette = [C.mint, C.violet, C.coin, C.coral, C.sky, '#EC6FA6'];
    return (
      <View style={styles.card}>
        {items.slice(0, 6).map((x, i) => (
          <View key={x.label + i} style={{ marginBottom: 8 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
              <T v="sub" style={{ fontSize: 13 }}>{x.label}</T>
              <T v="bodyB" style={{ fontSize: 13 }}>{m(x.value)}</T>
            </Row>
            <Bar pct={(x.value ?? 0) / max} color={palette[i % palette.length]} h={7} />
          </View>
        ))}
      </View>
    );
  }
  if (card.type === 'budget')
    return (
      <View style={styles.card}>
        {items.slice(0, 5).map((x, i) => {
          const pct = x.limit ? x.spent / x.limit : 0;
          return (
            <View key={x.label + i} style={{ marginBottom: 8 }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                <T v="sub" style={{ fontSize: 13 }}>{x.label}</T>
                <T v="bodyB" style={{ fontSize: 13 }} color={pct > 1 ? C.coral : C.ink}>{m(x.spent)} / {m(x.limit)}</T>
              </Row>
              <Bar pct={pct} color={pct > 1 ? C.coral : pct > 0.8 ? C.coin : C.mint} h={7} />
            </View>
          );
        })}
      </View>
    );
  if (card.type === 'goal')
    return (
      <View style={[styles.card, { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }]}>
        {items.slice(0, 3).map((x, i) => (
          <View key={x.label + i} style={{ alignItems: 'center', width: 84 }}>
            <Ring pct={x.target ? x.saved / x.target : 0} size={52}>
              <T v="bodyB" style={{ fontSize: 11 }}>{x.target ? Math.round((x.saved / x.target) * 100) : 0}%</T>
            </Ring>
            <T v="caption" center numberOfLines={1} style={{ marginTop: 4 }}>{x.label}</T>
          </View>
        ))}
      </View>
    );
  return (
    <View style={[styles.card, { flexDirection: 'row', gap: 8 }]}>
      {items.slice(0, 3).map((x, i) => (
        <View key={x.label + i} style={styles.statTile}>
          <T v="caption" numberOfLines={1}>{x.label}</T>
          <T style={{ fontFamily: F.x, fontSize: 17, color: C.ink, marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>{m(x.value)}</T>
          {x.note ? <T v="caption" numberOfLines={2} style={{ fontSize: 10.5, marginTop: 2 }}>{x.note}</T> : null}
        </View>
      ))}
    </View>
  );
}

function Dot({ d }: { d: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(d, withRepeat(withSequence(withTiming(-5, { duration: 260 }), withTiming(0, { duration: 260 }), withTiming(0, { duration: 300 })), -1));
  }, []);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.mint, marginHorizontal: 2.5 }, a]} />;
}

function Typing() {
  return (
    <Animated.View entering={FadeInDown} style={{ flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12 }}>
      <Nemo size={34} mood="thinking" interactive={false} />
      <View style={[styles.botBubble, { flexDirection: 'row', paddingVertical: 16, paddingHorizontal: 16, flex: 0, flexGrow: 0, flexShrink: 0, alignSelf: 'flex-start' }]}>
        <Dot d={0} />
        <Dot d={140} />
        <Dot d={280} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: C.bg },
  headAvatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: C.mintSoft, alignItems: 'center', justifyContent: 'center' },
  starters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20, justifyContent: 'center' },
  starter: { backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line, borderRadius: R.md, paddingHorizontal: 12, paddingVertical: 10 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: C.ink, borderRadius: 20, borderBottomRightRadius: 6, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '82%', marginBottom: 14 },
  botBubble: { backgroundColor: C.card, borderRadius: 20, borderBottomLeftRadius: 6, padding: 14, borderWidth: 1, borderColor: C.line, flex: 1, marginLeft: 6 },
  miniDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.mintSoft, marginLeft: 4 },
  card: { marginTop: 12, backgroundColor: C.bg, borderRadius: R.md, padding: 12 },
  statTile: { flex: 1, backgroundColor: C.card, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: C.line },
  fail: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.coralSoft, borderRadius: R.md, padding: 10 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingTop: 8, gap: 8, backgroundColor: C.bg },
  input: { flex: 1, minHeight: 48, maxHeight: 120, backgroundColor: C.card, borderRadius: 24, borderWidth: 1.5, borderColor: C.line, paddingHorizontal: 16, paddingTop: 13, paddingBottom: 12, fontFamily: F.m, fontSize: 15, color: C.ink },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
});
