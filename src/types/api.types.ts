export type UserRole = 'PARTICIPANT' | 'ADMIN' | 'SUPER_ADMIN' | 'STAFF' | 'TRAINER' | string;

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  errors?: Record<string, string[]>;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  username?: string | null;
  avatarUrl?: string | null;
  phoneNumber?: string | null;
  role: UserRole;
  roles?: UserRole[];
  panel?: string | null;
  roleLabel?: string | null;
  participantCode?: string | null;
  institution?: string | null;
  batchLabel?: string | null;
}

export interface LoginPayload {
  identifier: string; // Email, username, atau NIP
  password: string;
}

export interface LoginResponseData {
  roles?: UserRole[];
  redirectTo?: string;
  homePath?: string;
  token?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  user?: User;
}

export interface TrainingInstructor {
  id: string;
  fullName: string;
  trainerCode?: string | null;
  specialization?: string | null;
  avatarUrl?: string | null;
  isLead?: boolean;
}

export interface Training {
  id: string;
  code: string;
  title: string;
  shortDescription?: string | null;
  description?: string | null;
  categoryName?: string | null;
  level: string;
  method: 'OFFLINE' | 'ONLINE' | 'HYBRID' | string;
  status: 'OPEN' | 'ONGOING' | 'COMPLETED' | 'CANCELLED' | 'DRAFT' | string;
  batchLabel?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  coverUrl?: string | null;
  quota?: number | null;
  participantCount?: number;
  isEnrolled?: boolean;
  instructors?: TrainingInstructor[];
}

export interface Enrollment {
  id: string; // trainingId atau enrollmentId
  participantId: string;
  code: string;
  title: string;
  batchLabel?: string | null;
  shortDescription?: string | null;
  coverUrl?: string | null;
  categoryName?: string | null;
  level: string;
  method: string;
  status: string;
  attendanceStatus: 'REGISTERED' | 'ATTENDED' | 'COMPLETED' | 'CANCELLED' | string;
  startDate?: string | null;
  endDate?: string | null;
  totalSessions: number;
  attendedSessions: number;
  progressPercent: number;
  certificateStatus?: 'ISSUED' | 'DRAFT' | 'REVOKED' | null;
  certificateNumber?: string | null;
  finalScore?: number | null;
  gradeLabel?: string | null;
  participantCount?: number;
  quota?: number;
  instructors: TrainingInstructor[];
}

export interface LearningMaterial {
  id: string;
  order: number;
  type: 'TOPIC' | 'BREAK' | string;
  title: string;
  description?: string | null;
  instructorName?: string | null;
  instructorId?: string | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface TrainingSession {
  id: string;
  sessionNumber: number;
  title: string;
  description?: string | null;
  sessionDate: string;
  location?: string | null;
  status: 'SCHEDULED' | 'ONGOING' | 'COMPLETED' | 'CANCELLED' | string;
  attendanceOpenedAt?: string | null;
  attendanceClosedAt?: string | null;
  attendanceDurationMin?: number | null;
  hasAttendanceCode?: boolean;
  userAttendance?: Attendance | null;
  materials?: LearningMaterial[];
}

export interface Attendance {
  id?: string;
  sessionId?: string;
  status: 'PRESENT' | 'LATE' | 'EXCUSED' | 'ABSENT' | string;
  method?: 'QR_CODE' | 'ATTENDANCE_CODE' | 'FACE' | 'MANUAL' | string | null;
  checkInAt?: string | null;
  notes?: string | null;
}

export interface QuizQuestion {
  id: string;
  order: number;
  questionText: string;
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'ESSAY' | string;
  options: {
    id: string;
    label: string;
    text: string;
  }[];
  correctOptionId?: string;
  points?: number;
}

export interface Quiz {
  id: string;
  trainingId: string;
  title: string;
  description?: string | null;
  type?: 'PRE_TEST' | 'POST_TEST' | 'EVALUATION' | 'QUIZ' | string;
  durationMinutes: number;
  passingScore: number;
  status: 'AVAILABLE' | 'COMPLETED' | 'LOCKED' | string;
  dueDate?: string | null;
  score?: number | null;
  questionsCount: number;
  questions?: QuizQuestion[];
}

export interface Certificate {
  id: string;
  publicId: string;
  certificateNumber: string;
  status: 'ISSUED' | 'DRAFT' | 'REVOKED';
  issuedAt?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
  revokedReason?: string | null;
  fileUrl?: string | null;
  printUrl: string;
  verifyUrl: string;
  trainingId: string;
  trainingCode: string;
  trainingTitle: string;
  batchLabel?: string | null;
  categoryName?: string | null;
  method: string;
  startDate?: string | null;
  endDate?: string | null;
  finalScore?: number | null;
  gradeLabel?: string | null;
  issuedByName?: string | null;
}

export interface TrainingCategoryDTO {
  id: number | string;
  publicId?: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive?: boolean;
  status?: 'active' | 'inactive' | string;
  totalTrainings?: number;
  totalParticipants?: number;
}

export interface PublicTrainingItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  date: string;
  time: string;
  location: string;
  mode: string;
  duration: string;
  level: string;
  trainer: string;
  trainerRole: string;
  organizer: string;
  status: string;
  quota: number;
  registered: number;
  certificate: boolean;
  description: string;
  image: string;
}

