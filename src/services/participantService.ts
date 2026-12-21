import { ENV } from '@/constants/env';
import { apiClient, getApiErrorMessage } from '@/services/apiClient';
import { tokenStorage } from '@/services/tokenStorage';
import { parseUniversalQr } from '@/utils/qrParser';
import type {
  AccountIntegrationsDTO,
  ActiveAttendanceOverviewItem,
  ActiveCallSessionDTO,
  ApiResponse,
  AssignmentCommentDTO,
  BookmarkedTrainingItem,
  Certificate,
  ChangePasswordPayload,
  ChatCallMode,
  ChatContactItem,
  ChatMessageItem,
  ChatUploadedMedia,
  ChatWorkspacePayload,
  ClientNotificationItem,
  Enrollment,
  FaceBiometricStatus,
  ParticipantAssessmentsPageDTO,
  ParticipantAssignmentItemDTO,
  ParticipantAttendancePageDTO,
  ParticipantCertificateDetailItem,
  ParticipantEvaluationsPageDTO,
  ParticipantHistoryPayload,
  ParticipantLearningWorkspaceDTO,
  ParticipantPostTrainingPageDTO,
  ParticipantProfileDetail,
  ParticipantQuizArenaSummaryDTO,
  ParticipantQuizAttemptResultDTO,
  ParticipantQuizDetailDTO,
  ParticipantRegistrationsPayload,
  ParticipantStats,
  ParticipantTaskDetailDTO,
  ParticipantTasksOverviewDTO,
  ParticipantTrainingCertificateDTO,
  PostTrainingSurveyHistoryItem,
  PromoBannerItem,
  PromotionTrainingPublicItem,
  PublicAnnouncementItem,
  PublicTrainingItem,
  QuizLeaderboardEntryDTO,
  QuizSubmitAnswerInput,
  RegionOption,
  SketchRoomStateDTO,
  SketchRoomSummaryDTO,
  SubmitPostTrainingInput,
  Training,
  TrainingCategoryDTO,
  TrainingCategoryItem,
  UploadedAssignmentFile,
  UserSessionItem,
} from '@/types/api.types';

export type { PromoBannerItem, TrainingCategoryItem };

export interface AttendanceSubmitResult {
  success: boolean;
  message: string;
  sessionTitle?: string;
  checkedInAt: string;
}

export interface CertificateVerifyResult {
  valid: boolean;
  certificateNumber: string;
  holderName: string;
  trainingTitle: string;
  issuedAt: string;
  status: 'ISSUED' | 'REVOKED' | 'NOT_FOUND';
}

export interface HomeBannerViewItem extends PromoBannerItem {
  imageUrl?: string | null;
  trainingId?: string;
}

export interface HomeTrainingViewItem {
  id: string;
  code?: string;
  title: string;
  slug: string;
  category: string;
  date: string;
  startDateIso?: string | null;
  time: string;
  location: string;
  mode: string;
  duration: string;
  level: string;
  trainer: string;
  trainerRole: string;
  trainerAvatarUrl: string | null;
  organizer: string;
  status: string;
  rawStatus?: string;
  batchLabel?: string | null;
  quota: number;
  registered: number;
  certificate: boolean;
  description: string;
  imageUrl: string | null;
  isEnrolled?: boolean;
  enrollmentStatus?: string | null;
}

const ORIGIN_URL = ENV.API_URL.replace(/\/api$/, '');

