import { Avatar } from '@/src/components/Avatar';
import { AppHeader } from '@/src/components/AppHeader';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { formatChatListTime } from '@/src/lib/format';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export default function UpdatesScreen() {
  const { statuses, user, profile } = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const fresh = statuses.filter((status) => new Date(status.expiresAt).getTime() > now);
  const mine = fresh.filter((status) => status.userId === user?.id);
  const others = [...new Set(fresh.filter((status) => status.userId !== user?.id).map((status) => status.userId))];
  const recent = others.filter((id) => fresh.some((status) => status.userId === id && !status.viewerIds.includes(user?.id ?? '')));
  const viewed = others.filter((id) => !recent.includes(id));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title="Updates" subtitle="Stories disappear after 24 hours" />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <Pressable
          onPress={() => (mine[0] && user ? router.push(`/status/${user.id}`) : router.push('/status/new'))}
          style={[styles.mine, { borderBottomColor: colors.border }]}
        >
          <View>
            <Avatar name={user?.displayName ?? 'You'} color={user?.avatarColor ?? colors.accent} uri={mine[0]?.mediaUrl || user?.avatarUrl} size={54} />
            <Pressable
              accessibilityLabel="New status"
              onPress={() => router.push('/status/new')}
              style={[styles.plus, { backgroundColor: colors.fab, borderColor: colors.bg }]}
            >
              <Ionicons name="add" size={14} color="#fff" />
            </Pressable>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>My status</Text>
            <Text style={{ color: colors.muted, marginTop: 2 }}>{mine[0] ? `Updated ${formatChatListTime(mine[0].createdAt)}` : 'Tap to share a note or photo'}</Text>
          </View>
        </Pressable>
        <Section title="Recent" ids={recent} fresh={fresh} onOpen={(id) => router.push(`/status/${id}`)} />
        <Section title="Viewed" ids={viewed} fresh={fresh} muted onOpen={(id) => router.push(`/status/${id}`)} />
        {others.length === 0 ? (
          <Text style={{ color: colors.muted, padding: 24, lineHeight: 20 }}>
            When someone posts a status, it shows up here for a day. Nothing is waiting right now besides the ones you have already opened.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );

  function Section({ title, ids, fresh: items, muted, onOpen }: { title: string; ids: string[]; fresh: typeof fresh; muted?: boolean; onOpen: (id: string) => void }) {
    if (ids.length === 0) return null;
    return (
      <View>
        <Text style={[styles.section, { color: colors.muted }]}>{title}</Text>
        {ids.map((id) => {
          const person = profile(id);
          const latest = items.find((status) => status.userId === id);
          if (!person || !latest) return null;
          return (
            <Pressable key={id} onPress={() => onOpen(id)} style={styles.row}>
              <View style={[styles.ring, { borderColor: muted ? colors.border : colors.accent }]}>
                <Avatar name={person.displayName} color={person.avatarColor} uri={person.avatarUrl} size={48} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>{person.displayName}</Text>
                <Text style={{ color: colors.muted, marginTop: 2 }}>{formatChatListTime(latest.createdAt)}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    );
  }
}

const styles = StyleSheet.create({
  mine: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  plus: { position: 'absolute', right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  section: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6, fontSize: 13, fontWeight: '700', letterSpacing: 0.3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 8 },
  ring: { borderWidth: 2, borderRadius: 30, padding: 2 },
});