export interface PromotionTrainingPublicItem {
  id: string;
  publicId?: string;
  code: string;
  slug: string;
  title: string;
  batchLabel?: string | null;
  shortDescription?: string | null;
  promotionDescription?: string | null;
  bannerDescription?: string | null;
  coverUrl?: string | null;
  bannerUrl?: string | null;
  level?: string;
  method?: string;
  status?: string;
  registrationOpen?: boolean;
  startDate?: string | null;
  endDate?: string | null;
  quota?: number | null;
  category?: { name: string; slug: string } | null;
  showcaseStatus?: 'AUTO' | 'OPEN' | 'COMING_SOON';
  promoBadge?: string | null;
  ctaLabel?: string | null;
  trainerName?: string | null;
  trainerAvatar?: string | null;
}

export interface PublicAnnouncementItem {
  id: string;
  scope: 'GLOBAL' | 'CLASS';
  category: 'INFO' | 'SCHEDULE_CHANGE' | 'CANCELLATION' | 'URGENT' | 'SYSTEM';
  title: string;
  content: string;
  imageUrl: string | null;
  isPinned: boolean;
  scheduledAt: string | null;
  expiresAt: string | null;
  publishedAt: string;
  authorName: string;
  authorRole: string;
  training: {
    id: string;
    code: string;
    slug: string;
    title: string;
    batchLabel: string | null;
  } | null;
}

export interface ParticipantStats {
  total: number;
  inProgress: number;
  passed: number;
  failed: number;
  certificatesIssued?: number;
  averageScore?: number | null;
}

export interface ParticipantDocItem {
  id: string;
  key: 'ktp' | 'ijazah' | 'sertifikat' | 'additional';
  title: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  verificationNotes?: string | null;
  uploadedAt: string;
}

export interface ParticipantProfileDetail {
  user: {
    id: string;
    fullName: string;
    email: string | null;
    username: string | null;
    status: string;
  };
  baseProfile: {
    nik: string;
    phone: string;
    birthPlace: string;
    birthDate: string;
    gender: string;
    nationality: string;
    maritalStatus: string;
    religion: string;
    provinceCode?: string;
    regencyCode?: string;
    districtCode?: string;
    villageCode?: string;
    provinceName: string;
    regencyName: string;
    districtName: string;
    villageName: string;
    address: string;
    postalCode: string;
    avatarUrl: string;
  };
  participantProfile: {
    participantCode: string | null;
    institution: string;
    education: string;
    major: string;
    graduationYear: string;
    occupation: string;
    companyName: string;
    position: string;
    businessName: string;
    businessField: string;
    interest: string;
    purpose: string;
    motivation: string;
    batchLabel: string | null;
    verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
    verificationNotes: string | null;
    notes: string;
  };
  documents: ParticipantDocItem[];
  completionPercent?: number;
}

