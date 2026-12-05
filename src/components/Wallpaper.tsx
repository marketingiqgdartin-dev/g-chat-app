import { useTheme } from '@/src/theme/ThemeProvider';
import { StyleSheet, View, type ViewProps } from 'react-native';

export function Wallpaper({ children, style }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View style={[{ flex: 1, backgroundColor: colors.chatBg }, style]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {DOTS.map((dot) => (
          <View
            key={`${dot.top}-${dot.left}`}
            style={{
              position: 'absolute',
              top: dot.top,
              left: dot.left,
              width: dot.size,
              height: dot.size,
              borderRadius: dot.size,
              backgroundColor: colors.wallpaperDot,
            }}
          />
        ))}
      </View>
      {children}
    </View>
  );
}

const DOTS = Array.from({ length: 28 }, (_, index) => ({
  top: `${8 + ((index * 37) % 86)}%` as const,
  left: `${4 + ((index * 53) % 90)}%` as const,
  size: 8 + (index % 4) * 6,
}));
