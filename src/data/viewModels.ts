import { firstName } from '@/src/lib/format';

import { activeStatuses, conversationById, otherMemberId, profileById, readPayload } from './model';
import type { Conversation, DataState, Message, MessageStatus, Profile } from './types';

export type MessageView = {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  kind: Message['kind'];
  text: string;
  decryptFailed: boolean;
  reply: { id: string; senderName: string; text: string } | null;
  mediaUrl: string | null;
  mediaMime: string | null;
  mediaName: string | null;
  mediaSize: number | null;
  durationMs: number | null;
  fileKey: string | null;
  fileNonce: string | null;
  createdAt: string;
  reactions: { emoji: string; userIds: string[] }[];
  status: MessageStatus | null;
  fromMe: boolean;
};

export type ChatSummary = {
  id: string;
  title: string;
  preview: string;
  updatedAt: string;
  unread: number;
  avatarColor: string;
  avatarUrl: string | null;
  online: boolean;
  kind: Conversation['kind'];
  typing: boolean;
};

const RANK: Record<MessageStatus, number> = { sent: 0, delivered: 1, read: 2 };

export function aggregateStatus(message: Message, selfId: string): MessageStatus | null {
  if (message.senderId !== selfId || message.kind === 'system') return null;
  const others = message.receipts.filter((receipt) => receipt.userId !== selfId);
  if (others.length === 0) return 'sent';
  const min = others.reduce((lowest, receipt) => Math.min(lowest, RANK[receipt.status]), 2);
  if (min >= 2) return 'read';
  if (min === 1) return 'delivered';
  return 'sent';
}

export function toMessageView(message: Message, state: DataState): MessageView {
  const conversation = conversationById(state, message.conversationId);
  const payload = conversation ? readPayload(state, conversation, message) : null;
  const sender = profileById(state, message.senderId);
  const replyTarget = message.replyToId ? state.messages.find((item) => item.id === message.replyToId) : undefined;
  const replyPayload = replyTarget && conversation ? readPayload(state, conversation, replyTarget) : null;
  const grouped = new Map<string, string[]>();
  for (const reaction of message.reactions) {
    const users = grouped.get(reaction.emoji) ?? [];
    users.push(reaction.userId);
    grouped.set(reaction.emoji, users);
  }
  return {
    id: message.id,
    conversationId: message.conversationId,
    senderId: message.senderId,
    senderName: sender?.displayName ?? 'Someone',
    kind: message.kind,
    text: payload?.text ?? (message.kind === 'system' ? message.body : 'Waiting for encryption keys'),
    decryptFailed: message.kind !== 'system' && !payload,
    reply: replyTarget
      ? {
          id: replyTarget.id,
          senderName: profileById(state, replyTarget.senderId)?.displayName ?? 'Someone',
          text: replyPayload ? previewLabel(replyTarget.kind, replyPayload.text, replyTarget.mediaName) : 'Encrypted message',
        }
      : null,
    mediaUrl: message.mediaUrl,
    mediaMime: message.mediaMime,
    mediaName: message.mediaName,
    mediaSize: message.mediaSize,
    durationMs: message.durationMs,
    fileKey: payload?.fileKey ?? null,
    fileNonce: payload?.fileNonce ?? null,
    createdAt: message.createdAt,
    reactions: [...grouped.entries()].map(([emoji, userIds]) => ({ emoji, userIds })),
    status: aggregateStatus(message, state.selfId),
    fromMe: message.senderId === state.selfId,
  };
}

export function previewLabel(kind: Message['kind'], text: string, mediaName: string | null): string {
  if (kind === 'system') return text;
  if (kind === 'image') return text ? text : 'Photo';
  if (kind === 'audio') return 'Voice message';
  if (kind === 'file') return mediaName || 'Document';
  return text;
}

export function chatSummaries(
  state: DataState,
  onlineIds: string[],
  typing: Record<string, string[]>,
): ChatSummary[] {
  return state.conversations
    .filter((conversation) => conversation.members.some((member) => member.userId === state.selfId))
    .map((conversation) => summarize(state, conversation, onlineIds, typing[conversation.id] ?? []))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

function summarize(
  state: DataState,
  conversation: Conversation,
  onlineIds: string[],
  typingIds: string[],
): ChatSummary {
  const peerId = conversation.kind === 'direct' ? otherMemberId(conversation, state.selfId) : null;
  const peer = peerId ? profileById(state, peerId) : undefined;
  const title = conversation.kind === 'group' ? conversation.title || 'Group' : peer?.displayName || 'Chat';
  const last = [...state.messages]
    .reverse()
    .find((message) => message.conversationId === conversation.id);
  const view = last ? toMessageView(last, state) : null;
  const someoneTyping = typingIds.filter((id) => id !== state.selfId);
  let preview = view ? previewLabel(view.kind, view.text, view.mediaName) : 'No messages yet';
  if (view && conversation.kind === 'group' && view.kind !== 'system') {
    preview = `${view.fromMe ? 'You' : firstName(view.senderName)}: ${preview}`;
  }
  if (someoneTyping.length > 0) {
    const name = firstName(profileById(state, someoneTyping[0])?.displayName ?? 'Someone');
    preview = conversation.kind === 'group' ? `${name} is typing…` : 'typing…';
  }
  const unread = state.messages.filter((message) => {
    if (message.conversationId !== conversation.id || message.senderId === state.selfId || message.kind === 'system') {
      return false;
    }
    return !message.receipts.some((receipt) => receipt.userId === state.selfId && receipt.status === 'read');
  }).length;

  return {
    id: conversation.id,
    title,
    preview,
    updatedAt: conversation.updatedAt,
    unread,
    avatarColor: conversation.kind === 'group' ? conversation.avatarColor : peer?.avatarColor ?? conversation.avatarColor,
    avatarUrl: conversation.kind === 'group' ? conversation.avatarUrl : peer?.avatarUrl ?? null,
    online: Boolean(peerId && onlineIds.includes(peerId)),
    kind: conversation.kind,
    typing: someoneTyping.length > 0,
  };
}

export function conversationTitle(state: DataState, conversation: Conversation): string {
  if (conversation.kind === 'group') return conversation.title || 'Group';
  const peerId = otherMemberId(conversation, state.selfId);
  return (peerId && profileById(state, peerId)?.displayName) || 'Chat';
}

export function unviewedStatusCount(state: DataState, now = new Date()): number {
  const seenUsers = new Set<string>();
  for (const status of activeStatuses(state, now)) {
    if (status.userId === state.selfId || status.viewerIds.includes(state.selfId) || seenUsers.has(status.userId)) continue;
    seenUsers.add(status.userId);
  }
  return seenUsers.size;
}

export function peerProfile(state: DataState, conversation: Conversation): Profile | null {
  const peerId = otherMemberId(conversation, state.selfId);
  return peerId ? profileById(state, peerId) ?? null : null;
}
