export type MediaKind = 'audio' | 'video';

export type IceCandidateInit = {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
};

export type SignalPayload =
  | {
      type: 'ring';
      callId: string;
      from: string;
      to: string;
      media: MediaKind;
      conversationId: string | null;
    }
  | { type: 'offer'; callId: string; sdp: string }
  | { type: 'answer'; callId: string; sdp: string }
  | { type: 'ice'; callId: string; candidate: IceCandidateInit }
  | { type: 'accept'; callId: string }
  | { type: 'decline'; callId: string }
  | { type: 'hangup'; callId: string };

const SIGNAL_TYPES = new Set(['ring', 'offer', 'answer', 'ice', 'accept', 'decline', 'hangup']);

export type CallPhase = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ended';

export type CallEndReason = 'local' | 'remote' | 'declined' | 'missed' | 'failed' | null;

export type CallMachineState = {
  phase: CallPhase;
  callId: string | null;
  media: MediaKind;
  peerId: string | null;
  conversationId: string | null;
  direction: 'incoming' | 'outgoing' | null;
  muted: boolean;
  speaker: boolean;
  videoEnabled: boolean;
  frontCamera: boolean;
  startedAt: number | null;
  endReason: CallEndReason;
};

export const initialCallState: CallMachineState = {
  phase: 'idle',
  callId: null,
  media: 'audio',
  peerId: null,
  conversationId: null,
  direction: null,
  muted: false,
  speaker: false,
  videoEnabled: false,
  frontCamera: true,
  startedAt: null,
  endReason: null,
};

export type CallEvent =
  | {
      type: 'start_outgoing';
      callId: string;
      peerId: string;
      media: MediaKind;
      conversationId: string | null;
    }
  | {
      type: 'incoming';
      callId: string;
      peerId: string;
      media: MediaKind;
      conversationId: string | null;
    }
  | { type: 'remote_accept' }
  | { type: 'local_accept' }
  | { type: 'decline' }
  | { type: 'connected' }
  | { type: 'toggle_mute' }
  | { type: 'toggle_speaker' }
  | { type: 'toggle_video' }
  | { type: 'flip_camera' }
  | { type: 'hangup' }
  | { type: 'remote_hangup' }
  | { type: 'missed' }
  | { type: 'fail' }
  | { type: 'reset' };

export function encodeSignal(payload: SignalPayload): string {
  return JSON.stringify(payload);
}

export function decodeSignal(raw: string): SignalPayload | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.type !== 'string' || !SIGNAL_TYPES.has(record.type)) return null;
  if (typeof record.callId !== 'string' || record.callId.length === 0) return null;

  switch (record.type) {
    case 'ring': {
      if (typeof record.from !== 'string' || typeof record.to !== 'string') return null;
      if (record.media !== 'audio' && record.media !== 'video') return null;
      if (!(record.conversationId === null || typeof record.conversationId === 'string')) return null;
      return {
        type: 'ring',
        callId: record.callId,
        from: record.from,
        to: record.to,
        media: record.media,
        conversationId: record.conversationId,
      };
    }
    case 'offer':
    case 'answer': {
      if (typeof record.sdp !== 'string' || record.sdp.trim().length < 8) return null;
      return { type: record.type, callId: record.callId, sdp: record.sdp };
    }
    case 'ice': {
      if (!record.candidate || typeof record.candidate !== 'object') return null;
      const candidate = record.candidate as Record<string, unknown>;
      if (typeof candidate.candidate !== 'string' || candidate.candidate.length === 0) return null;
      return {
        type: 'ice',
        callId: record.callId,
        candidate: {
          candidate: candidate.candidate,
          sdpMid: typeof candidate.sdpMid === 'string' ? candidate.sdpMid : null,
          sdpMLineIndex: typeof candidate.sdpMLineIndex === 'number' ? candidate.sdpMLineIndex : null,
        },
      };
    }
    case 'accept':
    case 'decline':
    case 'hangup':
      return { type: record.type, callId: record.callId };
    default:
      return null;
  }
}

