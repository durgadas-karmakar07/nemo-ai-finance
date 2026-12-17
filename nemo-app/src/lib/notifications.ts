import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Profile } from './types';

if (Platform.OS !== 'web')
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });

const CHANNEL = 'nemo';

export async function ensurePermission() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Nemo reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 120, 80, 120],
      lightColor: '#34C8AD',
    });
  }
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

type Prefs = Profile['notif_prefs'];

/** Re-plans every recurring reminder from the user's current preferences. */
export async function scheduleReminders(prefs: Prefs, opts: { goalName?: string } = {}) {
  try {
    if (!(await ensurePermission())) return false;
    await Notifications.cancelAllScheduledNotificationsAsync();
    const T = Notifications.SchedulableTriggerInputTypes;
    if (prefs.budget) {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'New month, fresh start 🌱', body: 'Nemo set up your budget for the month. Take a 30-second look?', data: { url: '/plan' } },
        trigger: { type: T.MONTHLY, day: 1, hour: 9, minute: 0, channelId: CHANNEL },
      });
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Weekly budget check-in 💸', body: "See how much is left for the rest of the month.", data: { url: '/plan' } },
        trigger: { type: T.WEEKLY, weekday: 2, hour: 9, minute: 30, channelId: CHANNEL },
      });
    }
    if (prefs.goals) {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Feed your goals 🐷', body: opts.goalName ? `A small top-up keeps "${opts.goalName}" on track.` : 'A small top-up this weekend keeps your savings growing.', data: { url: '/plan?tab=goals' } },
        trigger: { type: T.WEEKLY, weekday: 7, hour: 11, minute: 0, channelId: CHANNEL },
      });
    }
    if (prefs.summary) {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Your monthly money story is ready 📊', body: 'Nemo wrapped up last month — wins, leaks and one tip.', data: { url: '/summary' } },
        trigger: { type: T.MONTHLY, day: 1, hour: 19, minute: 0, channelId: CHANNEL },
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function notifyNow(title: string, body: string, url: string, seconds = 1) {
  try {
    if (!(await ensurePermission())) return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, seconds), channelId: CHANNEL },
    });
  } catch {}
}
