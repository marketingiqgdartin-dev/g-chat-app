import { generateKeyPair, publicKeyFromSecret } from '@/src/lib/crypto/e2ee';
import { loadSecretKey, saveSecretKey } from '@/src/lib/crypto/keyStore';
import { decodeSignal, type SignalPayload } from '@/src/lib/calls/signaling';
import { requireSupabase } from '@/src/lib/supabase';

import type { CallRecord, Conversation, DataState, Member, Message, Profile, StatusItem } from './types';

type ProfileRow = {
  id: string;
  display_name: string | null;
  about: string | null;
  avatar_url: string | null;
  avatar_color: string | null;
  phone: string | null;
  email: string | null;
  public_key: string | null;
  last_seen: string | null;
};

type ConversationRow = {
  id: string;
  kind: 'direct' | 'group';
  title: string | null;
  avatar_color: string | null;
  avatar_url: string | null;
  created_by: string;
  updated_at: string;
};

type MemberRow = {
  conversation_id: string;
  user_id: string;
  role: 'admin' | 'member';
  wrapped_key: string | null;
  wrap_nonce: string | null;
  wrapped_by: string | null;
};

type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  kind: Message['kind'];
  body: string;
  reply_to: string | null;
  media_path: string | null;
  media_mime: string | null;
  media_name: string | null;
  media_size: number | null;
  duration_ms: number | null;
  created_at: string;
};

type ReceiptRow = { message_id: string; user_id: string; status: 'sent' | 'delivered' | 'read' };
type ReactionRow = { message_id: string; user_id: string; emoji: string };
type StatusRow = {
  id: string;
  user_id: string;
  kind: 'text' | 'image';
  text: string | null;
  bg_color: string | null;
  media_path: string | null;
  created_at: string;
  expires_at: string;
};
type StatusViewRow = { status_id: string; viewer_id: string };
type CallRow = {
  id: string;
  conversation_id: string | null;
  caller_id: string;
  callee_id: string;
  media: 'audio' | 'video';
  status: CallRecord['status'];
  started_at: string;
  answered_at: string | null;
  ended_at: string | null;
};

export async function ensureDeviceKeys(userId: string, email: string | null, displayName?: string): Promise<{ secretKey: string; publicKey: string }> {
  let secretKey = await loadSecretKey();
  let publicKey: string;
  if (!secretKey) {
    const pair = generateKeyPair();
    secretKey = pair.secretKey;
    publicKey = pair.publicKey;
    await saveSecretKey(secretKey);
  } else {
    publicKey = publicKeyFromSecret(secretKey);
  }

  const client = requireSupabase();
  const { data: existing, error } = await client.from('profiles').select('id, display_name').eq('id', userId).maybeSingle();
  if (error) throw error;
  if (!existing) {
    const { error: insertError } = await client.from('profiles').insert({
      id: userId,
      display_name: displayName?.trim() || 'G-Chat user',
      about: 'Hey there! I am using G-Chat.',
      public_key: publicKey,
      email,
      avatar_color: '#128C7E',
    });
    if (insertError) throw insertError;
  } else {
    const { error: updateError } = await client
      .from('profiles')
      .update({
        public_key: publicKey,
        email,
        display_name: existing.display_name || displayName || 'G-Chat user',
        last_seen: new Date().toISOString(),
      })
      .eq('id', userId);
    if (updateError) throw updateError;
  }
  return { secretKey, publicKey };
}

