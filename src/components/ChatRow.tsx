import { formatChatListTime } from '@/src/lib/format';
import { useTheme } from '@/src/theme/ThemeProvider';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ChatSummary } from '@/src/data/viewModels';

import { Avatar } from './Avatar';

export function ChatRow({ chat, onPress }: { chat: ChatSummary; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.search : colors.bg }]}>
      <Avatar name={chat.title} color={chat.avatarColor} uri={chat.avatarUrl} online={chat.online} />
      <View style={[styles.body, { borderBottomColor: colors.border }]}>
        <View style={styles.top}>
          <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>{chat.title}</Text>
          <Text style={[styles.time, { color: chat.unread > 0 ? colors.accent : colors.muted }]}>{formatChatListTime(chat.updatedAt)}</Text>
        </View>
        <View style={styles.bottom}>
          <Text numberOfLines={1} style={[styles.preview, { color: chat.typing ? colors.accent : colors.muted, fontStyle: chat.typing ? 'italic' : 'normal' }]}>
            {chat.preview}
          </Text>
          {chat.unread > 0 ? (
            <View style={[styles.badge, { backgroundColor: colors.fab }]}>
              <Text style={styles.badgeText}>{chat.unread}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 12 },
  body: { flex: 1, paddingRight: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 3 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 17, fontWeight: '600' },
  time: { fontSize: 12 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  preview: { flex: 1, fontSize: 14 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
