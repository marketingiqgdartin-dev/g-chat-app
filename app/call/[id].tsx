import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { formatDuration } from '@/src/lib/format';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export default function CallDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { calls, profile, startCall } = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const record = calls.find((call) => call.id === id);
  const person = record ? profile(record.peerId) : null;
  const duration = record?.answeredAt && record.endedAt ? formatDuration(new Date(record.endedAt).getTime() - new Date(record.answeredAt).getTime()) : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title="Call info" onBack={() => router.back()} />
      {record && person ? (
        <View style={styles.body}>
          <Avatar name={person.displayName} color={person.avatarColor} uri={person.avatarUrl} size={96} />
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', marginTop: 12 }}>{person.displayName}</Text>
          <Text style={{ color: colors.muted, marginTop: 6 }}>
            {record.direction === 'incoming' ? 'Incoming' : 'Outgoing'} {record.media} · {record.status}
            {duration ? ` · ${duration}` : ''}
          </Text>
          <Text style={{ color: colors.muted, marginTop: 4 }}>{new Date(record.startedAt).toLocaleString()}</Text>
          <View style={styles.actions}>
            <Pressable onPress={() => startCall(person.id, 'audio', record.conversationId)} style={[styles.button, { backgroundColor: colors.accent }]}>
              <Text style={styles.buttonText}>Voice call</Text>
            </Pressable>
            <Pressable onPress={() => startCall(person.id, 'video', record.conversationId)} style={[styles.button, { backgroundColor: colors.header }]}>
              <Text style={styles.buttonText}>Video call</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Text style={{ color: colors.muted, padding: 24 }}>That call isn’t in the log anymore.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', padding: 24 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 24 },
  button: { borderRadius: 14, paddingHorizontal: 18, paddingVertical: 12 },
  buttonText: { color: '#fff', fontWeight: '800' },
});