export async function fetchSnapshot(selfId: string, secretKey: string): Promise<DataState> {
  const client = requireSupabase();
  const { data: profileRows, error: profileError } = await client.from('profiles').select('*');
  if (profileError) throw profileError;
  const profiles = ((profileRows ?? []) as ProfileRow[]).map(mapProfile);

  const { data: membershipRows, error: membershipError } = await client
    .from('conversation_members')
    .select('conversation_id')
    .eq('user_id', selfId);
  if (membershipError) throw membershipError;
  const conversationIds = ((membershipRows ?? []) as { conversation_id: string }[]).map((row) => row.conversation_id);

  const conversations = conversationIds.length ? await loadConversations(conversationIds) : [];
  const messages = conversationIds.length ? await loadMessages(conversationIds) : [];
  const statuses = await loadStatuses();
  const calls = await loadCalls(selfId);
  const self = profiles.find((profile) => profile.id === selfId);

  return {
    selfId,
    secretKey,
    profiles,
    conversations,
    messages,
    statuses,
    calls,
    keyring: self?.publicKey ? { [selfId]: { publicKey: self.publicKey, secretKey } } : {},
  };
}

async function loadConversations(ids: string[]): Promise<Conversation[]> {
  const client = requireSupabase();
  const [{ data: conversationRows, error: conversationError }, { data: memberRows, error: memberError }] = await Promise.all([
    client.from('conversations').select('*').in('id', ids),
    client.from('conversation_members').select('*').in('conversation_id', ids),
  ]);
  if (conversationError) throw conversationError;
  if (memberError) throw memberError;
  const members = (memberRows ?? []) as MemberRow[];
  return ((conversationRows ?? []) as ConversationRow[]).map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    avatarColor: row.avatar_color ?? '#075E54',
    avatarUrl: row.avatar_url,
    createdBy: row.created_by,
    updatedAt: row.updated_at,
    members: members.filter((member) => member.conversation_id === row.id).map(mapMember),
  }));
}

async function loadMessages(conversationIds: string[]): Promise<Message[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('messages')
    .select('*')
    .in('conversation_id', conversationIds)
    .order('created_at', { ascending: true });
  if (error) throw error;
  const rows = (data ?? []) as MessageRow[];
  const ids = rows.map((row) => row.id);
  const receipts = ids.length ? await selectIn<ReceiptRow>('message_receipts', 'message_id', ids) : [];
  const reactions = ids.length ? await selectIn<ReactionRow>('message_reactions', 'message_id', ids) : [];
  return rows.map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    kind: row.kind,
    body: row.body,
    replyToId: row.reply_to,
    mediaUrl: row.media_path,
    mediaMime: row.media_mime,
    mediaName: row.media_name,
    mediaSize: row.media_size,
    durationMs: row.duration_ms,
    createdAt: row.created_at,
    reactions: reactions.filter((reaction) => reaction.message_id === row.id).map((reaction) => ({ emoji: reaction.emoji, userId: reaction.user_id })),
    receipts: receipts.filter((receipt) => receipt.message_id === row.id).map((receipt) => ({ userId: receipt.user_id, status: receipt.status })),
  }));
}

async function loadStatuses(): Promise<StatusItem[]> {
  const client = requireSupabase();
  const { data, error } = await client.from('statuses').select('*').gt('expires_at', new Date().toISOString());
  if (error) throw error;
  const rows = (data ?? []) as StatusRow[];
  const views = rows.length ? await selectIn<StatusViewRow>('status_views', 'status_id', rows.map((row) => row.id)) : [];
  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
    text: row.text,
    bgColor: row.bg_color ?? '#075E54',
    mediaUrl: row.media_path,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    viewerIds: views.filter((view) => view.status_id === row.id).map((view) => view.viewer_id),
  }));
}

async function loadCalls(selfId: string): Promise<CallRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('calls')
    .select('*')
    .or(`caller_id.eq.${selfId},callee_id.eq.${selfId}`)
    .order('started_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as CallRow[]).map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    peerId: row.caller_id === selfId ? row.callee_id : row.caller_id,
    media: row.media,
    direction: row.caller_id === selfId ? 'outgoing' : 'incoming',
    status: row.status,
    startedAt: row.started_at,
    answeredAt: row.answered_at,
    endedAt: row.ended_at,
  }));
}

