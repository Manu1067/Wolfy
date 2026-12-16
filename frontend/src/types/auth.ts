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

// Corrected Phase 4: Campus-First Provider-Independent Ordering Types
export type CampusSlotType = 'SCHEDULED_SLOT' | 'FLEXIBLE_OFF_SLOT'
export type CampusOrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'OUT_FOR_DELIVERY'
  | 'AT_PICKUP_POINT'
  | 'DELIVERED'
  | 'CANCELLED'
export type CampusFoodProviderMode = 'MOCK_DEV' | 'SWIGGY_MCP'

export interface CampusFoodItemSpec {
  id: string
  vendorId: string
  category: string
  name: string
  description: string
  priceInr: number
  veg: boolean
  inStock: boolean
  mockData: boolean
}

export interface CampusFoodVendorView {
  id: string
  name: string
  cuisines: string[]
  prepTimeLabel: string
  providerSource: string
  mockData: boolean
  availableForCollege: boolean
}

export interface CampusVendorMenuView {
  vendor: CampusFoodVendorView
  providerDisclaimer: string
  items: CampusFoodItemSpec[]
}

export interface PickupPointView {
  id: string
  collegeId: string
  name: string
  landmarkDetails: string | null
  defaultPoint: boolean
  active: boolean
}

export interface DeliverySlotView {
  id: string
  collegeId: string
  slotCode: string
  slotName: string
  slotType: CampusSlotType
  startTime: string
  endTime: string
  cutoffMinutesBefore: number
  baseDeliveryFeeInr: number
  verifiedStudentDeliveryFeeInr: number
  verifiedStudentDiscountPct: number
  offSlotThresholdInr: number | null
  operatingDays: string
  effectiveStartDate: string
  effectiveEndDate: string | null
  defaultPickupPointId: string | null
  paused: boolean
  active: boolean
  todayInterestCount: number
  todayOrderCount: number
}

export interface OffSlotDemandProgress {
  targetDate: string
  combinedDemandInr: number
  thresholdInr: number | null
  thresholdMet: boolean
  orderCount: number
}

export interface StudentOrderingContextResponse {
  collegeId: string
  collegeName: string
  campusCode: string
  collegeOnboardingStatus: CollegeOnboardingStatus
  collegeServiceabilityStatus: CollegeServiceabilityStatus
  studentCollegeVerified: boolean
  eligibleForVerifiedBenefits: boolean
  benefitStatusMessage: string
  activeProvider: CampusFoodProviderMode
  mockCatalogActive: boolean
  providerDisclaimer: string
  personalSwiggyConnected: boolean
  pickupPoints: PickupPointView[]
  deliverySlots: DeliverySlotView[]
  todayOffSlotDemand: OffSlotDemandProgress
}

export interface QuotedLineItemView {
  itemId: string
  itemName: string
  category: string
  veg: boolean
  inStock: boolean
  quantity: number
  unitPriceInr: number
  lineTotalInr: number
}

export interface CampusCartQuoteResponse {
  validForOrder: boolean
  unavailableItems: string[]
  slotId: string
  slotName: string
  orderMode: CampusSlotType
  pickupPointId: string
  pickupPointName: string
  occurrenceId: string | null
  deliveryBatchId: string | null
  deliveryBatchReference: string | null
  deliveryBatchStatus: CampusDeliveryBatchStatus | null
  collectedAt: string | null
  targetDeliveryDate: string
  vendorId: string
  vendorName: string
  providerSource: string
  mockData: boolean
  itemSubtotalInr: number
  deliveryFeeInr: number
  benefitDiscountInr: number
  totalPayableInr: number
  verifiedBenefitApplied: boolean
  benefitSummary: string
  thresholdApplicable: boolean
  offSlotThresholdInr: number | null
  projectedOffSlotDemandInr: number | null
  offSlotThresholdMet: boolean
  items: QuotedLineItemView[]
}

export interface CampusOrderItemView {
  id: string
  itemId: string
  itemName: string
  category: string | null
  veg: boolean
  quantity: number
  unitPriceInr: number
  lineTotalInr: number
}

export interface CampusOrderView {
  id: string
  orderNumber: string
  studentId: string
  studentName: string
  collegeId: string
  collegeName: string
  slotId: string
  slotName: string
  orderMode: CampusSlotType
  slotStartTime: string
  slotEndTime: string
  pickupPointId: string
  pickupPointName: string
  occurrenceId: string | null
  deliveryBatchId: string | null
  deliveryBatchReference: string | null
  deliveryBatchStatus: CampusDeliveryBatchStatus | null
  collectedAt: string | null
  targetDeliveryDate: string
  vendorId: string
  vendorName: string
  providerSource: string
  mockOrder: boolean
  status: CampusOrderStatus
  itemSubtotalInr: number
  deliveryFeeInr: number
  benefitDiscountInr: number
  totalPayableInr: number
  verifiedBenefitApplied: boolean
  benefitSummary: string | null
  offSlotThresholdInr: number | null
  offSlotCombinedDemandInr: number | null
  note: string | null
  createdAt: string
  items: CampusOrderItemView[]
}