export interface ParticipantHistoryRecord {
  participantId: string;
  trainingId: string;
  trainingCode: string;
  trainingTitle: string;
  batchLabel: string | null;
  categoryName: string | null;
  method: string;
  level: string;
  trainingStatus: string;
  attendanceStatus: string;
  startDate: string | null;
  endDate: string | null;
  joinedAt: string;
  totalSessions: number;
  attendedSessions: number;
  attendanceRate: number;
  leadTrainerName: string | null;
  finalScore: number | null;
  gradeLabel: string | null;
  isPassed: boolean | null;
  assessmentStatus: string | null;
  feedback: string | null;
  certificateNumber: string | null;
  certificateStatus: 'ISSUED' | 'DRAFT' | 'REVOKED' | null;
  certificateIssuedAt: string | null;
  certificateFileUrl: string | null;
}

export interface ParticipantHistoryPayload {
  summary: {
    totalCompleted: number;
    passedCount: number;
    certificatesIssued: number;
    averageScore: number | null;
  };
  items: ParticipantHistoryRecord[];
}

export interface PostTrainingSurveyHistoryItem {
  id: string;
  trainingId: string;
  trainingCode: string;
  trainingTitle: string;
  batchLabel: string | null;
  surveyTitle: string;
  status: 'SUBMITTED' | 'PENDING';
  submittedAt: string | null;
  dueDate: string | null;
  employmentStatus: string | null;
  businessProgressNote: string | null;
  satisfactionScore: number | null;
}

export interface BookmarkedTrainingItem {
  id: string;
  trainingId: string;
  title: string;
  categoryName: string | null;
  method: string;
  status: string;
  startDate: string | null;
  quota: number;
  participantCount: number;
  coverUrl: string | null;
  savedAt: string;
}

export interface FaceBiometricStatus {
  hasRegisteredFace: boolean;
  registered?: boolean;
  isActive: boolean;
  sampleCount: number;
  samplesCount?: number;
  enrollmentCount: number;
  poseLabels: string[];
  registeredAt: string | null;
  updatedAt: string | null;
}

export interface PromoBannerItem {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  badgeText: string;
  accentColor: string;
  softBg: string;
  iconName: string;
}

export interface TrainingCategoryItem {
  id: string;
  title: string;
  slug?: string;
  description?: string | null;
  totalTrainings?: number;
  totalParticipants?: number;
  iconName: string;
  accentColor: string;
  softBg: string;
}

