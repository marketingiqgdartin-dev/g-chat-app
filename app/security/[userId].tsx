import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { keyFingerprint, safetyNumber } from '@/src/lib/crypto/e2ee';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

export default function SecurityScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const id = String(userId);
  const app = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const person = app.profile(id);
  const conversation = app.conversation(id);
  const mine = app.user?.publicKey;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title="Encryption" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <View style={[styles.lock, { backgroundColor: colors.accentSoft }]}>
          <Text style={{ fontSize: 28 }}>🔒</Text>
        </View>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', textAlign: 'center' }}>
          {person ? `Messages with ${person.displayName} are end-to-end encrypted` : 'This chat is end-to-end encrypted'}
        </Text>
        <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 20 }}>
          Text is sealed with an X25519 shared secret before it leaves this device. Group messages use a session key that is wrapped separately for each participant. Attachments in a linked Supabase project are encrypted before upload.
        </Text>
        {person && mine && person.publicKey ? (
          <>
            <Text style={[styles.label, { color: colors.muted }]}>Safety number</Text>
            <Text style={[styles.number, { color: colors.text, backgroundColor: colors.search }]}>{safetyNumber(mine, person.publicKey)}</Text>
            <Text style={[styles.label, { color: colors.muted }]}>Your key</Text>
            <Text style={[styles.small, { color: colors.text }]}>{keyFingerprint(mine)}</Text>
            <Text style={[styles.label, { color: colors.muted }]}>{person.displayName}’s key</Text>
            <Text style={[styles.small, { color: colors.text }]}>{keyFingerprint(person.publicKey)}</Text>
          </>
        ) : null}
        {conversation?.kind === 'group' ? (
          <View style={{ marginTop: 18 }}>
            <Text style={{ color: colors.text, fontWeight: '800', marginBottom: 8 }}>Member keys</Text>
            {conversation.members.map((member) => {
              const profile = app.profile(member.userId);
              if (!profile) return null;
              return (
                <View key={member.userId} style={styles.member}>
                  <Avatar name={profile.displayName} color={profile.avatarColor} uri={profile.avatarUrl} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{profile.displayName}</Text>
                    <Text style={{ color: colors.muted }}>{profile.publicKey ? keyFingerprint(profile.publicKey) : 'No public key yet'}</Text>
                    <Text style={{ color: member.wrappedKey ? colors.accent : colors.danger, fontSize: 12 }}>
                      {member.wrappedKey ? 'Group key delivered' : 'Waiting for a public key'}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  lock: { width: 72, height: 72, borderRadius: 36, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  label: { marginTop: 18, marginBottom: 6, fontWeight: '700' },
  number: { borderRadius: 12, padding: 14, fontSize: 18, letterSpacing: 0.6, lineHeight: 28 },
  small: { fontSize: 16, letterSpacing: 0.5 },
  member: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 12 },
});
