import { formatDuration } from '@/src/lib/format';
import { useApp } from '@/src/state/AppProvider';
import { useTheme } from '@/src/theme/ThemeProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from './Avatar';

export function CallLayer() {
  const { call, callRuntime, localStreamUrl, remoteStreamUrl, profile, acceptCall, declineCall, hangup, toggleMute, toggleSpeaker, toggleVideo, flipCamera, dismissCall } = useApp();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());
  const peer = call.peerId ? profile(call.peerId) : null;

  useEffect(() => {
    if (call.phase !== 'active') return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [call.phase]);

  if (call.phase === 'idle') return null;

  const statusLabel =
    call.phase === 'outgoing'
      ? 'Ringing…'
      : call.phase === 'incoming'
        ? `Incoming ${call.media} call`
        : call.phase === 'connecting'
          ? 'Connecting…'
          : call.phase === 'active'
            ? formatDuration(now - (call.startedAt ?? now))
            : call.endReason === 'missed'
              ? 'Missed call'
              : call.endReason === 'declined'
                ? 'Call declined'
                : call.endReason === 'failed'
                  ? 'Call failed'
                  : 'Call ended';

  const nativePreview = callRuntime.mode === 'native' ? loadPreview(remoteStreamUrl) : null;

  return (
    <View style={[styles.fill, { backgroundColor: '#0B141A', paddingTop: insets.top + 8, paddingBottom: insets.bottom + 18 }]}>
      {nativePreview ?? (
        <View style={styles.stage}>
          {call.videoEnabled ? <View style={[styles.cameraWash, { backgroundColor: peer?.avatarColor ?? colors.accent }]} /> : null}
          <Avatar name={peer?.displayName ?? 'Call'} color={peer?.avatarColor ?? '#128C7E'} uri={peer?.avatarUrl} size={112} />
          <Text style={styles.name}>{peer?.displayName ?? 'G-Chat call'}</Text>
          <Text style={styles.status}>{statusLabel}</Text>
          {call.videoEnabled && call.phase !== 'ended' ? (
            <View style={styles.pip}>
              <Text style={styles.pipText}>{call.frontCamera ? 'Front camera' : 'Back camera'}</Text>
              {localStreamUrl ? <Text style={styles.pipHint}>Local preview ready</Text> : null}
            </View>
          ) : null}
        </View>
      )}

      {call.phase === 'incoming' ? (
        <View style={styles.incoming}>
          <Round icon="close" label="Decline" color="#E11D48" onPress={declineCall} />
          <Round icon="call" label="Accept" color="#00A884" onPress={acceptCall} />
        </View>
      ) : call.phase === 'ended' ? (
        <Pressable onPress={dismissCall} style={styles.close}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      ) : (
        <View style={styles.controls}>
          <Round icon={call.speaker ? 'volume-high' : 'volume-medium'} label="Speaker" color={call.speaker ? '#00A884' : '#2A3942'} onPress={toggleSpeaker} />
          <Round icon={call.videoEnabled ? 'videocam' : 'videocam-off'} label="Video" color={call.videoEnabled ? '#00A884' : '#2A3942'} onPress={toggleVideo} />
          <Round icon={call.muted ? 'mic-off' : 'mic'} label={call.muted ? 'Unmute' : 'Mute'} color={call.muted ? '#E07A3D' : '#2A3942'} onPress={toggleMute} />
          <Round icon="camera-reverse" label="Flip" color="#2A3942" onPress={flipCamera} />
          <Round icon="call" label="End" color="#E11D48" onPress={hangup} spin />
        </View>
      )}
      <Text style={styles.runtime}>
        {call.phase === 'active' || call.phase === 'connecting'
          ? callRuntime.mode === 'native'
            ? 'WebRTC peer connection is up.'
            : 'Simulation · the timer and controls run on this device. A Dev Client places the real WebRTC call.'
          : `${callRuntime.mode === 'native' ? 'WebRTC' : 'Simulation'} · ${callRuntime.reason}`}
      </Text>
    </View>
  );
}

function Round({ icon, label, color, onPress, spin = false }: { icon: keyof typeof Ionicons.glyphMap; label: string; color: string; onPress: () => void; spin?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.roundWrap}>
      <View style={[styles.round, { backgroundColor: color, transform: spin ? [{ rotate: '135deg' }] : undefined }]}>
        <Ionicons name={icon} size={26} color="#fff" />
      </View>
      <Text style={styles.roundLabel}>{label}</Text>
    </Pressable>
  );
}

function loadPreview(url: string | null) {
  if (!url) return null;
  try {
    // Native preview is aliased to a stub unless EXPO_PUBLIC_WEBRTC=1.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require('react-native-webrtc') as {
      RTCView?: (props: { streamURL: string; style?: object; objectFit?: 'cover' }) => ReactElement;
    };
    if (!loaded.RTCView) return null;
    const Preview = loaded.RTCView;
    return <Preview streamURL={url} objectFit="cover" style={styles.video} />;
  } catch {
    return null;
  }
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, zIndex: 40, justifyContent: 'space-between' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  cameraWash: { ...StyleSheet.absoluteFill, opacity: 0.35 },
  name: { color: '#fff', fontSize: 28, fontWeight: '700', marginTop: 8 },
  status: { color: '#D1D7DB', fontSize: 16 },
  pip: { position: 'absolute', right: 18, bottom: 18, width: 112, height: 156, borderRadius: 16, backgroundColor: '#1F2C34', alignItems: 'center', justifyContent: 'center', padding: 8 },
  pipText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  pipHint: { color: '#8696A0', fontSize: 11, marginTop: 6, textAlign: 'center' },
  incoming: { flexDirection: 'row', justifyContent: 'space-evenly', paddingBottom: 12 },
  controls: { flexDirection: 'row', justifyContent: 'space-evenly', paddingHorizontal: 8 },
  roundWrap: { alignItems: 'center', width: 68 },
  round: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  roundLabel: { color: '#D1D7DB', fontSize: 11, marginTop: 6 },
  close: { alignSelf: 'center', backgroundColor: '#00A884', borderRadius: 24, paddingHorizontal: 28, paddingVertical: 12, marginBottom: 12 },
  closeText: { color: '#04241C', fontWeight: '800', fontSize: 16 },
  runtime: { color: '#8696A0', fontSize: 12, textAlign: 'center', paddingHorizontal: 24, marginTop: 16 },
  video: { flex: 1, borderRadius: 16, marginHorizontal: 12 },
});
