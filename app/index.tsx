import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

export default function Index() {
  const { ready, user, needsOnboarding } = useApp();
  const { colors } = useTheme();

  if (!ready) {
    return (
      <View style={[styles.boot, { backgroundColor: colors.header }]}>
        <Text style={styles.mark}>G-Chat</Text>
        <Text style={styles.tag}>Messages that leave your phone already locked.</Text>
        <ActivityIndicator color="#fff" style={{ marginTop: 24 }} />
      </View>
    );
  }
  if (!user) return <Redirect href="/(auth)/sign-in" />;
  if (needsOnboarding) return <Redirect href="/(auth)/onboarding" />;
  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  mark: { color: '#fff', fontSize: 40, fontWeight: '800', letterSpacing: -0.5 },
  tag: { color: 'rgba(255,255,255,0.82)', textAlign: 'center', marginTop: 8, fontSize: 16, lineHeight: 22 },
});
