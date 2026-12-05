import { Avatar } from '@/src/components/Avatar';
import { AppHeader } from '@/src/components/AppHeader';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { formatChatListTime, formatDuration } from '@/src/lib/format';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

export default function CallsScreen() {
  const { calls, profile, previewIncoming, startCall } = useApp();
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title="Calls" />
      <Pressable
        onPress={() => previewIncoming(calls[0]?.peerId ?? profileIdsFallback(), 'video')}
        style={[styles.preview, { backgroundColor: colors.accentSoft }]}
      >
        <Ionicons name="videocam" size={20} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>Preview an incoming call</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Opens the accept / decline screen without a second device.</Text>
        </View>
      </Pressable>
      <FlatList
        data={calls}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<Text style={{ color: colors.muted, padding: 24 }}>No calls yet. Start one from a chat header.</Text>}
        renderItem={({ item }) => {
          const person = profile(item.peerId);
          const missed = item.status === 'missed' || item.status === 'declined';
          const duration = item.answeredAt && item.endedAt ? formatDuration(new Date(item.endedAt).getTime() - new Date(item.answeredAt).getTime()) : null;
          return (
            <Pressable onPress={() => router.push(`/call/${item.id}`)} style={styles.row}>
              <Avatar name={person?.displayName ?? 'Call'} color={person?.avatarColor ?? colors.accent} uri={person?.avatarUrl} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: missed ? colors.danger : colors.text, fontSize: 16, fontWeight: '600' }}>{person?.displayName ?? 'Unknown'}</Text>
                <Text style={{ color: colors.muted, marginTop: 2 }}>
                  {item.direction === 'incoming' ? 'Incoming' : 'Outgoing'} {item.media}
                  {duration ? ` · ${duration}` : ''} · {label(item.status)}
                </Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{formatChatListTime(item.startedAt)}</Text>
              <Pressable accessibilityLabel="Call back" onPress={() => startCall(item.peerId, item.media, item.conversationId)} style={styles.call}>
                <Ionicons name={item.media === 'video' ? 'videocam' : 'call'} size={20} color={colors.accent} />
              </Pressable>
            </Pressable>
          );
        }}
      />
    </View>
  );

  function profileIdsFallback() {
    return '8f1c0a2e-6b4d-4c1a-9f3e-222222222222';
  }
}

function label(status: string): string {
  if (status === 'missed') return 'Missed';
  if (status === 'declined') return 'Declined';
  if (status === 'ended') return 'Ended';
  return status;
}

const styles = StyleSheet.create({
  preview: { margin: 12, borderRadius: 14, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  call: { padding: 8 },
});
