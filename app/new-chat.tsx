import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { friendlyMessage } from '@/src/lib/errors';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export default function NewChatScreen() {
  const { profiles, user, openDirect } = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const people = profiles.filter((profile) => profile.id !== user?.id && profile.displayName.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title="New chat" onBack={() => router.back()} />
      {notice ? <Text style={{ color: colors.danger, paddingHorizontal: 16 }}>{notice}</Text> : null}
      <TextInput value={query} onChangeText={setQuery} placeholder="Search people" placeholderTextColor={colors.muted} style={[styles.search, { backgroundColor: colors.search, color: colors.text }]} />
      <Pressable onPress={() => router.push('/new-group')} style={styles.group}>
        <Text style={{ color: colors.accent, fontWeight: '800' }}>New group</Text>
      </Pressable>
      <FlatList
        data={people}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              void openDirect(item.id)
                .then((id) => router.replace(`/chat/${id}`))
                .catch((caught: unknown) => setNotice(friendlyMessage(caught, 'That chat could not be opened.')));
            }}
            style={styles.row}
          >
            <Avatar name={item.displayName} color={item.avatarColor} uri={item.avatarUrl} online={false} />
            <View>
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>{item.displayName}</Text>
              <Text style={{ color: colors.muted }}>{item.about}</Text>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  search: { margin: 12, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16 },
  group: { paddingHorizontal: 16, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
});
