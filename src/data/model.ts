import {
  CryptoError,
  generateGroupKey,
  openDirect,
  openGroup,
  sealDirect,
  sealGroup,
  unwrapGroupKey,
  wrapGroupKey,
  type PlainPayload,
} from '@/src/lib/crypto/e2ee';
import { createId } from '@/src/lib/id';

import type {
  CallRecord,
  Conversation,
  DataState,
  Member,
  Message,
  MessageStatus,
  OutgoingAttachment,
  Profile,
  StatusItem,
} from './types';

export function profileById(state: DataState, userId: string): Profile | undefined {
  return state.profiles.find((profile) => profile.id === userId);
}

export function conversationById(state: DataState, conversationId: string): Conversation | undefined {
  return state.conversations.find((conversation) => conversation.id === conversationId);
}

function publicKeyOf(state: DataState, userId: string): string {
  const key = state.keyring[userId]?.publicKey ?? profileById(state, userId)?.publicKey;
  if (!key) throw new CryptoError('Missing public key');
  return key;
}

function secretKeyOf(state: DataState, userId: string): string {
  const secret = state.keyring[userId]?.secretKey ?? (userId === state.selfId ? state.secretKey : null);
  if (!secret) throw new CryptoError('Missing secret key');
  return secret;
}

export function unlockGroupKey(state: DataState, conversation: Conversation, userId: string): string | null {
  const member = conversation.members.find((item) => item.userId === userId);
  if (!member?.wrappedKey || !member.wrapNonce || !member.wrappedBy) return null;
  try {
    return unwrapGroupKey(
      { ciphertext: member.wrappedKey, nonce: member.wrapNonce },
      secretKeyOf(state, userId),
      publicKeyOf(state, member.wrappedBy),
    );
  } catch {
    return null;
  }
}

export function otherMemberId(conversation: Conversation, selfId: string): string | null {
  return conversation.members.find((member) => member.userId !== selfId)?.userId ?? null;
}

function touch(state: DataState, conversationId: string, updatedAt: string): Conversation[] {
  return state.conversations.map((conversation) =>
    conversation.id === conversationId ? { ...conversation, updatedAt } : conversation,
  );
}

export function sealForConversation(
  state: DataState,
  conversation: Conversation,
  senderId: string,
  payload: PlainPayload,
): string {
  if (conversation.kind === 'direct') {
    const peerId = otherMemberId(conversation, senderId);
    if (!peerId) throw new CryptoError('Direct chat is missing a recipient');
    return sealDirect(payload, secretKeyOf(state, senderId), publicKeyOf(state, peerId));
  }
  const groupKey = unlockGroupKey(state, conversation, senderId);
  if (!groupKey) throw new CryptoError('Group key is not available');
  return sealGroup(payload, groupKey);
}

export function readPayload(state: DataState, conversation: Conversation, message: Message): PlainPayload | null {
  if (message.kind === 'system') return { text: message.body };
  try {
    if (conversation.kind === 'direct') {
      const peerId = message.senderId === state.selfId ? otherMemberId(conversation, state.selfId) : message.senderId;
      if (!peerId) return null;
      return openDirect(message.body, secretKeyOf(state, state.selfId), publicKeyOf(state, peerId));
    }
    const groupKey = unlockGroupKey(state, conversation, state.selfId);
    if (!groupKey) return null;
    return openGroup(message.body, groupKey);
  } catch {
    return null;
  }
}

function baseMessage(
  conversationId: string,
  senderId: string,
  kind: Message['kind'],
  body: string,
  replyToId: string | null,
  extra: Partial<Message>,
): Message {
  const createdAt = new Date().toISOString();
  return {
    id: createId(),
    conversationId,
    senderId,
    kind,
    body,
    replyToId,
    mediaUrl: null,
    mediaMime: null,
    mediaName: null,
    mediaSize: null,
    durationMs: null,
    createdAt,
    reactions: [],
    receipts: [],
    ...extra,
  };
}