async function selectIn<T>(table: string, column: string, ids: string[]): Promise<T[]> {
  const client = requireSupabase();
  const { data, error } = await client.from(table).select('*').in(column, ids);
  if (error) throw error;
  return (data ?? []) as T[];
}

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    displayName: row.display_name || 'G-Chat user',
    about: row.about || '',
    avatarUrl: row.avatar_url,
    avatarColor: row.avatar_color || '#128C7E',
    phone: row.phone,
    email: row.email,
    publicKey: row.public_key,
    lastSeen: row.last_seen,
  };
}

function mapMember(row: MemberRow): Member {
  return {
    userId: row.user_id,
    role: row.role,
    wrappedKey: row.wrapped_key,
    wrapNonce: row.wrap_nonce,
    wrappedBy: row.wrapped_by,
  };
}

export async function persistConversation(conversation: Conversation): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('conversations').insert({
    id: conversation.id,
    kind: conversation.kind,
    title: conversation.title,
    avatar_color: conversation.avatarColor,
    avatar_url: conversation.avatarUrl,
    created_by: conversation.createdBy,
    updated_at: conversation.updatedAt,
  });
  if (error) throw error;
  await persistMembers(conversation);
}

export async function persistMembers(conversation: Conversation): Promise<void> {
  const client = requireSupabase();
  const rows = conversation.members.map((member) => ({
    conversation_id: conversation.id,
    user_id: member.userId,
    role: member.role,
    wrapped_key: member.wrappedKey,
    wrap_nonce: member.wrapNonce,
    wrapped_by: member.wrappedBy,
  }));
  const { error } = await client.from('conversation_members').upsert(rows);
  if (error) throw error;
}

export async function deleteMember(conversationId: string, userId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('conversation_members').delete().eq('conversation_id', conversationId).eq('user_id', userId);
  if (error) throw error;
}

export async function persistMemberRole(conversationId: string, userId: string, role: 'admin' | 'member'): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('conversation_members').update({ role }).eq('conversation_id', conversationId).eq('user_id', userId);
  if (error) throw error;
}

export async function persistMessage(message: Message): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('messages').insert({
    id: message.id,
    conversation_id: message.conversationId,
    sender_id: message.senderId,
    kind: message.kind,
    body: message.body,
    reply_to: message.replyToId,
    media_path: message.mediaUrl,
    media_mime: message.mediaMime,
    media_name: message.mediaName,
    media_size: message.mediaSize,
    duration_ms: message.durationMs,
    created_at: message.createdAt,
  });
  if (error) throw error;
  await client.from('conversations').update({ updated_at: message.createdAt }).eq('id', message.conversationId);
  if (message.receipts.length > 0) {
    await persistReceipts(message);
  }
}

export async function persistReceipts(message: Message): Promise<void> {
  if (message.receipts.length === 0) return;
  const client = requireSupabase();
  const { error } = await client.from('message_receipts').upsert(
    message.receipts.map((receipt) => ({
      message_id: message.id,
      user_id: receipt.userId,
      status: receipt.status,
      updated_at: new Date().toISOString(),
    })),
  );
  if (error) throw error;
}

export async function persistReaction(messageId: string, userId: string, emoji: string, added: boolean): Promise<void> {
  const client = requireSupabase();
  if (added) {
    const { error } = await client.from('message_reactions').upsert({ message_id: messageId, user_id: userId, emoji });
    if (error) throw error;
    return;
  }
  const { error } = await client.from('message_reactions').delete().eq('message_id', messageId).eq('user_id', userId).eq('emoji', emoji);
  if (error) throw error;
}

export async function persistStatus(status: StatusItem): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('statuses').insert({
    id: status.id,
    user_id: status.userId,
    kind: status.kind,
    text: status.text,
    bg_color: status.bgColor,
    media_path: status.mediaUrl,
    created_at: status.createdAt,
    expires_at: status.expiresAt,
  });
  if (error) throw error;
}

