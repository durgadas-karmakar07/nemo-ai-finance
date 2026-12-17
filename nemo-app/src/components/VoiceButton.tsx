import { Ionicons } from '@expo/vector-icons';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { upload } from '@/lib/api';
import { C } from '@/lib/theme';
import { Press, T, tap } from './ui';

export type VoiceResult = { transcript: string; data: any };

/** Tap to talk, tap to stop. Sends audio to the server, which transcribes + extracts answers. */
export function useVoice(section: string, onResult: (r: VoiceResult) => void, onError: (m: string) => void) {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 90);
  const [busy, setBusy] = useState(false);
  const recording = state.isRecording;
  // metering is in dBFS (-160..0) -> 0..1
  const level = recording && state.metering != null ? Math.max(0, Math.min(1, (state.metering + 50) / 45)) : 0;

  const start = async () => {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) return onError('Nemo needs microphone access to listen. You can enable it in Settings.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      tap('medium');
    } catch {
      onError("Couldn't start the microphone. Try again?");
    }
  };

  const stop = async () => {
    try {
      tap();
      const dur = state.durationMillis;
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const uri = recorder.uri;
      if (!uri || dur < 600) return onError("That was quick! Hold on a little longer and speak naturally.");
      setBusy(true);
      const r = await upload<VoiceResult>(`/api/voice?section=${section}`, uri, 'audio/mp4');
      if (!r.transcript) onError("I couldn't hear anything clearly. Try again in a quieter spot?");
      else onResult(r);
    } catch (e: any) {
      onError(e?.message ?? 'Voice failed. Try again or type instead.');
    } finally {
      setBusy(false);
    }
  };

  return { recording, busy, level, toggle: recording ? stop : start, seconds: Math.floor((state.durationMillis || 0) / 1000) };
}

export function MicButton({ recording, busy, onPress, size = 64, level = 0 }: { recording: boolean; busy: boolean; onPress: () => void; size?: number; level?: number }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = recording ? withRepeat(withTiming(1, { duration: 900 }), -1, false) : withTiming(0);
  }, [recording]);
  const ring = useAnimatedStyle(() => ({ opacity: recording ? 0.5 * (1 - pulse.value) : 0, transform: [{ scale: 1 + pulse.value * (0.6 + level * 0.5) }] }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size, backgroundColor: C.coral }, ring]} />
      <Press
        onPress={busy ? undefined : onPress}
        style={{ width: size, height: size, borderRadius: size, backgroundColor: recording ? C.coral : C.ink, alignItems: 'center', justifyContent: 'center' }}
        accessibilityLabel={recording ? 'Stop recording' : 'Start talking'}
      >
        {busy ? <ActivityIndicator color={C.white} /> : <Ionicons name={recording ? 'stop' : 'mic'} size={size * 0.42} color={C.white} />}
      </Press>
    </View>
  );
}

export function VoiceHint({ recording, busy, seconds, example }: { recording: boolean; busy: boolean; seconds: number; example: string }) {
  return (
    <T v="sub" center style={{ marginTop: 10, fontSize: 13 }}>
      {busy ? 'Nemo is listening back…' : recording ? `Listening… ${seconds}s · tap to finish` : `Tap and say something like:\n“${example}”`}
    </T>
  );
}