export interface SlotInterestView {
  id: string
  slotId: string
  slotName: string
  slotType: CampusSlotType
  targetDate: string
  preferredCategory: string | null
  note: string | null
  createdAt: string
}

export interface SlotDemandMetricView {
  slotId: string
  slotName: string
  slotType: CampusSlotType
  startTime: string
  endTime: string
  interestCountToday: number
  orderCountToday: number
  offSlotThresholdInr: number | null
}

export interface CollegeOrderingOverviewResponse {
  collegeId: string
  collegeName: string
  onboardingStatus: CollegeOnboardingStatus
  serviceabilityStatus: CollegeServiceabilityStatus
  pickupPoints: PickupPointView[]
  slots: DeliverySlotView[]
  todayDemandMetrics: SlotDemandMetricView[]
  todayOffSlotDemand: OffSlotDemandProgress
  recentOrders: CampusOrderView[]
}

export interface PlatformOrderingConfigView {
  activeProvider: CampusFoodProviderMode
  defaultLunchStart: string
  defaultLunchEnd: string
  defaultEveningStart: string
  defaultEveningEnd: string
  defaultScheduledDeliveryFeeInr: number
  defaultVerifiedStudentDeliveryFeeInr: number
  defaultVerifiedStudentDiscountPct: number
  defaultOffSlotDeliveryFeeInr: number
  defaultOffSlotDemandThresholdInr: number
  swiggyMcpEnabled: boolean
  updatedAt: string
}

// Phase 5: Scheduled Campus Delivery Operations
export type SlotOccurrenceStatus = 'OPEN' | 'CLOSED' | 'CANCELLED'
export type SlotExceptionType = 'HOLIDAY' | 'CLOSED' | 'SPECIAL_CLOSURE'
export type CampusDeliveryBatchStatus =
  | 'PLANNED'
  | 'PREPARING'
  | 'READY_FOR_DISPATCH'
  | 'DISPATCHED'
  | 'ARRIVED_AT_CAMPUS'
  | 'COMPLETED'
  | 'CANCELLED'

export interface SlotOccurrenceView {
  id: string
  collegeId: string
  slotId: string
  slotCode: string
  slotName: string
  slotType: CampusSlotType
  deliveryDate: string
  startTime: string
  endTime: string
  timezone: string
  cutoffAt: string
  status: SlotOccurrenceStatus
  openForOrdering: boolean
  closureReason: string | null
  pickupPointId: string
  pickupPointName: string
  pickupPointInstructions: string | null
  activeOrderCount: number | null
}

export interface SlotExceptionView {
  id: string
  collegeId: string
  slotId: string | null
  slotName: string
  exceptionDate: string
  exceptionType: SlotExceptionType
  reason: string
  createdAt: string
}

export interface BatchStatusHistoryView {
  id: string
  actorEmail: string
  actorRole: string
  previousStatus: CampusDeliveryBatchStatus | null
  newStatus: CampusDeliveryBatchStatus
  operationalNote: string | null
  createdAt: string
}

export interface CampusDeliveryBatchSummaryView {
  id: string
  batchReference: string
  collegeId: string
  occurrenceId: string
  slotId: string
  slotName: string
  slotType: CampusSlotType
  deliveryDate: string
  windowStart: string
  windowEnd: string
  pickupPointId: string
  pickupPointName: string
  vendorId: string | null
  vendorName: string | null
  status: CampusDeliveryBatchStatus
  allowedNextStatuses: CampusDeliveryBatchStatus[]
  operationalNotes: string | null
  orderCount: number
  totalItemCount: number
  totalPayableInr: number
  itemSummary: string
  createdAt: string
  updatedAt: string
}

export interface CampusDeliveryBatchDetailResponse {
  batch: CampusDeliveryBatchSummaryView
  orders: CampusOrderView[]
  history: BatchStatusHistoryView[]
}

export interface CampusDeliveryOverviewResponse {
  collegeId: string
  collegeName: string
  timezone: string
  todayDate: string
  awaitingCampusArrivalCount: number
  atPickupPointCount: number
  completedOrderCount: number
  cancelledOrderCount: number
  upcomingOccurrences: SlotOccurrenceView[]
  batches: CampusDeliveryBatchSummaryView[]
  unassignedOrders: CampusOrderView[]
  collegeOrders: CampusOrderView[]
  upcomingExceptions: SlotExceptionView[]
}

export interface OrderTimelineStepView {
  id: string
  previousStatus: CampusOrderStatus | null
  newStatus: CampusOrderStatus
  milestoneLabel: string
  note: string | null
  createdAt: string
}

export interface StudentBatchProgressView {
  batchReference: string
  batchStatus: CampusDeliveryBatchStatus
  friendlyStageLabel: string
  windowStart: string
  windowEnd: string
}

export interface StudentOrderDeliveryStatusResponse {
  order: CampusOrderView
  friendlyStatusTitle: string
  friendlyStatusDescription: string
  pickupInstructions: string
  readyForCollection: boolean
  collected: boolean
  batchProgress: StudentBatchProgressView | null
  timeline: OrderTimelineStepView[]
}