export function sendText(
  state: DataState,
  conversationId: string,
  text: string,
  replyToId: string | null = null,
): { state: DataState; message: Message } {
  const conversation = conversationById(state, conversationId);
  if (!conversation) throw new Error('Conversation not found');
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Message is empty');
  const message = baseMessage(
    conversationId,
    state.selfId,
    'text',
    sealForConversation(state, conversation, state.selfId, { text: trimmed }),
    replyToId,
    { receipts: initialReceipts(conversation, state.selfId) },
  );
  return { message, state: commitMessage(state, message) };
}

export function sendAttachment(
  state: DataState,
  conversationId: string,
  attachment: OutgoingAttachment,
  replyToId: string | null = null,
): { state: DataState; message: Message } {
  const conversation = conversationById(state, conversationId);
  if (!conversation) throw new Error('Conversation not found');
  const payload: PlainPayload = {
    text: attachment.caption?.trim() ?? '',
    media: {
      mime: attachment.mime,
      name: attachment.name,
      size: attachment.size,
      durationMs: attachment.durationMs,
      encrypted: Boolean(attachment.fileKey),
    },
    fileKey: attachment.fileKey,
    fileNonce: attachment.fileNonce,
  };
  const message = baseMessage(
    conversationId,
    state.selfId,
    attachment.kind,
    sealForConversation(state, conversation, state.selfId, payload),
    replyToId,
    {
      mediaUrl: attachment.mediaUrl,
      mediaMime: attachment.mime,
      mediaName: attachment.name,
      mediaSize: attachment.size,
      durationMs: attachment.durationMs ?? null,
      receipts: initialReceipts(conversation, state.selfId),
    },
  );
  return { message, state: commitMessage(state, message) };
}

export function appendMessage(state: DataState, message: Message): DataState {
  return commitMessage(state, message);
}

export function receiveText(state: DataState, conversationId: string, senderId: string, text: string): DataState {
  const conversation = conversationById(state, conversationId);
  if (!conversation) return state;
  const createdAt = new Date().toISOString();
  const message: Message = {
    id: createId(),
    conversationId,
    senderId,
    kind: 'text',
    body: sealForConversation(state, conversation, senderId, { text }),
    replyToId: null,
    mediaUrl: null,
    mediaMime: null,
    mediaName: null,
    mediaSize: null,
    durationMs: null,
    createdAt,
    reactions: [],
    receipts: [{ userId: state.selfId, status: 'delivered' }],
  };
  return commitMessage(state, message);
}

export function markOutgoingProgress(state: DataState, messageId: string, status: MessageStatus): DataState {
  const message = state.messages.find((item) => item.id === messageId);
  if (!message) return state;
  return message.receipts.reduce((next, receipt) => setReceipt(next, messageId, receipt.userId, status), state);
}

function commitMessage(state: DataState, message: Message): DataState {
  return {
    ...state,
    messages: [...state.messages.filter((item) => item.id !== message.id), message],
    conversations: touch(state, message.conversationId, message.createdAt),
  };
}

function initialReceipts(conversation: Conversation, senderId: string): Message['receipts'] {
  return conversation.members
    .filter((member) => member.userId !== senderId)
    .map((member) => ({ userId: member.userId, status: 'sent' as const }));
}

export function setReceipt(state: DataState, messageId: string, userId: string, status: MessageStatus): DataState {
  return {
    ...state,
    messages: state.messages.map((message) => {
      if (message.id !== messageId) return message;
      const receipts = message.receipts.some((receipt) => receipt.userId === userId)
        ? message.receipts.map((receipt) => (receipt.userId === userId ? { ...receipt, status } : receipt))
        : [...message.receipts, { userId, status }];
      return { ...message, receipts };
    }),
  };
}

export function markConversationRead(state: DataState, conversationId: string): DataState {
  return {
    ...state,
    messages: state.messages.map((message) => {
      if (message.conversationId !== conversationId || message.senderId === state.selfId || message.kind === 'system') {
        return message;
      }
      const receipts = message.receipts.some((receipt) => receipt.userId === state.selfId)
        ? message.receipts.map((receipt) =>
            receipt.userId === state.selfId ? { ...receipt, status: 'read' as const } : receipt,
          )
        : [...message.receipts, { userId: state.selfId, status: 'read' as const }];
      return { ...message, receipts };
    }),
  };
}

