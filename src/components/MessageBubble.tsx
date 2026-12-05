import { formatBytes, formatClock } from '@/src/lib/format';
import { downloadDecryptedAttachment } from '@/src/lib/media';
import { nameColor } from '@/src/theme/colors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { MessageView } from '@/src/data/viewModels';

import { Ticks } from './Ticks';
import { VoiceNote } from './VoiceNote';

type Props = {
  message: MessageView;
  showName: boolean;
  onLongPress: () => void;
  onOpenFile?: () => void;
};

export function MessageBubble({ message, showName, onLongPress, onOpenFile }: Props) {
  const { colors } = useTheme();
  const mediaUri = usePlainUri(message);
  if (message.kind === 'system') {
    return (
      <View style={styles.systemWrap}>
        <Text style={[styles.system, { backgroundColor: colors.system, color: colors.muted }]}>{message.text}</Text>
      </View>
    );
  }

  const mine = message.fromMe;
  const bubbleColor = mine ? colors.outgoing : colors.incoming;
  const textColor = mine ? colors.outgoingText : colors.incomingText;
  return (
    <View style={[styles.wrap, { alignItems: mine ? 'flex-end' : 'flex-start' }]}>
      <Pressable
        onLongPress={onLongPress}
        delayLongPress={280}
        style={[styles.bubble, { backgroundColor: bubbleColor }, mine ? styles.mine : styles.theirs]}
      >
        {showName && !mine ? <Text style={[styles.name, { color: nameColor(message.senderId) }]}>{message.senderName}</Text> : null}
        {message.reply ? (
          <View style={[styles.quote, { backgroundColor: colors.quote, borderLeftColor: nameColor(message.reply.id) }]}>
            <Text numberOfLines={1} style={[styles.quoteName, { color: nameColor(message.reply.id) }]}>{message.reply.senderName}</Text>
            <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 13 }}>{message.reply.text}</Text>
          </View>
        ) : null}
        {message.kind === 'image' ? <ImageBlock uri={mediaUri} /> : null}
        {message.kind === 'audio' ? <VoiceNote message={{ ...message, mediaUrl: mediaUri }} /> : null}
        {message.kind === 'file' ? (
          <Pressable onPress={onOpenFile} style={[styles.file, { backgroundColor: colors.quote }]}>
            <View style={[styles.fileIcon, { backgroundColor: colors.accent }]}>
              <Text style={styles.fileIconText}>DOC</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ color: textColor, fontWeight: '600' }}>{message.mediaName || 'Document'}</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{formatBytes(message.mediaSize ?? 0)}</Text>
            </View>
          </Pressable>
        ) : null}
        {message.text ? <Text style={[styles.text, { color: message.decryptFailed ? colors.danger : textColor }]}>{message.text}</Text> : null}
        <View style={styles.meta}>
          <Text style={[styles.time, { color: colors.muted }]}>{formatClock(message.createdAt)}</Text>
          <Ticks status={message.status} />
        </View>
      </Pressable>
      {message.reactions.length > 0 ? (
        <View style={[styles.reactions, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {message.reactions.map((reaction) => (
            <Text key={reaction.emoji} style={{ color: colors.text, fontSize: 13 }}>
              {reaction.emoji} {reaction.userIds.length > 1 ? reaction.userIds.length : ''}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function ImageBlock({ uri }: { uri: string | null }) {
  const { colors } = useTheme();
  if (!uri) {
    return <View style={[styles.image, { backgroundColor: colors.accentSoft }]}><Text style={{ color: colors.muted }}>Photo</Text></View>;
  }
  return <Image source={{ uri }} style={styles.image} contentFit="cover" />;
}

function usePlainUri(message: MessageView): string | null {
  const direct = message.mediaUrl && !message.mediaUrl.startsWith('storage://') ? message.mediaUrl : null;
  const [resolved, setResolved] = useState<string | null>(null);
  useEffect(() => {
    if (direct || !message.mediaUrl?.startsWith('storage://') || !message.fileKey || !message.fileNonce) return;
    let cancelled = false;
    const mediaUrl = message.mediaUrl;
    const fileKey = message.fileKey;
    const fileNonce = message.fileNonce;
    void downloadDecryptedAttachment(
      mediaUrl,
      fileKey,
      fileNonce,
      message.mediaMime || 'application/octet-stream',
      message.mediaName || 'attachment',
    )
      .then((next) => {
        if (!cancelled) setResolved(next);
      })
      .catch(() => {
        if (!cancelled) setResolved(null);
      });
    return () => {
      cancelled = true;
    };
  }, [direct, message.fileKey, message.fileNonce, message.mediaMime, message.mediaName, message.mediaUrl]);
  return direct ?? resolved;
}

const styles = StyleSheet.create({
  wrap: { marginVertical: 2, paddingHorizontal: 10 },
  bubble: { maxWidth: '82%', borderRadius: 12, paddingHorizontal: 8, paddingTop: 6, paddingBottom: 4 },
  mine: { borderTopRightRadius: 4 },
  theirs: { borderTopLeftRadius: 4 },
  name: { fontSize: 13, fontWeight: '700', marginBottom: 2, marginLeft: 2 },
  quote: { borderLeftWidth: 3, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 4 },
  quoteName: { fontSize: 12, fontWeight: '700' },
  text: { fontSize: 16, lineHeight: 21, paddingHorizontal: 2 },
  meta: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', marginTop: 2 },
  time: { fontSize: 11 },
  systemWrap: { alignItems: 'center', marginVertical: 8, paddingHorizontal: 24 },
  system: { overflow: 'hidden', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, fontSize: 12, textAlign: 'center' },
  reactions: { flexDirection: 'row', gap: 6, marginTop: -6, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 6, paddingVertical: 2 },
  image: { width: 220, height: 160, borderRadius: 8, marginBottom: 4, alignItems: 'center', justifyContent: 'center' },
  file: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 8, padding: 8, marginBottom: 4, minWidth: 200 },
  fileIcon: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  fileIconText: { color: '#fff', fontSize: 10, fontWeight: '800' },
});