export function reduceCall(state: CallMachineState, event: CallEvent): CallMachineState {
  switch (event.type) {
    case 'reset':
      return initialCallState;
    case 'start_outgoing':
      if (state.phase !== 'idle' && state.phase !== 'ended') return state;
      return {
        ...initialCallState,
        phase: 'outgoing',
        callId: event.callId,
        peerId: event.peerId,
        media: event.media,
        conversationId: event.conversationId,
        direction: 'outgoing',
        videoEnabled: event.media === 'video',
        speaker: event.media === 'video',
      };
    case 'incoming':
      if (state.phase !== 'idle' && state.phase !== 'ended') return state;
      return {
        ...initialCallState,
        phase: 'incoming',
        callId: event.callId,
        peerId: event.peerId,
        media: event.media,
        conversationId: event.conversationId,
        direction: 'incoming',
        videoEnabled: event.media === 'video',
        speaker: event.media === 'video',
      };
    case 'remote_accept':
      if (state.phase !== 'outgoing') return state;
      return { ...state, phase: 'connecting' };
    case 'local_accept':
      if (state.phase !== 'incoming') return state;
      return { ...state, phase: 'connecting' };
    case 'connected':
      if (state.phase !== 'connecting') return state;
      return { ...state, phase: 'active', startedAt: state.startedAt ?? Date.now() };
    case 'toggle_mute':
      if (state.phase !== 'active' && state.phase !== 'connecting') return state;
      return { ...state, muted: !state.muted };
    case 'toggle_speaker':
      if (state.phase === 'idle') return state;
      return { ...state, speaker: !state.speaker };
    case 'toggle_video':
      if (state.phase !== 'active' && state.phase !== 'connecting') return state;
      return { ...state, videoEnabled: !state.videoEnabled };
    case 'flip_camera':
      if (state.phase === 'idle' || state.phase === 'ended') return state;
      return { ...state, frontCamera: !state.frontCamera };
    case 'decline':
      if (state.phase !== 'incoming' && state.phase !== 'outgoing') return state;
      return { ...state, phase: 'ended', endReason: 'declined' };
    case 'hangup':
      if (state.phase === 'idle' || state.phase === 'ended') return state;
      return { ...state, phase: 'ended', endReason: 'local' };
    case 'remote_hangup':
      if (state.phase === 'idle' || state.phase === 'ended') return state;
      return { ...state, phase: 'ended', endReason: 'remote' };
    case 'missed':
      if (state.phase !== 'incoming' && state.phase !== 'outgoing') return state;
      return { ...state, phase: 'ended', endReason: 'missed' };
    case 'fail':
      if (state.phase === 'idle' || state.phase === 'ended') return state;
      return { ...state, phase: 'ended', endReason: 'failed' };
    default:
      return state;
  }
}

export type SdpDescription = { type: 'offer' | 'answer'; sdp: string };

export interface PeerLike {
  signalingState: 'stable' | 'have-local-offer' | 'have-remote-offer' | 'closed';
  remoteDescription: SdpDescription | null;
  setRemoteDescription(description: SdpDescription): Promise<void>;
  addIceCandidate(candidate: IceCandidateInit): Promise<void>;
  close(): void;
}

export type IceBuffer = {
  remoteSet: boolean;
  queued: IceCandidateInit[];
};

export function createIceBuffer(): IceBuffer {
  return { remoteSet: false, queued: [] };
}

/**
 * Applies an SDP or ICE signal to a peer connection.
 * ICE that arrives before the remote description is queued, then drained.
 */
export async function applySignal(peer: PeerLike, buffer: IceBuffer, signal: SignalPayload): Promise<IceBuffer> {
  if ((signal.type === 'offer' || signal.type === 'answer') && peer.signalingState !== 'closed') {
    await peer.setRemoteDescription({ type: signal.type, sdp: signal.sdp });
    const queued = buffer.queued;
    for (const candidate of queued) {
      await peer.addIceCandidate(candidate);
    }
    return { remoteSet: true, queued: [] };
  }

  if (signal.type === 'ice') {
    if (peer.signalingState === 'closed') return buffer;
    if (!buffer.remoteSet) {
      return { ...buffer, queued: [...buffer.queued, signal.candidate] };
    }
    await peer.addIceCandidate(signal.candidate);
    return buffer;
  }

  if (signal.type === 'hangup' || signal.type === 'decline') {
    peer.close();
  }

  return buffer;
}

export function createMemoryPeer(): PeerLike & { ice: IceCandidateInit[]; closed: boolean } {
  const peer = {
    signalingState: 'stable' as PeerLike['signalingState'],
    remoteDescription: null as SdpDescription | null,
    ice: [] as IceCandidateInit[],
    closed: false,
    async setRemoteDescription(description: SdpDescription) {
      if (peer.closed) throw new Error('Peer connection is closed');
      peer.remoteDescription = description;
      peer.signalingState = description.type === 'offer' ? 'have-remote-offer' : 'stable';
    },
    async addIceCandidate(candidate: IceCandidateInit) {
      if (peer.closed) throw new Error('Peer connection is closed');
      if (!peer.remoteDescription) throw new Error('Remote description is not set');
      peer.ice.push(candidate);
    },
    close() {
      peer.closed = true;
      peer.signalingState = 'closed';
    },
  };
  return peer;
}
