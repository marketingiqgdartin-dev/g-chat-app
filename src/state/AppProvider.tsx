import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { CHATS, PEOPLE, createDemoDatabase, demoReply } from '@/src/data/demoSeed';
import {
  deleteMember,
  ensureDeviceKeys,
  fetchSnapshot,
  joinSignalChannel,
  joinTypingChannel,
  persistCall,
  persistConversation,
  persistMemberRole,
  persistMembers,
  persistMessage,
  persistProfilePatch,
  persistReaction,
  persistReceipts,
  persistStatus,
  persistStatusView,
  sendTyping,
  subscribeSnapshot,
  trackPresence,
} from '@/src/data/liveApi';
import {
  addMembers,
  createGroup,
  logCall,
  markConversationRead,
  markOutgoingProgress,
  openDirectChat,
  otherMemberId,
  postStatus,
  profileById,
  receiveText,
  removeMember,
  sendAttachment,
  sendText,
  setMemberRole,
  toggleReaction,
  updateProfile as patchProfile,
  viewStatus,
} from '@/src/data/model';
import type { CallRecord, Conversation, DataState, OutgoingAttachment, Profile } from '@/src/data/types';
import { chatSummaries, conversationTitle, peerProfile, toMessageView, unviewedStatusCount, type ChatSummary, type MessageView } from '@/src/data/viewModels';
import { readUriBytes, uploadAvatar, uploadEncryptedAttachment, uploadStatusImage } from '@/src/lib/media';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';

import { useCallController } from './useCallController';

const DEMO_KEY = 'gchat.demo.db.v1';
const MODE_KEY = 'gchat.mode';
const SKIP_KEY = 'gchat.skipAutoDemo';

type Mode = 'demo' | 'live';

