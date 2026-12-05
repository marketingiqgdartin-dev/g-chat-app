import { BrandMark } from '@/src/components/BrandMark';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SignInScreen() {
  const { configured, user, needsOnboarding, enterDemo, signIn, signUp, requestOtp, verifyOtp, banner, clearError } = useApp();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (user && !needsOnboarding) return <Redirect href="/(tabs)" />;
  if (user && needsOnboarding) return <Redirect href="/(auth)/onboarding" />;

  const run = async (task: () => Promise<'stay' | void>) => {
    setBusy(true);
    setMessage(null);
    clearError();
    try {
      const result = await task();
      if (result !== 'stay') router.replace('/');
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.header }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + 18, paddingHorizontal: 24, paddingBottom: 22 }}>
        <BrandMark width={92} />
        <Text style={styles.mark}>G-Chat</Text>
        <Text style={styles.tag}>Private messages for the people you actually talk to. Text, photos, voice notes, and calls — sealed on the device.</Text>
      </View>
      <View style={[styles.card, { backgroundColor: colors.bg }]}>
        <View style={[styles.switch, { backgroundColor: colors.search }]}>
          {(['email', 'phone'] as const).map((item) => {
            const label = item === 'email' ? 'Email' : 'Phone';
            return (
              <Pressable
                key={item}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: method === item }}
                onPress={() => setMethod(item)}
                style={[styles.switchItem, method === item && { backgroundColor: colors.surface }]}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        {method === 'email' ? (
          <>
            {mode === 'up' ? <Field label="Display name" value={name} onChangeText={setName} placeholder="Mira Chen" colors={colors} /> : null}
            <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboard="email-address" colors={colors} />
            <Field label="Password" value={password} onChangeText={setPassword} placeholder="At least 6 characters" secure colors={colors} />
            <Primary
              label={busy ? 'Working…' : mode === 'in' ? 'Sign in' : 'Create account'}
              disabled={busy || !email.includes('@') || password.length < 6 || (mode === 'up' && name.trim().length < 2)}
              onPress={() =>
                void run(async () => {
                  if (mode === 'in') {
                    await signIn(email, password);
                    return;
                  }
                  const result = await signUp({ email, password, displayName: name });
                  if (result === 'confirm') {
                    setMessage('Check your email to confirm the account, then sign in.');
                    return 'stay';
                  }
                })
              }
            />
            <Pressable onPress={() => setMode(mode === 'in' ? 'up' : 'in')} style={styles.link}>
              <Text style={{ color: colors.accent, fontWeight: '700' }}>{mode === 'in' ? 'Need an account? Create one' : 'Have an account? Sign in'}</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Field label="Phone" value={phone} onChangeText={setPhone} placeholder="+1 415 555 0134" keyboard="phone-pad" colors={colors} />
            {codeSent ? <Field label="Code" value={code} onChangeText={setCode} placeholder="6-digit code" keyboard="number-pad" colors={colors} /> : null}
            <Primary
              label={busy ? 'Working…' : codeSent ? 'Verify code' : 'Send code'}
              disabled={busy || phone.trim().length < 8 || (codeSent && code.trim().length < 6)}
              onPress={() =>
                void run(async () => {
                  if (!codeSent) {
                    await requestOtp(phone);
                    setCodeSent(true);
                    setMessage(configured ? 'We sent a code by SMS.' : 'Demo mode: enter any 6 digits.');
                    return 'stay';
                  }
                  await verifyOtp(phone, code);
                })
              }
            />
          </>
        )}

        {message || banner ? <Text style={[styles.message, { color: colors.muted }]}>{message || banner}</Text> : null}
        {busy ? <ActivityIndicator color={colors.accent} /> : null}

        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Pressable
          accessibilityRole="button"
          onPress={() => void run(() => enterDemo())}
          style={[styles.demo, { borderColor: colors.accent }]}
        >
          <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 16 }}>Open the demo inbox</Text>
          <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 4 }}>
            {configured ? 'Skip your project and use the seeded chats.' : 'No Supabase project is linked, so the demo inbox is ready.'}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secure,
  keyboard,
  colors,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  secure?: boolean;
  keyboard?: 'email-address' | 'phone-pad' | 'number-pad';
  colors: { text: string; muted: string; search: string };
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: colors.muted, marginBottom: 6, fontSize: 13 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        secureTextEntry={secure}
        autoCapitalize="none"
        keyboardType={keyboard}
        style={{ backgroundColor: colors.search, color: colors.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 }}
      />
    </View>
  );
}

function Primary({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[styles.primary, { opacity: disabled ? 0.5 : 1 }]}>
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mark: { color: '#fff', fontSize: 36, fontWeight: '800', marginTop: 8 },
  tag: { color: 'rgba(255,255,255,0.86)', marginTop: 8, fontSize: 16, lineHeight: 22 },
  card: { flex: 1, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  switch: { flexDirection: 'row', borderRadius: 12, padding: 4, marginBottom: 16 },
  switchItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10 },
  primary: { backgroundColor: '#008069', borderRadius: 14, alignItems: 'center', paddingVertical: 14, marginTop: 4 },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  link: { alignItems: 'center', paddingVertical: 14 },
  message: { textAlign: 'center', marginTop: 8, lineHeight: 20 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 8 },
  demo: { borderWidth: 1.5, borderRadius: 14, padding: 14, alignItems: 'center' },
});
