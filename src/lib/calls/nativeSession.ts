import {
  applySignal,
  createIceBuffer,
  type IceBuffer,
  type MediaKind,
  type PeerLike,
  type SignalPayload,
} from '@/src/lib/calls/signaling';

import { loadWebRtcModule, type NativeMediaStream, type WebRtcModule } from './loadWebRtc';

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

export type NativeCallHandle = {
  localUrl: string | null;
  remoteUrl: string | null;
  module: WebRtcModule;
  publishOffer: () => Promise<void>;
  acceptOffer: (sdp: string) => Promise<void>;
  handleSignal: (signal: SignalPayload) => Promise<void>;
  setMuted: (muted: boolean) => void;
  setVideoEnabled: (enabled: boolean) => void;
  flipCamera: () => void;
  hangup: () => void;
};

export async function createNativeCall(input: {
  media: MediaKind;
  onSignal: (signal: SignalPayload) => void;
  callId: string;
  onRemoteStream: (url: string | null) => void;
}): Promise<NativeCallHandle | null> {
  const module = await loadWebRtcModule();
  if (!module?.RTCPeerConnection || !module.mediaDevices) return null;

  const local = await module.mediaDevices.getUserMedia({
    audio: true,
    video: input.media === 'video' ? { facingMode: 'user' } : false,
  });
  const peer = new module.RTCPeerConnection({ iceServers: ICE_SERVERS });
  local.getTracks().forEach((track) => peer.addTrack(track, local));

  let buffer: IceBuffer = createIceBuffer();
  const adapter: PeerLike = {
    signalingState: 'stable',
    remoteDescription: null,
    async setRemoteDescription(description) {
      await peer.setRemoteDescription(new module.RTCSessionDescription(description));
      adapter.remoteDescription = description;
      adapter.signalingState = description.type === 'offer' ? 'have-remote-offer' : 'stable';
    },
    async addIceCandidate(candidate) {
      await peer.addIceCandidate(new module.RTCIceCandidate(candidate));
    },
    close() {
      adapter.signalingState = 'closed';
      peer.close();
    },
  };

  peer.onicecandidate = (event) => {
    const candidate = event.candidate;
    if (!candidate?.candidate) return;
    input.onSignal({
      type: 'ice',
      callId: input.callId,
      candidate: {
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid ?? null,
        sdpMLineIndex: candidate.sdpMLineIndex ?? null,
      },
    });
  };
  peer.ontrack = (event) => {
    const stream = event.streams?.[0];
    input.onRemoteStream(stream?.toURL?.() ?? null);
  };

  const localUrl = local.toURL?.() ?? null;

  return {
    localUrl,
    remoteUrl: null,
    module,
    async publishOffer() {
      const offer = await peer.createOffer();
      const sdp = offer.sdp ?? '';
      await peer.setLocalDescription({ type: 'offer', sdp });
      input.onSignal({ type: 'offer', callId: input.callId, sdp });
    },
    async acceptOffer(sdp: string) {
      buffer = await applySignal(adapter, buffer, { type: 'offer', callId: input.callId, sdp });
      const answer = await peer.createAnswer();
      const answerSdp = answer.sdp ?? '';
      await peer.setLocalDescription({ type: 'answer', sdp: answerSdp });
      input.onSignal({ type: 'answer', callId: input.callId, sdp: answerSdp });
    },
    async handleSignal(signal) {
      if (signal.type === 'answer' || signal.type === 'offer' || signal.type === 'ice' || signal.type === 'hangup' || signal.type === 'decline') {
        buffer = await applySignal(adapter, buffer, signal);
      }
    },
    setMuted(muted: boolean) {
      local.getAudioTracks().forEach((track) => {
        track.enabled = !muted;
      });
    },
    setVideoEnabled(enabled: boolean) {
      local.getVideoTracks().forEach((track) => {
        track.enabled = enabled;
      });
    },
    flipCamera() {
      local.getVideoTracks().forEach((track) => track._switchCamera?.());
    },
    hangup() {
      local.getTracks().forEach((track) => track.stop());
      peer.close();
    },
  };
}

export function streamUrl(stream: NativeMediaStream | null): string | null {
  return stream?.toURL?.() ?? null;
}
