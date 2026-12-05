import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const STORY_MS = 5000;

export default function StatusViewer() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const app = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [clock] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const person = app.profile(String(userId));
  const stories = app.statuses
    .filter((status) => status.userId === userId && new Date(status.expiresAt).getTime() > clock)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  const story = stories[index];

  useEffect(() => {
    if (story && story.userId !== app.user?.id) app.viewStatus(story.id);
  }, [app, story]);

  useEffect(() => {
    if (!story || paused) return;
    const timer = setInterval(() => {
      setElapsed((value) => {
        if (value + 80 >= STORY_MS) {
          setIndex((current) => {
            if (current + 1 >= stories.length) {
              router.back();
              return current;
            }
            return current + 1;
          });
          return 0;
        }
        return value + 80;
      });
    }, 80);
    return () => clearInterval(timer);
  }, [paused, router, stories.length, story]);

  if (!person || !story) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: colors.text }}>That update has expired.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 12 }}><Text style={{ color: colors.accent }}>Close</Text></Pressable>
      </View>
    );
  }

  const advance = (direction: 1 | -1) => {
    const next = index + direction;
    if (next < 0) return;
    if (next >= stories.length) {
      router.back();
      return;
    }
    setIndex(next);
    setElapsed(0);
  };

  return (
    <Pressable
      onPress={(event) => advance(event.nativeEvent.locationX < 120 ? -1 : 1)}
      onLongPress={() => setPaused(true)}
      onPressOut={() => setPaused(false)}
      style={[styles.fill, { backgroundColor: story.bgColor }]}
    >
      {story.mediaUrl ? <Image source={{ uri: story.mediaUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 8 }}>
        <View style={styles.bars}>
          {stories.map((item, itemIndex) => (
            <View key={item.id} style={styles.track}>
              <View
                style={{
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: '#fff',
                  width: itemIndex < index ? '100%' : itemIndex === index ? `${Math.min(100, (elapsed / STORY_MS) * 100)}%` : '0%',
                }}
              />
            </View>
          ))}
        </View>
        <View style={styles.top}>
          <Text style={styles.name}>{person.displayName}</Text>
          <Pressable onPress={() => router.back()} hitSlop={10}><Ionicons name="close" size={26} color="#fff" /></Pressable>
        </View>
      </View>
      <View style={styles.captionWrap}>
        {story.text ? <Text style={styles.caption}>{story.text}</Text> : null}
        {story.userId === app.user?.id ? (
          <Text style={styles.viewed}>
            Seen by {story.viewerIds.length === 0 ? 'no one yet' : story.viewerIds.map((id) => app.profile(id)?.displayName ?? 'Someone').join(', ')}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bars: { flexDirection: 'row', gap: 4 },
  track: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  name: { color: '#fff', fontWeight: '800', fontSize: 16 },
  captionWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  caption: { color: '#fff', fontSize: 28, fontWeight: '800', textAlign: 'center' },
  viewed: { color: 'rgba(255,255,255,0.86)', marginTop: 18, textAlign: 'center' },
});