export function toggleReaction(state: DataState, messageId: string, emoji: string): DataState {
  return {
    ...state,
    messages: state.messages.map((message) => {
      if (message.id !== messageId) return message;
      const exists = message.reactions.some((reaction) => reaction.userId === state.selfId && reaction.emoji === emoji);
      const reactions = exists
        ? message.reactions.filter((reaction) => !(reaction.userId === state.selfId && reaction.emoji === emoji))
        : [...message.reactions, { emoji, userId: state.selfId }];
      return { ...message, reactions };
    }),
  };
}

export function findDirect(state: DataState, userId: string): Conversation | undefined {
  return state.conversations.find(
    (conversation) =>
      conversation.kind === 'direct' &&
      conversation.members.some((member) => member.userId === state.selfId) &&
      conversation.members.some((member) => member.userId === userId),
  );
}

export function openDirectChat(state: DataState, userId: string): { state: DataState; conversationId: string } {
  const existing = findDirect(state, userId);
  if (existing) return { state, conversationId: existing.id };
  const peer = profileById(state, userId);
  const conversation: Conversation = {
    id: createId(),
    kind: 'direct',
    title: null,
    avatarColor: peer?.avatarColor ?? '#128C7E',
    avatarUrl: peer?.avatarUrl ?? null,
    createdBy: state.selfId,
    members: [
      emptyMember(state.selfId, 'member'),
      emptyMember(userId, 'member'),
    ],
    updatedAt: new Date().toISOString(),
  };
  return {
    conversationId: conversation.id,
    state: { ...state, conversations: [conversation, ...state.conversations] },
  };
}

export function createGroup(
  state: DataState,
  title: string,
  memberIds: string[],
): { state: DataState; conversationId: string } {
  const name = title.trim();
  if (!name) throw new Error('Group name is required');
  const ids = [state.selfId, ...memberIds.filter((id) => id !== state.selfId)];
  const unique = [...new Set(ids)];
  if (unique.length < 2) throw new Error('Pick at least one person');
  const groupKey = generateGroupKey();
  const members = unique.map((userId) => wrapMember(state, userId, userId === state.selfId ? 'admin' : 'member', groupKey));
  const createdAt = new Date().toISOString();
  const conversation: Conversation = {
    id: createId(),
    kind: 'group',
    title: name,
    avatarColor: '#075E54',
    avatarUrl: null,
    createdBy: state.selfId,
    members,
    updatedAt: createdAt,
  };
  const system: Message = {
    id: createId(),
    conversationId: conversation.id,
    senderId: state.selfId,
    kind: 'system',
    body: `You created “${name}”`,
    replyToId: null,
    mediaUrl: null,
    mediaMime: null,
    mediaName: null,
    mediaSize: null,
    durationMs: null,
    createdAt,
    reactions: [],
    receipts: [],
  };
  return {
    conversationId: conversation.id,
    state: {
      ...state,
      conversations: [conversation, ...state.conversations],
      messages: [...state.messages, system],
    },
  };
}

function wrapMember(state: DataState, userId: string, role: Member['role'], groupKey: string): Member {
  const profile = profileById(state, userId);
  if (!profile?.publicKey) return emptyMember(userId, role);
  const wrapped = wrapGroupKey(groupKey, secretKeyOf(state, state.selfId), profile.publicKey);
  return {
    userId,
    role,
    wrappedKey: wrapped.ciphertext,
    wrapNonce: wrapped.nonce,
    wrappedBy: state.selfId,
  };
}

function emptyMember(userId: string, role: Member['role']): Member {
  return { userId, role, wrappedKey: null, wrapNonce: null, wrappedBy: null };
}

