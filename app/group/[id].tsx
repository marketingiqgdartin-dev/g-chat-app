import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { friendlyMessage } from '@/src/lib/errors';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export default function GroupInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversation = useApp().conversation(String(id));
  const app = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  if (!conversation || conversation.kind !== 'group') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.text }}>Group not found.</Text>
      </View>
    );
  }
  const me = conversation.members.find((member) => member.userId === app.user?.id);
  const admin = me?.role === 'admin';
  const candidates = app.profiles.filter((profile) => !conversation.members.some((member) => member.userId === profile.id));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title="Group info" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.hero}>
          <Avatar name={conversation.title || 'Group'} color={conversation.avatarColor} size={84} />
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', marginTop: 10 }}>{conversation.title}</Text>
          <Text style={{ color: colors.muted }}>Group · {conversation.members.length} participants</Text>
        </View>
        <Text style={[styles.section, { color: colors.muted }]}>Participants</Text>
        {conversation.members.map((member) => {
          const person = app.profile(member.userId);
          if (!person) return null;
          return (
            <View key={member.userId} style={styles.row}>
              <Avatar name={person.displayName} color={person.avatarColor} uri={person.avatarUrl} size={42} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 16 }}>{person.id === app.user?.id ? 'You' : person.displayName}</Text>
                <Text style={{ color: colors.muted }}>{member.role === 'admin' ? 'Admin' : 'Member'}</Text>
              </View>
              {admin && person.id !== app.user?.id ? (
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Pressable onPress={() => void app.setRole(conversation.id, person.id, member.role === 'admin' ? 'member' : 'admin')}>
                    <Text style={{ color: colors.accent, fontWeight: '700' }}>{member.role === 'admin' ? 'Dismiss' : 'Make admin'}</Text>
                  </Pressable>
                  <Pressable onPress={() => void app.removeMember(conversation.id, person.id)}>
                    <Text style={{ color: colors.danger, fontWeight: '700' }}>Remove</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          );
        })}
        {admin ? (
          <Pressable onPress={() => setAdding((value) => !value)} style={styles.add}>
            <Text style={{ color: colors.accent, fontWeight: '800' }}>{adding ? 'Close' : 'Add participant'}</Text>
          </Pressable>
        ) : null}
        {adding
          ? candidates.map((person) => (
              <Pressable key={person.id} onPress={() => void app.addMembers(conversation.id, [person.id]).then(() => setAdding(false))} style={styles.row}>
                <Avatar name={person.displayName} color={person.avatarColor} uri={person.avatarUrl} size={42} />
                <Text style={{ color: colors.text }}>{person.displayName}</Text>
              </Pressable>
            ))
          : null}
        <Pressable
          onPress={() => {
            const admins = conversation.members.filter((member) => member.role === 'admin');
            if (admin && admins.length === 1 && conversation.members.length > 1) {
              Alert.alert('Choose another admin', 'Make someone else an admin before you leave.');
              return;
            }
            void app.removeMember(conversation.id, app.user?.id ?? '')
              .then(() => router.replace('/(tabs)'))
              .catch((caught: unknown) => setNotice(friendlyMessage(caught, 'You are still in this group.')));
          }}
          style={styles.leave}
        >
          <Text style={{ color: colors.danger, fontWeight: '800' }}>Leave group</Text>
          {notice ? <Text style={{ color: colors.danger, marginTop: 8 }}>{notice}</Text> : null}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: 20 },
  section: { paddingHorizontal: 16, paddingBottom: 6, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  add: { paddingHorizontal: 16, paddingVertical: 12 },
  leave: { margin: 16, alignItems: 'center', paddingVertical: 12 },
});
