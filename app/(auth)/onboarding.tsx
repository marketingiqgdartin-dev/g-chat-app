import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const COLORS = ['#128C7E', '#075E54', '#0E6B8A', '#8A5A2B', '#7A3E3E', '#4C3D8A'];

export default function OnboardingScreen() {
  const { user, needsOnboarding, completeOnboarding } = useApp();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [name, setName] = useState(user?.displayName === 'G-Chat user' ? '' : user?.displayName ?? '');
  const [about, setAbout] = useState(user?.about ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [color, setColor] = useState(user?.avatarColor ?? COLORS[0]);
  const [busy, setBusy] = useState(false);

  if (!user) return <Redirect href="/(auth)/sign-in" />;
  if (!needsOnboarding) return <Redirect href="/(tabs)" />;

  const pick = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [1, 1] });
    if (!result.canceled) setAvatarUrl(result.assets[0].uri);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 24, paddingHorizontal: 24 }}>
      <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800' }}>Set up your profile</Text>
      <Text style={{ color: colors.muted, marginTop: 8, marginBottom: 24, lineHeight: 20 }}>
        This name is what people see in chats. Your encryption keys stay on this device.
      </Text>
      <Pressable onPress={() => void pick()} style={[styles.avatar, { backgroundColor: color }]}>
        <Ionicons name="camera" size={28} color="#fff" />
      </Pressable>
      <View style={styles.colors}>
        {COLORS.map((item) => (
          <Pressable key={item} onPress={() => setColor(item)} style={[styles.swatch, { backgroundColor: item, borderColor: item === color ? colors.text : 'transparent' }]} />
        ))}
      </View>
      <TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={colors.muted} style={[styles.input, { color: colors.text, backgroundColor: colors.search }]} />
      <TextInput value={about} onChangeText={setAbout} placeholder="About — a short line people can read" placeholderTextColor={colors.muted} style={[styles.input, { color: colors.text, backgroundColor: colors.search }]} />
      <Pressable
        disabled={busy || name.trim().length < 2}
        onPress={() => {
          setBusy(true);
          void completeOnboarding({ displayName: name, about: about || 'Hey there! I am using G-Chat.', avatarUrl, avatarColor: color })
            .then(() => router.replace('/(tabs)'))
            .finally(() => setBusy(false));
        }}
        style={[styles.save, { opacity: name.trim().length < 2 ? 0.5 : 1 }]}
      >
        <Text style={styles.saveText}>{busy ? 'Saving…' : 'Continue'}</Text>
      </Pressable>
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>Avatar color {color} is saved with your profile.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 88, height: 88, borderRadius: 44, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  colors: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginVertical: 16 },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 2 },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, marginBottom: 12 },
  save: { backgroundColor: '#008069', borderRadius: 14, alignItems: 'center', paddingVertical: 14, marginTop: 8 },
  saveText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
