import { ENV } from '@/constants/env';
import { apiClient, getApiErrorMessage } from '@/services/apiClient';
import { tokenStorage } from '@/services/tokenStorage';
import type {
  ApiResponse,
  CheckUsernameResponse,
  LoginPayload,
  LoginResponseData,
  ParticipantRegisterPayload,
  ParticipantRegisterResponse,
  User,
} from '@/types/api.types';

export interface AuthSessionResult {
  user: User;
  token: string;
}

export interface PasswordResetRequestResult {
  message: string;
}

export interface VerifyOtpResult {
  verified: boolean;
  resetToken?: string;
  message: string;
}

const ORIGIN_URL = ENV.API_URL.replace(/\/api$/, '');
const PARTICIPANT_ROLE_ALIASES = new Set(['PARTICIPANT', 'PESERTA']);

function resolveUserAvatar(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }
  return `${ORIGIN_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export function isParticipantRole(roles: string[] = [], primaryRole?: string | null): boolean {
  const normalized = [...roles, ...(primaryRole ? [primaryRole] : [])]
    .map(r => r.trim().toUpperCase())
    .filter(Boolean);

  if (normalized.length === 0) return true;

  return normalized.some(role => PARTICIPANT_ROLE_ALIASES.has(role));
}

export const authService = {
  /**
   * Login ke backend Next.js (`POST /api/auth/login`), menyimpan JWT Bearer Token,
   * lalu mengambil profil resmi dari `GET /api/auth/me`.
   */
  async login(payload: LoginPayload): Promise<AuthSessionResult> {
    try {
      const loginRes = await apiClient.post<ApiResponse<LoginResponseData>>('/auth/login', {
        identifier: payload.identifier.trim(),
        password: payload.password,
        clientType: 'mobile',
        rememberMe: true,
      });

      const loginData = loginRes.data?.data;
      const accessToken = loginData?.accessToken || loginData?.token;
      if (!loginRes.data?.success || !accessToken) {
        throw new Error(loginRes.data?.message || 'Token autentikasi tidak diterima dari server.');
      }

      const roles = loginData.roles ?? loginData.user?.roles ?? [];
      const redirectHint = loginData.redirectTo || loginData.homePath || '';
      const isParticipantRedirect =
        typeof redirectHint === 'string' &&
        redirectHint.toLowerCase().includes('participant');

      if (roles.length > 0 && !isParticipantRole(roles) && !isParticipantRedirect) {
        throw new Error(
          `Akun Anda memiliki peran ${roles.join(', ')}. Aplikasi Natata khusus untuk Peserta Pelatihan.`
        );
      }

      await tokenStorage.setToken(accessToken);
      if (loginData.refreshToken) {
        await tokenStorage.setRefreshToken(loginData.refreshToken);
      }

      let user: User;
      try {
        user = await this.getMe();
      } catch {
        if (loginData.user) {
          user = {
            ...loginData.user,
            avatarUrl: resolveUserAvatar(loginData.user.avatarUrl),
            role: loginData.user.role || roles[0] || 'PARTICIPANT',
            roles: loginData.user.roles ?? (roles.length ? roles : ['PARTICIPANT']),
          };
        } else {
          throw new Error('Gagal memuat profil peserta setelah login.');
        }
      }

      if (!isParticipantRole(user.roles ?? [], user.role)) {
        await tokenStorage.clearAll();
        throw new Error(
          `Akun ini terdaftar sebagai ${user.roleLabel || user.role}. Gunakan akun Peserta untuk masuk.`
        );
      }

      await tokenStorage.setUserCache(JSON.stringify(user));

      return {
        user,
        token: accessToken,
      };
    } catch (error) {
      await tokenStorage.clearAll();
      throw new Error(
        getApiErrorMessage(error, 'Gagal masuk. Periksa identifier dan kata sandi Anda.')
      );
    }
  },

  /**
   * Mengambil data user aktif dari `GET /api/auth/me`.
   */
  async getMe(): Promise<User> {
    const res = await apiClient.get<ApiResponse<User>>('/auth/me');
    if (!res.data?.success || !res.data?.data) {
      throw new Error(res.data?.message || 'Sesi pengguna tidak ditemukan.');
    }

    const me = res.data.data;
    return {
      ...me,
      avatarUrl: resolveUserAvatar(me.avatarUrl),
      roles: me.roles ?? (me.role ? [me.role] : ['PARTICIPANT']),
    };
  },

  /**
   * Memulihkan sesi jangka panjang saat aplikasi dibuka di Android/iOS.
   * Mendukung auto-refresh token bila access token kedaluwarsa, serta mempertahankan
   * sesi dari cache lokal bila perangkat sedang offline sementara.
   */
  async restoreSession(): Promise<AuthSessionResult | null> {
    const [storedToken, refreshToken, cachedUserRaw] = await Promise.all([
      tokenStorage.getToken(),
      tokenStorage.getRefreshToken(),
      tokenStorage.getUserCache(),
    ]);

    if (!storedToken && !refreshToken) {
      return null;
    }

    try {
      // Interceptor apiClient otomatis me-refresh accessToken jika 401
      const user = await this.getMe();
      if (!isParticipantRole(user.roles ?? [], user.role)) {
        await tokenStorage.clearAll();
        return null;
      }
      await tokenStorage.setUserCache(JSON.stringify(user));
      const latestToken = (await tokenStorage.getToken()) || storedToken || '';
      return {
        user,
        token: latestToken,
      };
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      // Hanya hapus sesi jika server secara eksplisit menolak (401/403)
      if (status === 401 || status === 403) {
        await tokenStorage.clearAll();
        return null;
      }

      // Jika offline / gangguan jaringan sementara, pertahankan sesi dari cache lokal
      if (cachedUserRaw && (storedToken || refreshToken)) {
        try {
          const cachedUser = JSON.parse(cachedUserRaw) as User;
          if (cachedUser?.id && isParticipantRole(cachedUser.roles ?? [], cachedUser.role)) {
            return {
              user: cachedUser,
              token: storedToken || refreshToken || '',
            };
          }
        } catch {
          // Cache rusak
        }
      }

      return null;
    }
  },

  /**
   * URL OAuth Google dari backend Next.js.
   */
  getGoogleOAuthUrl(): string {
    return `${ENV.API_URL}/auth/google`;
  },

  /**
   * Mengirim permintaan lupa password ke `POST /api/auth/forgot-password`.
   */
  async requestPasswordReset(email: string): Promise<PasswordResetRequestResult> {
    const cleanEmail = email.trim().toLowerCase();
    try {
      const res = await apiClient.post<ApiResponse<null>>('/auth/forgot-password', {
        email: cleanEmail,
      });

      return {
        message:
          res.data?.message ||
          'Instruksi pemulihan kata sandi telah dikirim ke email Anda.',
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal mengirim email pemulihan password.'));
    }
  },

  /**
   * Memverifikasi kode OTP (`POST /api/auth/verify-otp`).
   */
  async verifyResetOtp(email: string, otp: string): Promise<VerifyOtpResult> {
    const cleanOtp = otp.trim();
    if (cleanOtp.length < 6) {
      throw new Error('Masukkan 6 digit kode OTP yang dikirim ke email Anda.');
    }

    try {
      const res = await apiClient.post<ApiResponse<{ resetToken?: string }>>('/auth/verify-otp', {
        email: email.trim().toLowerCase(),
        otp: cleanOtp,
      });

      return {
        verified: true,
        resetToken: res.data?.data?.resetToken || cleanOtp,
        message: res.data?.message || 'Kode OTP berhasil diverifikasi.',
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Kode OTP tidak valid atau sudah kedaluwarsa.'));
    }
  },

  /**
   * Menyimpan password baru peserta (`POST /api/auth/reset-password`).
   */
  async resetPassword(params: {
    email: string;
    otp?: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    try {
      const res = await apiClient.post<ApiResponse<null>>('/auth/reset-password', {
        email: params.email.trim().toLowerCase(),
        token: params.otp,
        otp: params.otp,
        password: params.newPassword,
        newPassword: params.newPassword,
      });

      return {
        message: res.data?.message || 'Password berhasil diperbarui. Silakan masuk kembali.',
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memperbarui password.'));
    }
  },

  /**
   * Cek ketersediaan username (`GET /api/auth/check-username?username=...`).
   */
  async checkUsername(username: string): Promise<CheckUsernameResponse> {
    const clean = username.trim().toLowerCase();
    if (!clean || clean.length < 4 || !/^[a-z0-9._]+$/.test(clean)) {
      return {
        success: false,
        available: false,
        message: 'Username minimal 4 karakter (huruf kecil, angka, titik, atau underscore).',
      };
    }

    try {
      const res = await apiClient.get<CheckUsernameResponse>('/auth/check-username', {
        params: { username: clean },
      });
      return {
        success: Boolean(res.data?.success),
        available: Boolean(res.data?.available),
        message:
          res.data?.message ||
          (res.data?.available ? 'Username tersedia.' : 'Username sudah dipakai.'),
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memeriksa ketersediaan username.'));
    }
  },

  /**
   * Mendaftarkan peserta baru (`POST /api/auth/register-participant`).
   */
  async registerParticipant(
    payload: ParticipantRegisterPayload
  ): Promise<ParticipantRegisterResponse> {
    try {
      const res = await apiClient.post<ParticipantRegisterResponse>(
        '/auth/register-participant',
        payload
      );
      return {
        success: Boolean(res.data?.success ?? true),
        message: res.data?.message || 'Pendaftaran peserta berhasil! Silakan masuk dengan akun Anda.',
        data: res.data?.data,
        redirectTo: res.data?.redirectTo,
      };
    } catch (error) {
      const errMsg = getApiErrorMessage(error, 'Pendaftaran gagal. Periksa kembali data yang diisi.');
      if (
        typeof error === 'object' &&
        error !== null &&
        'response' in error &&
        (error as { response?: { data?: ParticipantRegisterResponse } }).response?.data
      ) {
        const respData = (
          error as { response?: { data?: ParticipantRegisterResponse } }
        ).response?.data;
        const firstFieldErr = respData?.fieldErrors
          ? Object.values(respData.fieldErrors)[0]
          : undefined;
        throw new Error(firstFieldErr || respData?.message || errMsg);
      }

      throw new Error(errMsg);
    }
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Tetap bersihkan token lokal meski request logout gagal
    }

    await tokenStorage.clearAll();
  },
};
