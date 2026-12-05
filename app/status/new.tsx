import { AppHeader } from '@/src/components/AppHeader';
import { friendlyMessage } from '@/src/lib/errors';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

const BACKGROUNDS = ['#075E54', '#0B6E4F', '#1B3A4B', '#4C3D8A', '#7A3E3E', '#8A5A2B', '#111B21', '#A34B6B'];

export default function NewStatusScreen() {
  const { postStatus } = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const [kind, setKind] = useState<'text' | 'image'>('text');
  const [text, setText] = useState('');
  const [bg, setBg] = useState(BACKGROUNDS[0]);
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const pick = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!result.canceled) {
      setImage(result.assets[0].uri);
      setKind('image');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <AppHeader title="New update" onBack={() => router.back()} />
      <View style={[styles.preview, { backgroundColor: kind === 'image' ? '#111' : bg }]}>
        {kind === 'image' && image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} /> : null}
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={kind === 'image' ? 'Caption' : 'Type a status'}
          placeholderTextColor="rgba(255,255,255,0.7)"
          multiline
          style={styles.input}
        />
      </View>
      <View style={styles.tools}>
        <Pressable onPress={() => setKind('text')}><Text style={{ color: kind === 'text' ? colors.accent : colors.muted, fontWeight: '800' }}>Text</Text></Pressable>
        <Pressable onPress={() => void pick()}><Text style={{ color: colors.accent, fontWeight: '800' }}>Photo</Text></Pressable>
      </View>
      {kind === 'text' ? (
        <View style={styles.swatches}>
          {BACKGROUNDS.map((color) => (
            <Pressable key={color} onPress={() => setBg(color)} style={[styles.swatch, { backgroundColor: color, borderColor: color === bg ? colors.text : 'transparent' }]} />
          ))}
        </View>
      ) : null}
      <Pressable
        disabled={busy || (kind === 'text' ? text.trim().length === 0 : !image)}
        onPress={() => {
          setBusy(true);
          void postStatus({ kind, text, bgColor: bg, mediaUrl: image })
            .then(() => router.back())
            .catch((caught: unknown) => setNotice(friendlyMessage(caught, 'That update was not posted.')))
            .finally(() => setBusy(false));
        }}
        style={[styles.post, { opacity: busy ? 0.6 : 1 }]}
      >
        <Text style={styles.postText}>{busy ? 'Posting…' : 'Share update'}</Text>
      </Pressable>
      {notice ? <Text style={{ color: '#E11D48', textAlign: 'center', marginBottom: 12 }}>{notice}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { margin: 16, minHeight: 280, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', padding: 20 },
  input: { color: '#fff', fontSize: 26, fontWeight: '700', textAlign: 'center', width: '100%' },
  tools: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 12 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 2 },
  post: { margin: 16, backgroundColor: '#008069', borderRadius: 14, alignItems: 'center', paddingVertical: 14 },
  postText: { color: '#fff', fontWeight: '800' },
});
