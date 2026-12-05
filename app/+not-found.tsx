import { useTheme } from '@/src/theme/ThemeProvider';
import { Link, Stack } from 'expo-router';
import { Text, View } from 'react-native';

export default function NotFound() {
  const { colors } = useTheme();
  return (
    <>
      <Stack.Screen options={{ title: 'Missing' }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: 24 }}>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }}>That screen isn’t in G-Chat.</Text>
        <Link href="/(tabs)" style={{ marginTop: 16, color: colors.accent, fontWeight: '700' }}>
          Back to chats
        </Link>
      </View>
    </>
  );
}
