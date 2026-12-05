import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { friendlyMessage } from '@/src/lib/errors';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

const COLORS = ['#128C7E', '#075E54', '#0E6B8A', '#8A5A2B', '#7A3E3E', '#4C3D8A'];

export default function ProfileScreen() {
  const { user, updateProfile } = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const [name, setName] = useState(user?.displayName ?? '');
  const [about, setAbout] = useState(user?.about ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [color, setColor] = useState(user?.avatarColor ?? COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const pick = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [1, 1] });
    if (!result.canceled) setAvatarUrl(result.assets[0].uri);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title="Profile" onBack={() => router.back()} />
      <View style={{ alignItems: 'center', padding: 20 }}>
        <Pressable onPress={() => void pick()}>
          <Avatar name={name || 'You'} color={color} uri={avatarUrl} size={96} />
        </Pressable>
        <Text style={{ color: colors.muted, marginTop: 8 }}>Tap the photo to change it</Text>
      </View>
      <View style={styles.colors}>
        {COLORS.map((item) => (
          <Pressable key={item} onPress={() => setColor(item)} style={[styles.swatch, { backgroundColor: item, borderColor: item === color ? colors.text : 'transparent' }]} />
        ))}
      </View>
      <View style={{ paddingHorizontal: 16 }}>
        <Text style={{ color: colors.muted, marginBottom: 6 }}>Name</Text>
        <TextInput value={name} onChangeText={setName} style={[styles.input, { color: colors.text, backgroundColor: colors.search }]} />
        <Text style={{ color: colors.muted, marginBottom: 6 }}>About</Text>
        <TextInput value={about} onChangeText={setAbout} style={[styles.input, { color: colors.text, backgroundColor: colors.search }]} />
        <Pressable
          disabled={busy || name.trim().length < 2}
          onPress={() => {
            setBusy(true);
            void updateProfile({ displayName: name.trim(), about: about.trim(), avatarUrl, avatarColor: color })
              .then(() => {
                setSaved(true);
                setNotice(null);
              })
              .catch((caught: unknown) => setNotice(friendlyMessage(caught, 'That profile change was not saved.')))
              .finally(() => setBusy(false));
          }}
          style={[styles.save, { opacity: name.trim().length < 2 ? 0.5 : 1 }]}
        >
          <Text style={styles.saveText}>{busy ? 'Saving…' : saved ? 'Saved' : 'Save profile'}</Text>
        </Pressable>
        {notice ? <Text style={{ color: colors.danger, marginTop: 8 }}>{notice}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  colors: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 16 },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 2 },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, marginBottom: 12 },
  save: { backgroundColor: '#008069', borderRadius: 14, alignItems: 'center', paddingVertical: 14 },
  saveText: { color: '#fff', fontWeight: '800' },
});
