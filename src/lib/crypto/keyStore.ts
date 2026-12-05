import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SECRET_KEY = 'gchat.identity.secret';

export async function loadSecretKey(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return globalThis.localStorage?.getItem(SECRET_KEY) ?? null;
    }
    try {
      const stored = await SecureStore.getItemAsync(SECRET_KEY);
      if (stored) return stored;
    } catch {
      // SecureStore can throw on devices without a keystore. Fall through.
    }
    return await AsyncStorage.getItem(SECRET_KEY);
  } catch {
    return null;
  }
}

export async function saveSecretKey(secretKey: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(SECRET_KEY, secretKey);
    return;
  }
  try {
    await SecureStore.setItemAsync(SECRET_KEY, secretKey, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    await AsyncStorage.setItem(SECRET_KEY, secretKey);
  }
}

export async function clearSecretKey(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      globalThis.localStorage?.removeItem(SECRET_KEY);
      return;
    }
    await SecureStore.deleteItemAsync(SECRET_KEY);
  } catch {
    // The key is already gone.
  }
}
