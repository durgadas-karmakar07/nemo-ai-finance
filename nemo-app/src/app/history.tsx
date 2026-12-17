import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Btn, Card, Empty, ErrorNote, Header, Row, Screen, Skeleton, T, tap } from '@/components/ui';
import { dayLabel } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { Conversation } from '@/lib/types';

export default function History() {
  const [list, setList] = useState<(Conversation & { preview?: string })[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    const { data, error } = await supabase.from('conversations').select('*').order('updated_at', { ascending: false }).limit(50);
    if (error) return setErr("Couldn't load your chats.");
    const ids = (data ?? []).map((c) => c.id);
    const previews: Record<string, string> = {};
    if (ids.length) {
      const { data: msgs } = await supabase.from('messages').select('conversation_id,content,role,created_at').in('conversation_id', ids).eq('role', 'assistant').order('created_at', { ascending: false }).limit(200);
      for (const m of msgs ?? []) previews[m.conversation_id] ??= m.content;
    }
    setList((data as Conversation[]).map((c) => ({ ...c, preview: previews[c.id] })));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const del = (c: Conversation) =>
    Alert.alert('Delete this chat?', `"${c.title}" will be removed for good.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          tap('warning');
          setList((l) => l?.filter((x) => x.id !== c.id) ?? null);
          const { error } = await supabase.from('conversations').delete().eq('id', c.id);
          if (error) load();
        },
      },
    ]);

  return (
    <Screen>
      <Header title="Conversations" subtitle="Nemo remembers what you talked about" />
      <Btn title="New conversation" icon="add" onPress={() => router.navigate({ pathname: '/nemo', params: { c: 'new' } })} style={{ marginVertical: 8 }} />
      {err ? <ErrorNote message={err} onRetry={load} /> : null}
      {list === null && !err ? (
        <View style={{ gap: 10, marginTop: 10 }}>
          {[0, 1, 2].map((i) => <Skeleton key={i} h={78} r={22} />)}
        </View>
      ) : list && list.length === 0 ? (
        <Empty title="No chats yet" body="Ask Nemo a question and it'll show up here." mood="sleepy" />
      ) : (
        <View style={{ gap: 10, marginTop: 10 }}>
          {list?.map((c, i) => (
            <Animated.View key={c.id} entering={FadeInDown.delay(i * 40)} layout={LinearTransition}>
              <Card onPress={() => router.navigate({ pathname: '/nemo', params: { c: c.id } })} style={{ padding: 14 }}>
                <Row style={{ alignItems: 'flex-start' }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.mintSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="chatbubble-ellipses" size={18} color={C.mintDark} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <T v="bodyB" numberOfLines={1}>{c.title}</T>
                    {c.preview ? <T v="sub" numberOfLines={2} style={{ fontSize: 13, marginTop: 2 }}>{c.preview.replace(/\*\*/g, '')}</T> : null}
                    <T v="caption" style={{ marginTop: 4 }}>{dayLabel(c.updated_at.slice(0, 10))}</T>
                  </View>
                  <Pressable hitSlop={10} onPress={() => del(c)} accessibilityLabel="Delete conversation">
                    <Ionicons name="trash-outline" size={19} color={C.faint} />
                  </Pressable>
                </Row>
              </Card>
            </Animated.View>
          ))}
        </View>
      )}
    </Screen>
  );
}
