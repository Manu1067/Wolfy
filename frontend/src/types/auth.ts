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
  | 'register'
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
  promoDiscountInr: number
  deliveryFeeSavedInr: number
  totalPayableInr: number
  verifiedBenefitApplied: boolean
  appliedOfferId: string | null
  appliedOfferCode: string | null
  appliedOfferTitle: string | null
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
  promoDiscountInr: number
  deliveryFeeSavedInr: number
  totalPayableInr: number
  verifiedBenefitApplied: boolean
  appliedOfferCode: string | null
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

// Phase 6: Campus Pool, Demand Collection & Analytics
export interface CategoryDemandCount {
  category: string
  confirmedOrderItemCount: number
  planningInterestCount: number
}

export interface BatchStageSummary {
  batchReference: string
  status: CampusDeliveryBatchStatus
  orderCount: number
}

export interface ScheduledSlotPoolView {
  slotId: string
  occurrenceId: string | null
  slotCode: string
  slotName: string
  deliveryDate: string
  startTime: string
  endTime: string
  cutoffAt: string | null
  occurrenceStatus: SlotOccurrenceStatus
  openForOrdering: boolean
  closureReason: string | null
  pickupPointId: string | null
  pickupPointName: string | null
  pickupPointLandmark: string | null
  confirmedOrdersCount: number
  planningInterestCount: number
  aggregateOrderValueInr: number
  categoryDemand: CategoryDemandCount[]
  batchProgress: BatchStageSummary[]
  noMinimumRequired: boolean
  scheduledRuleSummary: string
  studentHasConfirmedOrder: boolean
  studentInterestId: string | null
  studentInterestCategory: string | null
  studentInterestNote: string | null
}

export interface FlexibleOffSlotPoolView {
  slotId: string
  occurrenceId: string | null
  slotName: string
  deliveryDate: string
  startTime: string
  endTime: string
  openForOrdering: boolean
  pickupPointName: string | null
  confirmedOffSlotOrdersCount: number
  participatingStudentsCount: number
  planningInterestCount: number
  combinedOffSlotDemandInr: number
  illustrativeThresholdInr: number
  remainingToThresholdInr: number
  thresholdMet: boolean
  optionalAdditionalDeliveryChargeInr: number
  disclaimer: string
  studentInterestId: string | null
  studentInterestCategory: string | null
}

export interface StudentCampusPoolResponse {
  collegeId: string
  collegeName: string
  campusCode: string
  timezone: string
  selectedDate: string
  collegeOnboardingStatus: CollegeOnboardingStatus
  collegeServiceabilityStatus: CollegeServiceabilityStatus
  scheduledSlots: ScheduledSlotPoolView[]
  flexibleOffSlotPool: FlexibleOffSlotPoolView | null
  overallCategoryDemand: CategoryDemandCount[]
}

export interface DailyDemandTrendPoint {
  date: string
  confirmedOrdersCount: number
  planningInterestsCount: number
  confirmedOrderValueInr: number
  scheduledOrderValueInr: number
  offSlotOrderValueInr: number
}

export interface SlotAnalyticsRow {
  slotId: string
  slotCode: string
  slotName: string
  slotType: CampusSlotType
  startTime: string
  endTime: string
  confirmedOrdersCount: number
  planningInterestCount: number
  aggregateOrderValueInr: number
}

export interface CollegePoolAnalyticsResponse {
  collegeId: string
  collegeName: string
  selectedDate: string
  todayConfirmedOrdersCount: number
  todayPlanningInterestsCount: number
  todayConfirmedOrderValueInr: number
  weeklyConfirmedOrdersCount: number
  weeklyPlanningInterestsCount: number
  weeklyConfirmedOrderValueInr: number
  activeDeliveryBatchesCount: number
  completedDeliveriesCount: number
  todayOffSlotPool: FlexibleOffSlotPoolView | null
  demandBySlot: SlotAnalyticsRow[]
  categoryPreferences: CategoryDemandCount[]
  historicalTrend: DailyDemandTrendPoint[]
}

