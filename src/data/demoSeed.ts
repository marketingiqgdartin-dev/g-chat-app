import { generateGroupKey, generateKeyPair, sealDirect, sealGroup, wrapGroupKey } from '@/src/lib/crypto/e2ee';

import type { CallRecord, Conversation, DataState, Member, Message, Profile, StatusItem } from './types';

export const PEOPLE = {
  mira: '8f1c0a2e-6b4d-4c1a-9f3e-111111111111',
  alex: '8f1c0a2e-6b4d-4c1a-9f3e-222222222222',
  priya: '8f1c0a2e-6b4d-4c1a-9f3e-333333333333',
  jordan: '8f1c0a2e-6b4d-4c1a-9f3e-444444444444',
  sam: '8f1c0a2e-6b4d-4c1a-9f3e-555555555555',
  leila: '8f1c0a2e-6b4d-4c1a-9f3e-666666666666',
} as const;

export const CHATS = {
  alex: 'a11ce000-0000-4000-8000-000000000001',
  priya: 'a11ce000-0000-4000-8000-000000000002',
  jordan: 'a11ce000-0000-4000-8000-000000000003',
  sam: 'a11ce000-0000-4000-8000-000000000004',
  leila: 'a11ce000-0000-4000-8000-000000000005',
  hikers: 'a11ce000-0000-4000-8000-000000000006',
  design: 'a11ce000-0000-4000-8000-000000000007',
} as const;

export const SEEDED_ALEX_LATEST = "Also — Priya is bringing the good coffee. Don't tell Jordan.";

const REPLIES: Record<string, string[]> = {
  [PEOPLE.alex]: [
    'I just checked the north lot. We should leave before it fills.',
    'Bring the green bottle. The last stream was dry.',
  ],
  [PEOPLE.priya]: [
    'Noted. I’ll move that into the next pass.',
    'The lock sits better next to the name. Shipping it.',
  ],
  [PEOPLE.jordan]: ['I can reproduce the mute drop. Sending a short recording after this.'],
  [PEOPLE.sam]: ['Four still works. I’ll keep it to ten minutes.'],
  [PEOPLE.leila]: ['Ha. I’ll send the short version, then stop talking.'],
};

export function demoReply(peerId: string, sentCount: number): string | null {
  const lines = REPLIES[peerId];
  if (!lines?.length) return null;
  return lines[sentCount % lines.length];
}

let seedCursor = 1;
function seedId(prefix: number): string {
  const value = `${prefix.toString(16)}${seedCursor.toString(16).padStart(10, '0')}`.padStart(12, '0').slice(-12);
  seedCursor += 1;
  return `b0000000-0000-4000-8000-${value}`;
}

function at(now: Date, minutesAgo: number): string {
  return new Date(now.getTime() - minutesAgo * 60 * 1000).toISOString();
}