export interface UserSessionItem {
  id: string;
  device: 'desktop' | 'mobile' | 'tablet' | string;
  operatingSystem: string;
  browser: string;
  ipAddress: string | null;
  location: string | null;
  status: 'ACTIVE' | 'IDLE' | 'REVOKED' | string;
  isCurrent?: boolean;
  lastActivityLabel: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface CheckUsernameResponse {
  success: boolean;
  available: boolean;
  message: string;
}

export interface ParticipantRegisterPayload {
  account: {
    username: string;
    email: string;
    phone: string;
    password: string;
    passwordConfirmation: string;
  };
  personal: {
    nik: string;
    fullName: string;
    birthPlace: string;
    birthDate?: string | null;
    gender: string;
  };
  profile?: {
    fullAddress?: string;
    education?: string;
    institution?: string;
    major?: string;
    graduationYear?: string;
    employmentStatus?: string;
    companyName?: string;
    position?: string;
    businessName?: string;
    businessField?: string;
  };
  purpose: {
    interest: string;
    purpose: string;
    motivation: string;
  };
}

export interface ParticipantRegisterResponse {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
  redirectTo?: string;
  data?: unknown;
}

export interface ClientNotificationItem {
  id: string;
  receiptId: string | null;
  title: string;
  subtitle: string;
  href: string | null;
  time: string;
  createdAt: string;
  read: boolean;
  avatarImage?: string;
  avatarIcon?: string;
  avatarText?: string;
  avatarColor?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error';
}

export type ChatRoomKind = 'DIRECT' | 'TRAINING_GROUP';

export interface ChatContactItem {
  userId: string;
  fullName: string;
  email: string | null;
  avatarUrl: string | null;
  roleKey: string;
  roleLabel: string;
  subtitle: string;
  directRoomId: string | null;
}

export interface ChatReplyPreview {
  id: string;
  senderName: string;
  body: string | null;
  type: 'TEXT' | 'IMAGE' | 'FILE' | 'AUDIO' | 'SYSTEM';
  attachmentName: string | null;
}

export interface ChatMessageItem {
  id: string;
  roomId: string;
  senderId: string | null;
  senderName: string;
  senderAvatarUrl: string | null;
  senderRoleLabel: string;
  type: 'TEXT' | 'IMAGE' | 'FILE' | 'AUDIO' | 'SYSTEM';
  body: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  attachmentMime: string | null;
  attachmentSize: number | null;
  replyTo: ChatReplyPreview | null;
  createdAt: string;
  editedAt: string | null;
  isOwn: boolean;
  isDelivered: boolean;
  isRead: boolean;
}

export interface ChatRoomSummary {
  id: string;
  publicId: string;
  type: ChatRoomKind;
  title: string;
  avatarUrl: string | null;
  trainingId: string | null;
  trainingCode: string | null;
  trainingTitle: string | null;
  trainingStatus: string | null;
  peerUser: {
    userId: string;
    fullName: string;
    email: string | null;
    avatarUrl: string | null;
    roleLabel: string;
    subtitle: string;
  } | null;
  memberCount: number;
  memberPreviews: {
    userId: string;
    fullName: string;
    avatarUrl: string | null;
  }[];
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  lastMessageSenderName: string | null;
  unreadCount: number;
  isMuted: boolean;
  isReadOnly: boolean;
  canSendMessage: boolean;
}

export interface ChatWorkspacePayload {
  currentUser: {
    id: string;
    fullName: string;
    email: string | null;
    avatarUrl: string | null;
    roleKey: string;
    roleLabel: string;
    about: string;
  };
  rooms: ChatRoomSummary[];
  trainings: {
    id: string;
    code: string;
    title: string;
    status: string;
    roomId: string | null;
  }[];
  totalUnreadCount: number;
}

export interface RegistrationDocItem {
  id: string;
  documentType: string;
  documentName: string;
  fileName: string;
  fileUrl: string;
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  verificationNotes: string | null;
  uploadedAt: string;
  reviewedAt: string | null;
}

export interface RegistrationHistoryItem {
  id: string;
  action: string;
  previousStatus: string | null;
  newStatus: string | null;
  description: string;
  notes: string | null;
  changedByName: string;
  changedAt: string;
}

export interface ParticipantRegistrationItem {
  id: string;
  registrationCode: string;
  trainingId: string;
  trainingCode: string;
  trainingTitle: string;
  shortDescription: string | null;
  coverUrl: string | null;
  batchLabel: string | null;
  trainingStatus: string;
  method: string;
  level: string;
  startDate: string | null;
  endDate: string | null;
  registrationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WAITLISTED' | 'CANCELLED';
  registeredAt: string;
  reviewedAt: string | null;
  reviewedByName: string | null;
  rejectionReason: string | null;
  adminNotes: string | null;
  documents: RegistrationDocItem[];
  history: RegistrationHistoryItem[];
}

export interface ParticipantRegistrationsPayload {
  summary: {
    total: number;
    pending: number;
    approved: number;
    rejectedOrCancelled: number;
  };
  registrations: ParticipantRegistrationItem[];
}

export interface ChatUploadedMedia {
  url: string;
  name: string;
  mime: string;
  size: number;
  messageType: 'IMAGE' | 'FILE' | 'AUDIO';
}

export type ChatCallMode = 'AUDIO' | 'VIDEO';

export interface ActiveCallSessionDTO {
  id: string;
  roomId: string;
  roomTitle: string;
  roomType: 'DIRECT' | 'TRAINING_GROUP' | string;
  mode: ChatCallMode;
  status: 'RINGING' | 'ACTIVE' | 'ENDED' | string;
  callState?: 'RINGING' | 'CONNECTED' | 'ENDED' | string;
  isPeerConnected?: boolean;
  peerName?: string | null;
  peerPhone?: string | null;
  connectedAt?: string | null;
  callerUserId: string;
  callerName: string;
  callerAvatarUrl?: string | null;
  startedAt: string;
  participantCount?: number;
  livekitRoomName?: string;
  serverUrl?: string | null;
  token?: string | null;
  webCallUrl?: string | null;
}

export interface AccountIntegrationsDTO {
  google?: {
    connected: boolean;
    email?: string | null;
    connectedAt?: string | null;
  };
}

export interface AiChatMessageDTO {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  escalatedRoomId?: string | null;
}

export interface ActiveAttendanceOverviewItem {
  trainingId: string;
  trainingCode: string;
  trainingTitle: string;
  sessionNumber: number;
  sessionTitle: string;
  location: string | null;
  alreadyCheckedIn: boolean;
}

/* ============================================================
   TRAINING WORKSPACE DTOs
   ============================================================ */

export interface LearningMaterialDTO {
  id: string;
  order: number;
  type: 'TOPIC' | 'BREAK' | string;
  title: string;
  description: string | null;
  instructorName: string | null;
  instructorId: string | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface LearningSessionDTO {
  id: string;
  sessionNumber: number;
  title: string;
  description: string | null;
  sessionDate: string;
  location: string | null;
  status: string;
  attendanceOpenedAt: string | null;
  attendanceClosedAt: string | null;
  attendanceDurationMin: number | null;
  hasAttendanceCode: boolean;
  userAttendance: {
    status: string;
    method: string | null;
    checkInAt: string | null;
    notes: string | null;
  } | null;
  materials: LearningMaterialDTO[];
}

export interface LearningInstructorDTO {
  id: string;
  fullName: string;
  role: string;
  isLead: boolean;
  roleNote: string | null;
  specialization: string | null;
  position: string | null;
  institution: string | null;
  avatarUrl: string | null;
}

export interface ParticipantLearningWorkspaceDTO {
  training: {
    id: string;
    code: string;
    title: string;
    batchLabel: string | null;
    categoryName: string | null;
    method: string;
    level: string;
    status: string;
    startDate: string | null;
    endDate: string | null;
    passingScore: number;
    chatRoomId: string | null;
  };
  participant: {
    participantId: string;
    attendanceStatus: string;
    registrationStatus: string | null;
    totalSessions: number;
    attendedSessions: number;
    progressPercent: number;
  };
  sessions: LearningSessionDTO[];
  instructors: LearningInstructorDTO[];
}

export interface AttendedParticipantItemDTO {
  id: string;
  participantId: string;
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  status: string;
  method: string | null;
  checkInAt: string | null;
}

export interface ActiveAttendanceSessionDTO {
  id: string;
  sessionNumber: number;
  title: string;
  sessionDate: string;
  location: string | null;
  status: string;
  attendanceOpenedAt: string;
  attendanceClosedAt: string | null;
  attendanceDurationMin: number | null;
  expiresAt: string | null;
  isAttendanceWindowOpen: boolean;
}

export interface ParticipantAttendancePageDTO {
  training: {
    id: string;
    code: string;
    title: string;
    batchLabel: string | null;
  };
  participant: {
    participantId: string;
    totalSessions: number;
    attendedSessions: number;
    progressPercent: number;
  };
  faceBiometricRegistered: boolean;
  activeSession: ActiveAttendanceSessionDTO | null;
  myAttendance: {
    status: string;
    method: string | null;
    checkInAt: string | null;
    notes: string | null;
  } | null;
  attendedParticipants: AttendedParticipantItemDTO[];
  recentSessions: {
    id: string;
    sessionNumber: number;
    title: string;
    sessionDate: string;
    status: string;
    myStatus: string | null;
    checkInAt: string | null;
  }[];
}

export interface AssessmentItemDTO {
  id: string;
  attendanceScore: number | null;
  taskScore: number | null;
  examScore: number | null;
  practiceScore: number | null;
  finalScore: number | null;
  gradeLabel: string | null;
  status: string;
  isPassed: boolean;
  feedback: string | null;
  gradedAt: string | null;
  updatedAt: string;
  certificate: {
    id: string;
    certificateNumber: string;
    status: string;
    issuedAt: string;
    fileUrl: string | null;
    fileName: string | null;
  } | null;
}

export interface ParticipantAssessmentsPageDTO {
  training: {
    id: string;
    code: string;
    title: string;
    batchLabel: string | null;
    categoryName: string | null;
    passingScore: number;
    assessmentEnabled: boolean;
    certificateEnabled: boolean;
  };
  participant: {
    participantId: string;
    attendanceStatus: string;
    totalSessions: number;
    attendedSessions: number;
    attendanceRatePercent: number;
  };
  latestAssessment: AssessmentItemDTO | null;
  assessments: AssessmentItemDTO[];
  certificate: {
    hasCertificate: boolean;
    status: string | null;
    certificateNumber: string | null;
    issuedAt: string | null;
    fileUrl: string | null;
    fileName: string | null;
  };
}

export interface InstructorEvaluationItemDTO {
  trainerProfileId: string;
  userId: string;
  fullName: string;
  role: string;
  isLead: boolean;
  roleNote: string | null;
  specialization: string | null;
  position: string | null;
  institution: string | null;
  avatarUrl: string | null;
  existingRating: {
    id: string;
    rating: number;
    title: string | null;
    comment: string | null;
    updatedAt: string;
  } | null;
}

export interface ParticipantEvaluationsPageDTO {
  training: {
    id: string;
    code: string;
    title: string;
    batchLabel: string | null;
    status: string;
    isCompleted: boolean;
    canEvaluate: boolean;
  };
  instructors: InstructorEvaluationItemDTO[];
}

export interface ParticipantCertificateDetailItem {
  id: string;
  publicId: string;
  certificateNumber: string;
  status: 'ISSUED' | 'DRAFT' | 'REVOKED';
  issuedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  revokedReason: string | null;
  fileUrl: string | null;
  printUrl: string;
  verifyUrl: string;
  trainingId: string;
  trainingCode: string;
  trainingTitle: string;
  batchLabel: string | null;
  categoryName: string | null;
  method: string;
  startDate: string | null;
  endDate: string | null;
  finalScore: number | null;
  gradeLabel: string | null;
  issuedByName: string | null;
}

export interface ParticipantTrainingCertificateDTO {
  training: {
    id: string;
    code: string;
    title: string;
    batchLabel: string | null;
    categoryName: string | null;
    status: string;
    startDate: string | null;
    endDate: string | null;
    passingScore: number;
    assessmentEnabled: boolean;
    certificateEnabled: boolean;
    certificateNote: string | null;
  };
  participant: {
    participantId: string;
    fullName: string;
    attendanceStatus: string;
    totalSessions: number;
    attendedSessions: number;
    attendanceRatePercent: number;
  };
  assessment: {
    finalScore: number | null;
    gradeLabel: string | null;
    status: string | null;
    isPassed: boolean;
  } | null;
  certificate: ParticipantCertificateDetailItem | null;
}

export type PostTrainingEmploymentStatusValue =
  | 'EMPLOYED'
  | 'SELF_EMPLOYED'
  | 'UNEMPLOYED'
  | 'STUDYING';

export interface PostTrainingSessionItemDTO {
  id: string;
  publicId: string;
  code: string;
  title: string;
  description: string | null;
  status: 'DRAFT' | 'OPEN' | 'CLOSED' | string;
  openedAt: string | null;
  closedAt: string | null;
  response: {
    id: string;
    employmentStatus: PostTrainingEmploymentStatusValue;
    isEmployed: boolean;
    companyName: string | null;
    jobTitle: string | null;
    workSector: string | null;
    workLocation: string | null;
    startedWorkingAt: string | null;
    hasObstacle: boolean;
    obstacleCategory: string | null;
    obstacleDescription: string | null;
    supportNeeded: string | null;
    additionalNotes: string | null;
    submittedAt: string;
    updatedAt: string;
  } | null;
}

export interface ParticipantPostTrainingPageDTO {
  training: {
    id: string;
    code: string;
    title: string;
    batchLabel: string | null;
    status: string;
  };
  hasOpenSession: boolean;
  activeSession: PostTrainingSessionItemDTO | null;
  sessions: PostTrainingSessionItemDTO[];
}

export interface SubmitPostTrainingInput {
  sessionId: string;
  employmentStatus: PostTrainingEmploymentStatusValue;
  companyName?: string | null;
  jobTitle?: string | null;
  workSector?: string | null;
  workLocation?: string | null;
  startedWorkingAt?: string | null;
  hasObstacle: boolean;
  obstacleCategory?: string | null;
  obstacleDescription?: string | null;
  supportNeeded?: string | null;
  additionalNotes?: string | null;
}

/* ============================================================
   WILAYAH INDONESIA DTOs (`/api/regions/*`)
   ============================================================ */

export interface RegionOption {
  code: string;
  name: string;
}

/* ============================================================
   TUGAS PELATIHAN DTOs (GOOGLE CLASSROOM)
   ============================================================ */

export type AssignmentSubmissionStatusValue =
  | 'NOT_SUBMITTED'
  | 'SUBMITTED'
  | 'RETURNED'
  | 'GRADED';

export interface UploadedAssignmentFile {
  url: string;
  name: string;
  mime: string;
  size: number;
  isImage: boolean;
}

export interface AssignmentCommentDTO {
  id: string;
  scope: 'CLASS' | 'PRIVATE';
  content: string;
  isReturnNote?: boolean;
  authorName: string;
  authorRole?: string;
  authorAvatarUrl?: string | null;
  isOwn?: boolean;
  createdAt: string;
}

export interface AssignmentSubmissionDTO {
  id?: string;
  notes?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  fileMime?: string | null;
  fileSize?: number | null;
  score?: number | null;
  feedback?: string | null;
  status: AssignmentSubmissionStatusValue;
  submittedAt?: string | null;
  gradedAt?: string | null;
}

export interface ParticipantAssignmentItemDTO {
  id: string;
  title: string;
  description?: string | null;
  category?: string;
  weightPercent: number;
  maxScore: number;
  dueDate?: string | null;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  allowResubmit?: boolean;
  submission: AssignmentSubmissionDTO | null;
  status: AssignmentSubmissionStatusValue;
  commentsCount?: number;
}

export interface ParticipantTasksOverviewDTO {
  globalTaskWeight?: number;
  summary: {
    total: number;
    submitted: number;
    graded: number;
    returned: number;
    pending: number;
  };
  assignments: ParticipantAssignmentItemDTO[];
}

export interface ParticipantTaskDetailDTO {
  assignment: ParticipantAssignmentItemDTO;
  classComments: AssignmentCommentDTO[];
  privateComments: AssignmentCommentDTO[];
}

/* ============================================================
   KUIS INTERAKTIF & ARENA SKETSA REAL-TIME DTOs
   ============================================================ */

export type QuizQuestionTypeValue =
  | 'MULTIPLE_CHOICE'
  | 'ESSAY'
  | 'WORD_BLANK'
  | 'CARD_FLIP'
  | 'GARTIC_CONCEPT';

export interface ParticipantQuizArenaSummaryDTO {
  id: string;
  trainingId: string;
  trainingCode?: string;
  trainingTitle?: string;
  title: string;
  description?: string | null;
  category: 'EVALUATION' | 'FUN_ARENA' | string;
  status: 'OPEN' | 'CLOSED' | 'DRAFT' | string;
  language?: string;
  questionModePolicy?: 'CONSISTENT' | 'MIXED' | string;
  consistentType?: QuizQuestionTypeValue | null;
  questionOrder?: 'SEQUENTIAL' | 'RANDOM' | string;
  streakBonusEnabled?: boolean;
  allowRetry?: boolean;
  passingScore?: number;
  maxAttempts?: number | null;
  itemsCount: number;
  questionTypes: QuizQuestionTypeValue[];
  myAttemptsCount?: number;
  myBestPercentage?: number | null;
  myTotalXp?: number;
  myLatestStatus?: string | null;
  hasGartic?: boolean;
}

export interface ParticipantQuizItemDTO {
  id: string;
  orderIndex?: number;
  type: QuizQuestionTypeValue;
  title?: string | null;
  prompt: string;
  clue?: string | null;
  points: number;
  timerSeconds?: number | null;
  choices?: {
    id: string;
    text: string;
    color?: string | null;
  }[];
  wordBlank?: {
    pattern: string;
    lengthHint?: number;
  };
  cardFlip?: {
    frontText: string;
    backText: string;
    flipHint?: string | null;
  };
  gartic?: {
    categoryHint?: string | null;
    drawDurationSec?: number | null;
    letterHint?: string | null;
    activeDataUrl?: string | null;
  };
}

export interface QuizSubmitAnswerInput {
  quizItemId: string;
  selectedOptionId?: string;
  elapsedSeconds?: number;
  essayText?: string;
  wordGuess?: string;
  cardMastered?: boolean;
  cardsFlippedCount?: number;
  garticGuess?: string;
}

export interface QuizAttemptAnswerReviewDTO {
  quizItemId: string;
  type?: QuizQuestionTypeValue;
  prompt?: string;
  isCorrect?: boolean | null;
  autoScore: number;
  manualScore?: number | null;
  finalScore: number;
  needsReview?: boolean;
  correctInfo?: string | null;
  matchedKeywords?: string[];
  reviewerNote?: string | null;
}

export interface ParticipantQuizAttemptResultDTO {
  id: string;
  status: string;
  autoScore: number;
  manualScore?: number | null;
  finalScore: number;
  maxPossibleScore: number;
  percentageScore: number;
  xpEarned: number;
  maxStreak: number;
  durationSeconds: number;
  needsReview?: boolean;
  submittedAt?: string | null;
  answers?: QuizAttemptAnswerReviewDTO[];
}

export interface QuizLeaderboardEntryDTO {
  rank: number;
  userId: string;
  fullName: string;
  avatarUrl?: string | null;
  bestPercentage: number;
  bestScore?: number;
  totalXp: number;
  maxStreak: number;
  fastestDurationSec?: number | null;
}

export interface ParticipantQuizDetailDTO {
  arena: ParticipantQuizArenaSummaryDTO;
  items: ParticipantQuizItemDTO[];
  myAttempts: ParticipantQuizAttemptResultDTO[];
  leaderboard: QuizLeaderboardEntryDTO[];
}

export interface SketchRoomPlayerDTO {
  id: string;
  userId: string;
  fullName: string;
  avatarUrl?: string | null;
  score: number;
  xpEarned: number;
  streak: number;
  maxStreak: number;
  guessedRound: number;
}

export interface SketchRoomMessageDTO {
  id: string;
  userId?: string | null;
  userName?: string | null;
  kind: 'CHAT' | 'SYSTEM' | 'CORRECT' | 'CLOSE' | string;
  content: string;
  roundNo: number;
  createdAt: string;
}

export interface SketchRoomSummaryDTO {
  id: string;
  roomCode: string;
  name: string;
  hostUserId: string;
  hostName?: string;
  status: 'WAITING' | 'PLAYING' | 'FINISHED' | string;
  isSoloDemo: boolean;
  maxPlayers: number;
  playerCount: number;
  totalRounds: number;
  currentRound: number;
  drawDurationSec: number;
}

export interface SketchRoomStateDTO extends SketchRoomSummaryDTO {
  currentDrawerUserId?: string | null;
  currentDrawerName?: string | null;
  canvasDataUrl?: string | null;
  canvasUpdatedAt?: string | null;
  roundEndsAt?: string | null;
  secretWord?: string | null;
  secretPrompt?: string | null;
  clue?: string | null;
  categoryHint?: string | null;
  letterHint?: string | null;
  players: SketchRoomPlayerDTO[];
  messages: SketchRoomMessageDTO[];
}
