import type { ComponentType } from 'react';

import type { IceCandidateInit } from './signaling';

export type NativeTrack = {
  enabled: boolean;
  kind: string;
  stop: () => void;
  _switchCamera?: () => void;
};

export type NativeMediaStream = {
  toURL?: () => string;
  getTracks: () => NativeTrack[];
  getAudioTracks: () => NativeTrack[];
  getVideoTracks: () => NativeTrack[];
};

export type NativePeer = {
  close: () => void;
  addTrack: (track: NativeTrack, stream: NativeMediaStream) => void;
  createOffer: (options?: object) => Promise<{ type?: string; sdp?: string }>;
  createAnswer: () => Promise<{ type?: string; sdp?: string }>;
  setLocalDescription: (description: { type: string; sdp: string }) => Promise<void>;
  setRemoteDescription: (description: unknown) => Promise<void>;
  addIceCandidate: (candidate: unknown) => Promise<void>;
  onicecandidate: ((event: { candidate?: { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null } | null }) => void) | null;
  ontrack: ((event: { streams?: NativeMediaStream[] }) => void) | null;
  onconnectionstatechange: (() => void) | null;
  connectionState?: string;
};

export type WebRtcModule = {
  RTCPeerConnection: new (config: object) => NativePeer;
  RTCIceCandidate: new (candidate: IceCandidateInit) => unknown;
  RTCSessionDescription: new (description: { type: string; sdp: string }) => unknown;
  mediaDevices: {
    getUserMedia: (constraints: { audio: boolean; video: boolean | { facingMode: string } }) => Promise<NativeMediaStream>;
  };
  RTCView?: ComponentType<{ streamURL?: string; style?: object; objectFit?: 'cover' | 'contain'; mirror?: boolean }>;
};

export function loadWebRtcModule(): Promise<WebRtcModule | null>;
