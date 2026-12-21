import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEYS = {
  AUTH_TOKEN: 'natata_auth_token',
  REFRESH_TOKEN: 'natata_refresh_token',
  SESSION_COOKIE: 'natata_session_cookie',
  USER_CACHE: 'natata_user_cache',
  REMEMBERED_IDENTIFIER: 'natata_remembered_identifier',
} as const;

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // Abaikan jika storage web diblokir
    }
    return;
  }

  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  return SecureStore.getItemAsync(key);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // Abaikan
    }
    return;
  }

  await SecureStore.deleteItemAsync(key);
}

export const tokenStorage = {
  getToken: () => getItem(KEYS.AUTH_TOKEN),
  setToken: (token: string) => setItem(KEYS.AUTH_TOKEN, token),
  removeToken: () => deleteItem(KEYS.AUTH_TOKEN),

  getRefreshToken: () => getItem(KEYS.REFRESH_TOKEN),
  setRefreshToken: (token: string) => setItem(KEYS.REFRESH_TOKEN, token),
  removeRefreshToken: () => deleteItem(KEYS.REFRESH_TOKEN),

  getSessionCookie: () => getItem(KEYS.SESSION_COOKIE),
  setSessionCookie: (cookie: string) => setItem(KEYS.SESSION_COOKIE, cookie),
  removeSessionCookie: () => deleteItem(KEYS.SESSION_COOKIE),

  getUserCache: () => getItem(KEYS.USER_CACHE),
  setUserCache: (userJson: string) => setItem(KEYS.USER_CACHE, userJson),
  removeUserCache: () => deleteItem(KEYS.USER_CACHE),

  getRememberedIdentifier: () => getItem(KEYS.REMEMBERED_IDENTIFIER),
  setRememberedIdentifier: (identifier: string) =>
    setItem(KEYS.REMEMBERED_IDENTIFIER, identifier),
  removeRememberedIdentifier: () => deleteItem(KEYS.REMEMBERED_IDENTIFIER),

  clearAll: async (): Promise<void> => {
    await Promise.all([
      deleteItem(KEYS.AUTH_TOKEN),
      deleteItem(KEYS.REFRESH_TOKEN),
      deleteItem(KEYS.SESSION_COOKIE),
      deleteItem(KEYS.USER_CACHE),
    ]);
  },
};