export async function persistStatusView(statusId: string, viewerId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('status_views').upsert({ status_id: statusId, viewer_id: viewerId, viewed_at: new Date().toISOString() });
  if (error) throw error;
}

export async function persistCall(call: CallRecord, selfId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('calls').upsert({
    id: call.id,
    conversation_id: call.conversationId,
    caller_id: call.direction === 'outgoing' ? selfId : call.peerId,
    callee_id: call.direction === 'outgoing' ? call.peerId : selfId,
    media: call.media,
    status: call.status,
    started_at: call.startedAt,
    answered_at: call.answeredAt,
    ended_at: call.endedAt,
  });
  if (error) throw error;
}

export async function persistProfilePatch(userId: string, patch: Partial<Profile>): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('profiles')
    .update({
      display_name: patch.displayName,
      about: patch.about,
      avatar_url: patch.avatarUrl,
      avatar_color: patch.avatarColor,
      public_key: patch.publicKey,
    })
    .eq('id', userId);
  if (error) throw error;
}

export function subscribeSnapshot(selfId: string, onChange: () => void): () => void {
  const client = requireSupabase();
  const channel = client.channel(`gchat-db-${selfId}`);
  const tables = ['messages', 'message_receipts', 'message_reactions', 'statuses', 'status_views', 'calls', 'conversation_members', 'profiles', 'conversations'];
  for (const table of tables) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange());
  }
  channel.subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}

export function trackPresence(userId: string, onOnline: (ids: string[]) => void): () => void {
  const client = requireSupabase();
  const channel = client.channel('presence:gchat', { config: { presence: { key: userId } } });
  channel.on('presence', { event: 'sync' }, () => {
    onOnline(Object.keys(channel.presenceState()));
  });
  void channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') await channel.track({ online_at: new Date().toISOString() });
  });
  return () => {
    void client.removeChannel(channel);
  };
}

export type SignalChannel = {
  publish: (signal: SignalPayload) => Promise<void>;
  close: () => void;
};

export function joinSignalChannel(name: string, onSignal: (signal: SignalPayload) => void): Promise<SignalChannel> {
  const client = requireSupabase();
  const channel = client.channel(name, { config: { broadcast: { self: false } } });
  channel.on('broadcast', { event: 'signal' }, (message: { payload?: unknown }) => {
    const payload = message.payload;
    const decoded = decodeSignal(typeof payload === 'string' ? payload : JSON.stringify(payload ?? null));
    if (decoded) onSignal(decoded);
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Call signaling channel timed out')), 8000);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        clearTimeout(timer);
        resolve({
          async publish(signal: SignalPayload) {
            await channel.send({ type: 'broadcast', event: 'signal', payload: signal });
          },
          close() {
            void client.removeChannel(channel);
          },
        });
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        clearTimeout(timer);
        reject(new Error('Could not join the call signaling channel'));
      }
    });
  });
}

export function joinTypingChannel(conversationId: string, onTyping: (userId: string) => void): SignalChannel {
  const client = requireSupabase();
  const channel = client.channel(`typing:${conversationId}`, { config: { broadcast: { self: false } } });
  channel.on('broadcast', { event: 'typing' }, (message: { payload?: { userId?: string } }) => {
    if (message.payload?.userId) onTyping(message.payload.userId);
  });
  channel.subscribe();
  return {
    async publish(signal) {
      await channel.send({ type: 'broadcast', event: 'typing', payload: { userId: signal.callId } });
    },
    close() {
      void client.removeChannel(channel);
    },
  };
}

export async function sendTyping(conversationId: string, userId: string): Promise<void> {
  const client = requireSupabase();
  const channel = client.channel(`typing:${conversationId}`);
  await new Promise<void>((resolve) => {
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') resolve();
    });
  });
  await channel.send({ type: 'broadcast', event: 'typing', payload: { userId } });
  // Leave the short-lived channel; listeners keep their own subscription.
  setTimeout(() => {
    void client.removeChannel(channel);
  }, 300);
}
