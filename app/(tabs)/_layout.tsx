import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs, useRouter } from 'expo-router';
import { useEffect } from 'react';

export default function TabsLayout() {
  const { colors } = useTheme();
  const { ready, user, needsOnboarding, chats, unviewedStatuses } = useApp();
  const router = useRouter();
  const unread = chats.reduce((sum, chat) => sum + chat.unread, 0);

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace('/(auth)/sign-in');
    else if (needsOnboarding) router.replace('/(auth)/onboarding');
  }, [needsOnboarding, ready, router, user]);

  if (ready && !user) return <Redirect href="/(auth)/sign-in" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          height: 76,
          paddingTop: 4,
          paddingBottom: 14,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Chats',
          tabBarBadge: unread > 0 ? unread : undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name="chatbubbles" color={typeof color === 'string' ? color : colors.muted} size={size} />,
        }}
      />
      <Tabs.Screen
        name="updates"
        options={{
          title: 'Updates',
          tabBarBadge: unviewedStatuses > 0 ? unviewedStatuses : undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name="aperture" color={typeof color === 'string' ? color : colors.muted} size={size} />,
        }}
      />
      <Tabs.Screen
        name="calls"
        options={{
          title: 'Calls',
          tabBarIcon: ({ color, size }) => <Ionicons name="call" color={typeof color === 'string' ? color : colors.muted} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <Ionicons name="settings-sharp" color={typeof color === 'string' ? color : colors.muted} size={size} />,
        }}
      />
    </Tabs>
  );
}
