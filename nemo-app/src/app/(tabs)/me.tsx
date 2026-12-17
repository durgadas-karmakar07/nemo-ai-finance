import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Nemo from '@/components/Nemo';
import { Badge, Btn, Card, Chip, Row, T, tap } from '@/components/ui';
import { notifyNow, scheduleReminders } from '@/lib/notifications';
import { useApp } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { C, F, R } from '@/lib/theme';

function Item({ icon, label, sub, onPress, right, danger }: { icon: keyof typeof Ionicons.glyphMap; label: string; sub?: string; onPress?: () => void; right?: ReactNode; danger?: boolean }) {
  return (
    <Pressable onPress={onPress ? () => { tap(); onPress(); } : undefined} style={({ pressed }) => [styles.item, pressed && onPress ? { opacity: 0.6 } : null]}>
      <View style={[styles.ico, { backgroundColor: danger ? C.coralSoft : C.field }]}>
        <Ionicons name={icon} size={18} color={danger ? C.coral : C.ink} />
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <T v="bodyB" color={danger ? C.coral : C.ink} style={{ fontSize: 15 }}>{label}</T>
        {sub ? <T v="caption">{sub}</T> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={C.faint} /> : null)}
    </Pressable>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <T v="label" style={{ marginTop: 24, marginBottom: 8, marginLeft: 4 }}>{title}</T>
      <Card style={{ paddingVertical: 4 }}>{children}</Card>
    </>
  );
}