export function addMembers(state: DataState, conversationId: string, userIds: string[]): DataState {
  const conversation = conversationById(state, conversationId);
  if (!conversation || conversation.kind !== 'group') throw new Error('Group not found');
  const groupKey = unlockGroupKey(state, conversation, state.selfId);
  if (!groupKey) throw new Error('You cannot share the group key');
  const existing = new Set(conversation.members.map((member) => member.userId));
  const additions = userIds.filter((id) => !existing.has(id)).map((id) => wrapMember(state, id, 'member', groupKey));
  if (additions.length === 0) return state;
  const names = additions
    .map((member) => profileById(state, member.userId)?.displayName ?? 'Someone')
    .join(', ');
  const createdAt = new Date().toISOString();
  const system: Message = {
    id: createId(),
    conversationId,
    senderId: state.selfId,
    kind: 'system',
    body: `You added ${names}`,
    replyToId: null,
    mediaUrl: null,
    mediaMime: null,
    mediaName: null,
    mediaSize: null,
    durationMs: null,
    createdAt,
    reactions: [],
    receipts: [],
  };
  return {
    ...state,
    conversations: state.conversations.map((item) =>
      item.id === conversationId ? { ...item, members: [...item.members, ...additions], updatedAt: createdAt } : item,
    ),
    messages: [...state.messages, system],
  };
}

export function removeMember(state: DataState, conversationId: string, userId: string): DataState {
  const conversation = conversationById(state, conversationId);
  if (!conversation) throw new Error('Conversation not found');
  const createdAt = new Date().toISOString();
  const name = userId === state.selfId ? 'You left' : `${profileById(state, userId)?.displayName ?? 'Someone'} was removed`;
  const system: Message = {
    id: createId(),
    conversationId,
    senderId: state.selfId,
    kind: 'system',
    body: name,
    replyToId: null,
    mediaUrl: null,
    mediaMime: null,
    mediaName: null,
    mediaSize: null,
    durationMs: null,
    createdAt,
    reactions: [],
    receipts: [],
  };
  return {
    ...state,
    conversations: state.conversations.map((item) =>
      item.id === conversationId
        ? { ...item, members: item.members.filter((member) => member.userId !== userId), updatedAt: createdAt }
        : item,
    ),
    messages: [...state.messages, system],
  };
}

export function setMemberRole(
  state: DataState,
  conversationId: string,
  userId: string,
  role: Member['role'],
): DataState {
  return {
    ...state,
    conversations: state.conversations.map((conversation) =>
      conversation.id === conversationId
        ? {
            ...conversation,
            members: conversation.members.map((member) => (member.userId === userId ? { ...member, role } : member)),
          }
        : conversation,
    ),
  };
}

export function postStatus(
  state: DataState,
  input: { kind: 'text' | 'image'; text: string; bgColor: string; mediaUrl: string | null },
): DataState {
  const createdAt = new Date();
  const status: StatusItem = {
    id: createId(),
    userId: state.selfId,
    kind: input.kind,
    text: input.text.trim() || null,
    bgColor: input.bgColor,
    mediaUrl: input.mediaUrl,
    createdAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    viewerIds: [],
  };
  return { ...state, statuses: [status, ...state.statuses] };
}

export function viewStatus(state: DataState, statusId: string): DataState {
  let changed = false;
  const statuses = state.statuses.map((status) => {
    if (status.id !== statusId || status.userId === state.selfId || status.viewerIds.includes(state.selfId)) {
      return status;
    }
    changed = true;
    return { ...status, viewerIds: [...status.viewerIds, state.selfId] };
  });
  return changed ? { ...state, statuses } : state;
}

export function logCall(state: DataState, call: CallRecord): DataState {
  if (state.calls.some((item) => item.id === call.id)) return state;
  return { ...state, calls: [call, ...state.calls] };
}

export function updateProfile(state: DataState, patch: Partial<Profile>): DataState {
  return {
    ...state,
    profiles: state.profiles.map((profile) => (profile.id === state.selfId ? { ...profile, ...patch, id: profile.id } : profile)),
  };
}

export function activeStatuses(state: DataState, now = new Date()): StatusItem[] {
  return state.statuses
    .filter((status) => new Date(status.expiresAt).getTime() > now.getTime())
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}