export function createDemoDatabase(now = new Date()): DataState {
  seedCursor = 1;
  const ids = Object.values(PEOPLE);
  const keyring = Object.fromEntries(ids.map((id) => [id, generateKeyPair()]));
  const profiles: Profile[] = [
    person(PEOPLE.mira, 'Mira Chen', 'Building quiet software.', '#128C7E', 'mira@gchat.dev', null, keyring[PEOPLE.mira].publicKey),
    person(PEOPLE.alex, 'Alex Rivera', 'On the trail most weekends.', '#1F6F5B', 'alex@gchat.dev', at(now, 1), keyring[PEOPLE.alex].publicKey),
    person(PEOPLE.priya, 'Priya Nair', 'Product design, coffee, late trains.', '#0E6B8A', 'priya@gchat.dev', at(now, 4), keyring[PEOPLE.priya].publicKey),
    person(PEOPLE.jordan, 'Jordan Blake', 'Shipping the Friday build.', '#8A5A2B', 'jordan@gchat.dev', at(now, 35), keyring[PEOPLE.jordan].publicKey),
    person(PEOPLE.sam, 'Sam Okonkwo', 'Calls only if it’s worth it.', '#7A3E3E', 'sam@gchat.dev', at(now, 60 * 26), keyring[PEOPLE.sam].publicKey),
    person(PEOPLE.leila, 'Leila Haddad', 'Voice notes over essays.', '#4C3D8A', 'leila@gchat.dev', at(now, 180), keyring[PEOPLE.leila].publicKey),
  ];

  const direct = (id: string, peerId: string, updatedAt: string): Conversation => ({
    id,
    kind: 'direct',
    title: null,
    avatarColor: profiles.find((profile) => profile.id === peerId)?.avatarColor ?? '#128C7E',
    avatarUrl: null,
    createdBy: PEOPLE.mira,
    members: [member(PEOPLE.mira), member(peerId)],
    updatedAt,
  });

  const hikersKey = generateGroupKey();
  const designKey = generateGroupKey();
  const hikerIds = [PEOPLE.mira, PEOPLE.alex, PEOPLE.priya, PEOPLE.jordan];
  const designIds = [PEOPLE.mira, PEOPLE.priya, PEOPLE.sam, PEOPLE.leila];

  const conversations: Conversation[] = [
    direct(CHATS.alex, PEOPLE.alex, at(now, 8)),
    direct(CHATS.jordan, PEOPLE.jordan, at(now, 50)),
    {
      id: CHATS.hikers,
      kind: 'group',
      title: 'Weekend Hikers',
      avatarColor: '#075E54',
      avatarUrl: null,
      createdBy: PEOPLE.mira,
      members: hikerIds.map((id, index) => wrapped(id, index === 0 ? 'admin' : 'member', hikersKey, keyring)),
      updatedAt: at(now, 18),
    },
    direct(CHATS.priya, PEOPLE.priya, at(now, 140)),
    {
      id: CHATS.design,
      kind: 'group',
      title: 'Design Review',
      avatarColor: '#0E6B8A',
      avatarUrl: null,
      createdBy: PEOPLE.priya,
      members: designIds.map((id) => wrapped(id, id === PEOPLE.priya || id === PEOPLE.mira ? 'admin' : 'member', designKey, keyring)),
      updatedAt: at(now, 240),
    },
    direct(CHATS.leila, PEOPLE.leila, at(now, 300)),
    direct(CHATS.sam, PEOPLE.sam, at(now, 60 * 20)),
  ];

  const messages: Message[] = [
    dm(CHATS.alex, PEOPLE.alex, PEOPLE.mira, 'The sunrise loop from the north lot is clear. I checked it this morning.', at(now, 60 * 20), keyring, 'read'),
    dm(CHATS.alex, PEOPLE.mira, PEOPLE.alex, 'I’ll bring the stove. How cold was it at the ridge?', at(now, 60 * 19), keyring, 'read'),
    dm(CHATS.alex, PEOPLE.alex, PEOPLE.mira, 'Gloves weather. The wind picks up after the second switchback.', at(now, 60 * 18), keyring, 'read'),
    dm(CHATS.alex, PEOPLE.alex, PEOPLE.mira, 'Leaving the city at 6. I’ll save you a seat in the car.', at(now, 25), keyring, 'delivered'),
    dm(CHATS.alex, PEOPLE.alex, PEOPLE.mira, SEEDED_ALEX_LATEST, at(now, 8), keyring, 'delivered'),

    dm(CHATS.priya, PEOPLE.priya, PEOPLE.mira, 'I pulled the composer into its own pass. The lock should sit with the name, not the call buttons.', at(now, 400), keyring, 'read'),
    dm(CHATS.priya, PEOPLE.mira, PEOPLE.priya, 'Agreed. I’ll keep the ticks blue only after they’ve actually been read.', at(now, 360), keyring, 'read'),
    dm(CHATS.priya, PEOPLE.priya, PEOPLE.mira, 'The spacing feels calm now. Ship the type tweak whenever you’re ready.', at(now, 200), keyring, 'read'),
    dm(CHATS.priya, PEOPLE.mira, PEOPLE.priya, 'Tonight. I’ll send a screenshot before I call it done.', at(now, 140), keyring, 'read'),

    dm(CHATS.jordan, PEOPLE.jordan, PEOPLE.mira, 'RC2 is on TestFlight. The call screen still drops the mute state.', at(now, 90), keyring, 'read'),
    dm(CHATS.jordan, PEOPLE.mira, PEOPLE.jordan, 'I can look after lunch. Is it only on the video path?', at(now, 70), keyring, 'read'),
    dm(CHATS.jordan, PEOPLE.jordan, PEOPLE.mira, 'Voice too. I’ll send a screen recording if I can catch it again.', at(now, 50), keyring, 'read'),

    dm(CHATS.sam, PEOPLE.sam, PEOPLE.mira, 'Can you talk at 4? It’s the vendor contract, not a social call.', at(now, 60 * 22), keyring, 'read'),
    dm(CHATS.sam, PEOPLE.mira, PEOPLE.sam, '4 works. I’ll be at my desk.', at(now, 60 * 20), keyring, 'read'),

    voice(CHATS.leila, PEOPLE.leila, at(now, 340), keyring, 18000),
    dm(CHATS.leila, PEOPLE.leila, PEOPLE.mira, 'That voice note is the short version. The long version is just me walking.', at(now, 300), keyring, 'read'),

    system(CHATS.hikers, PEOPLE.mira, 'You created “Weekend Hikers”', at(now, 60 * 30)),
    group(CHATS.hikers, PEOPLE.priya, 'Saturday still works if we start before the lot fills.', at(now, 80), hikersKey, [PEOPLE.mira], 'read'),
    group(CHATS.hikers, PEOPLE.jordan, 'I can drive. Two empty seats.', at(now, 60), hikersKey, [PEOPLE.mira], 'read'),
    group(CHATS.hikers, PEOPLE.alex, 'Trailhead is the north lot, not the visitor center.', at(now, 40), hikersKey, [PEOPLE.mira], 'read'),
    group(CHATS.hikers, PEOPLE.mira, 'I’ll take a seat. Bringing the stove and an extra layer.', at(now, 30), hikersKey, [PEOPLE.alex, PEOPLE.priya, PEOPLE.jordan], 'read'),
    group(CHATS.hikers, PEOPLE.jordan, 'See you at the trailhead. I’ll be the one with the dented blue thermos.', at(now, 18), hikersKey, [PEOPLE.mira], 'delivered'),

    system(CHATS.design, PEOPLE.priya, 'Priya created “Design Review”', at(now, 60 * 48)),
    group(CHATS.design, PEOPLE.priya, 'The lock icon should sit with the name. Call buttons can stay on the right.', at(now, 500), designKey, [PEOPLE.mira], 'read'),
    group(CHATS.design, PEOPLE.sam, 'Legal is fine with the safety number screen, as long as we don’t call it a guarantee.', at(now, 420), designKey, [PEOPLE.mira], 'read'),
    group(CHATS.design, PEOPLE.leila, 'Can the voice-note waveform stay calm? The last one bounced like a screensaver.', at(now, 300), designKey, [PEOPLE.mira], 'read'),
    group(CHATS.design, PEOPLE.mira, 'Locked in. Waveform is a steady barcode. Ticks stay blue only when the message is read.', at(now, 240), designKey, [PEOPLE.priya, PEOPLE.sam, PEOPLE.leila], 'read'),
  ];

  const statuses: StatusItem[] = [
    status(PEOPLE.alex, 'text', 'Ridge line, 6:12am. Worth the cold.', '#1F6F5B', at(now, 40), [PEOPLE.mira]),
    status(PEOPLE.priya, 'text', 'The prototype finally feels calm.', '#0E6B8A', at(now, 90), []),
    status(PEOPLE.jordan, 'text', 'Release candidate is up. The mute bug is the last one I care about.', '#8A5A2B', at(now, 150), [PEOPLE.mira]),
    status(PEOPLE.leila, 'text', 'New rule: if it takes more than a voice note, it can wait.', '#4C3D8A', at(now, 200), []),
  ];

  const calls: CallRecord[] = [
    {
      id: seedId(2),
      conversationId: CHATS.alex,
      peerId: PEOPLE.alex,
      media: 'video',
      direction: 'incoming',
      status: 'missed',
      startedAt: at(now, 22),
      answeredAt: null,
      endedAt: at(now, 21),
    },
    {
      id: seedId(2),
      conversationId: CHATS.priya,
      peerId: PEOPLE.priya,
      media: 'audio',
      direction: 'outgoing',
      status: 'ended',
      startedAt: at(now, 60 * 26),
      answeredAt: at(now, 60 * 26 - 0.2),
      endedAt: at(now, 60 * 26 - 14),
    },
    {
      id: seedId(2),
      conversationId: CHATS.sam,
      peerId: PEOPLE.sam,
      media: 'audio',
      direction: 'incoming',
      status: 'declined',
      startedAt: at(now, 60 * 50),
      answeredAt: null,
      endedAt: at(now, 60 * 50 - 0.1),
    },
    {
      id: seedId(2),
      conversationId: CHATS.jordan,
      peerId: PEOPLE.jordan,
      media: 'video',
      direction: 'outgoing',
      status: 'ended',
      startedAt: at(now, 60 * 6),
      answeredAt: at(now, 60 * 6 - 0.3),
      endedAt: at(now, 60 * 6 - 6),
    },
  ];

  return {
    selfId: PEOPLE.mira,
    secretKey: keyring[PEOPLE.mira].secretKey,
    profiles,
    conversations,
    messages,
    statuses,
    calls,
    keyring,
  };
}