export default function Me() {
  const { profile, session, updateProfile, signOut, txs, summary, showToast, goals } = useApp();
  const [privacy, setPrivacy] = useState(false);
  const prefs = profile?.notif_prefs ?? { budget: true, goals: true, alerts: true, summary: true };
  const name = profile?.name || 'You';
  const edit = (section: string) => router.push(`/onboarding?section=${section}&edit=1`);

  const setPref = async (k: keyof typeof prefs, v: boolean) => {
    const next = { ...prefs, [k]: v };
    await updateProfile({ notif_prefs: next });
    const ok = await scheduleReminders(next, { goalName: goals[0]?.name });
    if (!ok && v) showToast({ title: 'Notifications are off', body: 'Allow notifications for Nemo in your phone settings.', mood: 'worried', tone: 'warn' });
  };

  const clearChats = () =>
    Alert.alert('Delete all conversations?', 'Nemo will forget every chat. Your money data stays.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete all',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('conversations').delete().eq('user_id', profile!.id);
          showToast({ title: 'Chats cleared', body: 'Fresh start!', mood: 'happy' });
        },
      },
    ]);

  const wipe = () =>
    Alert.alert('Erase all my data?', 'Transactions, income, budgets, goals and chats will be permanently deleted. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Erase everything',
        style: 'destructive',
        onPress: async () => {
          const id = profile!.id;
          await Promise.all(['transactions', 'incomes', 'budgets', 'goals', 'conversations'].map((t) => supabase.from(t).delete().eq('user_id', id)));
          await supabase.from('profiles').update({ onboarding_complete: false, onboarding: {}, expected_expenses: {}, monthly_budget: null }).eq('id', id);
          await signOut();
        },
      },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <T v="h1" style={{ marginTop: 8 }}>Me</T>
        <Card style={{ marginTop: 14 }}>
          <Row>
            <View style={styles.avatar}><T style={{ fontFamily: F.x, fontSize: 24, color: C.white }}>{name[0]?.toUpperCase()}</T></View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <T v="h3">{name}</T>
              <T v="caption" numberOfLines={1}>{session?.user.email}</T>
              <Row gap={6} style={{ marginTop: 6, flexWrap: 'wrap', marginRight: 4 }}>
                {profile?.occupation ? <Badge kind="info" label={profile.occupation} /> : null}
                {profile?.is_demo ? <Badge kind="estimate" label="Demo account" /> : null}
              </Row>
            </View>
            <Nemo size={64} mood={summary.mood} />
          </Row>
          <Row style={styles.health}>
            <View style={{ flex: 1 }}>
              <T v="caption">Money health score</T>
              <T style={{ fontFamily: F.x, fontSize: 22, color: summary.health >= 62 ? C.mintDark : summary.health >= 42 ? '#B07A08' : C.coral }}>{summary.health}/100</T>
            </View>
            <Btn title="Ask why" small kind="mint" icon="chatbubble-ellipses" onPress={() => router.push({ pathname: '/nemo', params: { q: `My money health score is ${summary.health}/100. What's pulling it down and how do I improve it?` } })} />
          </Row>
        </Card>

        <Group title="Profile">
          <Item icon="person-outline" label="Personal details" sub="Name, age, work" onPress={() => edit('about')} />
          <Item icon="cash-outline" label="Income" sub="Sources and pay frequency" onPress={() => edit('income')} />
          <Item icon="cart-outline" label="Monthly expenses" sub="Your estimates per category" onPress={() => edit('expenses')} />
          <Item icon="shield-checkmark-outline" label="Savings & debt" onPress={() => edit('savings')} />
          <Item icon="flag-outline" label="Goals & challenges" onPress={() => edit('goals')} />
          <Item icon="document-attach-outline" label="Upload a bank statement" sub={`${txs.filter((t) => t.source === 'statement').length} transactions imported so far`} onPress={() => router.push('/statement')} />
        </Group>

        <Group title="Currency">
          <Row gap={8} style={{ paddingVertical: 10, flexWrap: 'wrap' }}>
            {['INR', 'USD', 'EUR', 'GBP', 'AED'].map((c) => <Chip key={c} label={c} selected={(profile?.currency || 'INR') === c} onPress={() => updateProfile({ currency: c })} />)}
          </Row>
        </Group>

        <Group title="Notifications">
          {(
            [
              ['budget', 'Budget reminders', 'Start of month + weekly check-in'],
              ['alerts', 'Spending alerts', 'When a category nears or crosses its limit'],
              ['goals', 'Savings goal nudges', 'Weekend top-up reminders'],
              ['summary', 'Monthly money story', 'On the 1st of every month'],
            ] as const
          ).map(([k, l, sub]) => (
            <Item key={k} icon="notifications-outline" label={l} sub={sub} right={<Switch value={!!prefs[k]} onValueChange={(v) => setPref(k, v)} trackColor={{ true: C.mint, false: C.line }} thumbColor={C.white} />} />
          ))}
          <Item
            icon="paper-plane-outline"
            label="Send me a test reminder"
            sub="Arrives in 5 seconds — try closing the app"
            onPress={async () => {
              await notifyNow('Nemo here 👋', `You have ${summary.safeToday != null ? Math.round(summary.safeToday) : 'some'} ${profile?.currency === 'INR' ? '₹' : ''} safe to spend today. Tap to see your plan.`, '/plan', 5);
              showToast({ title: 'Reminder on its way', body: 'Lock your phone or close the app to see it.', mood: 'happy' });
            }}
          />
          <Item icon="newspaper-outline" label="Preview monthly summary" onPress={() => router.push('/summary')} />
        </Group>

        <Group title="Nemo">
          <Item icon="chatbubbles-outline" label="Conversation history" onPress={() => router.push('/history')} />
          <Item icon="trash-outline" label="Delete all conversations" onPress={clearChats} />
        </Group>

        <Group title="Account & privacy">
          <Item icon="lock-closed-outline" label="Privacy & your data" onPress={() => setPrivacy(true)} />
          <Item icon="log-out-outline" label="Log out" onPress={() => Alert.alert('Log out?', '', [{ text: 'Cancel', style: 'cancel' }, { text: 'Log out', onPress: signOut }])} />
          <Item icon="warning-outline" label="Erase all my data" danger onPress={wipe} />
        </Group>
        <T v="caption" center style={{ marginTop: 22 }}>Nemo v1.0 · Made with care for your money</T>
      </ScrollView>

      <Modal visible={privacy} animationType="slide" transparent onRequestClose={() => setPrivacy(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0006' }} onPress={() => setPrivacy(false)} />
        <View style={styles.sheet}>
          <Row style={{ marginBottom: 12 }}>
            <Nemo size={56} mood="happy" interactive={false} />
            <T v="h2" style={{ marginLeft: 8, flex: 1 }}>Your data, your rules</T>
          </Row>
          {[
            ['server-outline', 'Your profile and transactions are stored encrypted in a private database. Only your account can read them (row-level security).'],
            ['document-lock-outline', 'Bank statement PDFs are read once to extract transactions and are never stored.'],
            ['sparkles-outline', 'When you ask Nemo something, a summary of your numbers is sent to the AI model to answer. It is not used for advertising.'],
            ['trash-outline', 'You can erase all your data at any time from this screen.'],
            ['information-circle-outline', 'Nemo offers guidance, not licensed financial advice.'],
          ].map(([i, t]) => (
            <Row key={t} style={{ alignItems: 'flex-start', marginBottom: 12 }}>
              <Ionicons name={i as any} size={18} color={C.mintDark} style={{ marginTop: 2 }} />
              <T v="sub" style={{ flex: 1, marginLeft: 10 }}>{t}</T>
            </Row>
          ))}
          <Btn title="Got it" onPress={() => setPrivacy(false)} style={{ marginTop: 6 }} />
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11 },
  ico: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  health: { marginTop: 16, backgroundColor: C.field, borderRadius: R.md, padding: 12 },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 34 },
});
