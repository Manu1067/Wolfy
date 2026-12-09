export type UserRole = 'STUDENT' | 'COLLEGE_ADMIN' | 'PLATFORM_ADMIN'

export type AccountStatus = 'PENDING_VERIFICATION' | 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED'

export type CollegeOnboardingStatus = 'PENDING_REVIEW' | 'APPROVED' | 'SUSPENDED'

export type CollegeServiceabilityStatus = 'UNSERVICED' | 'PENDING_SWIGGY_REVIEW' | 'SERVICEABLE'

export type AppView =
  | 'home'
  | 'login'
  | 'register-student'
  | 'register-college-admin'
  | 'verify-email'
  | 'forgot-password'
  | 'reset-password'
  | 'dashboard'

export interface CollegeSummary {
  id: string
  name: string
  campusCode: string
  city: string | null
  state: string | null
  deliveryPoint: string | null
  onboardingStatus: CollegeOnboardingStatus
  serviceabilityStatus: CollegeServiceabilityStatus
}

export interface UserProfile {
  id: string
  email: string
  fullName: string
  role: UserRole
  accountStatus: AccountStatus
  emailVerified: boolean
  collegeVerified: boolean
  phoneNumber: string | null
  studentIdCode: string | null
  adminDesignation: string | null
  college: CollegeSummary | null
  lastLoginAt: string | null
  createdAt: string
}

export interface RegistrationResponse {
  user: UserProfile
  emailVerificationRequired: boolean
  emailDeliveryConfigured: boolean
  emailDeliveryStatus: string
  message: string
}

export interface AuthTokenResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresInSeconds: number
  sessionId: string
  user: UserProfile
}

export interface ActionMessageResponse {
  message: string
  emailDeliveryConfigured: boolean
  emailDeliveryStatus: string
}

export interface SessionView {
  id: string
  deviceLabel: string | null
  userAgent: string | null
  ipAddress: string | null
  createdAt: string
  lastUsedAt: string
  expiresAt: string
  current: boolean
}

export interface CollegeAdminDashboardResponse {
  college: CollegeSummary
  totalStudents: number
  collegeVerifiedStudents: number
  students: UserProfile[]
}

export interface AuditEventView {
  id: string
  userId: string | null
  eventType: string
  actorEmail: string | null
  ipAddress: string | null
  details: string | null
  createdAt: string
}

export interface PlatformDashboardResponse {
  totalColleges: number
  totalStudents: number
  totalCollegeAdmins: number
  totalPlatformAdmins: number
  colleges: CollegeSummary[]
  users: UserProfile[]
  recentAuditEvents: AuditEventView[]
}

export interface ApiErrorPayload {
  status?: number
  error?: string
  message?: string
  fields?: Record<string, string>
}
