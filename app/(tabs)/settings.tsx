import { Avatar } from '@/src/components/Avatar';
import { BrandMark } from '@/src/components/BrandMark';
import { AppHeader } from '@/src/components/AppHeader';
import { useApp } from '@/src/state/AppProvider';
import { useTheme, type ThemePreference } from '@/src/theme/ThemeProvider';
import { keyFingerprint } from '@/src/lib/crypto/e2ee';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { ANDROID_APK_URL } from '@/src/lib/links';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export default function SettingsScreen() {
  const { user, mode, configured, signOut, resetDemo } = useApp();
  const { colors, preference, setPreference } = useTheme();
  const router = useRouter();
  const fingerprint = user?.publicKey ? keyFingerprint(user.publicKey) : 'Keys appear after sign-in';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title="Settings" />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Pressable onPress={() => router.push('/profile')} style={[styles.profile, { borderBottomColor: colors.border }]}>
          <Avatar name={user?.displayName ?? 'You'} color={user?.avatarColor ?? colors.accent} uri={user?.avatarUrl} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{user?.displayName}</Text>
            <Text style={{ color: colors.muted, marginTop: 2 }}>{user?.about}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>

        <Text style={[styles.section, { color: colors.muted }]}>Appearance</Text>
        <View style={styles.segment}>
          {(['system', 'light', 'dark'] as ThemePreference[]).map((item) => (
            <Pressable key={item} onPress={() => setPreference(item)} style={[styles.segmentItem, { backgroundColor: preference === item ? colors.accent : colors.search }]}>
              <Text style={{ color: preference === item ? '#fff' : colors.text, fontWeight: '700', textTransform: 'capitalize' }}>{item}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.section, { color: colors.muted }]}>Encryption</Text>
        <View style={[styles.card, { backgroundColor: colors.search }]}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>Your key fingerprint</Text>
          <Text style={{ color: colors.muted, marginTop: 6, letterSpacing: 0.4 }}>{fingerprint}</Text>
          <Text style={{ color: colors.muted, marginTop: 8, lineHeight: 20 }}>
            1:1 messages use an X25519 shared secret. Groups use a session key wrapped for each member. Compare a safety number from any chat’s lock icon.
          </Text>
        </View>

        <Text style={[styles.section, { color: colors.muted }]}>Get the app</Text>
        <Pressable onPress={() => void Linking.openURL(ANDROID_APK_URL)}>
          <Row icon="logo-android" title="Android: Download APK" detail="Install G-Chat on your phone. Allow installs from unknown sources when Android asks." colors={colors} />
        </Pressable>
        <Row
          icon="logo-apple"
          title="iPhone: Add to Home Screen"
          detail="Open this web app in Safari, tap the Share button, then tap Add to Home Screen. G-Chat opens like an app, without the Safari chrome."
          colors={colors}
        />

        <Text style={[styles.section, { color: colors.muted }]}>This device</Text>
        <Row icon="flask" title={mode === 'demo' ? 'Demo inbox' : 'Live Supabase'} detail={configured ? 'A project key is configured.' : 'Add the env vars in .env.example to leave demo mode.'} colors={colors} />
        {mode === 'demo' ? <Pressable onPress={() => void resetDemo()}><Row icon="refresh" title="Reset demo data" detail="Restore the seeded chats, statuses, and calls." colors={colors} /></Pressable> : null}
        <Pressable
          onPress={() => {
            void signOut().then(() => router.replace('/(auth)/sign-in'));
          }}
        >
          <Row icon="log-out" title="Sign out" detail={mode === 'demo' ? 'Leave the demo and open the sign-in screen.' : 'End this session on this device.'} colors={colors} />
        </Pressable>
        <View style={styles.about}>
          <BrandMark width={88} />
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 8 }}>G-Chat</Text>
          <Text style={{ color: colors.muted, marginTop: 2 }}>Garuda Intelligence</Text>
        </View>
      </ScrollView>
    </View>
  );
}

function Row({ icon, title, detail, colors }: { icon: keyof typeof Ionicons.glyphMap; title: string; detail: string; colors: { text: string; muted: string; border: string; accent: string } }) {
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Ionicons name={icon} size={20} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>{title}</Text>
        <Text style={{ color: colors.muted, marginTop: 2 }}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  section: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 8, fontSize: 13, fontWeight: '700' },
  segment: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12 },
  card: { marginHorizontal: 16, borderRadius: 14, padding: 14 },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: 'center' },
  about: { alignItems: 'center', paddingTop: 28, paddingBottom: 8 },
});
