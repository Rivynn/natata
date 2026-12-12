/**
 * Konfigurasi environment aplikasi Natata.
 * Variabel EXPO_PUBLIC_* dibaca saat build/runtime oleh Expo.
 */
const DEFAULT_API_URL = 'https://natasyadvn.my.id/api';

function normalizeBaseUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || DEFAULT_API_URL).trim();
  return trimmed.replace(/\/+$/, '');
}

export const ENV = {
  API_URL: normalizeBaseUrl(process.env.EXPO_PUBLIC_API_URL),
} as const;