export interface CollegeActivityRow {
  collegeId: string
  collegeName: string
  campusCode: string
  onboardingStatus: CollegeOnboardingStatus
  serviceabilityStatus: CollegeServiceabilityStatus
  activeSlotCount: number
  confirmedOrdersLast7Days: number
  planningInterestsLast7Days: number
  orderValueLast7DaysInr: number
  offSlotDemandLast7DaysInr: number
  completedDeliveriesTotal: number
}

export interface PlatformPoolAnalyticsResponse {
  todayDate: string
  totalCollegesCount: number
  verifiedCollegesCount: number
  serviceableCollegesCount: number
  activeCampusDeliverySlotsCount: number
  totalConfirmedOrdersLast7Days: number
  totalPlanningInterestsLast7Days: number
  totalOrderValueLast7DaysInr: number
  totalFlexibleOffSlotDemandLast7DaysInr: number
  topCategoriesLast7Days: CategoryDemandCount[]
  platformTrendLast7Days: DailyDemandTrendPoint[]
  collegeActivity: CollegeActivityRow[]
}

export type CampusBenefitType =
  | 'DELIVERY_FEE_REDUCTION'
  | 'PERCENTAGE_FOOD_DISCOUNT'
  | 'FIXED_VALUE_DISCOUNT'
  | 'CAMPAIGN_PROMO'

export type CampusBenefitScope = 'PLATFORM_WIDE' | 'COLLEGE_SPECIFIC'

export type CampusBenefitStatus = 'ACTIVE' | 'SUSPENDED' | 'EXPIRED'

export type BenefitRedemptionStatus = 'APPLIED' | 'REVERSED'

export interface BenefitOfferView {
  id: string
  offerCode: string
  title: string
  description: string | null
  benefitType: CampusBenefitType
  scope: CampusBenefitScope
  targetCollegeId: string | null
  targetCollegeName: string | null
  applicableSlotType: CampusSlotType | null
  requiresCollegeVerified: boolean
  requiresCouponCode: boolean
  discountPercentage: number | null
  maxDiscountInr: number | null
  fixedDiscountInr: number | null
  reducedDeliveryFeeInr: number | null
  minOrderSubtotalInr: number | null
  validFrom: string
  validUntil: string
  totalUsageLimit: number | null
  perStudentUsageLimit: number | null
  currentUsageCount: number
  status: CampusBenefitStatus
  expiredByDate: boolean
  studentUsedCount: number
  studentEligible: boolean
  eligibilityNote: string
  createdAt: string
}

export interface BenefitRedemptionView {
  id: string
  offerId: string
  offerCode: string
  offerTitle: string
  benefitType: CampusBenefitType
  orderId: string
  orderNumber: string
  discountAppliedInr: number
  deliveryFeeSavedInr: number
  redemptionStatus: BenefitRedemptionStatus
  createdAt: string
}

export interface StudentBenefitsWalletResponse {
  collegeId: string | null
  collegeName: string | null
  collegeOnboardingStatus: CollegeOnboardingStatus | null
  collegeServiceabilityStatus: CollegeServiceabilityStatus | null
  studentCollegeVerified: boolean
  eligibleForVerifiedBenefits: boolean
  eligibilitySummary: string
  totalFoodSavingsInr: number
  totalDeliverySavingsInr: number
  availableOffers: BenefitOfferView[]
  ineligibleOffers: BenefitOfferView[]
  expiredOffers: BenefitOfferView[]
  redemptionHistory: BenefitRedemptionView[]
}

export interface UpsertBenefitOfferPayload {
  offerCode: string
  title: string
  description?: string | null
  benefitType: CampusBenefitType
  scope?: CampusBenefitScope
  targetCollegeId?: string | null
  applicableSlotType?: CampusSlotType | null
  requiresCollegeVerified?: boolean
  requiresCouponCode?: boolean
  discountPercentage?: number | null
  maxDiscountInr?: number | null
  fixedDiscountInr?: number | null
  reducedDeliveryFeeInr?: number | null
  minOrderSubtotalInr?: number | null
  validFrom: string
  validUntil: string
  totalUsageLimit?: number | null
  perStudentUsageLimit?: number | null
}

