import { initials } from '@/src/lib/format';
import { useTheme } from '@/src/theme/ThemeProvider';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

type Props = {
  name: string;
  color: string;
  uri?: string | null;
  size?: number;
  online?: boolean;
};

export function Avatar({ name, color, uri, size = 48, online = false }: Props) {
  const { colors } = useTheme();
  const radius = size / 2;
  return (
    <View style={{ width: size, height: size }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: radius }} contentFit="cover" />
      ) : (
        <View style={[styles.fallback, { width: size, height: size, borderRadius: radius, backgroundColor: color }]}>
          <Text style={[styles.letters, { fontSize: size * 0.36 }]}>{initials(name)}</Text>
        </View>
      )}
      {online ? <View style={[styles.dot, { backgroundColor: '#25D366', borderColor: colors.bg }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
  letters: { color: '#FFFFFF', fontWeight: '700' },
  dot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
});
