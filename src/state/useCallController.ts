import { setAudioModeAsync } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { createNativeCall, type NativeCallHandle } from '@/src/lib/calls/nativeSession';
import { detectCallRuntime, type CallRuntime } from '@/src/lib/calls/runtime';
import {
  initialCallState,
  reduceCall,
  type CallEvent,
  type CallMachineState,
  type MediaKind,
  type SignalPayload,
} from '@/src/lib/calls/signaling';
import { createId } from '@/src/lib/id';
import type { CallRecord } from '@/src/data/types';
import { joinSignalChannel, type SignalChannel } from '@/src/data/liveApi';

type Options = {
  liveSignaling: boolean;
  selfId: string | null;
  onEnded: (call: CallRecord) => void;
};

export function useCallController({ liveSignaling, selfId, onEnded }: Options) {
  const [call, setCall] = useState<CallMachineState>(initialCallState);
  const [runtime, setRuntime] = useState<CallRuntime>(detectCallRuntime());
  const [localStreamUrl, setLocalStreamUrl] = useState<string | null>(null);
  const [remoteStreamUrl, setRemoteStreamUrl] = useState<string | null>(null);
  const callRef = useRef(call);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const generation = useRef(0);
  const nativeRef = useRef<NativeCallHandle | null>(null);
  const channels = useRef<SignalChannel[]>([]);
  const offerRef = useRef<string | null>(null);
  const ringAt = useRef(new Date().toISOString());
  const logged = useRef<string | null>(null);
  const onEndedRef = useRef(onEnded);
  useEffect(() => {
    onEndedRef.current = onEnded;
    callRef.current = call;
  }, [call, onEnded]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    generation.current += 1;
  };

  const cleanupMedia = () => {
    nativeRef.current?.hangup();
    nativeRef.current = null;
    channels.current.forEach((channel) => channel.close());
    channels.current = [];
    offerRef.current = null;
    setLocalStreamUrl(null);
    setRemoteStreamUrl(null);
  };

  const dispatch = useCallback((event: CallEvent) => {
    setCall((current) => reduceCall(current, event));
  }, []);

  const later = (callId: string, delay: number, event: CallEvent) => {
    const gen = generation.current;
    const timer = setTimeout(() => {
      if (gen !== generation.current) return;
      setCall((current) => (current.callId === callId ? reduceCall(current, event) : current));
    }, delay);
    timers.current.push(timer);
  };

  const simulateAnswer = (callId: string) => {
    later(callId, 1100, { type: 'remote_accept' });
    later(callId, 1900, { type: 'connected' });
  };

  const attachChannel = async (name: string, handler: (signal: SignalPayload) => void) => {
    const channel = await joinSignalChannel(name, handler);
    channels.current.push(channel);
    return channel;
  };

  const onCallSignal = async (signal: SignalPayload) => {
    const current = callRef.current;
    if (!current.callId || signal.callId !== current.callId) return;
    if (signal.type === 'accept') dispatch({ type: 'remote_accept' });
    if (signal.type === 'decline') {
      dispatch({ type: 'decline' });
      cleanupMedia();
    }
    if (signal.type === 'hangup') {
      dispatch({ type: 'remote_hangup' });
      cleanupMedia();
    }
    if (signal.type === 'offer') offerRef.current = signal.sdp;
    if (signal.type === 'answer' || signal.type === 'ice' || signal.type === 'offer') {
      await nativeRef.current?.handleSignal(signal);
      if (signal.type === 'answer') {
        setCall((current) => {
          const connecting = current.phase === 'outgoing' ? reduceCall(current, { type: 'remote_accept' }) : current;
          return reduceCall(connecting, { type: 'connected' });
        });
      }
    }
  };

  const startNative = async (
    callId: string,
    peerId: string,
    media: MediaKind,
    conversationId: string | null,
    role: 'caller' | 'callee',
  ) => {
    if (!selfId) return;
    try {
      const callChannel = await attachChannel(`call:${callId}`, (signal) => {
        void onCallSignal(signal);
      });
      const native = await createNativeCall({
        media,
        callId,
        onRemoteStream: setRemoteStreamUrl,
        onSignal: (signal) => {
          void callChannel.publish(signal);
        },
      });
      if (!native) {
        setRuntime({
          mode: 'simulation',
          reason: 'react-native-webrtc did not load, so this call stayed in simulation mode.',
        });
        if (role === 'caller') simulateAnswer(callId);
        return;
      }
      nativeRef.current = native;
      setLocalStreamUrl(native.localUrl);
      if (role === 'caller') {
        await callChannel.publish({ type: 'ring', callId, from: selfId, to: peerId, media, conversationId });
        await native.publishOffer();
      }
    } catch {
      setRuntime({
        mode: 'simulation',
        reason: 'The native call could not start. Showing the simulated call screen instead.',
      });
      if (role === 'caller') simulateAnswer(callId);
    }
  };

  const startCall = (peerId: string, media: MediaKind, conversationId: string | null) => {
    if (callRef.current.phase !== 'idle' && callRef.current.phase !== 'ended') return callRef.current.callId ?? '';
    clearTimers();
    cleanupMedia();
    const callId = createId();
    ringAt.current = new Date().toISOString();
    logged.current = null;
    const detected = detectCallRuntime();
    const simulate = !liveSignaling || detected.mode === 'simulation';
    setRuntime(
      simulate
        ? detected.mode === 'native'
          ? { mode: 'simulation', reason: 'Demo inbox answers the call on this device so you can try every control.' }
          : detected
        : detected,
    );
    setCall(
      reduceCall(initialCallState, {
        type: 'start_outgoing',
        callId,
        peerId,
        media,
        conversationId,
      }),
    );
    if (simulate) simulateAnswer(callId);
    else void startNative(callId, peerId, media, conversationId, 'caller');
    return callId;
  };

  const previewIncoming = (peerId: string, media: MediaKind) => {
    if (callRef.current.phase !== 'idle' && callRef.current.phase !== 'ended') return callRef.current.callId ?? '';
    clearTimers();
    cleanupMedia();
    const callId = createId();
    ringAt.current = new Date().toISOString();
    logged.current = null;
    setRuntime({
      mode: 'simulation',
      reason: 'This incoming call is a demo preview. Accept it to open the in-call controls.',
    });
    setCall(reduceCall(initialCallState, { type: 'incoming', callId, peerId, media, conversationId: null }));
    later(callId, 24000, { type: 'missed' });
    return callId;
  };

  const handleIncomingSignal = (signal: SignalPayload) => {
    if (signal.type !== 'ring' || !selfId || signal.to !== selfId) return;
    if (callRef.current.phase !== 'idle' && callRef.current.phase !== 'ended') return;
    clearTimers();
    cleanupMedia();
    ringAt.current = new Date().toISOString();
    logged.current = null;
    setRuntime(detectCallRuntime());
    setCall(
      reduceCall(initialCallState, {
        type: 'incoming',
        callId: signal.callId,
        peerId: signal.from,
        media: signal.media,
        conversationId: signal.conversationId,
      }),
    );
    if (liveSignaling && detectCallRuntime().mode === 'native') {
      void startNative(signal.callId, signal.from, signal.media, signal.conversationId, 'callee');
    }
    later(signal.callId, 30000, { type: 'missed' });
  };

  const acceptCall = () => {
    const current = callRef.current;
    if (current.phase !== 'incoming' || !current.callId) return;
    clearTimers();
    dispatch({ type: 'local_accept' });
    const native = nativeRef.current;
    const offer = offerRef.current;
    if (native && offer) {
      void native.acceptOffer(offer).then(() => dispatch({ type: 'connected' })).catch(() => dispatch({ type: 'fail' }));
      return;
    }
    later(current.callId, 700, { type: 'connected' });
  };

  const declineCall = () => {
    const current = callRef.current;
    clearTimers();
    if (current.callId) {
      void channels.current[0]?.publish({ type: 'decline', callId: current.callId });
    }
    dispatch({ type: 'decline' });
    cleanupMedia();
  };

  const hangup = () => {
    const current = callRef.current;
    clearTimers();
    if (current.callId) {
      void channels.current[0]?.publish({ type: 'hangup', callId: current.callId });
    }
    dispatch(current.phase === 'outgoing' || current.phase === 'incoming' ? { type: 'decline' } : { type: 'hangup' });
    cleanupMedia();
  };

  const toggleMute = () => {
    dispatch({ type: 'toggle_mute' });
    const next = !callRef.current.muted;
    nativeRef.current?.setMuted(next);
  };

  const toggleSpeaker = () => {
    dispatch({ type: 'toggle_speaker' });
    const speaker = !callRef.current.speaker;
    void setAudioModeAsync({ playsInSilentMode: true, shouldRouteThroughEarpiece: !speaker, allowsRecording: true }).catch(() => undefined);
  };

  const toggleVideo = () => {
    dispatch({ type: 'toggle_video' });
    nativeRef.current?.setVideoEnabled(!callRef.current.videoEnabled);
  };

  const flipCamera = () => {
    dispatch({ type: 'flip_camera' });
    nativeRef.current?.flipCamera();
  };

  const dismissCall = () => {
    clearTimers();
    cleanupMedia();
    dispatch({ type: 'reset' });
  };

  useEffect(() => {
    if (call.phase !== 'ended' || !call.callId || !call.peerId || !call.direction) return;
    if (logged.current === call.callId) return;
    logged.current = call.callId;
    const endedAt = new Date().toISOString();
    const status: CallRecord['status'] =
      call.endReason === 'missed' ? 'missed' : call.endReason === 'declined' || !call.startedAt ? 'declined' : 'ended';
    onEndedRef.current({
      id: call.callId,
      conversationId: call.conversationId,
      peerId: call.peerId,
      media: call.media,
      direction: call.direction,
      status,
      startedAt: ringAt.current,
      answeredAt: call.startedAt ? new Date(call.startedAt).toISOString() : null,
      endedAt,
    });
  }, [call]);

  useEffect(() => () => {
    clearTimers();
    cleanupMedia();
  }, []);

  return {
    call,
    runtime,
    localStreamUrl,
    remoteStreamUrl,
    startCall,
    previewIncoming,
    acceptCall,
    declineCall,
    hangup,
    toggleMute,
    toggleSpeaker,
    toggleVideo,
    flipCamera,
    dismissCall,
    handleIncomingSignal,
  };
}