function person(
  id: string,
  displayName: string,
  about: string,
  avatarColor: string,
  email: string,
  lastSeen: string | null,
  publicKey: string,
): Profile {
  return {
    id,
    displayName,
    about,
    avatarUrl: null,
    avatarColor,
    phone: null,
    email,
    publicKey,
    lastSeen,
  };
}

function member(userId: string, role: Member['role'] = 'member'): Member {
  return { userId, role, wrappedKey: null, wrapNonce: null, wrappedBy: null };
}

function wrapped(
  userId: string,
  role: Member['role'],
  groupKey: string,
  keyring: DataState['keyring'],
): Member {
  const wrappedKey = wrapGroupKey(groupKey, keyring[PEOPLE.mira].secretKey, keyring[userId].publicKey);
  return {
    userId,
    role,
    wrappedKey: wrappedKey.ciphertext,
    wrapNonce: wrappedKey.nonce,
    wrappedBy: PEOPLE.mira,
  };
}

function dm(
  conversationId: string,
  senderId: string,
  recipientId: string,
  text: string,
  createdAt: string,
  keyring: DataState['keyring'],
  receipt: 'delivered' | 'read',
): Message {
  return {
    id: seedId(1),
    conversationId,
    senderId,
    kind: 'text',
    body: sealDirect({ text }, keyring[senderId].secretKey, keyring[recipientId].publicKey),
    replyToId: null,
    mediaUrl: null,
    mediaMime: null,
    mediaName: null,
    mediaSize: null,
    durationMs: null,
    createdAt,
    reactions: senderId === PEOPLE.alex && text.startsWith('Gloves') ? [{ emoji: '🔥', userId: PEOPLE.mira }] : [],
    receipts:
      senderId === PEOPLE.mira
        ? [{ userId: recipientId, status: receipt }]
        : [{ userId: PEOPLE.mira, status: receipt }],
  };
}

