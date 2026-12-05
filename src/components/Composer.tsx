import type { OutgoingAttachment } from '@/src/data/types';
import { friendlyMessage } from '@/src/lib/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

const EMOJIS = ['😀', '😁', '😂', '🥰', '😍', '😊', '😉', '😎', '🤔', '😅', '😢', '🙏', '👍', '👏', '🔥', '✨', '❤️', '🎉'];

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onAttach: (attachment: OutgoingAttachment) => void;
  reply: { name: string; text: string } | null;
  onCancelReply: () => void;
  onTyping: () => void;
};

export function Composer({ value, onChange, onSend, onAttach, reply, onCancelReply, onTyping }: Props) {
  const { colors } = useTheme();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [simulated, setSimulated] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const simulatedRef = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const fail = (caught: unknown, fallback: string) => {
    const message = friendlyMessage(caught, fallback);
    setNotice(message);
    Alert.alert('G-Chat', message);
  };

  const pickImage = async (camera: boolean) => {
    setSheetOpen(false);
    setNotice(null);
    try {
      const permission = camera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        fail(null, camera ? 'Camera access is off, so this photo was not added.' : 'Photo access is off, so this picture was not added.');
        return;
      }
      const result = camera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.75 });
      if (result.canceled) return;
      const asset = result.assets[0];
      onAttach({
        kind: 'image',
        mediaUrl: asset.uri,
        mime: asset.mimeType ?? 'image/jpeg',
        name: asset.fileName ?? 'photo.jpg',
        size: asset.fileSize ?? 0,
        caption: value.trim(),
      });
      onChange('');
    } catch (caught) {
      fail(caught, camera ? 'The camera is not available right now.' : 'The photo library is not available right now.');
    }
  };

  const pickDocument = async () => {
    setSheetOpen(false);
    setNotice(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
      if (result.canceled) return;
      const asset = result.assets[0];
      onAttach({
        kind: 'file',
        mediaUrl: asset.uri,
        mime: asset.mimeType ?? 'application/octet-stream',
        name: asset.name,
        size: asset.size ?? 0,
        caption: value.trim(),
      });
      onChange('');
    } catch (caught) {
      fail(caught, 'That document could not be attached.');
    }
  };

  const startRecording = async () => {
    setRecording(true);
    setSeconds(0);
    simulatedRef.current = false;
    setSimulated(false);
    timer.current = setInterval(() => setSeconds((value) => value + 1), 1000);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        simulatedRef.current = true;
        setSimulated(true);
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      simulatedRef.current = true;
      setSimulated(true);
    }
  };

  const cancelRecording = async () => {
    if (timer.current) clearInterval(timer.current);
    setRecording(false);
    setSeconds(0);
    if (!simulatedRef.current) {
      try {
        await recorder.stop();
      } catch {
        // The recorder may never have started.
      }
    }
  };

  const finishRecording = async () => {
    if (timer.current) clearInterval(timer.current);
    const elapsed = Math.max(seconds, 1);
    let uri: string | null = null;
    if (!simulatedRef.current) {
      try {
        await recorder.stop();
        uri = recorder.uri;
      } catch {
        uri = null;
      }
    }
    setRecording(false);
    setSeconds(0);
    onAttach({
      kind: 'audio',
      mediaUrl: uri,
      mime: 'audio/mp4',
      name: 'Voice note',
      size: elapsed * 8000,
      durationMs: elapsed * 1000,
    });
  };

    return (
    <View style={{ backgroundColor: colors.header }}>
      {notice ? <Text style={{ color: '#FFE8A3', paddingHorizontal: 14, paddingTop: 8, fontSize: 13 }}>{notice}</Text> : null}
      {reply ? (
        <View style={[styles.reply, { backgroundColor: colors.surface, borderLeftColor: colors.accent }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 13 }}>{reply.name}</Text>
            <Text numberOfLines={1} style={{ color: colors.muted }}>{reply.text}</Text>
          </View>
          <Pressable accessibilityLabel="Cancel reply" onPress={onCancelReply} hitSlop={8}>
            <Ionicons name="close" size={20} color={colors.muted} />
          </Pressable>
        </View>
      ) : null}
      {emojiOpen ? (
        <View style={[styles.emojis, { backgroundColor: colors.surface }]}>
          {EMOJIS.map((emoji) => (
            <Pressable key={emoji} onPress={() => onChange(`${value}${emoji}`)} style={styles.emoji}>
              <Text style={styles.emojiText}>{emoji}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {sheetOpen ? (
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <AttachButton icon="images" label="Gallery" color="#7C4DFF" onPress={() => void pickImage(false)} />
          <AttachButton icon="camera" label="Camera" color="#E91E63" onPress={() => void pickImage(true)} />
          <AttachButton icon="document" label="Document" color="#5C6BC0" onPress={() => void pickDocument()} />
          <AttachButton icon="mic" label="Voice" color="#008069" onPress={() => { setSheetOpen(false); void startRecording(); }} />
        </View>
      ) : null}
      <View style={styles.bar}>
        {recording ? (
          <View style={[styles.recording, { backgroundColor: colors.input }]}>
            <Pressable onPress={() => void cancelRecording()} accessibilityLabel="Cancel recording">
              <Ionicons name="trash" size={22} color={colors.danger} />
            </Pressable>
            <Text style={{ color: colors.danger, fontWeight: '700' }}>● {seconds}s</Text>
            <Text style={{ color: colors.muted, flex: 1 }}>Recording{simulated ? ' · preview' : ''}</Text>
            <Pressable onPress={() => void finishRecording()} accessibilityLabel="Send voice note" style={[styles.send, { backgroundColor: colors.fab }]}>
              <Ionicons name="send" size={18} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <>
            <Pressable accessibilityLabel="Emoji" onPress={() => setEmojiOpen((open) => !open)} style={styles.icon}>
              <Ionicons name="happy-outline" size={24} color={colors.headerMuted} />
            </Pressable>
            <TextInput
              value={value}
              onChangeText={(text) => {
                onChange(text);
                if (text.trim()) onTyping();
              }}
              placeholder="Message"
              placeholderTextColor={colors.muted}
              multiline
              style={[styles.input, { backgroundColor: colors.input, color: colors.text }]}
            />
            <Pressable accessibilityLabel="Attach" onPress={() => setSheetOpen((open) => !open)} style={styles.icon}>
              <Ionicons name="attach" size={26} color={colors.headerMuted} />
            </Pressable>
            {value.trim() ? (
              <Pressable accessibilityLabel="Send message" onPress={onSend} style={[styles.send, { backgroundColor: colors.fab }]}>
                <Ionicons name="send" size={18} color="#fff" />
              </Pressable>
            ) : (
              <Pressable accessibilityLabel="Record voice note" onPress={() => void startRecording()} style={[styles.send, { backgroundColor: colors.fab }]}>
                <Ionicons name="mic" size={20} color="#fff" />
              </Pressable>
            )}
          </>
        )}
      </View>
    </View>
  );
}

function AttachButton({ icon, label, color, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; color: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.attach}>
      <View style={[styles.attachIcon, { backgroundColor: color }]}>
        <Ionicons name={icon} size={22} color="#fff" />
      </View>
      <Text style={{ color: colors.text, fontSize: 12 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 6, paddingVertical: 8, gap: 4 },
  input: { flex: 1, minHeight: 42, maxHeight: 120, borderRadius: 22, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, fontSize: 16 },
  icon: { width: 36, height: 42, alignItems: 'center', justifyContent: 'center' },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  emojis: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8, paddingTop: 8 },
  emoji: { width: '12.5%', alignItems: 'center', paddingVertical: 6 },
  emojiText: { fontSize: 24 },
  sheet: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 14 },
  attach: { alignItems: 'center', gap: 6 },
  attachIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  reply: { marginHorizontal: 10, marginTop: 8, borderLeftWidth: 4, borderRadius: 8, padding: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  recording: { flex: 1, minHeight: 42, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 4 },
});
