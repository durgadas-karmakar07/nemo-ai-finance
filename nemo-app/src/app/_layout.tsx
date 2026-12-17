import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import * as Notifications from 'expo-notifications';
import { router, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import Confetti from '@/components/Confetti';
import Toast from '@/components/Toast';
import '@/lib/notifications';
import { AppProvider, useApp } from '@/lib/store';
import { C } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const PUBLIC = new Set(['index', 'welcome', 'auth', undefined]);

/** Tapping a reminder opens the screen it is about (native only). */
function NotificationRouter() {
  const { session } = useApp();
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = last?.notification.request.content.data?.url as string | undefined;
    if (url && session) setTimeout(() => router.push(url as any), 300);
  }, [last, session]);
  return null;
}

function Gate() {
  const { ready, session, confetti } = useApp();
  const segments = useSegments();

  // Signed out anywhere private -> back to welcome.
  useEffect(() => {
    if (!ready) return;
    if (!session && !PUBLIC.has(segments[0] as string)) router.replace('/welcome');
  }, [ready, session, segments]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {Platform.OS !== 'web' ? <NotificationRouter /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="tx" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="income" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="goal" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="budget" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
      <Confetti seed={confetti} />
      <Toast />
    </View>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);
  if (!loaded) return null;
  return (
    <AppProvider>
      <StatusBar style="dark" />
      <Gate />
    </AppProvider>
  );
}
