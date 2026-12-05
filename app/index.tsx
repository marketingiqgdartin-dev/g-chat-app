import { BrandMark } from '@/src/components/BrandMark';
import { useApp } from '@/src/state/AppProvider';
import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

export default function Index() {
  const { ready, user, needsOnboarding } = useApp();

  if (!ready) {
    return (
      <View style={styles.boot}>
        <BrandMark width={168} />
        <Text style={styles.mark}>G-Chat</Text>
        <Text style={styles.tag}>Messages that leave your phone already locked.</Text>
        <ActivityIndicator color="#075E54" style={{ marginTop: 24 }} />
      </View>
    );
  }
  if (!user) return <Redirect href="/(auth)/sign-in" />;
  if (needsOnboarding) return <Redirect href="/(auth)/onboarding" />;
  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#FFFFFF' },
  mark: { color: '#075E54', fontSize: 40, fontWeight: '800', letterSpacing: -0.5, marginTop: 16 },
  tag: { color: '#667781', textAlign: 'center', marginTop: 8, fontSize: 16, lineHeight: 22 },
});
