import { Component, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = { children: ReactNode };
type State = { error: Error | null };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <FriendlyError error={this.state.error} onRetry={() => this.setState({ error: null })} />;
  }
}

export function FriendlyError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>G-Chat hit a snag</Text>
      <Text style={styles.body}>{error.message || 'Something unexpected happened. Your chats are still on this device.'}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}>
        <Text style={styles.buttonText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#0B141A', alignItems: 'center', justifyContent: 'center', padding: 28 },
  title: { color: '#E9EDEF', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  body: { color: '#8696A0', fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 10 },
  button: { marginTop: 20, backgroundColor: '#00A884', borderRadius: 14, paddingHorizontal: 18, paddingVertical: 12 },
  buttonText: { color: '#04241C', fontWeight: '800' },
});
