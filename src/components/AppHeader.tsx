import { useTheme } from '@/src/theme/ThemeProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  children?: React.ReactNode;
};

export function AppHeader({ title, subtitle, onBack, right, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.header, paddingTop: insets.top }}>
      <View style={styles.row}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={10}
            onPress={onBack}
            style={styles.back}
          >
            <Ionicons name="arrow-back" size={24} color={colors.headerText} />
          </Pressable>
        ) : null}
        <View style={styles.titles}>{children ?? (
          <>
            <Text numberOfLines={1} style={[styles.title, { color: colors.headerText }]}>{title}</Text>
            {subtitle ? <Text numberOfLines={1} style={[styles.subtitle, { color: colors.headerMuted }]}>{subtitle}</Text> : null}
          </>
        )}</View>
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1, justifyContent: 'center', paddingVertical: 8 },
  title: { fontSize: 20, fontWeight: '700' },
  subtitle: { fontSize: 13, marginTop: 1 },
});