type AppContextValue = {
  ready: boolean;
  mode: Mode;
  configured: boolean;
  user: Profile | null;
  profiles: Profile[];
  chats: ChatSummary[];
  statuses: DataState['statuses'];
  calls: CallRecord[];
  onlineIds: string[];
  error: string | null;
  banner: string | null;
  needsOnboarding: boolean;
  unviewedStatuses: number;
  call: ReturnType<typeof useCallController>['call'];
  callRuntime: ReturnType<typeof useCallController>['runtime'];
  localStreamUrl: string | null;
  remoteStreamUrl: string | null;
  clearError: () => void;
  enterDemo: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: { email: string; password: string; displayName: string }) => Promise<'session' | 'confirm'>;
  requestOtp: (phone: string) => Promise<void>;
  verifyOtp: (phone: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  completeOnboarding: (input: { displayName: string; about: string; avatarUrl: string | null; avatarColor?: string }) => Promise<void>;
  resetDemo: () => Promise<void>;
  messagesFor: (conversationId: string) => MessageView[];
  conversation: (id: string) => Conversation | null;
  profile: (id: string) => Profile | null;
  titleFor: (conversationId: string) => string;
  peerFor: (conversationId: string) => Profile | null;
  typingIds: (conversationId: string) => string[];
  sendText: (conversationId: string, text: string, replyToId?: string | null) => Promise<void>;
  sendMedia: (conversationId: string, attachment: OutgoingAttachment, replyToId?: string | null) => Promise<void>;
  toggleReaction: (messageId: string, emoji: string) => Promise<void>;
  markRead: (conversationId: string) => Promise<void>;
  notifyTyping: (conversationId: string) => void;
  bindTyping: (conversationId: string) => () => void;
  openDirect: (userId: string) => Promise<string>;
  createGroup: (title: string, memberIds: string[]) => Promise<string>;
  addMembers: (conversationId: string, userIds: string[]) => Promise<void>;
  removeMember: (conversationId: string, userId: string) => Promise<void>;
  setRole: (conversationId: string, userId: string, role: 'admin' | 'member') => Promise<void>;
  postStatus: (input: { kind: 'text' | 'image'; text: string; bgColor: string; mediaUrl: string | null }) => Promise<void>;
  viewStatus: (statusId: string) => void;
  startCall: (peerId: string, media: 'audio' | 'video', conversationId: string | null) => string;
  previewIncoming: (peerId: string, media: 'audio' | 'video') => string;
  acceptCall: () => void;
  declineCall: () => void;
  hangup: () => void;
  toggleMute: () => void;
  toggleSpeaker: () => void;
  toggleVideo: () => void;
  flipCamera: () => void;
  dismissCall: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>(configured ? 'live' : 'demo');
  const [data, setData] = useState<DataState | null>(null);
  const [onlineIds, setOnlineIds] = useState<string[]>([]);
  const [typing, setTyping] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [onboarded, setOnboarded] = useState(true);
  const dataRef = useRef<DataState | null>(null);
  const modeRef = useRef<Mode>(mode);
  const replyCounts = useRef<Record<string, number>>({});
  useEffect(() => {
    dataRef.current = data;
    modeRef.current = mode;
  }, [data, mode]);

  const apply = useCallback((next: DataState | null) => {
    dataRef.current = next;
    setData(next);
    if (next && modeRef.current === 'demo') {
      void AsyncStorage.setItem(DEMO_KEY, JSON.stringify(next));
    }
  }, []);

  const fail = (caught: unknown) => {
    setError(caught instanceof Error ? caught.message : 'Something went wrong');
  };

  const enterDemo = useCallback(async () => {
    const raw = await AsyncStorage.getItem(DEMO_KEY);
    let next = createDemoDatabase();
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as DataState;
        if (parsed?.selfId && parsed.secretKey && Array.isArray(parsed.messages) && Array.isArray(parsed.conversations)) {
          next = parsed;
        }
      } catch {
        next = createDemoDatabase();
      }
    }
    modeRef.current = 'demo';
    setMode('demo');
    setOnboarded(true);
    setOnlineIds([PEOPLE.mira, PEOPLE.alex, PEOPLE.priya]);
    apply(next);
    await AsyncStorage.setItem(MODE_KEY, 'demo');
    await AsyncStorage.removeItem(SKIP_KEY);
    setReady(true);
  }, [apply]);

  const hydrateLive = useCallback(
    async (userId: string, email: string | null, displayName?: string) => {
      const keys = await ensureDeviceKeys(userId, email, displayName);
      const snapshot = await fetchSnapshot(userId, keys.secretKey);
      const done = await AsyncStorage.getItem(`gchat.onboarded.${userId}`);
      modeRef.current = 'live';
      setMode('live');
      setOnboarded(done === '1');
      apply(snapshot);
      await AsyncStorage.setItem(MODE_KEY, 'live');
      await AsyncStorage.removeItem(SKIP_KEY);
      setReady(true);
    },
    [apply],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [storedMode, skip] = await Promise.all([AsyncStorage.getItem(MODE_KEY), AsyncStorage.getItem(SKIP_KEY)]);
        if (cancelled) return;
        if (configured && storedMode !== 'demo' && supabase) {
          const { data: sessionData } = await supabase.auth.getSession();
          const session = sessionData.session;
          if (session && !cancelled) {
            await hydrateLive(session.user.id, session.user.email ?? null, session.user.user_metadata?.display_name as string | undefined);
            return;
          }
        }
        if (storedMode === 'demo' || (!configured && skip !== '1')) {
          await enterDemo();
          return;
        }
        if (!cancelled) setReady(true);
      } catch (caught) {
        if (!cancelled) {
          fail(caught);
          await enterDemo();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [configured, enterDemo, hydrateLive]);

  const recordCall = useCallback(
    (call: CallRecord) => {
      const current = dataRef.current;
      if (!current) return;
      const next = logCall(current, call);
      apply(next);
      if (modeRef.current === 'live') {
        void persistCall(call, current.selfId).catch(fail);
      }
    },
    [apply],
  );

  const calls = useCallController({
    liveSignaling: mode === 'live' && configured,
    selfId: data?.selfId ?? null,
    onEnded: recordCall,
  });
  const incomingRef = useRef(calls.handleIncomingSignal);
  useEffect(() => {
    incomingRef.current = calls.handleIncomingSignal;
  }, [calls.handleIncomingSignal]);

  useEffect(() => {
    if (mode !== 'live' || !data?.selfId || !configured) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let inboxClose: () => void = () => undefined;
    const unsubscribe = subscribeSnapshot(data.selfId, () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const secret = dataRef.current?.secretKey;
        const selfId = dataRef.current?.selfId;
        if (!secret || !selfId || modeRef.current !== 'live') return;
        void fetchSnapshot(selfId, secret).then(apply).catch(fail);
      }, 350);
    });
    const stopPresence = trackPresence(data.selfId, setOnlineIds);
    void joinSignalChannel(`inbox:${data.selfId}`, (signal) => incomingRef.current(signal))
      .then((channel) => {
        inboxClose = channel.close;
      })
      .catch(() => undefined);
    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
      stopPresence();
      inboxClose();
    };
  }, [apply, configured, data?.selfId, mode]);

  const user = data ? profileById(data, data.selfId) ?? null : null;

  const value = useMemo<AppContextValue>(() => {
    const summaries = data ? chatSummaries(data, onlineIds, typing) : [];
    return {
      ready,
      mode,
      configured,
      user,
      profiles: data?.profiles ?? [],
      chats: summaries,
      statuses: data?.statuses ?? [],
      calls: data?.calls ?? [],
      onlineIds,
      error,
      banner,
      needsOnboarding: mode === 'live' && Boolean(user) && !onboarded,
      unviewedStatuses: data ? unviewedStatusCount(data) : 0,
      call: calls.call,
      callRuntime: calls.runtime,
      localStreamUrl: calls.localStreamUrl,
      remoteStreamUrl: calls.remoteStreamUrl,
      clearError: () => {
        setError(null);
        setBanner(null);
      },
      enterDemo,
      async signIn(email, password) {
        if (!supabase) throw new Error('Connect a Supabase project, or open the demo inbox.');
        const { data: signed, error: signError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signError) throw signError;
        if (!signed.session) throw new Error('Check your email to confirm this account, then sign in.');
        await hydrateLive(signed.session.user.id, signed.session.user.email ?? null);
        const done = await AsyncStorage.getItem(`gchat.onboarded.${signed.session.user.id}`);
        if (done === '1') setOnboarded(true);
      },
      async signUp({ email, password, displayName }) {
        if (!supabase) throw new Error('Connect a Supabase project, or open the demo inbox.');
        const { data: created, error: signError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (signError) throw signError;
        if (!created.session) {
          setBanner('Check your email to confirm the account, then come back and sign in.');
          return 'confirm';
        }
        await hydrateLive(created.session.user.id, created.session.user.email ?? null, displayName.trim());
        if (displayName.trim()) {
          await AsyncStorage.setItem(`gchat.onboarded.${created.session.user.id}`, '1');
          setOnboarded(true);
        }
        return 'session';
      },
      async requestOtp(phone) {
        if (!supabase) return;
        const { error: otpError } = await supabase.auth.signInWithOtp({ phone: phone.trim() });
        if (otpError) throw otpError;
      },
      async verifyOtp(phone, code) {
        if (!supabase) {
          if (!/^\d{6}$/.test(code.trim())) throw new Error('Enter the 6-digit code. Demo mode accepts any 6 digits.');
          await enterDemo();
          return;
        }
        const { data: verified, error: otpError } = await supabase.auth.verifyOtp({ phone: phone.trim(), token: code.trim(), type: 'sms' });
        if (otpError) throw otpError;
        if (!verified.session) throw new Error('That code did not start a session.');
        await hydrateLive(verified.session.user.id, verified.session.user.email ?? null);
        setOnboarded(false);
      },
      async signOut() {
        if (modeRef.current === 'live' && supabase) await supabase.auth.signOut();
        await AsyncStorage.setItem(SKIP_KEY, '1');
        await AsyncStorage.removeItem(MODE_KEY);
        modeRef.current = configured ? 'live' : 'demo';
        setMode(configured ? 'live' : 'demo');
        apply(null);
        setOnlineIds([]);
        calls.dismissCall();
      },
      async updateProfile(patch) {
        const current = dataRef.current;
        if (!current) return;
        let avatarUrl = patch.avatarUrl;
        if (modeRef.current === 'live' && avatarUrl && !avatarUrl.startsWith('http')) {
          const bytes = await readUriBytes(avatarUrl);
          avatarUrl = await uploadAvatar(current.selfId, bytes, 'image/jpeg');
        }
        const next = patchProfile(current, { ...patch, avatarUrl });
        apply(next);
        if (modeRef.current === 'live') {
          const self = profileById(next, next.selfId);
          if (self) await persistProfilePatch(next.selfId, self);
        }
      },
      async completeOnboarding(input) {
        const current = dataRef.current;
        if (!current) return;
        let avatarUrl = input.avatarUrl;
        if (modeRef.current === 'live' && avatarUrl && !avatarUrl.startsWith('http')) {
          const bytes = await readUriBytes(avatarUrl);
          avatarUrl = await uploadAvatar(current.selfId, bytes, 'image/jpeg');
        }
        const next = patchProfile(current, {
          displayName: input.displayName.trim(),
          about: input.about.trim(),
          avatarUrl,
          avatarColor: input.avatarColor,
        });
        apply(next);
        if (modeRef.current === 'live') {
          const self = profileById(next, next.selfId);
          if (self) await persistProfilePatch(next.selfId, self);
          await AsyncStorage.setItem(`gchat.onboarded.${current.selfId}`, '1');
        }
        setOnboarded(true);
      },
      async resetDemo() {
        await AsyncStorage.removeItem(DEMO_KEY);
        const fresh = createDemoDatabase();
        modeRef.current = 'demo';
        setMode('demo');
        setOnlineIds([PEOPLE.mira, PEOPLE.alex, PEOPLE.priya]);
        apply(fresh);
        await AsyncStorage.setItem(MODE_KEY, 'demo');
      },
      messagesFor(conversationId) {
        if (!data) return [];
        return data.messages
          .filter((message) => message.conversationId === conversationId)
          .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
          .map((message) => toMessageView(message, data));
      },
      conversation(id) {
        return data?.conversations.find((conversation) => conversation.id === id) ?? null;
      },
      profile(id) {
        return data ? profileById(data, id) ?? null : null;
      },
      titleFor(conversationId) {
        if (!data) return 'Chat';
        const conversation = data.conversations.find((item) => item.id === conversationId);
        return conversation ? conversationTitle(data, conversation) : 'Chat';
      },
      peerFor(conversationId) {
        if (!data) return null;
        const conversation = data.conversations.find((item) => item.id === conversationId);
        return conversation ? peerProfile(data, conversation) : null;
      },
      typingIds(conversationId) {
        return (typing[conversationId] ?? []).filter((id) => id !== data?.selfId);
      },
      async sendText(conversationId, text, replyToId = null) {
        const current = dataRef.current;
        if (!current) return;
        const result = sendText(current, conversationId, text, replyToId);
        apply(result.state);
        if (modeRef.current === 'live') {
          await persistMessage(result.message);
          return;
        }
        const peerId = otherMemberId(result.state.conversations.find((item) => item.id === conversationId)!, current.selfId);
        windowedReceipts(result.message.id, conversationId, peerId);
      },
      async sendMedia(conversationId, attachment, replyToId = null) {
        const current = dataRef.current;
        if (!current) return;
        let nextAttachment = attachment;
        if (modeRef.current === 'live' && attachment.mediaUrl && !attachment.mediaUrl.startsWith('storage://')) {
          const bytes = await readUriBytes(attachment.mediaUrl);
          const uploaded = await uploadEncryptedAttachment(current.selfId, conversationId, bytes);
          nextAttachment = {
            ...attachment,
            mediaUrl: `storage://media/${uploaded.path}`,
            fileKey: uploaded.fileKey,
            fileNonce: uploaded.fileNonce,
          };
        }
        const result = sendAttachment(current, conversationId, nextAttachment, replyToId);
        apply(result.state);
        if (modeRef.current === 'live') await persistMessage(result.message);
        else {
          const peerId = otherMemberId(result.state.conversations.find((item) => item.id === conversationId)!, current.selfId);
          windowedReceipts(result.message.id, conversationId, peerId);
        }
      },
      async toggleReaction(messageId, emoji) {
        const current = dataRef.current;
        if (!current) return;
        const before = current.messages.find((message) => message.id === messageId);
        const existed = before?.reactions.some((reaction) => reaction.userId === current.selfId && reaction.emoji === emoji) ?? false;
        const next = toggleReaction(current, messageId, emoji);
        apply(next);
        if (modeRef.current === 'live') await persistReaction(messageId, current.selfId, emoji, !existed);
      },
      async markRead(conversationId) {
        const current = dataRef.current;
        if (!current) return;
        const next = markConversationRead(current, conversationId);
        apply(next);
        if (modeRef.current === 'demo' && conversationId === CHATS.jordan) {
          setTyping((map) => ({ ...map, [conversationId]: [PEOPLE.jordan] }));
          setTimeout(() => {
            setTyping((map) => ({ ...map, [conversationId]: (map[conversationId] ?? []).filter((id) => id !== PEOPLE.jordan) }));
          }, 4200);
        }
        if (modeRef.current !== 'live') return;
        const unread = next.messages.filter((message) => {
          if (message.conversationId !== conversationId || message.senderId === current.selfId) return false;
          const wasRead = current.messages
            .find((item) => item.id === message.id)
            ?.receipts.some((receipt) => receipt.userId === current.selfId && receipt.status === 'read');
          return !wasRead;
        });
        await Promise.all(unread.map((message) => persistReceipts({ ...message, receipts: [{ userId: current.selfId, status: 'read' }] })));
      },
      notifyTyping(conversationId) {
        const current = dataRef.current;
        if (!current || modeRef.current !== 'live') return;
        void sendTyping(conversationId, current.selfId).catch(() => undefined);
      },
      bindTyping(conversationId) {
        if (modeRef.current !== 'live') return () => {};
        const channel = joinTypingChannel(conversationId, (userId) => {
          setTyping((map) => ({ ...map, [conversationId]: [...new Set([...(map[conversationId] ?? []), userId])] }));
          setTimeout(() => {
            setTyping((map) => ({
              ...map,
              [conversationId]: (map[conversationId] ?? []).filter((id) => id !== userId),
            }));
          }, 2500);
        });
        return () => channel.close();
      },
      async openDirect(userId) {
        const current = dataRef.current;
        if (!current) throw new Error('Sign in first');
        const result = openDirectChat(current, userId);
        apply(result.state);
        if (modeRef.current === 'live' && result.conversationId !== current.conversations.find((item) => item.id === result.conversationId)?.id) {
          const created = result.state.conversations.find((item) => item.id === result.conversationId);
          if (created && !current.conversations.some((item) => item.id === created.id)) await persistConversation(created);
        }
        return result.conversationId;
      },
      async createGroup(title, memberIds) {
        const current = dataRef.current;
        if (!current) throw new Error('Sign in first');
        const result = createGroup(current, title, memberIds);
        apply(result.state);
        if (modeRef.current === 'live') {
          const created = result.state.conversations.find((item) => item.id === result.conversationId);
          const system = result.state.messages.find((message) => message.conversationId === result.conversationId && message.kind === 'system');
          if (created) await persistConversation(created);
          if (system) await persistMessage(system);
        }
        return result.conversationId;
      },
      async addMembers(conversationId, userIds) {
        const current = dataRef.current;
        if (!current) return;
        const next = addMembers(current, conversationId, userIds);
        apply(next);
        if (modeRef.current !== 'live') return;
        const conversation = next.conversations.find((item) => item.id === conversationId);
        const system = next.messages.at(-1);
        if (conversation) await persistMembers(conversation);
        if (system?.kind === 'system') await persistMessage(system);
      },
      async removeMember(conversationId, userId) {
        const current = dataRef.current;
        if (!current) return;
        const next = removeMember(current, conversationId, userId);
        apply(next);
        if (modeRef.current !== 'live') return;
        await deleteMember(conversationId, userId);
        const system = next.messages.at(-1);
        if (system?.kind === 'system') await persistMessage(system);
      },
      async setRole(conversationId, userId, role) {
        const current = dataRef.current;
        if (!current) return;
        const next = setMemberRole(current, conversationId, userId, role);
        apply(next);
        if (modeRef.current === 'live') await persistMemberRole(conversationId, userId, role);
      },
      async postStatus(input) {
        const current = dataRef.current;
        if (!current) return;
        let mediaUrl = input.mediaUrl;
        if (modeRef.current === 'live' && input.kind === 'image' && mediaUrl && !mediaUrl.startsWith('http')) {
          const bytes = await readUriBytes(mediaUrl);
          mediaUrl = await uploadStatusImage(current.selfId, bytes, 'image/jpeg');
        }
        const next = postStatus(current, { ...input, mediaUrl });
        apply(next);
        if (modeRef.current === 'live') {
          const status = next.statuses[0];
          if (status) await persistStatus(status);
        }
      },
      viewStatus(statusId) {
        const current = dataRef.current;
        if (!current) return;
        apply(viewStatus(current, statusId));
        if (modeRef.current === 'live') void persistStatusView(statusId, current.selfId).catch(fail);
      },
      startCall: calls.startCall,
      previewIncoming: calls.previewIncoming,
      acceptCall: calls.acceptCall,
      declineCall: calls.declineCall,
      hangup: calls.hangup,
      toggleMute: calls.toggleMute,
      toggleSpeaker: calls.toggleSpeaker,
      toggleVideo: calls.toggleVideo,
      flipCamera: calls.flipCamera,
      dismissCall: calls.dismissCall,
    };

    function windowedReceipts(messageId: string, conversationId: string, peerId: string | null) {
      const conversation = dataRef.current?.conversations.find((item) => item.id === conversationId);
      const online = peerId ? onlineIds.includes(peerId) : false;
      setTimeout(() => {
        const current = dataRef.current;
        if (!current) return;
        apply(markOutgoingProgress(current, messageId, 'delivered'));
      }, 500);
      if (conversation?.kind === 'direct' && online && peerId) {
        setTimeout(() => {
          const current = dataRef.current;
          if (!current) return;
          apply(markOutgoingProgress(current, messageId, 'read'));
        }, 1200);
        const count = replyCounts.current[peerId] ?? 0;
        replyCounts.current[peerId] = count + 1;
        const line = demoReply(peerId, count);
        if (line) {
          setTimeout(() => {
            const current = dataRef.current;
            if (!current) return;
            apply(receiveText(current, conversationId, peerId, line));
          }, 1800);
        }
      }
    }
  }, [
    banner,
    calls,
    configured,
    data,
    enterDemo,
    error,
    hydrateLive,
    mode,
    onboarded,
    onlineIds,
    ready,
    typing,
    user,
    apply,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used within AppProvider');
  return value;
}
