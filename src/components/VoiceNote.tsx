import { formatDuration, waveform } from '@/src/lib/format';
import { useTheme } from '@/src/theme/ThemeProvider';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MessageView } from '@/src/data/viewModels';

export function VoiceNote({ message }: { message: MessageView }) {
  const { colors } = useTheme();
  const player = useAudioPlayer(message.mediaUrl && !message.mediaUrl.startsWith('storage://') ? message.mediaUrl : null);
  const status = useAudioPlayerStatus(player);
  const [simulated, setSimulated] = useState(0);
  const [playingFake, setPlayingFake] = useState(false);
  const duration = message.durationMs ?? 1000;
  const bars = waveform(message.id);
  const hasFile = Boolean(message.mediaUrl && !message.mediaUrl.startsWith('storage://'));
  const progress = hasFile ? (status.duration ? status.currentTime / status.duration : 0) : simulated;

  useEffect(() => {
    if (!playingFake) return;
    const timer = setInterval(() => {
      setSimulated((value) => {
        const next = value + 0.04;
        if (next >= 1) {
          setPlayingFake(false);
          return 0;
        }
        return next;
      });
    }, 80);
    return () => clearInterval(timer);
  }, [playingFake]);

  const toggle = () => {
    if (hasFile) {
      if (status.playing) player.pause();
      else {
        if (status.currentTime >= status.duration && status.duration > 0) player.seekTo(0);
        player.play();
      }
      return;
    }
    setPlayingFake((value) => !value);
  };

  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Play voice message" onPress={toggle} style={[styles.play, { backgroundColor: colors.accent }]}>
        <Text style={styles.playIcon}>{hasFile ? (status.playing ? '❚❚' : '▶') : playingFake ? '❚❚' : '▶'}</Text>
      </Pressable>
      <View style={styles.wave}>
        {bars.map((level, index) => {
          const active = index / bars.length <= progress;
          return <View key={`${message.id}-${index}`} style={[styles.bar, { height: 6 + level * 18, backgroundColor: active ? colors.accent : colors.muted }]} />;
        })}
      </View>
      <Text style={[styles.time, { color: colors.muted }]}>{formatDuration(hasFile && status.playing ? status.currentTime * 1000 : duration)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 210, paddingVertical: 4 },
  play: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  playIcon: { color: '#fff', fontSize: 12, fontWeight: '700' },
  wave: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2, height: 28 },
  bar: { width: 3, borderRadius: 2 },
  time: { fontSize: 11, minWidth: 32 },
});
