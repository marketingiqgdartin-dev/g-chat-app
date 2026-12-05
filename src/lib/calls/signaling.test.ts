import { describe, expect, it } from 'vitest';

import {
  applySignal,
  createIceBuffer,
  createMemoryPeer,
  decodeSignal,
  encodeSignal,
  initialCallState,
  reduceCall,
  type SignalPayload,
} from './signaling';

const offerSdp = 'v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\n';

describe('signal codec', () => {
  it('round-trips offer, ice, and ring payloads', () => {
    const payloads: SignalPayload[] = [
      { type: 'offer', callId: 'call-1', sdp: offerSdp },
      {
        type: 'ice',
        callId: 'call-1',
        candidate: { candidate: 'candidate:1 1 udp 1 1.2.3.4 9 typ host', sdpMid: '0', sdpMLineIndex: 0 },
      },
      {
        type: 'ring',
        callId: 'call-1',
        from: 'alice',
        to: 'bob',
        media: 'video',
        conversationId: null,
      },
    ];

    for (const payload of payloads) {
      expect(decodeSignal(encodeSignal(payload))).toEqual(payload);
    }
  });

  it('rejects malformed signals', () => {
    expect(decodeSignal('not-json')).toBeNull();
    expect(decodeSignal(JSON.stringify({ type: 'offer', callId: 'x', sdp: 'short' }))).toBeNull();
    expect(decodeSignal(JSON.stringify({ type: 'poke', callId: 'x' }))).toBeNull();
    expect(decodeSignal(JSON.stringify({ type: 'ice', callId: 'x', candidate: {} }))).toBeNull();
    expect(decodeSignal(JSON.stringify({ type: 'ring', callId: 'x', from: 'a', to: 'b', media: 'fax', conversationId: null }))).toBeNull();
  });
});

describe('call state machine', () => {
  it('walks an outgoing call from ringing to active and ignores illegal jumps', () => {
    let state = reduceCall(initialCallState, { type: 'hangup' });
    expect(state.phase).toBe('idle');

    state = reduceCall(state, {
      type: 'start_outgoing',
      callId: 'call-1',
      peerId: 'bob',
      media: 'audio',
      conversationId: 'chat-1',
    });
    expect(state.phase).toBe('outgoing');
    expect(reduceCall(state, { type: 'toggle_mute' }).muted).toBe(false);
    expect(reduceCall(state, { type: 'connected' }).phase).toBe('outgoing');

    state = reduceCall(state, { type: 'remote_accept' });
    expect(state.phase).toBe('connecting');
    state = reduceCall(state, { type: 'toggle_mute' });
    expect(state.muted).toBe(true);
    state = reduceCall(state, { type: 'connected' });
    expect(state.phase).toBe('active');
    expect(state.startedAt).not.toBeNull();

    state = reduceCall(state, { type: 'remote_hangup' });
    expect(state.phase).toBe('ended');
    expect(state.endReason).toBe('remote');
    expect(reduceCall(state, { type: 'hangup' }).endReason).toBe('remote');
  });

  it('accepts or declines an incoming call', () => {
    let state = reduceCall(initialCallState, {
      type: 'incoming',
      callId: 'call-2',
      peerId: 'alex',
      media: 'video',
      conversationId: null,
    });
    expect(state.videoEnabled).toBe(true);
    expect(state.speaker).toBe(true);

    const declined = reduceCall(state, { type: 'decline' });
    expect(declined.phase).toBe('ended');
    expect(declined.endReason).toBe('declined');

    state = reduceCall(state, { type: 'local_accept' });
    state = reduceCall(state, { type: 'connected' });
    state = reduceCall(state, { type: 'flip_camera' });
    state = reduceCall(state, { type: 'toggle_video' });
    expect(state.frontCamera).toBe(false);
    expect(state.videoEnabled).toBe(false);
    expect(reduceCall(state, { type: 'hangup' }).endReason).toBe('local');
  });
});

describe('ICE buffering', () => {
  it('queues candidates that arrive before the remote description and then drains them', async () => {
    const peer = createMemoryPeer();
    let buffer = createIceBuffer();
    const early: SignalPayload = {
      type: 'ice',
      callId: 'call-1',
      candidate: { candidate: 'candidate:early', sdpMid: '0', sdpMLineIndex: 0 },
    };
    buffer = await applySignal(peer, buffer, early);
    expect(peer.ice).toHaveLength(0);
    expect(buffer.queued).toHaveLength(1);

    buffer = await applySignal(peer, buffer, { type: 'offer', callId: 'call-1', sdp: offerSdp });
    expect(buffer.remoteSet).toBe(true);
    expect(buffer.queued).toHaveLength(0);
    expect(peer.remoteDescription?.type).toBe('offer');
    expect(peer.ice.map((item) => item.candidate)).toEqual(['candidate:early']);

    buffer = await applySignal(peer, buffer, {
      type: 'ice',
      callId: 'call-1',
      candidate: { candidate: 'candidate:late', sdpMid: null, sdpMLineIndex: 1 },
    });
    expect(peer.ice.map((item) => item.candidate)).toEqual(['candidate:early', 'candidate:late']);

    await applySignal(peer, buffer, { type: 'hangup', callId: 'call-1' });
    expect(peer.closed).toBe(true);
    await expect(peer.addIceCandidate({ candidate: 'nope', sdpMid: null, sdpMLineIndex: null })).rejects.toThrow(
      /closed/,
    );
  });
});