export interface AdminBenefitsOverviewResponse {
  totalOffersCount: number
  activeOffersCount: number
  totalActiveRedemptions: number
  totalFoodDiscountGivenInr: number
  totalDeliverySavingsGivenInr: number
  verifiedStudentsCount: number | null
  totalStudentsCount: number | null
  offers: BenefitOfferView[]
  recentRedemptions: BenefitRedemptionView[]
}

export type FlexibleOffSlotRequestStatus =
  | 'REQUESTED'
  | 'GATHERING_DEMAND'
  | 'ELIGIBLE_FOR_REVIEW'
  | 'AWAITING_FULFILLMENT_CONFIRMATION'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'DISPATCHED'
  | 'ARRIVED_AT_CAMPUS'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'

export interface FlexibleOffSlotDemandWindowSummary {
  deliveryDate: string
  demandWindowKey: string
  slotId: string
  slotName: string
  windowStart: string
  windowEnd: string
  combinedDemandInr: number
  illustrativeThresholdInr: number
  remainingToThresholdInr: number
  thresholdSignalReached: boolean
  activeRequestsCount: number
  participatingStudentsCount: number
  confirmedRequestsCount: number
  baseDeliveryFeeInr: number
  additionalOffSlotFeeInr: number
  policyNotice: string
}

export interface FlexibleOffSlotQuoteRequest {
  slotId?: string
  pickupPointId: string
  vendorId: string
  requestedDeliveryDate: string
  requestedStartTime: string
  requestedEndTime: string
  items: QuoteLineItemRequest[]
}

export interface FlexibleOffSlotQuoteResponse {
  validForRequest: boolean
  unavailableItems: string[]
  slotId: string
  slotName: string
  pickupPointId: string
  pickupPointName: string
  requestedDeliveryDate: string
  requestedStartTime: string
  requestedEndTime: string
  demandWindowKey: string
  vendorId: string
  vendorName: string
  providerSource: string
  mockData: boolean
  itemSubtotalInr: number
  baseDeliveryFeeInr: number
  additionalOffSlotFeeInr: number
  totalEstimatedPayableInr: number
  currentCombinedDemandInr: number
  projectedCombinedDemandInr: number
  illustrativeThresholdInr: number
  remainingToThresholdInr: number
  thresholdSignalReached: boolean
  participatingStudentsCount: number
  duplicateActiveRequestExists: boolean
  feeDisclosure: string
  fulfillmentDisclaimer: string
  items: QuotedLineItemView[]
}

export interface SubmitFlexibleOffSlotPayload extends FlexibleOffSlotQuoteRequest {
  studentNote?: string
  userConfirmed: boolean
}

export interface FlexibleOffSlotHistoryView {
  id: string
  previousStatus: FlexibleOffSlotRequestStatus | null
  newStatus: FlexibleOffSlotRequestStatus
  milestoneLabel: string
  note: string | null
  actorRole: string
  createdAt: string
}

export interface FlexibleOffSlotRequestView {
  id: string
  requestNumber: string
  collegeId: string
  collegeName: string
  slotId: string
  slotName: string
  pickupPointId: string
  pickupPointName: string
  deliveryBatchId: string | null
  deliveryBatchReference: string | null
  deliveryBatchStatus: CampusDeliveryBatchStatus | null
  requestedDeliveryDate: string
  requestedStartTime: string
  requestedEndTime: string
  demandWindowKey: string
  vendorId: string
  vendorName: string
  providerSource: string
  mockRequest: boolean
  status: FlexibleOffSlotRequestStatus
  studentCancellable: boolean
  fulfillmentConfirmed: boolean
  fulfillmentConfirmedAt: string | null
  decisionReason: string | null
  studentNote: string | null
  itemSubtotalInr: number
  baseDeliveryFeeInr: number
  additionalOffSlotFeeInr: number
  totalEstimatedPayableInr: number
  illustrativeThresholdInr: number
  currentWindowCombinedDemandInr: number
  remainingToThresholdInr: number
  thresholdSignalReached: boolean
  windowParticipatingStudentsCount: number
  items: CampusOrderItemView[]
  history: FlexibleOffSlotHistoryView[]
  createdAt: string
  updatedAt: string
}

