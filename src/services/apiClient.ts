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

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let activeRefreshPromise: Promise<string | null> | null = null;

async function performTokenRefresh(): Promise<string | null> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    try {
      const refreshToken = await tokenStorage.getRefreshToken();
      if (!refreshToken) return null;

      const res = await axios.post<{
        success?: boolean;
        data?: {
          accessToken?: string;
          token?: string;
          refreshToken?: string;
        };
      }>(
        `${ENV.API_URL}/auth/refresh`,
        {
          refreshToken,
          clientType: 'mobile',
        },
        {
          timeout: 12000,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
        }
      );

      const newAccessToken = res.data?.data?.accessToken || res.data?.data?.token;
      const newRefreshToken = res.data?.data?.refreshToken;

      if (res.data?.success !== false && newAccessToken) {
        await tokenStorage.setToken(newAccessToken);
        if (newRefreshToken) {
          await tokenStorage.setRefreshToken(newRefreshToken);
        }
        return newAccessToken;
      }

      return null;
    } catch {
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

function extractCookieToken(rawSetCookie: string | string[] | undefined): {
  token?: string;
  cookieHeader?: string;
} {
  if (!rawSetCookie) return {};

  const cookieParts = Array.isArray(rawSetCookie) ? rawSetCookie : [rawSetCookie];
  const pairs: string[] = [];
  let token: string | undefined;

  for (const raw of cookieParts) {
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
    const originalConfig = error.config as RetryableRequestConfig | undefined;
    const reqUrl = originalConfig?.url || '';
    const isAuthEndpoint =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/refresh') ||
      reqUrl.includes('/auth/register');

    if (
      error.response?.status === 401 &&
      originalConfig &&
      !originalConfig._retry &&
      !isAuthEndpoint
    ) {
      originalConfig._retry = true;
      const refreshedToken = await performTokenRefresh();
      if (refreshedToken) {
        originalConfig.headers.Authorization = `Bearer ${refreshedToken}`;
        return apiClient(originalConfig);
      }
      await tokenStorage.clearAll();
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Terjadi kesalahan koneksi.'
): string {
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
