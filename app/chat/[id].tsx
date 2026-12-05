import { AppHeader } from '@/src/components/AppHeader';
import { Avatar } from '@/src/components/Avatar';
import { LockGlyph } from '@/src/components/Ticks';
import { Composer } from '@/src/components/Composer';
import { MessageBubble } from '@/src/components/MessageBubble';
import { Wallpaper } from '@/src/components/Wallpaper';
import type { MessageView } from '@/src/data/viewModels';
import { formatDayLabel, formatLastSeen } from '@/src/lib/format';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

type ChatRow =
  | { type: 'date'; id: string; label: string }
  | { type: 'message'; id: string; message: MessageView };

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = String(id);
  const app = useApp();
  const { colors } = useTheme();
  const router = useRouter();
  const conversation = app.conversation(conversationId);
  const messages = app.messagesFor(conversationId);
  const peer = app.peerFor(conversationId);
  const typing = app.typingIds(conversationId);
  const list = useRef<FlatList<ChatRow>>(null);
  const [draft, setDraft] = useState('');
  const [reply, setReply] = useState<MessageView | null>(null);
  const [selected, setSelected] = useState<MessageView | null>(null);
  const [calling, setCalling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void app.markRead(conversationId);
    return app.bindTyping(conversationId);
    // Mark read when the thread opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const rows = useMemo(() => {
    const items: ChatRow[] = [];
    let lastDay = '';
    for (const message of messages) {
      const day = formatDayLabel(message.createdAt);
      if (day !== lastDay) {
        items.push({ type: 'date', id: `day-${day}-${message.id}`, label: day });
        lastDay = day;
      }
      items.push({ type: 'message', id: message.id, message });
    }
    return items;
  }, [messages]);

  useEffect(() => {
    const timer = setTimeout(() => list.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(timer);
  }, [rows.length, typing.length]);

  if (!conversation) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.text }}>This chat is no longer on this device.</Text>
      </View>
    );
  }

  const subtitle = typing.length > 0
    ? 'typing…'
    : conversation.kind === 'group'
      ? `${conversation.members.length} participants`
      : formatLastSeen(Boolean(peer && app.onlineIds.includes(peer.id)), peer?.lastSeen ?? null);

  const send = async () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    const replyId = reply?.id ?? null;
    setReply(null);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Haptics are unavailable on web.
    }
    try {
      await app.sendText(conversationId, text, replyId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Message was not sent');
    }
  };

  const securityTarget = conversation.kind === 'direct' && peer ? peer.id : conversation.id;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.header }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AppHeader
        title=""
        onBack={() => router.back()}
        right={
          <View style={styles.headerActions}>
            <Pressable accessibilityLabel="Voice call" onPress={() => beginCall('audio')} style={styles.headerIcon}>
              <Ionicons name="call" size={20} color={colors.headerText} />
            </Pressable>
            <Pressable accessibilityLabel="Video call" onPress={() => beginCall('video')} style={styles.headerIcon}>
              <Ionicons name="videocam" size={22} color={colors.headerText} />
            </Pressable>
          </View>
        }
      >
        <Pressable onPress={() => (conversation.kind === 'group' ? router.push(`/group/${conversation.id}`) : router.push(`/security/${securityTarget}`))} style={styles.identity}>
          <Avatar name={app.titleFor(conversation.id)} color={conversation.kind === 'group' ? conversation.avatarColor : peer?.avatarColor ?? colors.accent} uri={peer?.avatarUrl ?? conversation.avatarUrl} size={36} online={Boolean(peer && app.onlineIds.includes(peer.id))} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text numberOfLines={1} style={{ color: colors.headerText, fontSize: 16, fontWeight: '700' }}>{app.titleFor(conversation.id)}</Text>
              <LockGlyph color={colors.headerText} />
            </View>
            <Text numberOfLines={1} style={{ color: colors.headerMuted, fontSize: 12 }}>{subtitle}</Text>
          </View>
        </Pressable>
      </AppHeader>
      <Wallpaper>
        <FlatList
          ref={list}
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingVertical: 10 }}
          renderItem={({ item }) =>
            item.type === 'date' ? (
              <View style={styles.dayWrap}>
                <Text style={[styles.day, { backgroundColor: colors.chip, color: colors.muted }]}>{item.label}</Text>
              </View>
            ) : (
              <MessageBubble
                message={item.message}
                showName={conversation.kind === 'group'}
                onLongPress={() => setSelected(item.message)}
                onOpenFile={() => {
                  if (item.message.mediaUrl) void Linking.openURL(item.message.mediaUrl).catch(() => setError('This file stays on the device that sent it.'));
                }}
              />
            )
          }
          ListFooterComponent={typing.length > 0 ? <Text style={[styles.typing, { color: colors.accent }]}>typing…</Text> : undefined}
        />
      </Wallpaper>
      {error ? <Text style={[styles.error, { color: colors.danger, backgroundColor: colors.surface }]}>{error}</Text> : null}
      <Composer
        value={draft}
        onChange={setDraft}
        onSend={() => void send()}
        onTyping={() => app.notifyTyping(conversationId)}
        reply={reply ? { name: reply.senderName, text: reply.text || 'Attachment' } : null}
        onCancelReply={() => setReply(null)}
        onAttach={(attachment) => {
          void app.sendMedia(conversationId, attachment, reply?.id ?? null).catch((caught: unknown) => {
            setError(caught instanceof Error ? caught.message : 'Attachment was not sent');
          });
          setReply(null);
        }}
      />

      {selected ? (
        <Pressable style={styles.modal} onPress={() => setSelected(null)}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={styles.reactions}>
              {REACTIONS.map((emoji) => (
                <Pressable key={emoji} onPress={() => { if (selected) void app.toggleReaction(selected.id, emoji); setSelected(null); }}>
                  <Text style={styles.emoji}>{emoji}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => { setReply(selected); setSelected(null); }} style={styles.action}><Text style={{ color: colors.text, fontSize: 16 }}>Reply</Text></Pressable>
            <Pressable
              onPress={() => {
                if (selected?.text) void Clipboard.setStringAsync(selected.text);
                setSelected(null);
              }}
              style={styles.action}
            >
              <Text style={{ color: colors.text, fontSize: 16 }}>Copy</Text>
            </Pressable>
          </View>
        </Pressable>
      ) : null}

      {calling ? (
        <Pressable style={styles.modal} onPress={() => setCalling(false)}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16, padding: 14 }}>Call someone in {conversation.title}</Text>
            {conversation.members.filter((member) => member.userId !== app.user?.id).map((member) => {
              const person = app.profile(member.userId);
              if (!person) return null;
              return (
                <Pressable key={member.userId} style={styles.action} onPress={() => { setCalling(false); app.startCall(person.id, 'audio', conversation.id); }}>
                  <Text style={{ color: colors.text, fontSize: 16 }}>{person.displayName}</Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      ) : null}
    </KeyboardAvoidingView>
  );

  function beginCall(media: 'audio' | 'video') {
    if (conversation?.kind === 'group') {
      setCalling(true);
      return;
    }
    if (peer) app.startCall(peer.id, media, conversation?.id ?? null);
  }
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  headerActions: { flexDirection: 'row' },
  headerIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dayWrap: { alignItems: 'center', marginVertical: 8 },
  day: { overflow: 'hidden', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, fontSize: 12 },
  typing: { paddingHorizontal: 16, paddingBottom: 8, fontStyle: 'italic' },
  error: { paddingHorizontal: 12, paddingVertical: 6, fontSize: 13 },
  modal: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end', zIndex: 30 },
  sheet: { borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingBottom: 24 },
  reactions: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 12 },
  emoji: { fontSize: 28 },
  action: { paddingHorizontal: 18, paddingVertical: 14 },
});
