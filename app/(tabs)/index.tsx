import { AppHeader } from '@/src/components/AppHeader';
import { ChatRow } from '@/src/components/ChatRow';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ANDROID_APK_URL } from '@/src/lib/links';
import { Linking, Platform, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export default function ChatsScreen() {
  const { chats, mode } = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [sheet, setSheet] = useState(false);
  const filtered = useMemo(() => {
    const needle = searching ? query.trim().toLowerCase() : '';
    if (!needle) return chats;
    return chats.filter((chat) => `${chat.title} ${chat.preview}`.toLowerCase().includes(needle));
  }, [chats, query, searching]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader
        title="G-Chat"
        subtitle={mode === 'demo' ? 'Demo inbox · end-to-end encrypted' : 'End-to-end encrypted'}
        right={
          <Pressable
            accessibilityLabel="Search chats"
            onPress={() => {
              setSearching((value) => !value);
              setQuery('');
            }}
            style={styles.icon}
          >
            <Ionicons name="search" size={22} color={colors.headerText} />
          </Pressable>
        }
      />
      {Platform.OS === 'web' ? (
        <Pressable onPress={() => void Linking.openURL(ANDROID_APK_URL)} style={[styles.install, { backgroundColor: colors.search, borderColor: colors.border }]}>
          <Ionicons name="download-outline" size={18} color={colors.accent} />
          <Text style={{ color: colors.text, flex: 1, fontSize: 13, lineHeight: 18 }}>
            Android: download the APK. iPhone: in Safari, tap Share, then Add to Home Screen.
          </Text>
        </Pressable>
      ) : null}
      {searching ? (
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Search name or message"
          placeholderTextColor={colors.muted}
          style={[styles.search, { backgroundColor: colors.search, color: colors.text }]}
        />
      ) : null}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ChatRow chat={item} onPress={() => router.push(`/chat/${item.id}`)} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>{query ? 'No chats match that search.' : 'No conversations yet.'}</Text>
            <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 6 }}>Start a chat from the green button.</Text>
          </View>
        }
      />
      {sheet ? (
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Pressable onPress={() => { setSheet(false); router.push('/new-chat'); }} style={styles.sheetRow}>
            <Ionicons name="chatbubble-ellipses" size={20} color={colors.accent} />
            <Text style={{ color: colors.text, fontSize: 16 }}>New chat</Text>
          </Pressable>
          <Pressable onPress={() => { setSheet(false); router.push('/new-group'); }} style={styles.sheetRow}>
            <Ionicons name="people" size={20} color={colors.accent} />
            <Text style={{ color: colors.text, fontSize: 16 }}>New group</Text>
          </Pressable>
        </View>
      ) : null}
      <Pressable accessibilityLabel="New chat" onPress={() => setSheet((value) => !value)} style={[styles.fab, { backgroundColor: colors.fab }]}>
        <Ionicons name={sheet ? 'close' : 'chatbubble'} size={26} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  install: { marginHorizontal: 12, marginTop: 10, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  search: { margin: 12, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16 },
  empty: { padding: 32, alignItems: 'center' },
  fab: { position: 'absolute', right: 18, bottom: 18, width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', elevation: 4 },
  sheet: { position: 'absolute', right: 18, bottom: 86, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, minWidth: 180, overflow: 'hidden' },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
});
