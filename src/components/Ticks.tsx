import { useTheme } from '@/src/theme/ThemeProvider';
import { Text, View } from 'react-native';

import type { MessageStatus } from '@/src/data/types';

export function Ticks({ status }: { status: MessageStatus | null }) {
  const { colors } = useTheme();
  if (!status) return null;
  const color = status === 'read' ? colors.tickRead : colors.tick;
  return (
    <Text style={{ color, fontSize: 13, letterSpacing: -2, marginLeft: 3, fontWeight: '700' }}>
      {status === 'sent' ? '✓' : '✓✓'}
    </Text>
  );
}

export function LockGlyph({ color, size = 12 }: { color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.72, height: size * 0.48, borderRadius: 2, borderWidth: 1.4, borderColor: color, marginTop: size * 0.28 }} />
      <View
        style={{
          position: 'absolute',
          top: 0,
          width: size * 0.48,
          height: size * 0.42,
          borderTopLeftRadius: size,
          borderTopRightRadius: size,
          borderWidth: 1.4,
          borderColor: color,
          borderBottomWidth: 0,
        }}
      />
    </View>
  );
}