export interface StudentFlexibleOffSlotWorkspaceResponse {
  selectedWindowSummary: FlexibleOffSlotDemandWindowSummary
  myRequests: FlexibleOffSlotRequestView[]
}

export interface AdminFlexibleOffSlotRequestView {
  id: string
  requestNumber: string
  studentId: string
  studentName: string
  studentEmail: string
  slotId: string
  slotName: string
  pickupPointId: string
  pickupPointName: string
  deliveryBatchId: string | null
  deliveryBatchReference: string | null
  requestedDeliveryDate: string
  requestedStartTime: string
  requestedEndTime: string
  demandWindowKey: string
  vendorId: string
  vendorName: string
  status: FlexibleOffSlotRequestStatus
  fulfillmentConfirmed: boolean
  fulfillmentConfirmedAt: string | null
  decisionReason: string | null
  itemSubtotalInr: number
  baseDeliveryFeeInr: number
  additionalOffSlotFeeInr: number
  totalEstimatedPayableInr: number
  thresholdSignalReached: boolean
  totalItemCount: number
  createdAt: string
}

export interface FlexibleDeliveryBatchView {
  id: string
  batchReference: string
  collegeId: string
  batchMode: CampusSlotType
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
  requestCount: number
  totalEstimatedValueInr: number
  itemSummary: string
  createdAt: string
  updatedAt: string
}

export interface CollegeFlexibleOffSlotOverviewResponse {
  collegeId: string
  collegeName: string
  selectedDate: string
  windowSummary: FlexibleOffSlotDemandWindowSummary
  gatheringOrReviewCount: number
  confirmedCount: number
  activeBatchesCount: number
  completedCount: number
  rejectedOrCancelledCount: number
  requests: AdminFlexibleOffSlotRequestView[]
  flexibleBatches: FlexibleDeliveryBatchView[]
}

export type FoxyActionType =
  | 'NONE'
  | 'PLACE_SCHEDULED_ORDER'
  | 'SUBMIT_SLOT_INTEREST'
  | 'SUBMIT_FLEXIBLE_REQUEST'

export interface FoxyConversationTurn {
  role: 'user' | 'model'
  text: string
}

export interface FoxyProposedActionView {
  actionType: FoxyActionType
  requiresExplicitConfirmation: boolean
  summary: string
  slotId: string | null
  slotName: string | null
  pickupPointId: string | null
  pickupPointName: string | null
  vendorId: string | null
  vendorName: string | null
  targetDeliveryDate: string | null
  requestedStartTime: string | null
  requestedEndTime: string | null
  preferredCategory: string | null
  couponCode: string | null
  items: QuoteLineItemRequest[]
  quotedSubtotalInr: number
  quotedDeliveryFeeInr: number
  quotedDiscountInr: number
  quotedTotalInr: number
  disclosureNote: string | null
  mockData: boolean
}

export interface FoxyChatResponse {
  answer: string
  intent: string
  modelUsed: string
  geminiConnected: boolean
  mockCatalogReferenced: boolean
  suggestedFollowUps: string[]
  proposedAction: FoxyProposedActionView | null
  timestamp: string
}

export interface FoxyStatusResponse {
  geminiConfigured: boolean
  model: string
  collegeId: string
  collegeName: string
  campusCode: string
  collegeOnboardingStatus: CollegeOnboardingStatus
  collegeServiceabilityStatus: CollegeServiceabilityStatus
  studentCollegeVerified: boolean
  mockCatalogActive: boolean
  activeOrdersCount: number
  upcomingSlotsCount: number
  eligibleBenefitsCount: number
  quickPrompts: string[]
  extensibleCapabilities: string[]
}

export interface FoxyConfirmActionResponse {
  executed: boolean
  actionType: FoxyActionType
  message: string
  orderId: string | null
  orderNumber: string | null
  interestId: string | null
  flexibleRequestId: string | null
  flexibleRequestNumber: string | null
}

export interface QuoteLineItemRequest {
  itemId: string
  quantity: number
}