export function resolveMediaUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('ph://')
  ) {
    return trimmed;
  }
  return `${ORIGIN_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

function formatDateId(iso?: string | null): string {
  if (!iso) return 'Jadwal Menyusul';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Jadwal Menyusul';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function formatMethodId(raw?: string | null): string {
  const val = (raw || '').trim().toUpperCase();
  if (val === 'ONLINE' || val === 'DARING') return 'Online';
  if (val === 'HYBRID') return 'Hybrid';
  return 'Offline';
}

function formatLevelId(raw?: string | null): string {
  const val = (raw || '').trim().toUpperCase();
  if (val === 'ADVANCED' || val.includes('LANJUT')) return 'Lanjutan';
  if (val === 'INTERMEDIATE' || val.includes('MENENGAH')) return 'Menengah';
  return 'Pemula';
}

function formatStatusId(raw?: string | null): string {
  const val = (raw || '').trim().toUpperCase();
  if (val === 'COMPLETED' || val === 'CANCELLED' || val === 'CLOSED') return 'Selesai';
  if (val === 'ONGOING') return 'Berjalan';
  return 'Dibuka';
}

const CATEGORY_STYLE_PALETTE = [
  { iconName: 'laptop', accentColor: '#0F9D8A', softBg: '#E6F6F3' },
  { iconName: 'storefront-outline', accentColor: '#0284C7', softBg: '#E0F2FE' },
  { iconName: 'bullhorn-outline', accentColor: '#0D9488', softBg: '#CCFBF1' },
  { iconName: 'cash-multiple', accentColor: '#16A34A', softBg: '#DCFCE7' },
  { iconName: 'factory', accentColor: '#D97706', softBg: '#FEF3C7' },
  { iconName: 'file-document-edit-outline', accentColor: '#7C3AED', softBg: '#EDE9FE' },
] as const;

function pickCategoryStyle(name: string, index: number) {
  const lower = name.toLowerCase();
  if (lower.includes('musik')) {
    return { iconName: 'music-note-outline', accentColor: '#DB2777', softBg: '#FCE7F3' };
  }
  if (lower.includes('pertanian')) {
    return { iconName: 'sprout-outline', accentColor: '#16A34A', softBg: '#DCFCE7' };
  }
  if (lower.includes('pariwisata')) {
    return { iconName: 'compass-outline', accentColor: '#0284C7', softBg: '#E0F2FE' };
  }
  if (lower.includes('pemasaran')) {
    return { iconName: 'bullhorn-outline', accentColor: '#0D9488', softBg: '#CCFBF1' };
  }
  if (lower.includes('keuangan')) {
    return { iconName: 'cash-multiple', accentColor: '#16A34A', softBg: '#DCFCE7' };
  }
  if (lower.includes('administrasi') || lower.includes('kantor')) {
    return { iconName: 'file-document-edit-outline', accentColor: '#7C3AED', softBg: '#EDE9FE' };
  }
  if (lower.includes('industri') || lower.includes('manufaktur')) {
    return { iconName: 'factory', accentColor: '#D97706', softBg: '#FEF3C7' };
  }
  if (lower.includes('keterampilan')) {
    return { iconName: 'briefcase-outline', accentColor: '#0284C7', softBg: '#E0F2FE' };
  }
  if (lower.includes('wirausaha') && lower.includes('digital')) {
    return { iconName: 'shopping-outline', accentColor: '#0F9D8A', softBg: '#E6F6F3' };
  }
  if (lower.includes('wirausaha')) {
    return { iconName: 'lightbulb-on-outline', accentColor: '#D97706', softBg: '#FEF3C7' };
  }
  if (lower.includes('digital') || lower.includes('tekno')) {
    return { iconName: 'laptop', accentColor: '#0F9D8A', softBg: '#E6F6F3' };
  }
  if (lower.includes('umkm') || lower.includes('usaha')) {
    return { iconName: 'storefront-outline', accentColor: '#0D9488', softBg: '#CCFBF1' };
  }
  return CATEGORY_STYLE_PALETTE[index % CATEGORY_STYLE_PALETTE.length];
}

const BANNER_THEMES = [
  { accentColor: '#0F9D8A', softBg: '#E6F6F3', iconName: 'school-outline' },
  { accentColor: '#0284C7', softBg: '#E0F2FE', iconName: 'bullhorn-outline' },
  { accentColor: '#D97706', softBg: '#FEF3C7', iconName: 'shield-check-outline' },
] as const;

function mapCatalogItemToHomeItem(item: Training): HomeTrainingViewItem {
  const leadTrainer = item.instructors?.[0];
  return {
    id: item.id,
    code: item.code,
    title: item.title,
    slug: item.code.toLowerCase(),
    category: item.categoryName || 'Umum',
    date: formatDateId(item.startDate),
    startDateIso: item.startDate ?? null,
    time: '08.00–16.00 WITA',
    location: item.method === 'ONLINE' ? 'Daring (Online)' : 'Banjarbaru',
    mode: formatMethodId(item.method),
    duration: 'Terjadwal',
    level: formatLevelId(item.level),
    trainer: leadTrainer?.fullName || 'Tim Instruktur Natata',
    trainerRole: leadTrainer?.specialization || 'Instruktur Pelatihan',
    trainerAvatarUrl: resolveMediaUrl(leadTrainer?.avatarUrl),
    organizer: 'Natata Learning',
    status: formatStatusId(item.status),
    rawStatus: item.status,
    batchLabel: item.batchLabel ?? null,
    quota: item.quota ?? 0,
    registered: item.participantCount ?? 0,
    certificate: true,
    description: item.shortDescription || '',
    imageUrl: resolveMediaUrl(item.coverUrl),
    isEnrolled: Boolean(item.isEnrolled),
    enrollmentStatus:
      (item as Training & { enrollmentStatus?: string | null }).enrollmentStatus ?? null,
  };
}

function inferCategoryFromText(
  title: string,
  description: string,
  rawCategory?: string | null
): string {
  const cleanRaw = (rawCategory || '').trim();
  if (cleanRaw && cleanRaw.toLowerCase() !== 'umum') {
    return cleanRaw;
  }

  const text = `${title} ${description}`.toLowerCase();

  if (text.includes('k3') || text.includes('keselamatan kerja') || text.includes('industri')) {
    return 'Industri & Manufaktur';
  }
  if (text.includes('administrasi') || text.includes('perkantoran')) {
    return 'Administrasi & Perkantoran';
  }
  if (
    text.includes('digital marketing') ||
    text.includes('seo') ||
    text.includes('konten kreator') ||
    text.includes('pemasaran')
  ) {
    return 'Pemasaran';
  }
  if (
    text.includes('web') ||
    text.includes('rest api') ||
    text.includes('basis data') ||
    text.includes('sistem informasi')
  ) {
    return 'Teknologi & Digital';
  }
  if (
    text.includes('arus kas') ||
    text.includes('laporan keuangan') ||
    text.includes('akuntansi')
  ) {
    return 'Keuangan';
  }
  if (
    text.includes('hpp') ||
    text.includes('manajemen produksi') ||
    text.includes('kesiapan pembiayaan')
  ) {
    return 'Manajemen Usaha & UMKM';
  }
  if (
    text.includes('bootcamp') ||
    text.includes('kemasan') ||
    text.includes('koperasi modern')
  ) {
    return 'Kewirausahaan & Digital';
  }
  if (text.includes('kewirausahaan') || text.includes('model bisnis')) {
    return 'Kewirausahaan';
  }
  if (
    text.includes('musik') ||
    text.includes('alat musik') ||
    text.includes('keterampilan')
  ) {
    return 'Keterampilan Kerja';
  }
  if (text.includes('umkm')) {
    return 'Manajemen Usaha & UMKM';
  }

  return cleanRaw || 'Umum';
}

function mapPublicTrainingToHomeItem(item: PublicTrainingItem): HomeTrainingViewItem {
  return {
    id: item.id,
    title: item.title,
    slug: item.slug,
    category: inferCategoryFromText(item.title, item.description || '', item.category),
    date: item.date || 'Jadwal Menyusul',
    startDateIso: null,
    time: item.time || '09.00–15.00 WITA',
    location: item.location || 'Banjarbaru',
    mode: item.mode || 'Offline',
    duration: item.duration || '1 Hari',
    level: item.level || 'Pemula',
    trainer: item.trainer || 'Tim Instruktur',
    trainerRole: item.trainerRole || 'Instruktur Pelatihan',
    trainerAvatarUrl: null,
    organizer: item.organizer || 'Natata Learning',
    status: item.status || 'Dibuka',
    quota: item.quota ?? 0,
    registered: item.registered ?? 0,
    certificate: Boolean(item.certificate),
    description: item.description || '',
    imageUrl: resolveMediaUrl(item.image),
  };
}

export const participantService = {
  /**
   * Mengambil banner promosi dari `GET /api/public/trainings/promotion`.
   */
  async getHomeBanners(): Promise<HomeBannerViewItem[]> {
    try {
      const res = await apiClient.get<ApiResponse<PromotionTrainingPublicItem[]>>(
        '/public/trainings/promotion'
      );
      const rows = res.data?.data;
      if (Array.isArray(rows)) {
        return rows.slice(0, 5).map((item, idx) => {
          const theme = BANNER_THEMES[idx % BANNER_THEMES.length];
          return {
            id: item.id,
            trainingId: item.id,
            title: item.title,
            subtitle:
              item.promotionDescription ||
              item.bannerDescription ||
              item.shortDescription ||
              `${item.category?.name || 'Pelatihan'} • ${item.batchLabel || 'Terbuka untuk Peserta'}`,
            ctaLabel: item.ctaLabel || 'Lihat Detail',
            badgeText:
              item.promoBadge ||
              (item.showcaseStatus === 'COMING_SOON' ? 'Segera Hadir' : 'Unggulan'),
            accentColor: theme.accentColor,
            softBg: theme.softBg,
            iconName: theme.iconName,
            imageUrl: resolveMediaUrl(item.bannerUrl || item.coverUrl),
          };
        });
      }
    } catch {
      // Kembalikan array kosong bila belum ada promosi atau gagal muat
    }

    return [];
  },

  /**
   * Mengambil seluruh kategori pelatihan aktif dari `GET /api/training-categories`.
   */
  async getAllCategories(): Promise<TrainingCategoryItem[]> {
    try {
      const res = await apiClient.get<ApiResponse<TrainingCategoryDTO[]>>('/training-categories');
      const rows = res.data?.data;
      if (Array.isArray(rows) && rows.length > 0) {
        const activeRows = rows.filter(
          c => c.isActive !== false && c.status !== 'inactive'
        );
        const list = activeRows.length > 0 ? activeRows : rows;

        const sorted = [...list].sort(
          (a, b) => (b.totalTrainings ?? 0) - (a.totalTrainings ?? 0)
        );

        return sorted.map((cat, idx) => {
          const palette = pickCategoryStyle(cat.name, idx);
          return {
            id: String(cat.id),
            title: cat.name,
            slug: cat.slug,
            description: cat.description ?? null,
            totalTrainings: cat.totalTrainings ?? 0,
            totalParticipants: cat.totalParticipants ?? 0,
            iconName: palette.iconName,
            accentColor: palette.accentColor,
            softBg: palette.softBg,
          };
        });
      }
    } catch {
      // Kembalikan kosong bila gagal
    }

    return [];
  },

  async getHomeCategories(): Promise<{
    preview: TrainingCategoryItem[];
    totalCount: number;
  }> {
    const all = await this.getAllCategories();
    return {
      preview: all.slice(0, 6),
      totalCount: all.length,
    };
  },

  /**
   * Mengambil daftar pengumuman dari `GET /api/announcements` (terautentikasi)
   * atau `GET /api/public/announcements`.
   */
  async getPublicAnnouncements(): Promise<PublicAnnouncementItem[]> {
    try {
      const res = await apiClient.get<ApiResponse<PublicAnnouncementItem[]>>('/announcements');
      if (Array.isArray(res.data?.data)) {
        return res.data.data.map(item => ({
          ...item,
          imageUrl: resolveMediaUrl(item.imageUrl),
        }));
      }
    } catch {
      // Fallback ke endpoint publik
    }

    try {
      const res = await apiClient.get<ApiResponse<PublicAnnouncementItem[]>>(
        '/public/announcements'
      );
      if (Array.isArray(res.data?.data)) {
        return res.data.data.map(item => ({
          ...item,
          imageUrl: resolveMediaUrl(item.imageUrl),
        }));
      }
    } catch {
      // Kembalikan kosong bila offline
    }

    return [];
  },

  async markAnnouncementRead(announcementId?: string): Promise<void> {
    await apiClient.post(
      '/announcements/read',
      announcementId ? { announcementId } : { all: true }
    );
  },

  /**
   * Mengambil daftar pelatihan untuk Beranda (`GET /api/participant/catalog`).
   */
  async getHomeTrainings(): Promise<{
    items: HomeTrainingViewItem[];
    fromApi: boolean;
  }> {
    try {
      const catalogRes = await apiClient.get<ApiResponse<Training[]>>('/participant/catalog');
      const catalogRows = catalogRes.data?.data;
      if (Array.isArray(catalogRows)) {
        const sortedLatest = [...catalogRows].sort((a, b) => {
          const da = a.startDate ? new Date(a.startDate).getTime() : 0;
          const db = b.startDate ? new Date(b.startDate).getTime() : 0;
          return db - da;
        });

        return {
          items: sortedLatest.map(mapCatalogItemToHomeItem),
          fromApi: true,
        };
      }
    } catch {
      // Lanjut ke endpoint publik
    }

    try {
      const res = await apiClient.get<ApiResponse<PublicTrainingItem[]>>('/public/trainings');
      const rows = res.data?.data;
      if (Array.isArray(rows)) {
        return {
          items: rows.map(mapPublicTrainingToHomeItem),
          fromApi: true,
        };
      }
    } catch {
      // Tidak tersedia
    }

    return {
      items: [],
      fromApi: false,
    };
  },

  /**
   * Mendaftar pelatihan dari katalog (`POST /api/participant/trainings/[id]/enroll`).
   */
  async enrollTraining(trainingId: string): Promise<{ message: string }> {
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/enroll`
      );
      return {
        message: res.data?.message || 'Pendaftaran pelatihan berhasil diajukan.',
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal mendaftar ke pelatihan ini.'));
    }
  },

  async getHeaderBadges(): Promise<{ unreadNotifications: number; unreadChats: number }> {
    try {
      const [notifRes, chatRes] = await Promise.allSettled([
        apiClient.get<ApiResponse<ClientNotificationItem[]>>('/notifications?limit=20'),
        apiClient.get<{ success?: boolean; unreadCount?: number }>('/chat/unread'),
      ]);

      const notifList =
        notifRes.status === 'fulfilled' && Array.isArray(notifRes.value.data?.data)
          ? notifRes.value.data.data
          : [];
      const unreadNotifications = notifList.filter(n => !n.read).length;
      const unreadChats =
        chatRes.status === 'fulfilled' ? chatRes.value.data?.unreadCount ?? 0 : 0;

      return {
        unreadNotifications,
        unreadChats,
      };
    } catch {
      return { unreadNotifications: 0, unreadChats: 0 };
    }
  },

  async getCatalogTrainings(): Promise<Training[]> {
    const res = await apiClient.get<ApiResponse<Training[]>>('/participant/catalog');
    return Array.isArray(res.data?.data) ? res.data.data : [];
  },

  async getMyEnrollments(): Promise<Enrollment[]> {
    try {
      const res = await apiClient.get<ApiResponse<Enrollment[]>>('/participant/trainings');
      if (Array.isArray(res.data?.data)) {
        return res.data.data.map(item => ({
          ...item,
          coverUrl: resolveMediaUrl(item.coverUrl),
          instructors: (item.instructors ?? []).map(inst => ({
            ...inst,
            avatarUrl: resolveMediaUrl(inst.avatarUrl),
          })),
        }));
      }
      return [];
    } catch {
      return [];
    }
  },

  async getMyCertificates(): Promise<Certificate[]> {
    try {
      const res = await apiClient.get<ApiResponse<Certificate[]>>('/participant/certificates');
      return Array.isArray(res.data?.data) ? res.data.data : [];
    } catch {
      return [];
    }
  },

  async getActiveAttendanceSessions(): Promise<ActiveAttendanceOverviewItem[]> {
    const enrollments = await this.getMyEnrollments();
    if (enrollments.length === 0) return [];

    const candidates = enrollments.slice(0, 8);
    const settled = await Promise.allSettled(
      candidates.map(e => this.getTrainingAttendanceState(e.id))
    );

    const activeList: ActiveAttendanceOverviewItem[] = [];
    settled.forEach((res, idx) => {
      if (res.status === 'fulfilled' && res.value.activeSession?.isAttendanceWindowOpen) {
        const st = res.value;
        activeList.push({
          trainingId: candidates[idx].id,
          trainingCode: st.training.code,
          trainingTitle: st.training.title,
          sessionNumber: st.activeSession!.sessionNumber,
          sessionTitle: st.activeSession!.title,
          location: st.activeSession!.location,
          alreadyCheckedIn: Boolean(st.myAttendance),
        });
      }
    });

    return activeList;
  },

  async submitQuickAttendance(params: {
    codeOrQr: string;
    trainingId?: string;
    method: 'QR_CODE' | 'ATTENDANCE_CODE';
  }): Promise<AttendanceSubmitResult> {
    const raw = params.codeOrQr.trim();
    if (!raw) {
      throw new Error('Kode absensi atau QR tidak boleh kosong.');
    }

    const parsed = parseUniversalQr(raw);
    const cleanCode = parsed.kind === 'ATTENDANCE' ? parsed.code : raw;
    const targetTrainingId =
      params.trainingId ||
      (parsed.kind === 'ATTENDANCE' ? parsed.trainingId : undefined);

    // Jika trainingId diketahui langsung, kirim ke endpoint kelas tersebut
    if (targetTrainingId) {
      try {
        const res = await apiClient.post<ApiResponse<{ sessionTitle?: string }>>(
          `/participant/trainings/${encodeURIComponent(targetTrainingId)}/learning/attendance`,
          {
            code: cleanCode,
            method: params.method,
          }
        );

        return {
          success: true,
          message: res.data?.message || 'Kehadiran sesi berhasil dicatat.',
          sessionTitle: res.data?.data?.sessionTitle,
          checkedInAt: new Date().toISOString(),
        };
      } catch (error) {
        throw new Error(
          getApiErrorMessage(
            error,
            'Anda tidak terdaftar pada pelatihan ini atau kode absensi tidak sesuai.'
          )
        );
      }
    }

    // 1. Coba endpoint quick-scan otomatis (resolve code lintas kelas di server)
    try {
      const quickRes = await apiClient.post<
        ApiResponse<{ sessionTitle?: string; trainingTitle?: string }>
      >('/participant/attendance/quick-scan', {
        code: cleanCode,
        method: params.method,
      });

      if (quickRes.data?.success) {
        return {
          success: true,
          message: quickRes.data?.message || 'Kehadiran sesi berhasil dicatat.',
          sessionTitle:
            quickRes.data?.data?.sessionTitle ||
            quickRes.data?.data?.trainingTitle,
          checkedInAt: new Date().toISOString(),
        };
      }
    } catch (quickErr: unknown) {
      const status = (quickErr as { response?: { status?: number } })?.response?.status;
      if (status && status !== 404 && status !== 405 && status !== 400) {
        // Error spesifik dari quick-scan (misal peserta tidak terdaftar / sudah absen)
        throw new Error(
          getApiErrorMessage(
            quickErr,
            'Kode absensi tidak valid atau Anda tidak terdaftar pada sesi ini.'
          )
        );
      }
    }

    // 2. Fallback otomatis: cocokkan kode ke seluruh pelatihan yang diikuti peserta
    const enrollments = await this.getMyEnrollments();
    if (enrollments.length === 0) {
      throw new Error('Anda belum terdaftar pada pelatihan mana pun.');
    }

    const ordered = [...enrollments].sort((a, b) => {
      const aScore = a.status === 'ONGOING' ? 0 : 1;
      const bScore = b.status === 'ONGOING' ? 0 : 1;
      return aScore - bScore;
    });

    let alreadyCheckedInMsg: string | null = null;

    for (const enrollment of ordered) {
      try {
        const res = await apiClient.post<ApiResponse<{ sessionTitle?: string }>>(
          `/participant/trainings/${encodeURIComponent(enrollment.id)}/learning/attendance`,
          {
            code: cleanCode,
            method: params.method,
          }
        );

        return {
          success: true,
          message: res.data?.message || `Kehadiran di ${enrollment.title} berhasil dicatat.`,
          sessionTitle: res.data?.data?.sessionTitle || enrollment.title,
          checkedInAt: new Date().toISOString(),
        };
      } catch (err) {
        const msg = getApiErrorMessage(err, '').toLowerCase();
        if (msg.includes('sudah') && (msg.includes('hadir') || msg.includes('absen'))) {
          alreadyCheckedInMsg = `Anda sudah tercatat hadir pada sesi ${enrollment.title}.`;
        }
      }
    }

    if (alreadyCheckedInMsg) {
      return {
        success: true,
        message: alreadyCheckedInMsg,
        checkedInAt: new Date().toISOString(),
      };
    }

    throw new Error(
      'Kode absensi tidak cocok dengan pelatihan Anda atau Anda tidak terdaftar pada sesi tersebut.'
    );
  },

  async verifyCertificateCode(rawCode: string): Promise<CertificateVerifyResult> {
    const code = rawCode.trim();
    if (!code) {
      throw new Error('Masukkan nomor atau kode ID sertifikat.');
    }

    try {
      const res = await apiClient.get<{
        success: boolean;
        valid?: boolean;
        message?: string;
        data?: {
          valid?: boolean;
          certificateNumber?: string;
          holderName?: string;
          participantName?: string;
          trainingTitle?: string;
          issuedAt?: string;
          status?: string;
        };
      }>(`/certificates/verify/${encodeURIComponent(code)}`);

      const data = res.data?.data;
      if (!res.data?.success || !data) {
        return {
          valid: false,
          certificateNumber: code.toUpperCase(),
          holderName: '-',
          trainingTitle: '-',
          issuedAt: '-',
          status: 'NOT_FOUND',
        };
      }

      const rawStatus = (data.status || 'ISSUED').toUpperCase();
      return {
        valid: data.valid ?? rawStatus === 'ISSUED',
        certificateNumber: data.certificateNumber || code.toUpperCase(),
        holderName: data.holderName || data.participantName || '-',
        trainingTitle: data.trainingTitle || '-',
        issuedAt: data.issuedAt || '',
        status:
          rawStatus === 'REVOKED'
            ? 'REVOKED'
            : rawStatus === 'ISSUED'
            ? 'ISSUED'
            : 'NOT_FOUND',
      };
    } catch (error) {
      throw new Error(
        getApiErrorMessage(error, 'Sertifikat tidak ditemukan atau tidak valid.')
      );
    }
  },

  /**
   * Statistik singkat akun peserta (`GET /api/participant/stats`).
   */
  async getParticipantStats(): Promise<ParticipantStats> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantStats>>('/participant/stats');
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
    } catch {
      // Lanjut hitung dari daftar pelatihan & riwayat jika perlu
    }

    try {
      const [trainings, history] = await Promise.all([
        this.getMyEnrollments(),
        this.getParticipantHistory(),
      ]);

      const historyItems = history.items ?? [];
      const passed = historyItems.filter(
        h => h.isPassed === true || h.assessmentStatus === 'PASSED'
      ).length;
      const failed = historyItems.filter(
        h =>
          h.isPassed === false ||
          h.assessmentStatus === 'FAILED' ||
          h.attendanceStatus === 'CANCELLED'
      ).length;
      const inProgress = trainings.filter(
        t => t.status !== 'COMPLETED' && t.attendanceStatus !== 'COMPLETED'
      ).length;
      const total = Math.max(trainings.length, passed + failed + inProgress);

      return {
        total,
        inProgress,
        passed,
        failed,
        certificatesIssued: history.summary?.certificatesIssued ?? 0,
        averageScore: history.summary?.averageScore ?? null,
      };
    } catch {
      return {
        total: 0,
        inProgress: 0,
        passed: 0,
        failed: 0,
        certificatesIssued: 0,
        averageScore: null,
      };
    }
  },

  /**
   * Mengambil data diri lengkap peserta (`GET /api/participant/profile`).
   */
  async getParticipantProfile(): Promise<ParticipantProfileDetail> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantProfileDetail>>('/participant/profile');
      if (res.data?.success && res.data?.data) {
        const profile = res.data.data;
        const requiredValues = [
          profile.user?.fullName,
          profile.baseProfile?.nik,
          profile.baseProfile?.phone,
          profile.baseProfile?.gender,
          profile.participantProfile?.education,
          profile.baseProfile?.address,
        ];
        const filled = requiredValues.filter(v => Boolean(String(v ?? '').trim())).length;
        return {
          ...profile,
          baseProfile: {
            ...profile.baseProfile,
            avatarUrl: resolveMediaUrl(profile.baseProfile?.avatarUrl) || '',
          },
          documents: Array.isArray(profile.documents)
            ? profile.documents.map(doc => ({
                ...doc,
                fileUrl: resolveMediaUrl(doc.fileUrl) || doc.fileUrl,
              }))
            : [],
          completionPercent: Math.round((filled / requiredValues.length) * 100),
        };
      }
      throw new Error(res.data?.message || 'Profil peserta tidak ditemukan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat profil peserta.'));
    }
  },

  /**
   * Memperbarui data diri & upload dokumen peserta (`PATCH /api/participant/profile`).
   */
  async updateParticipantProfile(payload: {
    fullName: string;
    nik: string;
    phone: string;
    gender: string;
    education: string;
    address: string;
    birthPlace?: string;
    birthDate?: string;
    maritalStatus?: string;
    religion?: string;
    provinceCode?: string;
    regencyCode?: string;
    districtCode?: string;
    villageCode?: string;
    provinceName?: string;
    regencyName?: string;
    districtName?: string;
    villageName?: string;
    postalCode?: string;
    major?: string;
    graduationYear?: string;
    institution?: string;
    occupation?: string;
    companyName?: string;
    position?: string;
    businessName?: string;
    businessField?: string;
    interest?: string;
    purpose?: string;
    motivation?: string;
    avatarDataUrl?: string;
    files?: Partial<
      Record<'ktp' | 'ijazah' | 'sertifikat', { uri: string; name: string; type: string }>
    >;
    removedSlotKeys?: ('ktp' | 'ijazah' | 'sertifikat')[];
  }): Promise<{ message: string }> {
    const { files, removedSlotKeys, ...jsonPayload } = payload;

    try {
      const hasFiles =
        files && Object.values(files).some(f => Boolean(f && f.uri));

      if (hasFiles) {
        const formData = new FormData();
        formData.append(
          'payload',
          JSON.stringify({
            ...jsonPayload,
            ...(removedSlotKeys?.length ? { removedSlotKeys } : {}),
          })
        );

        const fieldMap: Record<'ktp' | 'ijazah' | 'sertifikat', string> = {
          ktp: 'doc_ktp',
          ijazah: 'doc_ijazah',
          sertifikat: 'doc_sertifikat',
        };

        (['ktp', 'ijazah', 'sertifikat'] as const).forEach(slotKey => {
          const file = files?.[slotKey];
          if (file?.uri) {
            formData.append(
              fieldMap[slotKey],
              {
                uri: file.uri,
                name: file.name,
                type: file.type,
              } as unknown as Blob
            );
          }
        });

        const res = await apiClient.patch<ApiResponse<unknown>>('/participant/profile', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        return {
          message: res.data?.message || 'Data diri dan dokumen berhasil disimpan.',
        };
      }

      const res = await apiClient.patch<ApiResponse<unknown>>('/participant/profile', {
        ...jsonPayload,
        ...(removedSlotKeys?.length ? { removedSlotKeys } : {}),
      });
      return {
        message: res.data?.message || 'Data diri berhasil disimpan.',
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal menyimpan data diri peserta.'));
    }
  },

  /**
   * Mengubah foto profil peserta (`PATCH /api/participant/profile` atau fallback `/api/account/profile`).
   */
  async updateProfileAvatar(
    fullName: string,
    avatarDataUrl: string
  ): Promise<{ message: string }> {
    const cleanName = fullName.trim() || 'Peserta';
    try {
      const res = await apiClient.patch<ApiResponse<unknown>>('/participant/profile', {
        fullName: cleanName,
        avatarDataUrl,
      });
      return {
        message: res.data?.message || 'Foto profil berhasil diperbarui.',
      };
    } catch {
      try {
        const res = await apiClient.patch<ApiResponse<unknown>>('/account/profile', {
          fullName: cleanName,
          avatarDataUrl,
        });
        return {
          message: res.data?.message || 'Foto profil akun berhasil diperbarui.',
        };
      } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Gagal memperbarui foto profil.'));
      }
    }
  },

  /**
   * Mengambil riwayat pelatihan peserta (`GET /api/participant/history`).
   */
  async getParticipantHistory(): Promise<ParticipantHistoryPayload> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantHistoryPayload>>(
        '/participant/history'
      );
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
    } catch {
      // Kembalikan kosong jika belum ada riwayat
    }

    return {
      summary: {
        totalCompleted: 0,
        passedCount: 0,
        certificatesIssued: 0,
        averageScore: null,
      },
      items: [],
    };
  },

  /**
   * Mengambil riwayat survei pascapelatihan (`GET /api/participant/surveys/history`).
   */
  async getPostTrainingSurveys(): Promise<PostTrainingSurveyHistoryItem[]> {
    try {
      const res = await apiClient.get<ApiResponse<PostTrainingSurveyHistoryItem[]>>(
        '/participant/surveys/history'
      );
      return Array.isArray(res.data?.data) ? res.data.data : [];
    } catch {
      return [];
    }
  },

  async submitPostTrainingSurvey(params: {
    surveyId: string;
    trainingId: string;
    employmentStatus: string;
    satisfactionScore: number;
    businessProgressNote: string;
  }): Promise<{ message: string }> {
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        `/participant/trainings/${encodeURIComponent(params.trainingId)}/learning/post-training`,
        {
          sessionId: params.surveyId,
          employmentStatus: params.employmentStatus,
          satisfactionScore: params.satisfactionScore,
          businessProgressNote: params.businessProgressNote,
        }
      );
      return {
        message: res.data?.message || 'Survei pascapelatihan berhasil dikirim.',
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal mengirim survei pascapelatihan.'));
    }
  },

  /**
   * Mengambil daftar pelatihan yang ditandai (`GET /api/participant/bookmarks`).
   */
  async getBookmarks(): Promise<BookmarkedTrainingItem[]> {
    try {
      const res = await apiClient.get<ApiResponse<BookmarkedTrainingItem[]>>(
        '/participant/bookmarks'
      );
      if (Array.isArray(res.data?.data)) {
        return res.data.data.map(b => ({
          ...b,
          coverUrl: resolveMediaUrl(b.coverUrl),
        }));
      }
      return [];
    } catch {
      return [];
    }
  },

  async removeBookmark(trainingId: string): Promise<void> {
    await apiClient.delete(`/participant/bookmarks/${encodeURIComponent(trainingId)}`);
  },

  async toggleBookmark(
    training: HomeTrainingViewItem,
    currentlyBookmarked?: boolean
  ): Promise<boolean> {
    let isMarked = currentlyBookmarked;
    if (isMarked === undefined) {
      const list = await this.getBookmarks();
      isMarked = list.some(b => b.trainingId === training.id);
    }

    if (isMarked) {
      await this.removeBookmark(training.id);
      return false;
    }

    await apiClient.post('/participant/bookmarks', { trainingId: training.id });
    return true;
  },

  /**
   * Status & pendaftaran Face ID Absensi (`GET/POST/DELETE /api/participant/face-biometric`).
   */
  async getFaceBiometricStatus(): Promise<FaceBiometricStatus> {
    try {
      const res = await apiClient.get<
        ApiResponse<FaceBiometricStatus & { isRegistered?: boolean }>
      >('/participant/face-biometric');
      const data = res.data?.data;
      if (res.data?.success && data) {
        return {
          ...data,
          hasRegisteredFace: Boolean(
            data.isRegistered ?? data.hasRegisteredFace ?? data.registered
          ),
          sampleCount: Number(data.sampleCount ?? data.samplesCount ?? 0),
          poseLabels: data.poseLabels ?? [],
        };
      }
    } catch {
      // Belum terdaftar
    }

    return {
      hasRegisteredFace: false,
      registered: false,
      isActive: false,
      sampleCount: 0,
      samplesCount: 0,
      enrollmentCount: 0,
      poseLabels: [],
      registeredAt: null,
      updatedAt: null,
    };
  },

  async registerFaceBiometric(
    descriptors: number[][],
    poseLabels: string[] = [
      'Depan',
      'Serong Kiri',
      'Serong Kanan',
      'Dongak Atas',
      'Tunduk Bawah',
    ],
    photos?: string[]
  ): Promise<FaceBiometricStatus> {
    try {
      const res = await apiClient.post<ApiResponse<FaceBiometricStatus>>(
        '/participant/face-biometric',
        {
          descriptors,
          poseLabels,
          ...(photos?.length ? { photos, photoBase64: photos[0] } : {}),
        }
      );
      const data = res.data?.data;
      return {
        hasRegisteredFace: Boolean(data?.hasRegisteredFace ?? data?.registered ?? true),
        registered: Boolean(data?.registered ?? data?.hasRegisteredFace ?? true),
        isActive: data?.isActive ?? true,
        sampleCount: Number(data?.sampleCount ?? data?.samplesCount ?? poseLabels.length),
        enrollmentCount: data?.enrollmentCount ?? 1,
        poseLabels: data?.poseLabels ?? poseLabels,
        registeredAt: data?.registeredAt ?? new Date().toISOString(),
        updatedAt: data?.updatedAt ?? new Date().toISOString(),
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal menyimpan data biometrik wajah.'));
    }
  },

  async deleteFaceBiometric(): Promise<void> {
    await apiClient.delete('/participant/face-biometric');
  },

  /**
   * Daftar perangkat & sesi login (`GET /api/account/sessions`).
   */
  async getUserSessions(): Promise<UserSessionItem[]> {
    try {
      const res = await apiClient.get<ApiResponse<UserSessionItem[]>>('/account/sessions');
      return Array.isArray(res.data?.data) ? res.data.data : [];
    } catch {
      return [];
    }
  },

  /**
   * Mengubah kata sandi akun (`PATCH /api/account/password`).
   */
  async changePassword(payload: ChangePasswordPayload): Promise<{ message: string }> {
    try {
      const res = await apiClient.patch<ApiResponse<unknown>>('/account/password', payload);
      return { message: res.data?.message || 'Kata sandi berhasil diperbarui.' };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memperbarui kata sandi.'));
    }
  },

  /* ============================================================
     NOTIFIKASI APLIKASI (`/api/notifications`)
     ============================================================ */
  async getNotifications(): Promise<ClientNotificationItem[]> {
    try {
      const res = await apiClient.get<ApiResponse<ClientNotificationItem[]>>(
        '/notifications?limit=30'
      );
      if (Array.isArray(res.data?.data)) {
        return res.data.data.map(n => ({
          ...n,
          avatarImage: resolveMediaUrl(n.avatarImage) || undefined,
        }));
      }
      return [];
    } catch {
      return [];
    }
  },

  async markNotificationRead(id: string): Promise<void> {
    await apiClient.patch('/notifications', { id, read: true });
  },

  async markAllNotificationsRead(): Promise<void> {
    await apiClient.patch('/notifications', { markAll: true, read: true });
  },

  async dismissNotification(id: string): Promise<void> {
    await apiClient.delete(`/notifications/${encodeURIComponent(id)}`);
  },

  /* ============================================================
     CHAT ALA WHATSAPP (`/api/chat/*`)
     ============================================================ */
  async getChatWorkspace(): Promise<ChatWorkspacePayload> {
    try {
      const res = await apiClient.get<ApiResponse<ChatWorkspacePayload>>('/chat/rooms?sync=1');
      if (res.data?.success && res.data?.data) {
        const ws = res.data.data;
        return {
          ...ws,
          currentUser: {
            ...ws.currentUser,
            avatarUrl: resolveMediaUrl(ws.currentUser?.avatarUrl),
          },
          rooms: (ws.rooms ?? []).map(r => ({
            ...r,
            avatarUrl: resolveMediaUrl(r.avatarUrl),
            peerUser: r.peerUser
              ? { ...r.peerUser, avatarUrl: resolveMediaUrl(r.peerUser.avatarUrl) }
              : null,
          })),
        };
      }
    } catch {
      // Kembalikan workspace kosong
    }

    return {
      currentUser: {
        id: '',
        fullName: 'Peserta',
        email: null,
        avatarUrl: null,
        roleKey: 'PARTICIPANT',
        roleLabel: 'Peserta',
        about: '',
      },
      rooms: [],
      trainings: [],
      totalUnreadCount: 0,
    };
  },

  async getChatContacts(q?: string): Promise<ChatContactItem[]> {
    try {
      const res = await apiClient.get<ApiResponse<ChatContactItem[]>>('/chat/contacts', {
        params: q ? { q } : undefined,
      });
      if (Array.isArray(res.data?.data)) {
        return res.data.data.map(c => ({
          ...c,
          avatarUrl: resolveMediaUrl(c.avatarUrl),
        }));
      }
      return [];
    } catch {
      return [];
    }
  },

  async openOrCreateChatRoom(params: {
    targetUserId?: string;
    trainingId?: string;
    type?: 'DIRECT' | 'TRAINING_GROUP';
  }): Promise<{ roomId: string }> {
    try {
      const res = await apiClient.post<ApiResponse<{ roomId?: string; id?: string }>>(
        '/chat/rooms',
        params
      );
      const roomId = res.data?.data?.roomId || res.data?.data?.id;
      if (roomId) {
        return { roomId };
      }
      throw new Error(res.data?.message || 'Gagal membuka ruang obrolan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal membuka ruang obrolan.'));
    }
  },

  async getChatMessages(roomId: string): Promise<ChatMessageItem[]> {
    try {
      const res = await apiClient.get<ApiResponse<ChatMessageItem[]>>(
        `/chat/rooms/${encodeURIComponent(roomId)}/messages`
      );
      if (Array.isArray(res.data?.data)) {
        return res.data.data.map(m => ({
          ...m,
          senderAvatarUrl: resolveMediaUrl(m.senderAvatarUrl),
          attachmentUrl: resolveMediaUrl(m.attachmentUrl),
        }));
      }
      return [];
    } catch {
      return [];
    }
  },

  async uploadChatMedia(file: {
    uri: string;
    name: string;
    type: string;
    size?: number;
  }): Promise<ChatUploadedMedia> {
    try {
      const formData = new FormData();
      formData.append(
        'file',
        {
          uri: file.uri,
          name: file.name,
          type: file.type,
        } as unknown as Blob
      );

      const res = await apiClient.post<ApiResponse<ChatUploadedMedia>>('/chat/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success && res.data?.data) {
        return {
          ...res.data.data,
          url: resolveMediaUrl(res.data.data.url) || res.data.data.url,
        };
      }
      throw new Error(res.data?.message || 'Gagal mengunggah media.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal mengunggah media chat.'));
    }
  },

  async sendChatMessage(
    roomId: string,
    body: string,
    replyToId?: string,
    attachment?: ChatUploadedMedia
  ): Promise<ChatMessageItem> {
    const cleanBody = body.trim();
    if (!cleanBody && !attachment) {
      throw new Error('Pesan atau media tidak boleh kosong.');
    }

    const msgType: ChatMessageItem['type'] = attachment ? attachment.messageType : 'TEXT';

    try {
      const res = await apiClient.post<ApiResponse<ChatMessageItem>>(
        `/chat/rooms/${encodeURIComponent(roomId)}/messages`,
        {
          ...(cleanBody ? { body: cleanBody } : {}),
          type: msgType,
          ...(attachment
            ? {
                attachmentUrl: attachment.url,
                attachmentName: attachment.name,
                attachmentMime: attachment.mime,
                attachmentSize: attachment.size,
              }
            : {}),
          ...(replyToId ? { replyToId } : {}),
        }
      );
      if (res.data?.data) {
        return {
          ...res.data.data,
          senderAvatarUrl: resolveMediaUrl(res.data.data.senderAvatarUrl),
          attachmentUrl: resolveMediaUrl(res.data.data.attachmentUrl),
        };
      }
      throw new Error(res.data?.message || 'Gagal mengirim pesan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal mengirim pesan.'));
    }
  },

  async markChatRoomRead(roomId: string): Promise<void> {
    try {
      await apiClient.post(`/chat/rooms/${encodeURIComponent(roomId)}/read`);
    } catch {
      // Abaikan kegagalan non-kritis saat menandai baca
    }
  },

  /* ============================================================
     PANGGILAN SUARA & VIDEO (`/api/chat/rooms/[id]/call` & `/api/chat/calls/active`)
     ============================================================ */
  async startOrJoinCall(
    roomId: string,
    mode: ChatCallMode
  ): Promise<ActiveCallSessionDTO> {
    try {
      const res = await apiClient.post<
        ApiResponse<
          Partial<ActiveCallSessionDTO> & {
            roomName?: string;
            callId?: string;
          }
        >
      >(`/chat/rooms/${encodeURIComponent(roomId)}/call`, { mode });

      const rawData = res.data?.data as
        | (Partial<ActiveCallSessionDTO> & {
            roomName?: string;
            callId?: string;
            call?: Partial<ActiveCallSessionDTO> & { roomName?: string; callId?: string };
            activeCall?: Partial<ActiveCallSessionDTO> & { roomName?: string; callId?: string };
          })
        | undefined;
      const data = rawData?.call ?? rawData?.activeCall ?? rawData;
      if (res.data?.success && data) {
        return {
          id: data.id || data.callId || `call-${roomId}`,
          roomId: data.roomId || roomId,
          roomTitle: data.roomTitle || 'Panggilan Ruang Obrolan',
          roomType: data.roomType || 'DIRECT',
          mode: data.mode || mode,
          status: data.status || 'ACTIVE',
          callState: data.callState || (data.isPeerConnected ? 'CONNECTED' : 'RINGING'),
          isPeerConnected: Boolean(data.isPeerConnected),
          peerName: data.peerName ?? null,
          peerPhone: data.peerPhone ?? null,
          connectedAt: data.connectedAt ?? null,
          callerUserId: data.callerUserId || '',
          callerName: data.callerName || 'Peserta',
          callerAvatarUrl: resolveMediaUrl(data.callerAvatarUrl),
          startedAt: data.startedAt || new Date().toISOString(),
          participantCount: data.participantCount ?? 1,
          livekitRoomName: data.livekitRoomName || data.roomName,
          serverUrl: data.serverUrl ?? null,
          token: data.token ?? null,
          webCallUrl: data.webCallUrl
            ? resolveMediaUrl(data.webCallUrl) || data.webCallUrl
            : null,
        };
      }
      throw new Error(res.data?.message || 'Gagal memulai panggilan.');
    } catch (error) {
      throw new Error(
        getApiErrorMessage(error, 'Gagal memulai atau bergabung ke panggilan.')
      );
    }
  },

  async getRoomActiveCall(roomId: string): Promise<ActiveCallSessionDTO | null> {
    try {
      const res = await apiClient.get<
        ApiResponse<
          | ActiveCallSessionDTO
          | { call?: ActiveCallSessionDTO | null; activeCall?: ActiveCallSessionDTO | null }
          | null
        >
      >(`/chat/rooms/${encodeURIComponent(roomId)}/call`);
      const raw = res.data?.data as
        | (ActiveCallSessionDTO & {
            call?: ActiveCallSessionDTO | null;
            activeCall?: ActiveCallSessionDTO | null;
          })
        | null
        | undefined;
      const d = raw && ('call' in raw || 'activeCall' in raw) ? raw.call ?? raw.activeCall ?? null : raw;
      if (res.data?.success && d && (d.id || d.roomId || d.status || d.callState)) {
        return {
          ...d,
          callState: d.callState || (d.isPeerConnected ? 'CONNECTED' : 'RINGING'),
          isPeerConnected: Boolean(d.isPeerConnected),
          peerName: d.peerName ?? null,
          peerPhone: d.peerPhone ?? null,
          connectedAt: d.connectedAt ?? null,
          callerAvatarUrl: resolveMediaUrl(d.callerAvatarUrl),
        };
      }
      return null;
    } catch {
      return null;
    }
  },

  async getIncomingActiveCalls(): Promise<ActiveCallSessionDTO[]> {
    try {
      const res = await apiClient.get<
        ApiResponse<
          | ActiveCallSessionDTO[]
          | { calls?: ActiveCallSessionDTO[]; items?: ActiveCallSessionDTO[] }
        >
      >('/chat/calls/active');
      const raw = res.data?.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.calls)
          ? raw.calls
          : Array.isArray(raw?.items)
            ? raw.items
            : [];
      return list.map(c => ({
        ...c,
        callerAvatarUrl: resolveMediaUrl(c.callerAvatarUrl),
        webCallUrl: c.webCallUrl
          ? resolveMediaUrl(c.webCallUrl) || c.webCallUrl
          : null,
      }));
    } catch {
      return [];
    }
  },

  async endOrLeaveCall(roomId: string): Promise<void> {
    try {
      await apiClient.delete(`/chat/rooms/${encodeURIComponent(roomId)}/call`);
    } catch {
      // Abaikan jika panggilan sudah ditutup pihak lain
    }
  },

  async registerPushToken(token: string, platform: string): Promise<void> {
    try {
      await apiClient.post('/notifications/push-token', { token, platform });
    } catch {
      // Endpoint opsional, jangan gagalkan inisialisasi app
    }
  },

  /* ============================================================
     INTEGRASI AKUN GOOGLE & ASISTEN AI NATA
     ============================================================ */
  async getAccountIntegrations(): Promise<AccountIntegrationsDTO> {
    try {
      const res = await apiClient.get<ApiResponse<AccountIntegrationsDTO>>(
        '/account/integrations'
      );
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
    } catch {
      // Kembalikan default bila endpoint belum aktif
    }
    return { google: { connected: false, email: null, connectedAt: null } };
  },

  async disconnectGoogleAccount(): Promise<{ message: string }> {
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        '/account/integrations/google/disconnect'
      );
      return {
        message: res.data?.message || 'Tautan akun Google berhasil diputuskan.',
      };
    } catch (error) {
      throw new Error(
        getApiErrorMessage(error, 'Gagal memutuskan tautan akun Google.')
      );
    }
  },

  async sendAiChatMessage(
    message: string,
    history: { role: 'user' | 'assistant'; content: string }[] = []
  ): Promise<{ reply: string }> {
    const clean = message.trim();
    if (!clean) throw new Error('Pertanyaan tidak boleh kosong.');
    try {
      const res = await apiClient.post<
        ApiResponse<{ reply?: string; message?: string; answer?: string }> & {
          reply?: string;
        }
      >('/cs-chat', {
        message: clean,
        history: history.slice(-10),
      });
      const reply =
        res.data?.data?.reply ||
        res.data?.data?.answer ||
        res.data?.data?.message ||
        res.data?.reply ||
        res.data?.message;
      if (reply) {
        return { reply };
      }
      throw new Error('Asisten AI belum memberikan jawaban.');
    } catch (error) {
      throw new Error(
        getApiErrorMessage(error, 'Gagal menghubungi Asisten AI Nata saat ini.')
      );
    }
  },

  async escalateAiChatToAdmin(
    summary?: string
  ): Promise<{ message: string; roomId?: string | null }> {
    try {
      const res = await apiClient.post<
        ApiResponse<{ roomId?: string; id?: string }>
      >('/cs-chat/escalate', {
        ...(summary ? { summary } : {}),
      });
      return {
        message:
          res.data?.message ||
          'Percakapan berhasil diteruskan ke Admin DISKOP.',
        roomId: res.data?.data?.roomId || res.data?.data?.id || null,
      };
    } catch (error) {
      throw new Error(
        getApiErrorMessage(error, 'Gagal menghubungkan ke Admin saat ini.')
      );
    }
  },

  /* ============================================================
     RIWAYAT PENDAFTARAN (`/api/participant/registrations`)
     ============================================================ */
  async getMyRegistrations(): Promise<ParticipantRegistrationsPayload> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantRegistrationsPayload>>(
        '/participant/registrations'
      );
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
    } catch {
      // Kembalikan kosong bila gagal
    }

    return {
      summary: {
        total: 0,
        pending: 0,
        approved: 0,
        rejectedOrCancelled: 0,
      },
      registrations: [],
    };
  },

  async cancelRegistration(registrationId: string): Promise<{ message: string }> {
    try {
      const res = await apiClient.patch<ApiResponse<unknown>>(
        `/participant/registrations/${encodeURIComponent(registrationId)}/cancel`
      );
      return {
        message: res.data?.message || 'Pendaftaran berhasil dibatalkan.',
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal membatalkan pendaftaran.'));
    }
  },

  /* ============================================================
     TRAINING WORKSPACE (`/api/participant/trainings/[id]/learning/*`)
     ============================================================ */
  async getTrainingLearningWorkspace(
    trainingId: string
  ): Promise<ParticipantLearningWorkspaceDTO> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantLearningWorkspaceDTO>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning`
      );
      if (res.data?.success && res.data?.data) {
        const ws = res.data.data;
        return {
          ...ws,
          instructors: (ws.instructors ?? []).map(inst => ({
            ...inst,
            avatarUrl: resolveMediaUrl(inst.avatarUrl),
          })),
        };
      }
      throw new Error(res.data?.message || 'Workspace pelatihan tidak ditemukan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat workspace pelatihan.'));
    }
  },

  async getTrainingAttendanceState(trainingId: string): Promise<ParticipantAttendancePageDTO> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantAttendancePageDTO>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/attendance`
      );
      if (res.data?.success && res.data?.data) {
        const data = res.data.data;
        return {
          ...data,
          attendedParticipants: (data.attendedParticipants ?? []).map(p => ({
            ...p,
            avatarUrl: resolveMediaUrl(p.avatarUrl),
          })),
        };
      }
      throw new Error(res.data?.message || 'Data absensi tidak ditemukan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat status absensi sesi.'));
    }
  },

  async checkInTrainingByCode(trainingId: string, code: string): Promise<{ message: string }> {
    const cleanCode = code.trim();
    if (!cleanCode) {
      throw new Error('Kode absensi atau QR tidak boleh kosong.');
    }

    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/attendance`,
        { code: cleanCode }
      );
      return { message: res.data?.message || 'Kehadiran sesi berhasil dicatat.' };
    } catch (error) {
      throw new Error(
        getApiErrorMessage(error, 'Kode absensi tidak valid atau sesi ditutup.')
      );
    }
  },

  async checkInTrainingByFace(
    trainingId: string,
    descriptors?: number[][],
    photoBase64?: string
  ): Promise<{ message: string }> {
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/attendance/face`,
        {
          descriptors: descriptors ?? [],
          ...(photoBase64 ? { photoBase64 } : {}),
        }
      );
      return { message: res.data?.message || 'Absensi wajah berhasil dicatat.' };
    } catch (error) {
      throw new Error(
        getApiErrorMessage(
          error,
          'Verifikasi wajah gagal. Pastikan wajah terdaftar dan terlihat jelas.'
        )
      );
    }
  },

  async getTrainingAssessments(trainingId: string): Promise<ParticipantAssessmentsPageDTO> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantAssessmentsPageDTO>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/assessments`
      );
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
      throw new Error(res.data?.message || 'Data penilaian tidak ditemukan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat nilai dan kelulusan.'));
    }
  },

  async getTrainingEvaluations(trainingId: string): Promise<ParticipantEvaluationsPageDTO> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantEvaluationsPageDTO>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/evaluations`
      );
      if (res.data?.success && res.data?.data) {
        const data = res.data.data;
        return {
          ...data,
          instructors: (data.instructors ?? []).map(inst => ({
            ...inst,
            avatarUrl: resolveMediaUrl(inst.avatarUrl),
          })),
        };
      }
      throw new Error(res.data?.message || 'Data evaluasi instruktur tidak ditemukan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat daftar instruktur.'));
    }
  },

  async submitInstructorEvaluation(
    trainingId: string,
    input: {
      trainerProfileId: string;
      rating: number;
      title?: string | null;
      comment?: string | null;
    }
  ): Promise<{ message: string }> {
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/evaluations`,
        input
      );
      return { message: res.data?.message || 'Ulasan instruktur berhasil disimpan.' };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal menyimpan ulasan instruktur.'));
    }
  },

  async getTrainingCertificate(trainingId: string): Promise<ParticipantTrainingCertificateDTO> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantTrainingCertificateDTO>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/certificate`
      );
      if (res.data?.success && res.data?.data) {
        const certData = res.data.data;
        return {
          ...certData,
          certificate: certData.certificate
            ? {
                ...certData.certificate,
                fileUrl: resolveMediaUrl(certData.certificate.fileUrl),
                printUrl:
                  resolveMediaUrl(certData.certificate.printUrl) ||
                  certData.certificate.printUrl,
                verifyUrl:
                  resolveMediaUrl(certData.certificate.verifyUrl) ||
                  certData.certificate.verifyUrl,
              }
            : null,
        };
      }
      throw new Error(res.data?.message || 'Data sertifikat tidak ditemukan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat data sertifikat.'));
    }
  },

  async getTrainingPostTraining(trainingId: string): Promise<ParticipantPostTrainingPageDTO> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantPostTrainingPageDTO>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/post-training`
      );
      if (res.data?.success && res.data?.data) {
        return res.data.data;
      }
      throw new Error(res.data?.message || 'Data survei pascapelatihan tidak ditemukan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat survei pascapelatihan.'));
    }
  },

  async submitTrainingPostTraining(
    trainingId: string,
    input: SubmitPostTrainingInput
  ): Promise<{ message: string }> {
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/post-training`,
        input
      );
      return { message: res.data?.message || 'Data survei alumni berhasil disimpan.' };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal menyimpan survei pascapelatihan.'));
    }
  },

  /**
   * Mengambil HTML cetak resmi dari `/api/certificates/[id]/print` untuk dikonversi ke PDF via expo-print.
   */
  async fetchCertificatePrintHtml(
    cert: ParticipantCertificateDetailItem,
    holderName: string
  ): Promise<string> {
    const resolvedPrintUrl = resolveMediaUrl(cert.printUrl);

    if (resolvedPrintUrl && resolvedPrintUrl.startsWith('http')) {
      const [token, sessionCookie] = await Promise.all([
        tokenStorage.getToken(),
        tokenStorage.getSessionCookie(),
      ]);
      const headers: Record<string, string> = {
        Accept: 'text/html',
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (sessionCookie) headers.Cookie = sessionCookie;

      const response = await fetch(resolvedPrintUrl, { headers });
      if (response.ok) {
        const rawHtml = await response.text();
        if (rawHtml.includes('<html') || rawHtml.includes('<!doctype')) {
          const hideToolbarCss =
            '<style>.toolbar, .no-print, [data-print-hide] { display: none !important; }</style>';
          return rawHtml.includes('</head>')
            ? rawHtml.replace('</head>', `${hideToolbarCss}</head>`)
            : `${hideToolbarCss}${rawHtml}`;
        }
      }
    }

    const issuedDateLabel = cert.issuedAt
      ? new Intl.DateTimeFormat('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(new Date(cert.issuedAt))
      : '-';

    const esc = (v: string | number | null | undefined) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Sertifikat ${esc(cert.certificateNumber)}</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #ffffff; color: #13201C; }
    .frame-outer { border: 6px solid #0B7B6F; padding: 10px; border-radius: 14px; }
    .frame-inner { border: 2px solid #99E2D4; padding: 34px 44px; border-radius: 10px; text-align: center; background: linear-gradient(180deg, #F7FCFA 0%, #FFFFFF 45%); }
    .badge { display: inline-block; background: #E6F6F3; color: #0B7B6F; font-size: 12px; font-weight: 800; letter-spacing: 2px; padding: 6px 18px; border-radius: 999px; border: 1px solid #BBE7DF; margin-bottom: 18px; }
    h1 { font-size: 32px; font-weight: 800; color: #0B7B6F; letter-spacing: 1px; margin-bottom: 6px; }
    .cert-no { font-size: 13px; color: #4E615B; font-weight: 600; margin-bottom: 24px; }
    .given { font-size: 14px; color: #4E615B; margin-bottom: 8px; }
    .holder { font-size: 30px; font-weight: 800; color: #13201C; border-bottom: 2px solid #0F9D8A; display: inline-block; padding: 0 28px 8px; margin-bottom: 18px; }
    .desc { font-size: 14px; color: #4E615B; max-width: 680px; margin: 0 auto 10px; line-height: 1.6; }
    .training-title { font-size: 20px; font-weight: 800; color: #0B7B6F; margin-bottom: 24px; }
    .meta-grid { display: flex; justify-content: space-between; margin-top: 28px; padding-top: 18px; border-top: 1px solid #E2E8E5; text-align: left; }
    .meta-col { width: 32%; }
    .meta-label { font-size: 11px; color: #7B8E88; text-transform: uppercase; letter-spacing: 0.6px; }
    .meta-val { font-size: 14px; font-weight: 700; color: #13201C; margin-top: 4px; }
  </style>
</head>
<body>
  <div class="frame-outer">
    <div class="frame-inner">
      <div class="badge">NATATA • SERTIFIKAT PELATIHAN RESMI</div>
      <h1>SERTIFIKAT KELULUSAN</h1>
      <div class="cert-no">Nomor: ${esc(cert.certificateNumber)}</div>
      <div class="given">Diberikan kepada peserta:</div>
      <div class="holder">${esc(holderName)}</div>
      <div class="desc">Telah mengikuti dan dinyatakan lulus pada program pelatihan kompetensi:</div>
      <div class="training-title">${esc(cert.trainingTitle)}</div>
      <div class="meta-grid">
        <div class="meta-col">
          <div class="meta-label">Nilai & Predikat</div>
          <div class="meta-val">${esc(cert.finalScore !== null ? `${cert.finalScore} (${cert.gradeLabel || 'Lulus'})` : 'Lulus')}</div>
        </div>
        <div class="meta-col">
          <div class="meta-label">Tanggal Diterbitkan</div>
          <div class="meta-val">${esc(issuedDateLabel)}</div>
        </div>
        <div class="meta-col">
          <div class="meta-label">Diterbitkan Oleh</div>
          <div class="meta-val">${esc(cert.issuedByName || 'Penyelenggara Resmi')}</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
  },

  /* ============================================================
     WILAYAH INDONESIA (`/api/regions/*`)
     ============================================================ */
  async getProvinces(): Promise<RegionOption[]> {
    try {
      const res = await apiClient.get<
        ApiResponse<Array<{ code?: string; id?: string; name: string }>> |
          Array<{ code?: string; id?: string; name: string }>
      >('/regions/provinces');
      const rawList = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.data)
        ? res.data.data
        : [];
      return rawList
        .map(r => ({
          code: String(r.code ?? r.id ?? '').trim(),
          name: String(r.name ?? '').trim(),
        }))
        .filter(r => r.code && r.name);
    } catch {
      return [];
    }
  },

  async getRegencies(provinceCode: string): Promise<RegionOption[]> {
    if (!provinceCode.trim()) return [];
    try {
      const res = await apiClient.get<
        ApiResponse<Array<{ code?: string; id?: string; name: string }>> |
          Array<{ code?: string; id?: string; name: string }>
      >(`/regions/regencies/${encodeURIComponent(provinceCode)}`);
      const rawList = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.data)
        ? res.data.data
        : [];
      return rawList
        .map(r => ({
          code: String(r.code ?? r.id ?? '').trim(),
          name: String(r.name ?? '').trim(),
        }))
        .filter(r => r.code && r.name);
    } catch {
      return [];
    }
  },

  async getDistricts(regencyCode: string): Promise<RegionOption[]> {
    if (!regencyCode.trim()) return [];
    try {
      const res = await apiClient.get<
        ApiResponse<Array<{ code?: string; id?: string; name: string }>> |
          Array<{ code?: string; id?: string; name: string }>
      >(`/regions/districts/${encodeURIComponent(regencyCode)}`);
      const rawList = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.data)
        ? res.data.data
        : [];
      return rawList
        .map(r => ({
          code: String(r.code ?? r.id ?? '').trim(),
          name: String(r.name ?? '').trim(),
        }))
        .filter(r => r.code && r.name);
    } catch {
      return [];
    }
  },

  async getVillages(districtCode: string): Promise<RegionOption[]> {
    if (!districtCode.trim()) return [];
    try {
      const res = await apiClient.get<
        ApiResponse<Array<{ code?: string; id?: string; name: string }>> |
          Array<{ code?: string; id?: string; name: string }>
      >(`/regions/villages/${encodeURIComponent(districtCode)}`);
      const rawList = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.data)
        ? res.data.data
        : [];
      return rawList
        .map(r => ({
          code: String(r.code ?? r.id ?? '').trim(),
          name: String(r.name ?? '').trim(),
        }))
        .filter(r => r.code && r.name);
    } catch {
      return [];
    }
  },

  /* ============================================================
     PENUGASAN GOOGLE CLASSROOM (`/learning/tasks/*`)
     ============================================================ */
  async getTrainingTasks(trainingId: string): Promise<ParticipantTasksOverviewDTO> {
    try {
      const res = await apiClient.get<ApiResponse<Record<string, unknown>>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/tasks`
      );
      const raw = res.data?.data;
      if (!res.data?.success || !raw) {
        throw new Error(res.data?.message || 'Daftar tugas tidak ditemukan.');
      }

      const rawList = Array.isArray(raw.assignments)
        ? (raw.assignments as ParticipantAssignmentItemDTO[])
        : Array.isArray(raw.items)
        ? (raw.items as ParticipantAssignmentItemDTO[])
        : [];

      const assignments: ParticipantAssignmentItemDTO[] = rawList.map(item => {
        const computedStatus =
          item.status ||
          item.submission?.status ||
          'NOT_SUBMITTED';
        return {
          ...item,
          status: computedStatus,
          weightPercent: Number(item.weightPercent ?? 0),
          maxScore: Number(item.maxScore ?? 100),
          attachmentUrl: resolveMediaUrl(item.attachmentUrl),
          submission: item.submission
            ? {
                ...item.submission,
                fileUrl: resolveMediaUrl(item.submission.fileUrl),
                score:
                  item.submission.score !== null && item.submission.score !== undefined
                    ? Number(item.submission.score)
                    : null,
              }
            : null,
        };
      });

      const summaryObj = (raw.summary as ParticipantTasksOverviewDTO['summary'] | undefined) || {
        total: assignments.length,
        submitted: assignments.filter(a => a.status === 'SUBMITTED').length,
        graded: assignments.filter(a => a.status === 'GRADED').length,
        returned: assignments.filter(a => a.status === 'RETURNED').length,
        pending: assignments.filter(a => a.status === 'NOT_SUBMITTED').length,
      };

      return {
        globalTaskWeight:
          typeof raw.globalTaskWeight === 'number' ? raw.globalTaskWeight : undefined,
        summary: summaryObj,
        assignments,
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat daftar tugas kelas.'));
    }
  },

  async getTrainingTaskDetail(
    trainingId: string,
    assignmentId: string
  ): Promise<ParticipantTaskDetailDTO> {
    try {
      const res = await apiClient.get<ApiResponse<Record<string, unknown>>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/tasks/${encodeURIComponent(assignmentId)}`
      );
      const raw = res.data?.data;
      if (!res.data?.success || !raw) {
        throw new Error(res.data?.message || 'Detail tugas tidak ditemukan.');
      }

      const rawAssignment = (raw.assignment || raw) as ParticipantAssignmentItemDTO;
      const assignment: ParticipantAssignmentItemDTO = {
        ...rawAssignment,
        status:
          rawAssignment.status || rawAssignment.submission?.status || 'NOT_SUBMITTED',
        weightPercent: Number(rawAssignment.weightPercent ?? 0),
        maxScore: Number(rawAssignment.maxScore ?? 100),
        attachmentUrl: resolveMediaUrl(rawAssignment.attachmentUrl),
        submission: rawAssignment.submission
          ? {
              ...rawAssignment.submission,
              fileUrl: resolveMediaUrl(rawAssignment.submission.fileUrl),
              score:
                rawAssignment.submission.score !== null &&
                rawAssignment.submission.score !== undefined
                  ? Number(rawAssignment.submission.score)
                  : null,
            }
          : null,
      };

      const allComments = Array.isArray(raw.comments)
        ? (raw.comments as AssignmentCommentDTO[])
        : [];
      const classComments = Array.isArray(raw.classComments)
        ? (raw.classComments as AssignmentCommentDTO[])
        : allComments.filter(c => c.scope === 'CLASS');
      const privateComments = Array.isArray(raw.privateComments)
        ? (raw.privateComments as AssignmentCommentDTO[])
        : allComments.filter(c => c.scope === 'PRIVATE');

      const mapComment = (c: AssignmentCommentDTO): AssignmentCommentDTO => ({
        ...c,
        authorAvatarUrl: resolveMediaUrl(c.authorAvatarUrl),
      });

      return {
        assignment,
        classComments: classComments.map(mapComment),
        privateComments: privateComments.map(mapComment),
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat detail tugas.'));
    }
  },

  async uploadAssignmentFile(file: {
    uri: string;
    name: string;
    type: string;
  }): Promise<UploadedAssignmentFile> {
    try {
      const formData = new FormData();
      formData.append(
        'file',
        {
          uri: file.uri,
          name: file.name,
          type: file.type,
        } as unknown as Blob
      );

      const res = await apiClient.post<ApiResponse<UploadedAssignmentFile>>(
        '/assignments/upload',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        }
      );

      if (res.data?.success && res.data?.data) {
        return {
          ...res.data.data,
          url: res.data.data.url,
        };
      }
      throw new Error(res.data?.message || 'Gagal mengunggah berkas tugas.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal mengunggah berkas jawaban tugas.'));
    }
  },

  async submitTrainingTask(
    trainingId: string,
    assignmentId: string,
    input: {
      notes?: string | null;
      fileUrl?: string | null;
      fileName?: string | null;
      fileMime?: string | null;
      fileSize?: number | null;
    }
  ): Promise<{ message: string }> {
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/tasks/${encodeURIComponent(assignmentId)}`,
        input
      );
      return {
        message: res.data?.message || 'Jawaban tugas berhasil dikumpulkan.',
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal mengumpulkan jawaban tugas.'));
    }
  },

  async cancelTaskSubmission(
    trainingId: string,
    assignmentId: string
  ): Promise<{ message: string }> {
    try {
      const res = await apiClient.delete<ApiResponse<unknown>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/tasks/${encodeURIComponent(assignmentId)}`
      );
      return {
        message: res.data?.message || 'Pengumpulan tugas berhasil dibatalkan.',
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal membatalkan pengumpulan tugas.'));
    }
  },

  async postTaskComment(
    trainingId: string,
    assignmentId: string,
    scope: 'CLASS' | 'PRIVATE',
    content: string
  ): Promise<{ message: string }> {
    const clean = content.trim();
    if (!clean) {
      throw new Error('Komentar tidak boleh kosong.');
    }
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/tasks/${encodeURIComponent(assignmentId)}/comments`,
        { scope, content: clean }
      );
      return {
        message: res.data?.message || 'Komentar terkirim.',
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal mengirim komentar tugas.'));
    }
  },

  /* ============================================================
     KUIS INTERAKTIF & ARENA SKETSA REAL-TIME
     ============================================================ */
  async getTrainingQuizzes(trainingId: string): Promise<ParticipantQuizArenaSummaryDTO[]> {
    try {
      const res = await apiClient.get<
        ApiResponse<
          | ParticipantQuizArenaSummaryDTO[]
          | {
              training?: { id: string; code: string; title: string };
              quizzes?: ParticipantQuizArenaSummaryDTO[];
              items?: ParticipantQuizArenaSummaryDTO[];
            }
        >
      >(`/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes`);
      const raw = res.data?.data;
      if (Array.isArray(raw)) return raw;
      if (Array.isArray(raw?.quizzes)) return raw.quizzes;
      if (Array.isArray(raw?.items)) return raw.items;
      return [];
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat daftar kuis pelatihan.'));
    }
  },

  async getTrainingQuizDetail(
    trainingId: string,
    arenaId: string
  ): Promise<ParticipantQuizDetailDTO> {
    try {
      const res = await apiClient.get<ApiResponse<ParticipantQuizDetailDTO>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}`
      );
      if (res.data?.success && res.data?.data) {
        const rawData = res.data.data;
        const safeNum = (v: unknown, fb = 0) => {
          const n = Number(v);
          return Number.isFinite(n) ? n : fb;
        };
        const rawLb = rawData.leaderboard as
          | QuizLeaderboardEntryDTO[]
          | { entries?: QuizLeaderboardEntryDTO[] }
          | undefined;
        const lbList = Array.isArray(rawLb)
          ? rawLb
          : Array.isArray(rawLb?.entries)
            ? rawLb.entries
            : [];
        return {
          ...rawData,
          myAttempts: (rawData.myAttempts ?? []).map(att => ({
            ...att,
            finalScore: safeNum(att.finalScore),
            autoScore: safeNum(att.autoScore),
            maxPossibleScore: safeNum(att.maxPossibleScore),
            percentageScore: safeNum(att.percentageScore),
            xpEarned: safeNum(att.xpEarned),
            maxStreak: safeNum(att.maxStreak),
            durationSeconds: safeNum(att.durationSeconds),
          })),
          leaderboard: lbList.map((entry, idx) => ({
            ...entry,
            rank: safeNum(entry.rank, idx + 1),
            bestPercentage: safeNum(entry.bestPercentage),
            bestScore: safeNum(entry.bestScore),
            totalXp: safeNum(entry.totalXp),
            maxStreak: safeNum(entry.maxStreak),
            avatarUrl: resolveMediaUrl(entry.avatarUrl),
          })),
        };
      }
      throw new Error(res.data?.message || 'Detail kuis tidak ditemukan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat soal kuis.'));
    }
  },

  async submitTrainingQuiz(
    trainingId: string,
    arenaId: string,
    durationSeconds: number,
    answers: QuizSubmitAnswerInput[]
  ): Promise<ParticipantQuizAttemptResultDTO> {
    try {
      const safeNum = (v: unknown, fb = 0) => {
        const n = Number(v);
        return Number.isFinite(n) ? n : fb;
      };
      const enrichedAnswers = answers.map(ans => {
        const answerJson: Record<string, unknown> = {};
        if (ans.selectedOptionId !== undefined) {
          answerJson.selectedOptionId = ans.selectedOptionId;
        }
        if (ans.essayText !== undefined) {
          answerJson.text = ans.essayText;
        }
        if (ans.wordGuess !== undefined) {
          answerJson.guess = ans.wordGuess;
        }
        if (ans.cardMastered !== undefined) {
          answerJson.flipped = true;
          answerJson.selfRatedKnown = ans.cardMastered;
        }
        if (ans.garticGuess !== undefined) {
          answerJson.guess = ans.garticGuess;
        }
        return {
          ...ans,
          answerJson,
        };
      });

      const res = await apiClient.post<
        ApiResponse<
          Partial<ParticipantQuizAttemptResultDTO> & {
            attemptId?: string;
            score?: number;
            percentage?: number;
            latestAttempt?: Partial<ParticipantQuizAttemptResultDTO> & {
              id?: string;
              score?: number;
              percentage?: number;
            };
          }
        >
      >(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}`,
        {
          durationSeconds: Math.max(1, Math.round(durationSeconds)),
          answers: enrichedAnswers,
        }
      );
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        const latest = d.latestAttempt;
        const finalScore = safeNum(
          d.finalScore ?? d.score ?? d.autoScore ?? latest?.finalScore ?? latest?.score
        );
        const maxPossibleScore = safeNum(
          d.maxPossibleScore ?? latest?.maxPossibleScore,
          Math.max(finalScore, 100)
        );
        const computedPct =
          maxPossibleScore > 0 ? Math.round((finalScore / maxPossibleScore) * 100) : 0;
        const percentageScore = safeNum(
          d.percentageScore ?? d.percentage ?? latest?.percentageScore ?? latest?.percentage,
          computedPct
        );
        const xpEarned = safeNum(d.xpEarned ?? latest?.xpEarned);
        const maxStreak = safeNum(d.maxStreak ?? latest?.maxStreak);
        const dur = safeNum(
          d.durationSeconds ?? latest?.durationSeconds,
          Math.max(1, Math.round(durationSeconds))
        );
        const rawAnswers = Array.isArray(d.answers)
          ? d.answers
          : Array.isArray(latest?.answers)
            ? latest.answers
            : [];
        return {
          id: d.id || d.attemptId || latest?.id || `att-${Date.now()}`,
          status: d.status || latest?.status || 'REVIEWED',
          autoScore: safeNum(d.autoScore ?? latest?.autoScore, finalScore),
          finalScore,
          maxPossibleScore,
          percentageScore,
          xpEarned,
          maxStreak,
          durationSeconds: dur,
          needsReview: Boolean(d.needsReview ?? latest?.needsReview),
          answers: rawAnswers.map(a => ({
            ...a,
            autoScore: safeNum(a.autoScore),
            finalScore: safeNum(a.finalScore ?? a.autoScore),
          })),
        };
      }
      throw new Error(res.data?.message || 'Gagal menilai jawaban kuis.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal mengirim jawaban kuis.'));
    }
  },

  async getQuizLeaderboard(
    scope: 'GLOBAL' | 'TRAINING' = 'TRAINING',
    trainingId?: string
  ): Promise<QuizLeaderboardEntryDTO[]> {
    try {
      const res = await apiClient.get<
        ApiResponse<
          | QuizLeaderboardEntryDTO[]
          | {
              scope?: string;
              trainingId?: string | null;
              entries?: QuizLeaderboardEntryDTO[];
              leaderboard?: QuizLeaderboardEntryDTO[];
              items?: QuizLeaderboardEntryDTO[];
            }
        >
      >('/quizzes/leaderboard', {
        params: {
          scope,
          ...(scope === 'TRAINING' && trainingId ? { trainingId } : {}),
        },
      });
      const raw = res.data?.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.entries)
          ? raw.entries
          : Array.isArray(raw?.leaderboard)
            ? raw.leaderboard
            : Array.isArray(raw?.items)
              ? raw.items
              : [];
      return list.map((entry, idx) => {
        const safeNum = (v: unknown, fb = 0) => {
          const n = Number(v);
          return Number.isFinite(n) ? n : fb;
        };
        return {
          ...entry,
          rank: safeNum(entry.rank, idx + 1),
          bestPercentage: safeNum(entry.bestPercentage),
          bestScore: safeNum(entry.bestScore),
          totalXp: safeNum(entry.totalXp),
          maxStreak: safeNum(entry.maxStreak),
          avatarUrl: resolveMediaUrl(entry.avatarUrl),
        };
      });
    } catch {
      return [];
    }
  },

  async getSketchRooms(
    trainingId: string,
    arenaId: string
  ): Promise<SketchRoomSummaryDTO[]> {
    try {
      const res = await apiClient.get<
        ApiResponse<
          | SketchRoomSummaryDTO[]
          | { rooms?: SketchRoomSummaryDTO[]; items?: SketchRoomSummaryDTO[] }
        >
      >(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}/rooms`
      );
      const raw = res.data?.data;
      if (Array.isArray(raw)) return raw;
      if (Array.isArray(raw?.rooms)) return raw.rooms;
      if (Array.isArray(raw?.items)) return raw.items;
      return [];
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat daftar room sketsa.'));
    }
  },

  async createSketchRoom(
    trainingId: string,
    arenaId: string,
    payload: {
      name: string;
      isSoloDemo?: boolean;
      maxPlayers?: number;
      totalRounds?: number;
      drawDurationSec?: number;
    }
  ): Promise<SketchRoomStateDTO & { viewerCanDraw?: boolean }> {
    try {
      const res = await apiClient.post<
        ApiResponse<
          | SketchRoomStateDTO
          | { room?: SketchRoomStateDTO; viewer?: { canDraw?: boolean } }
        >
      >(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}/rooms`,
        payload
      );
      if (res.data?.success && res.data?.data) {
        const raw = res.data.data as SketchRoomStateDTO & {
          room?: SketchRoomStateDTO & { maskedHint?: string | null };
          viewer?: { canDraw?: boolean };
          maskedHint?: string | null;
        };
        const r = raw.room ?? raw;
        return {
          ...r,
          id: r.id || '',
          name: r.name || payload.name || 'Room Sketsa',
          roomCode: r.roomCode || '-',
          status: r.status || 'WAITING',
          currentRound: Number.isFinite(Number(r.currentRound)) ? Number(r.currentRound) : 1,
          totalRounds: Number.isFinite(Number(r.totalRounds)) ? Number(r.totalRounds) : 3,
          letterHint: r.letterHint ?? r.maskedHint ?? null,
          viewerCanDraw: raw.viewer?.canDraw,
          players: (r.players ?? []).map(p => ({
            ...p,
            score: Number.isFinite(Number(p.score)) ? Number(p.score) : 0,
            xpEarned: Number.isFinite(Number(p.xpEarned)) ? Number(p.xpEarned) : 0,
            avatarUrl: resolveMediaUrl(p.avatarUrl),
          })),
          messages: r.messages ?? [],
        };
      }
      throw new Error(res.data?.message || 'Gagal membuat room sketsa.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal membuat room sketsa.'));
    }
  },

  async joinSketchRoom(
    trainingId: string,
    arenaId: string,
    roomIdOrCode: string
  ): Promise<SketchRoomStateDTO & { viewerCanDraw?: boolean }> {
    try {
      const res = await apiClient.post<
        ApiResponse<
          | SketchRoomStateDTO
          | { room?: SketchRoomStateDTO; viewer?: { canDraw?: boolean } }
        >
      >(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}/rooms/join`,
        { roomIdOrCode: roomIdOrCode.trim() }
      );
      if (res.data?.success && res.data?.data) {
        const raw = res.data.data as SketchRoomStateDTO & {
          room?: SketchRoomStateDTO & { maskedHint?: string | null };
          viewer?: { canDraw?: boolean };
          maskedHint?: string | null;
        };
        const r = raw.room ?? raw;
        return {
          ...r,
          id: r.id || '',
          name: r.name || 'Room Sketsa',
          roomCode: r.roomCode || roomIdOrCode.trim().toUpperCase(),
          status: r.status || 'WAITING',
          currentRound: Number.isFinite(Number(r.currentRound)) ? Number(r.currentRound) : 1,
          totalRounds: Number.isFinite(Number(r.totalRounds)) ? Number(r.totalRounds) : 3,
          letterHint: r.letterHint ?? r.maskedHint ?? null,
          viewerCanDraw: raw.viewer?.canDraw,
          players: (r.players ?? []).map(p => ({
            ...p,
            score: Number.isFinite(Number(p.score)) ? Number(p.score) : 0,
            xpEarned: Number.isFinite(Number(p.xpEarned)) ? Number(p.xpEarned) : 0,
            avatarUrl: resolveMediaUrl(p.avatarUrl),
          })),
          messages: r.messages ?? [],
        };
      }
      throw new Error(res.data?.message || 'Gagal bergabung ke room sketsa.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Room sketsa tidak ditemukan atau penuh.'));
    }
  },

  async getSketchRoomState(
    trainingId: string,
    arenaId: string,
    roomId: string
  ): Promise<SketchRoomStateDTO & { viewerCanDraw?: boolean }> {
    try {
      const res = await apiClient.get<ApiResponse<Record<string, unknown>>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}/rooms/${encodeURIComponent(roomId)}`
      );
      if (res.data?.success && res.data?.data) {
        const raw = res.data.data as Record<string, any>;
        const room = (raw.room && typeof raw.room === 'object' ? raw.room : raw) as Record<
          string,
          any
        >;
        const viewer = (raw.viewer && typeof raw.viewer === 'object'
          ? raw.viewer
          : {}) as Record<string, any>;
        const rawMessages = Array.isArray(raw.messages)
          ? raw.messages
          : Array.isArray(room.messages)
            ? room.messages
            : Array.isArray(room.chats)
              ? room.chats
              : Array.isArray(room.chatMessages)
                ? room.chatMessages
                : [];
        const resolvedSecretWord =
          viewer.secretWord ??
          viewer.word ??
          viewer.prompt ??
          room.secretWord ??
          room.secretPrompt ??
          room.currentWord ??
          room.word ??
          room.targetWord ??
          room.topic ??
          raw.secretWord ??
          null;
        const resolvedClue =
          viewer.clue ?? room.clue ?? room.hint ?? raw.clue ?? null;
        const resolvedLetterHint =
          viewer.maskedHint ??
          room.letterHint ??
          room.maskedHint ??
          raw.maskedHint ??
          null;
        const resolvedCategoryHint =
          viewer.categoryHint ??
          room.categoryHint ??
          room.category ??
          raw.categoryHint ??
          null;

        return {
          ...(room as SketchRoomStateDTO),
          id: room.id || roomId,
          name: room.name || 'Room Sketsa',
          roomCode: room.roomCode || '-',
          status: room.status || 'WAITING',
          currentRound: Number.isFinite(Number(room.currentRound))
            ? Number(room.currentRound)
            : 1,
          totalRounds: Number.isFinite(Number(room.totalRounds))
            ? Number(room.totalRounds)
            : 3,
          secretWord: resolvedSecretWord,
          secretPrompt: room.secretPrompt ?? resolvedSecretWord,
          clue: resolvedClue,
          letterHint: resolvedLetterHint,
          categoryHint: resolvedCategoryHint,
          viewerCanDraw:
            typeof viewer.canDraw === 'boolean'
              ? viewer.canDraw
              : typeof raw.canDraw === 'boolean'
                ? raw.canDraw
                : undefined,
          players: (Array.isArray(room.players) ? room.players : []).map((p: any) => ({
            ...p,
            score: Number.isFinite(Number(p.score)) ? Number(p.score) : 0,
            xpEarned: Number.isFinite(Number(p.xpEarned)) ? Number(p.xpEarned) : 0,
            avatarUrl: resolveMediaUrl(p.avatarUrl),
          })),
          messages: rawMessages.map((m: any, idx: number) => ({
            id: String(m.id || `msg-${idx}-${m.createdAt || Date.now()}`),
            roundNo: Number.isFinite(Number(m.roundNo))
              ? Number(m.roundNo)
              : Number.isFinite(Number(room.currentRound))
                ? Number(room.currentRound)
                : 1,
            userId: m.userId ?? m.senderId ?? null,
            userName:
              m.userName ??
              m.senderName ??
              m.user?.fullName ??
              m.sender?.fullName ??
              'Peserta',
            content: String(m.content ?? m.message ?? m.text ?? ''),
            kind: (m.kind ?? m.type ?? 'CHAT') as 'CHAT' | 'CORRECT' | 'CLOSE' | 'SYSTEM',
            createdAt: m.createdAt || new Date().toISOString(),
          })),
        };
      }
      throw new Error(res.data?.message || 'State room tidak ditemukan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memuat room sketsa.'));
    }
  },

  async startSketchRoom(
    trainingId: string,
    arenaId: string,
    roomId: string,
    allowSoloOverride = false
  ): Promise<SketchRoomStateDTO & { viewerCanDraw?: boolean }> {
    try {
      const res = await apiClient.post<
        ApiResponse<
          | SketchRoomStateDTO
          | { room?: SketchRoomStateDTO; viewer?: { canDraw?: boolean } }
        >
      >(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}/rooms/${encodeURIComponent(roomId)}/start`,
        { allowSoloOverride, soloDemo: allowSoloOverride }
      );
      if (res.data?.success && res.data?.data) {
        const raw = res.data.data as SketchRoomStateDTO & {
          room?: SketchRoomStateDTO & { maskedHint?: string | null };
          viewer?: { canDraw?: boolean };
          maskedHint?: string | null;
        };
        const room = raw.room ?? raw;
        return {
          ...room,
          id: room.id || roomId,
          name: room.name || 'Room Sketsa',
          roomCode: room.roomCode || '-',
          status: room.status || 'PLAYING',
          currentRound: Number.isFinite(Number(room.currentRound))
            ? Number(room.currentRound)
            : 1,
          totalRounds: Number.isFinite(Number(room.totalRounds))
            ? Number(room.totalRounds)
            : 3,
          letterHint: room.letterHint ?? room.maskedHint ?? null,
          viewerCanDraw: raw.viewer?.canDraw,
          players: (room.players ?? []).map(p => ({
            ...p,
            score: Number.isFinite(Number(p.score)) ? Number(p.score) : 0,
            xpEarned: Number.isFinite(Number(p.xpEarned)) ? Number(p.xpEarned) : 0,
            avatarUrl: resolveMediaUrl(p.avatarUrl),
          })),
          messages: room.messages ?? [],
        };
      }
      throw new Error(res.data?.message || 'Gagal memulai permainan.');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal memulai room sketsa.'));
    }
  },

  async broadcastSketchStroke(
    trainingId: string,
    arenaId: string,
    roomId: string,
    payload:
      | {
          type: 'stroke_batch';
          round: number;
          segments: {
            x0: number;
            y0: number;
            x1: number;
            y1: number;
            color: string;
            size: number;
          }[];
        }
      | {
          type: 'canvas_clear';
          round: number;
        }
  ): Promise<void> {
    try {
      await apiClient.post(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}/rooms/${encodeURIComponent(roomId)}/stroke`,
        payload
      );
    } catch {
      // Abaikan gangguan jaringan sesaat saat streaming goresan
    }
  },

  async saveSketchCanvas(
    trainingId: string,
    arenaId: string,
    roomId: string,
    dataUrl: string | null
  ): Promise<void> {
    await apiClient.post(
      `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}/rooms/${encodeURIComponent(roomId)}/draw`,
      { dataUrl }
    );
  },

  async saveMixedGarticCanvas(
    trainingId: string,
    arenaId: string,
    promptId: string,
    dataUrl: string
  ): Promise<void> {
    await apiClient.post(
      `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}/gartic`,
      { promptId, dataUrl }
    );
  },

  async getSketchRoomToken(
    trainingId: string,
    arenaId: string,
    roomId: string
  ): Promise<{
    token: string;
    serverUrl: string;
    roomName: string;
    identity: string;
  } | null> {
    try {
      const res = await apiClient.get<
        ApiResponse<{
          token: string;
          serverUrl: string;
          roomName: string;
          identity: string;
        }>
      >(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}/rooms/${encodeURIComponent(roomId)}/token`
      );
      return res.data?.data ?? null;
    } catch {
      return null;
    }
  },

  async sendSketchRoomChat(
    trainingId: string,
    arenaId: string,
    roomId: string,
    content: string
  ): Promise<{ message?: string; isCorrect?: boolean }> {
    const clean = content.trim();
    if (!clean) {
      throw new Error('Tebakan atau pesan tidak boleh kosong.');
    }
    try {
      const res = await apiClient.post<
        ApiResponse<{ isCorrect?: boolean; message?: string }>
      >(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/quizzes/${encodeURIComponent(arenaId)}/rooms/${encodeURIComponent(roomId)}/chat`,
        { content: clean, message: clean }
      );
      return {
        message: res.data?.message,
        isCorrect: res.data?.data?.isCorrect,
      };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Gagal mengirim tebakan/pesan.'));
    }
  },

  async getCertificatePrintPreview(certificateId: string): Promise<{
    certificateNumber: string;
    participantName: string;
    trainingTitle: string;
    scoreText: string | null;
    signerName: string | null;
    signatureImageUrl: string | null;
    qrDataUrl: string | null;
    verificationUrl: string | null;
    printHtmlUrl: string | null;
  } | null> {
    try {
      const res = await apiClient.get<
        ApiResponse<{
          certificateNumber?: string;
          participantName?: string;
          trainingTitle?: string;
          scoreText?: string | null;
          signerName?: string | null;
          signatureImageUrl?: string | null;
          qrDataUrl?: string | null;
          verificationUrl?: string | null;
          printHtmlUrl?: string | null;
        }>
      >(`/certificates/${encodeURIComponent(certificateId)}/print`, {
        params: { format: 'json' },
      });
      const d = res.data?.data;
      if (res.data?.success && d) {
        return {
          certificateNumber: d.certificateNumber || '-',
          participantName: d.participantName || 'Peserta',
          trainingTitle: d.trainingTitle || 'Pelatihan',
          scoreText: d.scoreText ?? null,
          signerName: d.signerName ?? null,
          signatureImageUrl: resolveMediaUrl(d.signatureImageUrl),
          qrDataUrl: d.qrDataUrl ?? null,
          verificationUrl: d.verificationUrl ?? null,
          printHtmlUrl: resolveMediaUrl(d.printHtmlUrl),
        };
      }
      return null;
    } catch {
      return null;
    }
  },

  /* ============================================================
     AI FACE BIOMETRIC REAL-TIME DETECTION (SERVER-SIDE AI)
     POST /api/participant/face-biometric/detect
     ============================================================ */
  async detectFaceBiometric(payload: {
    mode: 'REGISTER' | 'ATTENDANCE' | 'DETECT';
    frameBase64?: string;
    trainingId?: string;
    reset?: boolean;
  }): Promise<{
    detected: boolean;
    box: { x: number; y: number; width: number; height: number } | null;
    pose?: string | null;
    guidance: string;
    progress?: { captured: number; required: number; nextHint?: string | null } | null;
    completed?: boolean;
    registered?: boolean;
    attendanceRecorded?: boolean;
    confidence?: number | null;
    message?: string;
  }> {
    try {
      const res = await apiClient.post<
        ApiResponse<{
          detected?: boolean;
          box?: { x: number; y: number; width: number; height: number } | null;
          pose?: string | null;
          guidance?: string;
          progress?: { captured: number; required: number; nextHint?: string | null } | null;
          completed?: boolean;
          registered?: boolean;
          attendanceRecorded?: boolean;
          confidence?: number | null;
        }>
      >('/participant/face-biometric/detect', payload);

      const d = res.data?.data;
      return {
        detected: Boolean(d?.detected ?? d?.box),
        box: d?.box ?? null,
        pose: d?.pose ?? null,
        guidance: d?.guidance || res.data?.message || 'Arahkan wajah ke bingkai kamera...',
        progress: d?.progress ?? null,
        completed: Boolean(d?.completed),
        registered: Boolean(d?.registered),
        attendanceRecorded: Boolean(d?.attendanceRecorded),
        confidence:
          typeof d?.confidence === 'number' && Number.isFinite(d.confidence)
            ? Math.round(d.confidence)
            : null,
        message: res.data?.message,
      };
    } catch (error) {
      throw new Error(
        getApiErrorMessage(error, 'Gagal mendeteksi wajah melalui AI server.')
      );
    }
  },
};
