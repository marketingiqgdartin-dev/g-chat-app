import 'react-native-get-random-values';

import { AppErrorBoundary, FriendlyError } from '@/src/components/AppErrorBoundary';
import { CallLayer } from '@/src/components/CallLayer';
import { AppProvider } from '@/src/state/AppProvider';
import { ThemeProvider, useTheme } from '@/src/theme/ThemeProvider';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return <FriendlyError error={error} onRetry={retry} />;
}

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppErrorBoundary>
          <AppProvider>
            <Frame>
              <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
              <CallLayer />
            </Frame>
          </AppProvider>
        </AppErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: '#0E161B', alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 460 : undefined, backgroundColor: colors.bg }}>
        {children}
      </View>
    </View>
  );
}
