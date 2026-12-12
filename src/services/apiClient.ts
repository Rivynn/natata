import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';

import { ENV } from '@/constants/env';
import { tokenStorage } from '@/services/tokenStorage';

export const apiClient = axios.create({
  baseURL: ENV.API_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

function extractCookieToken(rawSetCookie: string | string[] | undefined): {
  token?: string;
  cookieHeader?: string;
} {
  if (!rawSetCookie) return {};

  const cookieParts = Array.isArray(rawSetCookie) ? rawSetCookie : [rawSetCookie];
  const pairs: string[] = [];
  let token: string | undefined;

  for (const raw of cookieParts) {
    // Beberapa runtime menggabungkan Set-Cookie dengan koma
    const segments = raw.split(/,(?=[^;]+=[^;]+)/);
    for (const segment of segments) {
      const firstPair = segment.split(';')[0]?.trim();
      if (!firstPair || !firstPair.includes('=')) continue;
      pairs.push(firstPair);

      if (firstPair.startsWith('token=')) {
        token = firstPair.slice('token='.length).trim();
      }
    }
  }

  return {
    token,
    cookieHeader: pairs.length > 0 ? pairs.join('; ') : undefined,
  };
}

apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const [token, sessionCookie] = await Promise.all([
      tokenStorage.getToken(),
      tokenStorage.getSessionCookie(),
    ]);

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Pada platform native (Android/iOS), teruskan cookie sesi secara eksplisit jika tersimpan
    if (Platform.OS !== 'web' && sessionCookie) {
      config.headers.Cookie = sessionCookie;
    }

    return config;
  },
  error => Promise.reject(error)
);

apiClient.interceptors.response.use(
  async response => {
    const setCookieHeader = response.headers?.['set-cookie'];
    if (setCookieHeader) {
      const { token, cookieHeader } = extractCookieToken(setCookieHeader);
      if (token) {
        await tokenStorage.setToken(token);
      }
      if (cookieHeader) {
        await tokenStorage.setSessionCookie(cookieHeader);
      }
    }

    return response;
  },
  async (error: AxiosError<{ message?: string }>) => {
    if (error.response?.status === 401) {
      await tokenStorage.clearAll();
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(error: unknown, fallback = 'Terjadi kesalahan koneksi.'): string {
  if (axios.isAxiosError(error)) {
    const serverMessage = error.response?.data?.message;
    if (typeof serverMessage === 'string' && serverMessage.trim().length > 0) {
      return serverMessage;
    }

    if (error.code === 'ECONNABORTED') {
      return 'Koneksi ke server habis waktu. Periksa jaringan internet Anda dan coba lagi.';
    }

    if (!error.response) {
      return 'Tidak dapat terhubung ke server Natata. Pastikan koneksi internet Anda aktif.';
    }
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
}
