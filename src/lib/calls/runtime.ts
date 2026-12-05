import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type CallRuntime = {
  mode: 'native' | 'simulation';
  reason: string;
};

export function detectCallRuntime(): CallRuntime {
  if (Platform.OS === 'web') {
    return {
      mode: 'simulation',
      reason: 'Browser preview simulates ringing, connect, and the in-call controls. Real WebRTC runs in an Expo Dev Client.',
    };
  }

  const expoGo = Constants.executionEnvironment === 'storeClient' || Constants.appOwnership === 'expo';
  if (expoGo) {
    return {
      mode: 'simulation',
      reason: 'Expo Go does not include react-native-webrtc, so this call stays in simulation mode and will not crash.',
    };
  }

  if (process.env.EXPO_PUBLIC_WEBRTC !== '1') {
    return {
      mode: 'simulation',
      reason: 'Native WebRTC is off. Set EXPO_PUBLIC_WEBRTC=1 and reopen the app in a Dev Client to place a real call.',
    };
  }

  return {
    mode: 'native',
    reason: 'Using react-native-webrtc. Signaling travels over a Supabase Realtime channel.',
  };
}
