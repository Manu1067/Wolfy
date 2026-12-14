export type UserRole = 'STUDENT' | 'COLLEGE_ADMIN' | 'PLATFORM_ADMIN'

export type AccountStatus = 'PENDING_VERIFICATION' | 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED'

export type CollegeOnboardingStatus =
  | 'PENDING_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'NEEDS_MORE_INFORMATION'
  | 'SUSPENDED'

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

export interface VerificationHistoryItem {
  id: string
  collegeId: string
  actorUserId: string | null
  actorName: string
  actorEmail: string
  actorRole: string
  action: string
  previousStatus: CollegeOnboardingStatus | null
  newStatus: CollegeOnboardingStatus
  comments: string | null
  createdAt: string
}

export interface CollegeApplicationDetail {
  id: string
  collegeName: string
  campusCode: string
  officialEmailDomain: string | null
  officialContactEmail: string | null
  contactPhone: string | null
  addressLine: string | null
  city: string | null
  state: string | null
  pinCode: string | null
  country: string
  websiteUrl: string | null
  collegeType: string | null
  affiliationDetails: string | null
  deliveryPoint: string | null
  adminContactName: string | null
  adminDesignation: string | null
  registrationStatus: CollegeOnboardingStatus
  serviceabilityStatus: CollegeServiceabilityStatus
  latestFeedback: string | null
  resubmissionCount: number
  submittedAt: string | null
  reviewedAt: string | null
  reviewedBy: string | null
  createdAt: string
  updatedAt: string
  history: VerificationHistoryItem[]
}

export interface RegistrationStatistics {
  totalColleges: number
  pendingReview: number
  verified: number
  needsMoreInformation: number
  rejected: number
  swiggyServiceable: number
  swiggyUnserviced: number
}

export interface AdminCollegeListResponse {
  statistics: RegistrationStatistics
  colleges: CollegeApplicationDetail[]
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

export type SwiggyConnectionStatus = 'PENDING_AUTH' | 'CONNECTED' | 'TOKEN_EXPIRED' | 'DISCONNECTED' | 'ERROR'

export interface DiscoveredMcpTool {
  name: string
  description: string
}

export interface SwiggyConnectionStatusView {
  status: SwiggyConnectionStatus
  enabled: boolean
  mode: string
  staticClientConfigured: boolean
  foodEndpointUrl: string
  redirectUri: string
  grantedScope: string | null
  accessTokenExpiresAt: string | null
  connectedAt: string | null
  lastRefreshedAt: string | null
  lastToolSyncAt: string | null
  disconnectedAt: string | null
  lastErrorCode: string | null
  lastErrorMessage: string | null
  discoveredTools: DiscoveredMcpTool[]
}

export interface SwiggyInitiateConnectionResponse {
  authorizationUrl: string
  state: string
  expiresAt: string
  redirectUri: string
  scope: string
}

export interface SwiggyAddressItem {
  id: string
  addressLine: string
  addressLine2?: string
  locality?: string
  city?: string
  postalCode?: string
  latitude?: number
  longitude?: number
  phoneNumber?: string
  addressCategory?: string
  addressTag?: string
  isDefault?: boolean
}

export interface CreateAddressPayload {
  fullAddress: string
  addressLine: string
  addressLine2: string
  locality?: string
  city: string
  postalCode: string
  latitude?: number
  longitude?: number
  addressCategory: 'HOME' | 'WORK' | 'OFFICE' | 'FRIENDS_AND_FAMILY' | 'OTHER'
  addressTag?: string
  userName: string
  userPhone: string
  receiverName?: string
  receiverPhone?: string
}

export interface SwiggyRestaurantItem {
  id?: string
  name: string
  cuisines?: string[]
  imageUrl?: string
  avgRating?: number
  totalRatings?: number | string
  areaName?: string
  distanceKm?: number
  deliveryTimeMinutes?: number
  deliveryTimeRange?: string
  availabilityStatus?: string
  costForTwo?: string
  offer?: string
}

export interface SwiggySortOption {
  key: string
  title?: string
  label?: string
}

export interface SwiggyAddonChoice {
  id: string
  name: string
  price?: number
  inStock?: number | boolean
  isVeg?: boolean
}

export interface SwiggyAddonGroup {
  groupId: string
  groupName: string
  minAddons?: number
  maxAddons?: number
  choices: SwiggyAddonChoice[]
}

export interface SwiggyMenuVariantOption {
  id: string
  name: string
  price?: number
  inStock?: number | boolean
  isVeg?: boolean
  dependsOn?: Array<{ groupId?: string; variationId?: string }>
}

export interface SwiggyMenuVariantGroup {
  groupId: string
  name: string
  variations: SwiggyMenuVariantOption[]
}

export interface SwiggyMenuItem {
  id: string
  name: string
  description?: string
  price?: number
  finalPrice?: number
  defaultPrice?: number
  imageUrl?: string
  isVeg?: boolean
  vegClassifier?: string
  inStock?: number | boolean
  rating?: number
  ratingCount?: number | string
  priceModel?: 'additive' | 'combination' | string
  variations?: SwiggyMenuVariantGroup[]
  variantsV2?: SwiggyMenuVariantGroup[]
  addons?: SwiggyAddonGroup[]
  customizable?: boolean
}

export interface SwiggyCartItemPayload {
  menu_item_id: string
  quantity: number
  variants?: Array<{ group_id: string; variation_id: string }>
  addons?: Array<{ group_id: string; choice_id: string }>
}

export interface CartRevalidationResponse {
  validForCheckout: boolean
  cartExpiredOrEmpty: boolean
  priceChanged: boolean
  itemCountChanged: boolean
  hasUnavailableItems: boolean
  modifierIssue: string | null
  unavailableItemNames: string[]
  itemTotal: number | null
  deliveryCharge: number | null
  taxesAndCharges: number | null
  couponDiscount: number | null
  toPay: number | null
  itemCount: number
  cart: Record<string, unknown>
  paymentOptions: Record<string, unknown>
}

export interface PlaceOrderPayload {
  addressId: string
  paymentMethod?: string
  intentApp?: string
  generateUPIQR?: boolean
  noteToRestaurant?: string
  userConfirmed: boolean
}

export interface CheckPaymentStatusPayload {
  paasId: string
  orderId?: string
  addressId?: string
  cartId?: string
  lat?: number
  lng?: number
}

export interface ConfirmOrderPayload {
  orderId: string
  addressId: string
  cartId?: string
  lat?: number
  lng?: number
}