function group(
  conversationId: string,
  senderId: string,
  text: string,
  createdAt: string,
  groupKey: string,
  others: string[],
  receipt: 'delivered' | 'read',
): Message {
  return {
    id: seedId(1),
    conversationId,
    senderId,
    kind: 'text',
    body: sealGroup({ text }, groupKey),
    replyToId: null,
    mediaUrl: null,
    mediaMime: null,
    mediaName: null,
    mediaSize: null,
    durationMs: null,
    createdAt,
    reactions: [],
    receipts: others.map((userId) => ({ userId, status: receipt })),
  };
}

function system(conversationId: string, senderId: string, text: string, createdAt: string): Message {
  return {
    id: seedId(1),
    conversationId,
    senderId,
    kind: 'system',
    body: text,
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
}

function voice(
  conversationId: string,
  senderId: string,
  createdAt: string,
  keyring: DataState['keyring'],
  durationMs: number,
): Message {
  return {
    id: seedId(1),
    conversationId,
    senderId,
    kind: 'audio',
    body: sealDirect(
      { text: '', media: { mime: 'audio/m4a', name: 'Voice note', size: 48000, durationMs } },
      keyring[senderId].secretKey,
      keyring[PEOPLE.mira].publicKey,
    ),
    replyToId: null,
    mediaUrl: null,
    mediaMime: 'audio/m4a',
    mediaName: 'Voice note',
    mediaSize: 48000,
    durationMs,
    createdAt,
    reactions: [],
    receipts: [{ userId: PEOPLE.mira, status: 'read' }],
  };
}

function status(
  userId: string,
  kind: 'text' | 'image',
  text: string,
  bgColor: string,
  createdAt: string,
  viewerIds: string[],
): StatusItem {
  return {
    id: seedId(3),
    userId,
    kind,
    text,
    bgColor,
    mediaUrl: null,
    createdAt,
    expiresAt: new Date(new Date(createdAt).getTime() + 24 * 60 * 60 * 1000).toISOString(),
    viewerIds,
  };
}
