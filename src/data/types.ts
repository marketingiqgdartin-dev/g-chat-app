export type MessageStatus = 'sent' | 'delivered' | 'read';

export type Profile = {
  id: string;
  displayName: string;
  about: string;
  avatarUrl: string | null;
  avatarColor: string;
  phone: string | null;
  email: string | null;
  publicKey: string | null;
  lastSeen: string | null;
};

export type MemberRole = 'admin' | 'member';

export type Member = {
  userId: string;
  role: MemberRole;
  wrappedKey: string | null;
  wrapNonce: string | null;
  wrappedBy: string | null;
};

export type Conversation = {
  id: string;
  kind: 'direct' | 'group';
  title: string | null;
  avatarColor: string;
  avatarUrl: string | null;
  createdBy: string;
  members: Member[];
  updatedAt: string;
};

export type MessageKind = 'text' | 'image' | 'audio' | 'file' | 'system';

export type Reaction = {
  emoji: string;
  userId: string;
};

export type Receipt = {
  userId: string;
  status: MessageStatus;
};

export type Message = {
  id: string;
  conversationId: string;
  senderId: string;
  kind: MessageKind;
  body: string;
  replyToId: string | null;
  mediaUrl: string | null;
  mediaMime: string | null;
  mediaName: string | null;
  mediaSize: number | null;
  durationMs: number | null;
  createdAt: string;
  reactions: Reaction[];
  receipts: Receipt[];
};

export type StatusItem = {
  id: string;
  userId: string;
  kind: 'text' | 'image';
  text: string | null;
  bgColor: string;
  mediaUrl: string | null;
  createdAt: string;
  expiresAt: string;
  viewerIds: string[];
};

export type CallRecord = {
  id: string;
  conversationId: string | null;
  peerId: string;
  media: 'audio' | 'video';
  direction: 'incoming' | 'outgoing';
  status: 'ringing' | 'active' | 'ended' | 'missed' | 'declined';
  startedAt: string;
  answeredAt: string | null;
  endedAt: string | null;
};

export type KeyRing = Record<string, { publicKey: string; secretKey: string }>;

export type DataState = {
  selfId: string;
  secretKey: string;
  profiles: Profile[];
  conversations: Conversation[];
  messages: Message[];
  statuses: StatusItem[];
  calls: CallRecord[];
  keyring: KeyRing;
};

export type OutgoingAttachment = {
  kind: 'image' | 'audio' | 'file';
  mediaUrl: string | null;
  mime: string;
  name: string;
  size: number;
  durationMs?: number;
  caption?: string;
  fileKey?: string;
  fileNonce?: string;
};
