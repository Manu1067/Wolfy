import type {
  AccountStatus,
  UserRole,
  ActionMessageResponse,
  AdminBenefitsOverviewResponse,
  AdminCollegeListResponse,
  AdminFlexibleOffSlotRequestView,
  ApiErrorPayload,
  AuthTokenResponse,
  BenefitOfferView,
  CampusBenefitStatus,
  CampusCartQuoteResponse,
  CampusDeliveryBatchDetailResponse,
  CampusDeliveryBatchStatus,
  CampusDeliveryBatchSummaryView,
  CampusDeliveryOverviewResponse,
  CampusFoodProviderMode,
  CampusFoodVendorView,
  CampusOrderStatus,
  CampusOrderView,
  CampusSlotType,
  CampusVendorMenuView,
  CartRevalidationResponse,
  CheckPaymentStatusPayload,
  CollegeAdminDashboardResponse,
  CollegeApplicationDetail,
  CollegeFlexibleOffSlotOverviewResponse,
  CollegeOnboardingStatus,
  CollegeOrderingOverviewResponse,
  CollegePoolAnalyticsResponse,
  CollegeServiceabilityStatus,
  CollegeSummary,
  ConfirmOrderPayload,
  CreateAddressPayload,
  DeliverySlotView,
  FlexibleDeliveryBatchView,
  FlexibleOffSlotQuoteRequest,
  FlexibleOffSlotQuoteResponse,
  FlexibleOffSlotRequestStatus,
  FlexibleOffSlotRequestView,
  FoxyActionType,
  FoxyChatResponse,
  FoxyConfirmActionResponse,
  FoxyConversationTurn,
  FoxyProposedActionView,
  FoxyStatusResponse,
  OrderTimelineStepView,
  PickupPointView,
  PlaceOrderPayload,
  PlatformDashboardResponse,
  PlatformOrderingConfigView,
  PlatformPoolAnalyticsResponse,
  RegistrationResponse,
  SessionView,
  SlotExceptionType,
  SlotExceptionView,
  SlotInterestView,
  SlotOccurrenceStatus,
  SlotOccurrenceView,
  StudentBenefitsWalletResponse,
  StudentCampusPoolResponse,
  StudentFlexibleOffSlotWorkspaceResponse,
  StudentOrderDeliveryStatusResponse,
  StudentOrderingContextResponse,
  SubmitFlexibleOffSlotPayload,
  SwiggyCartItemPayload,
  SwiggyConnectionStatusView,
  SwiggyInitiateConnectionResponse,
  UpsertBenefitOfferPayload,
  UserProfile,
  VerificationHistoryItem,
} from '../types/auth'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:8080'

export class ApiRequestError extends Error {
  status: number
  errorCode: string
  fields: Record<string, string>

  constructor(status: number, errorCode: string, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.errorCode = errorCode
    this.fields = fields
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}, accessToken?: string | null): Promise<T> {
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers })
  } catch {
    throw new ApiRequestError(0, 'NETWORK_ERROR', 'Unable to reach Wolfy backend server. Verify the API is running.')
  }

  const text = await response.text()
  const payload = text ? (JSON.parse(text) as ApiErrorPayload & T) : ({} as ApiErrorPayload & T)

  if (!response.ok) {
    throw new ApiRequestError(
      response.status,
      payload.error ?? 'REQUEST_FAILED',
      payload.message ?? 'Request failed',
      payload.fields ?? {},
    )
  }

  return payload as T
}

export function fetchPublicColleges(): Promise<CollegeSummary[]> {
  return requestJson<CollegeSummary[]>('/api/v1/public/colleges')
}

export function registerStudent(body: {
  fullName: string
  email: string
  password: string
  collegeId: string
  studentIdCode: string
  phoneNumber: string
}): Promise<RegistrationResponse> {
  return requestJson<RegistrationResponse>('/api/v1/auth/register/student', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function registerCollegeAdmin(body: {
  name: string
  officialEmail: string
  password: string
  phoneNumber: string
  designation: string
  collegeName: string
  campusCode: string
  city: string
  state: string
  deliveryPoint: string
  officialEmailDomain: string
  addressLine: string
  pinCode: string
  country: string
  websiteUrl: string
  collegeType: string
  affiliationDetails: string
}): Promise<RegistrationResponse> {
  return requestJson<RegistrationResponse>('/api/v1/auth/register/college-admin', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function loginUser(body: { email: string; password: string; deviceLabel?: string }): Promise<AuthTokenResponse> {
  return requestJson<AuthTokenResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function refreshTokens(refreshToken: string): Promise<AuthTokenResponse> {
  return requestJson<AuthTokenResponse>('/api/v1/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  })
}

export function verifyEmail(token: string): Promise<ActionMessageResponse> {
  return requestJson<ActionMessageResponse>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
  })
}

export function resendVerification(email: string): Promise<ActionMessageResponse> {
  return requestJson<ActionMessageResponse>('/api/v1/auth/resend-verification', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function forgotPassword(email: string): Promise<ActionMessageResponse> {
  return requestJson<ActionMessageResponse>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function resetPassword(token: string, newPassword: string): Promise<ActionMessageResponse> {
  return requestJson<ActionMessageResponse>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  })
}

export function fetchCurrentUser(accessToken: string): Promise<UserProfile> {
  return requestJson<UserProfile>('/api/v1/auth/me', {}, accessToken)
}

export function logoutCurrentSession(accessToken: string): Promise<ActionMessageResponse> {
  return requestJson<ActionMessageResponse>('/api/v1/auth/logout', { method: 'POST' }, accessToken)
}

export function logoutAllSessions(accessToken: string): Promise<ActionMessageResponse> {
  return requestJson<ActionMessageResponse>('/api/v1/auth/logout-all', { method: 'POST' }, accessToken)
}

export function fetchActiveSessions(accessToken: string): Promise<SessionView[]> {
  return requestJson<SessionView[]>('/api/v1/auth/sessions', {}, accessToken)
}

export function revokeSessionById(accessToken: string, sessionId: string): Promise<ActionMessageResponse> {
  return requestJson<ActionMessageResponse>(`/api/v1/auth/sessions/${sessionId}`, { method: 'DELETE' }, accessToken)
}

export function updateStudentProfile(
  accessToken: string,
  body: { fullName: string; phoneNumber: string },
): Promise<UserProfile> {
  return requestJson<UserProfile>(
    '/api/v1/students/me/profile',
    { method: 'PATCH', body: JSON.stringify(body) },
    accessToken,
  )
}

export function fetchCollegeAdminDashboard(accessToken: string): Promise<CollegeAdminDashboardResponse> {
  return requestJson<CollegeAdminDashboardResponse>('/api/v1/college-admin/dashboard', {}, accessToken)
}

export function updateStudentCollegeVerification(
  accessToken: string,
  collegeId: string,
  studentId: string,
  collegeVerified: boolean,
): Promise<UserProfile> {
  return requestJson<UserProfile>(
    `/api/v1/college-admin/colleges/${collegeId}/students/${studentId}/verification`,
    { method: 'PATCH', body: JSON.stringify({ collegeVerified }) },
    accessToken,
  )
}

// Phase 2: College Registration & Verification APIs
export interface CollegeRegistrationPayload {
  collegeName: string
  campusCode: string
  officialEmailDomain: string
  officialContactEmail: string
  contactPhone: string
  addressLine: string
  city: string
  state: string
  pinCode: string
  country: string
  websiteUrl: string
  collegeType: string
  affiliationDetails: string
  deliveryPoint: string
  adminContactName: string
  adminDesignation: string
}

export function submitCollegeRegistration(
  accessToken: string,
  body: CollegeRegistrationPayload,
): Promise<CollegeApplicationDetail> {
  return requestJson<CollegeApplicationDetail>(
    '/api/v1/colleges/register',
    { method: 'POST', body: JSON.stringify(body) },
    accessToken,
  )
}

export function fetchMyCollegeRegistration(accessToken: string): Promise<CollegeApplicationDetail> {
  return requestJson<CollegeApplicationDetail>('/api/v1/colleges/my-registration', {}, accessToken)
}

export function updateMyCollegeRegistration(
  accessToken: string,
  body: Omit<CollegeRegistrationPayload, 'campusCode'> & { resubmit: boolean; resubmissionNotes?: string },
): Promise<CollegeApplicationDetail> {
  return requestJson<CollegeApplicationDetail>(
    '/api/v1/colleges/my-registration',
    { method: 'PUT', body: JSON.stringify(body) },
    accessToken,
  )
}

export function fetchMyCollegeHistory(accessToken: string): Promise<VerificationHistoryItem[]> {
  return requestJson<VerificationHistoryItem[]>('/api/v1/colleges/my-registration/history', {}, accessToken)
}

export function fetchAdminColleges(
  accessToken: string,
  params: { status?: CollegeOnboardingStatus | ''; query?: string } = {},
): Promise<AdminCollegeListResponse> {
  const search = new URLSearchParams()
  if (params.status) search.set('status', params.status)
  if (params.query?.trim()) search.set('q', params.query.trim())
  const suffix = search.toString() ? `?${search.toString()}` : ''
  return requestJson<AdminCollegeListResponse>(`/api/v1/admin/colleges${suffix}`, {}, accessToken)
}

export function fetchAdminCollegeDetail(accessToken: string, collegeId: string): Promise<CollegeApplicationDetail> {
  return requestJson<CollegeApplicationDetail>(`/api/v1/admin/colleges/${collegeId}`, {}, accessToken)
}

export function approveCollegeApplication(
  accessToken: string,
  collegeId: string,
  comments?: string,
): Promise<CollegeApplicationDetail> {
  return requestJson<CollegeApplicationDetail>(
    `/api/v1/admin/colleges/${collegeId}/approve`,
    { method: 'POST', body: JSON.stringify({ comments: comments ?? '' }) },
    accessToken,
  )
}

export function rejectCollegeApplication(
  accessToken: string,
  collegeId: string,
  reason: string,
): Promise<CollegeApplicationDetail> {
  return requestJson<CollegeApplicationDetail>(
    `/api/v1/admin/colleges/${collegeId}/reject`,
    { method: 'POST', body: JSON.stringify({ reason }) },
    accessToken,
  )
}

export function requestCollegeInformation(
  accessToken: string,
  collegeId: string,
  comments: string,
): Promise<CollegeApplicationDetail> {
  return requestJson<CollegeApplicationDetail>(
    `/api/v1/admin/colleges/${collegeId}/request-information`,
    { method: 'POST', body: JSON.stringify({ comments }) },
    accessToken,
  )
}

export function fetchPlatformAdminDashboard(accessToken: string): Promise<PlatformDashboardResponse> {
  return requestJson<PlatformDashboardResponse>('/api/v1/platform-admin/dashboard', {}, accessToken)
}

export function updateCollegeStatus(
  accessToken: string,
  collegeId: string,
  body: { onboardingStatus?: CollegeOnboardingStatus; serviceabilityStatus?: CollegeServiceabilityStatus },
): Promise<CollegeSummary> {
  return requestJson<CollegeSummary>(
    `/api/v1/platform-admin/colleges/${collegeId}/status`,
    { method: 'PATCH', body: JSON.stringify(body) },
    accessToken,
  )
}

export function updateUserAccountStatus(
  accessToken: string,
  userId: string,
  accountStatus: AccountStatus,
): Promise<UserProfile> {
  return requestJson<UserProfile>(
    `/api/v1/platform-admin/users/${userId}/status`,
    { method: 'PATCH', body: JSON.stringify({ accountStatus }) },
    accessToken,
  )
}

// Phase 3: Swiggy Food MCP OAuth 2.1 & Individual Ordering Proxy APIs

export function fetchSwiggyConnectionStatus(accessToken: string): Promise<SwiggyConnectionStatusView> {
  return requestJson<SwiggyConnectionStatusView>('/api/v1/swiggy/connection', {}, accessToken)
}

export function initiateSwiggyConnection(
  accessToken: string,
  consentAccepted: boolean,
): Promise<SwiggyInitiateConnectionResponse> {
  return requestJson<SwiggyInitiateConnectionResponse>(
    '/api/v1/swiggy/connect/initiate',
    { method: 'POST', body: JSON.stringify({ consentAccepted }) },
    accessToken,
  )
}

export function completeSwiggyCallback(
  accessToken: string,
  code: string,
  state: string,
): Promise<SwiggyConnectionStatusView> {
  return requestJson<SwiggyConnectionStatusView>(
    '/api/v1/swiggy/connect/callback',
    { method: 'POST', body: JSON.stringify({ code, state }) },
    accessToken,
  )
}

export function refreshSwiggyConnection(accessToken: string): Promise<SwiggyConnectionStatusView> {
  return requestJson<SwiggyConnectionStatusView>('/api/v1/swiggy/connect/refresh', { method: 'POST' }, accessToken)
}

export function disconnectSwiggyAccount(accessToken: string): Promise<SwiggyConnectionStatusView> {
  return requestJson<SwiggyConnectionStatusView>('/api/v1/swiggy/disconnect', { method: 'POST' }, accessToken)
}

export function fetchSwiggyAddresses(accessToken: string, page = 1, selectedAddressId?: string): Promise<Record<string, unknown>> {
  const params = new URLSearchParams({ page: String(page) })
  if (selectedAddressId) params.set('selectedAddressId', selectedAddressId)
  return requestJson<Record<string, unknown>>(`/api/v1/swiggy/food/addresses?${params.toString()}`, {}, accessToken)
}

export function createSwiggyAddress(
  accessToken: string,
  payload: CreateAddressPayload,
): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    '/api/v1/swiggy/food/addresses',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function searchSwiggyRestaurants(
  accessToken: string,
  body: {
    query: string
    addressId?: string
    latitude?: number
    longitude?: number
    offset?: number
    filters?: string[]
    sortKey?: string
  },
): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    '/api/v1/swiggy/food/restaurants/search',
    { method: 'POST', body: JSON.stringify(body) },
    accessToken,
  )
}

export function fetchSwiggyRestaurantMenu(
  accessToken: string,
  restaurantId: string,
  addressId: string,
  page = 1,
  pageSize = 25,
): Promise<Record<string, unknown>> {
  const params = new URLSearchParams({
    addressId,
    page: String(page),
    pageSize: String(pageSize),
  })
  return requestJson<Record<string, unknown>>(
    `/api/v1/swiggy/food/restaurants/${encodeURIComponent(restaurantId)}/menu?${params.toString()}`,
    {},
    accessToken,
  )
}

export function searchSwiggyMenu(
  accessToken: string,
  body: {
    query: string
    addressId?: string
    latitude?: number
    longitude?: number
    restaurantIdOfAddedItem?: string
    vegFilter?: number
    offset?: number
  },
): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    '/api/v1/swiggy/food/menu/search',
    { method: 'POST', body: JSON.stringify(body) },
    accessToken,
  )
}

export function getSwiggyCart(
  accessToken: string,
  addressId: string,
  restaurantName?: string,
): Promise<Record<string, unknown>> {
  const params = new URLSearchParams({ addressId })
  if (restaurantName) params.set('restaurantName', restaurantName)
  return requestJson<Record<string, unknown>>(`/api/v1/swiggy/food/cart?${params.toString()}`, {}, accessToken)
}

export function updateSwiggyCart(
  accessToken: string,
  body: {
    restaurantId: string
    cartItems: SwiggyCartItemPayload[]
    addressId: string
    restaurantName?: string
    cutleryOptIn?: boolean
  },
): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    '/api/v1/swiggy/food/cart',
    { method: 'POST', body: JSON.stringify(body) },
    accessToken,
  )
}

export function revalidateSwiggyCart(
  accessToken: string,
  body: {
    addressId: string
    restaurantName?: string
    expectedToPay?: number
    expectedItemCount?: number
  },
): Promise<CartRevalidationResponse> {
  return requestJson<CartRevalidationResponse>(
    '/api/v1/swiggy/food/cart/revalidate',
    { method: 'POST', body: JSON.stringify(body) },
    accessToken,
  )
}

export function flushSwiggyCart(accessToken: string): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>('/api/v1/swiggy/food/cart', { method: 'DELETE' }, accessToken)
}

export function fetchSwiggyCoupons(
  accessToken: string,
  restaurantId: string,
  addressId: string,
): Promise<Record<string, unknown>> {
  const params = new URLSearchParams({ restaurantId, addressId })
  return requestJson<Record<string, unknown>>(`/api/v1/swiggy/food/coupons?${params.toString()}`, {}, accessToken)
}

export function applySwiggyCoupon(
  accessToken: string,
  couponCode: string,
  addressId: string,
): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    '/api/v1/swiggy/food/coupons/apply',
    { method: 'POST', body: JSON.stringify({ couponCode, addressId }) },
    accessToken,
  )
}

export function fetchSwiggyPaymentOptions(accessToken: string, addressId?: string): Promise<Record<string, unknown>> {
  const suffix = addressId ? `?addressId=${encodeURIComponent(addressId)}` : ''
  return requestJson<Record<string, unknown>>(`/api/v1/swiggy/food/payment-options${suffix}`, {}, accessToken)
}

export function placeSwiggyOrder(accessToken: string, payload: PlaceOrderPayload): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    '/api/v1/swiggy/food/orders',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function checkSwiggyPaymentStatus(
  accessToken: string,
  payload: CheckPaymentStatusPayload,
): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    '/api/v1/swiggy/food/payments/status',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function confirmSwiggyOrder(
  accessToken: string,
  payload: ConfirmOrderPayload,
): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    '/api/v1/swiggy/food/orders/confirm',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function fetchSwiggyOrders(
  accessToken: string,
  addressId?: string,
  activeOnly?: boolean,
): Promise<Record<string, unknown>> {
  const params = new URLSearchParams()
  if (addressId) params.set('addressId', addressId)
  if (activeOnly !== undefined) params.set('activeOnly', String(activeOnly))
  const suffix = params.toString() ? `?${params.toString()}` : ''
  return requestJson<Record<string, unknown>>(`/api/v1/swiggy/food/orders${suffix}`, {}, accessToken)
}

export function fetchSwiggyOrderDetails(accessToken: string, orderId: string): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    `/api/v1/swiggy/food/orders/${encodeURIComponent(orderId)}`,
    {},
    accessToken,
  )
}

export function trackSwiggyOrder(accessToken: string, orderId: string): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    `/api/v1/swiggy/food/orders/${encodeURIComponent(orderId)}/track`,
    {},
    accessToken,
  )
}

export function fetchSwiggyDeliveryStatus(accessToken: string, orderId: string): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>(
    `/api/v1/swiggy/food/orders/${encodeURIComponent(orderId)}/delivery-status`,
    {},
    accessToken,
  )
}

// Corrected Phase 4: Wolfy Campus-First Ordering APIs
export function fetchCampusOrderingContext(accessToken: string): Promise<StudentOrderingContextResponse> {
  return requestJson<StudentOrderingContextResponse>('/api/v1/campus-ordering/context', {}, accessToken)
}

export function fetchCampusVendors(
  accessToken: string,
  query?: string,
  category?: string,
): Promise<CampusFoodVendorView[]> {
  const params = new URLSearchParams()
  if (query) params.set('query', query)
  if (category && category !== 'All') params.set('category', category)
  const suffix = params.toString() ? `?${params.toString()}` : ''
  return requestJson<CampusFoodVendorView[]>(`/api/v1/campus-ordering/vendors${suffix}`, {}, accessToken)
}

export function fetchCampusVendorMenu(accessToken: string, vendorId: string): Promise<CampusVendorMenuView> {
  return requestJson<CampusVendorMenuView>(
    `/api/v1/campus-ordering/vendors/${encodeURIComponent(vendorId)}/menu`,
    {},
    accessToken,
  )
}

export function quoteCampusCart(
  accessToken: string,
  payload: {
    slotId: string
    pickupPointId: string
    vendorId: string
    targetDeliveryDate?: string
    couponCode?: string
    items: Array<{ itemId: string; quantity: number }>
  },
): Promise<CampusCartQuoteResponse> {
  return requestJson<CampusCartQuoteResponse>(
    '/api/v1/campus-ordering/cart/quote',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function placeCampusOrder(
  accessToken: string,
  payload: {
    slotId: string
    pickupPointId: string
    vendorId: string
    targetDeliveryDate?: string
    couponCode?: string
    items: Array<{ itemId: string; quantity: number }>
    note?: string
    userConfirmed: boolean
  },
): Promise<CampusOrderView> {
  return requestJson<CampusOrderView>(
    '/api/v1/campus-ordering/orders',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function fetchMyCampusOrders(accessToken: string): Promise<CampusOrderView[]> {
  return requestJson<CampusOrderView[]>('/api/v1/campus-ordering/orders', {}, accessToken)
}

export function cancelMyCampusOrder(accessToken: string, orderId: string): Promise<CampusOrderView> {
  return requestJson<CampusOrderView>(
    `/api/v1/campus-ordering/orders/${encodeURIComponent(orderId)}/cancel`,
    { method: 'POST' },
    accessToken,
  )
}

export function submitCampusSlotInterest(
  accessToken: string,
  payload: {
    slotId: string
    targetDate?: string
    preferredCategory?: string
    note?: string
  },
): Promise<SlotInterestView> {
  return requestJson<SlotInterestView>(
    '/api/v1/campus-ordering/interests',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function fetchMyCampusSlotInterests(accessToken: string): Promise<SlotInterestView[]> {
  return requestJson<SlotInterestView[]>('/api/v1/campus-ordering/interests/mine', {}, accessToken)
}

// College Admin Campus Ordering APIs
export function fetchCollegeOrderingOverview(
  accessToken: string,
  collegeId: string,
): Promise<CollegeOrderingOverviewResponse> {
  return requestJson<CollegeOrderingOverviewResponse>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/campus-ordering/overview`,
    {},
    accessToken,
  )
}

export function createCollegePickupPoint(
  accessToken: string,
  collegeId: string,
  payload: { name: string; landmarkDetails?: string; defaultPoint?: boolean; active?: boolean },
): Promise<PickupPointView> {
  return requestJson<PickupPointView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/pickup-points`,
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function updateCollegePickupPoint(
  accessToken: string,
  collegeId: string,
  pickupPointId: string,
  payload: { name: string; landmarkDetails?: string; defaultPoint?: boolean; active?: boolean },
): Promise<PickupPointView> {
  return requestJson<PickupPointView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/pickup-points/${encodeURIComponent(pickupPointId)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function createCollegeDeliverySlot(
  accessToken: string,
  collegeId: string,
  payload: {
    slotCode: string
    slotName: string
    slotType: CampusSlotType
    startTime: string
    endTime: string
    cutoffMinutesBefore?: number
    baseDeliveryFeeInr: number
    verifiedStudentDeliveryFeeInr: number
    verifiedStudentDiscountPct: number
    offSlotThresholdInr?: number | null
    operatingDays?: string
    effectiveStartDate?: string
    effectiveEndDate?: string | null
    defaultPickupPointId?: string | null
    paused?: boolean
    active?: boolean
  },
): Promise<DeliverySlotView> {
  return requestJson<DeliverySlotView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/slots`,
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function updateCollegeDeliverySlot(
  accessToken: string,
  collegeId: string,
  slotId: string,
  payload: {
    slotCode: string
    slotName: string
    slotType: CampusSlotType
    startTime: string
    endTime: string
    cutoffMinutesBefore?: number
    baseDeliveryFeeInr: number
    verifiedStudentDeliveryFeeInr: number
    verifiedStudentDiscountPct: number
    offSlotThresholdInr?: number | null
    operatingDays?: string
    effectiveStartDate?: string
    effectiveEndDate?: string | null
    defaultPickupPointId?: string | null
    paused?: boolean
    active?: boolean
  },
): Promise<DeliverySlotView> {
  return requestJson<DeliverySlotView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/slots/${encodeURIComponent(slotId)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function updateCollegeOrderStatus(
  accessToken: string,
  collegeId: string,
  orderId: string,
  status: CampusOrderStatus,
): Promise<CampusOrderView> {
  return requestJson<CampusOrderView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/orders/${encodeURIComponent(orderId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    accessToken,
  )
}

// Platform Admin Ordering Config APIs
export function fetchPlatformOrderingConfig(accessToken: string): Promise<PlatformOrderingConfigView> {
  return requestJson<PlatformOrderingConfigView>('/api/v1/platform-admin/ordering-config', {}, accessToken)
}

export function updatePlatformOrderingConfig(
  accessToken: string,
  payload: {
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
  },
): Promise<PlatformOrderingConfigView> {
  return requestJson<PlatformOrderingConfigView>(
    '/api/v1/platform-admin/ordering-config',
    { method: 'PUT', body: JSON.stringify(payload) },
    accessToken,
  )
}

// Phase 5: Student Upcoming Slot Occurrences & Order Delivery Status
export function fetchUpcomingCampusSlots(accessToken: string, days = 7): Promise<SlotOccurrenceView[]> {
  return requestJson<SlotOccurrenceView[]>(`/api/v1/campus-ordering/slots/upcoming?days=${days}`, {}, accessToken)
}

export function fetchCampusSlotOccurrence(accessToken: string, occurrenceId: string): Promise<SlotOccurrenceView> {
  return requestJson<SlotOccurrenceView>(
    `/api/v1/campus-ordering/slots/${encodeURIComponent(occurrenceId)}`,
    {},
    accessToken,
  )
}

export function fetchCampusOrderTimeline(accessToken: string, orderId: string): Promise<OrderTimelineStepView[]> {
  return requestJson<OrderTimelineStepView[]>(
    `/api/v1/campus-ordering/orders/${encodeURIComponent(orderId)}/timeline`,
    {},
    accessToken,
  )
}

export function fetchCampusOrderDeliveryStatus(
  accessToken: string,
  orderId: string,
): Promise<StudentOrderDeliveryStatusResponse> {
  return requestJson<StudentOrderDeliveryStatusResponse>(
    `/api/v1/campus-ordering/orders/${encodeURIComponent(orderId)}/delivery-status`,
    {},
    accessToken,
  )
}

// Phase 5: College Admin Delivery Operations & Batches
export function fetchCollegeDeliveryOverview(
  accessToken: string,
  days = 7,
): Promise<CampusDeliveryOverviewResponse> {
  return requestJson<CampusDeliveryOverviewResponse>(
    `/api/v1/college-admin/campus-delivery/overview?days=${days}`,
    {},
    accessToken,
  )
}

export function fetchCollegeDeliveryOccurrences(
  accessToken: string,
  days = 7,
): Promise<SlotOccurrenceView[]> {
  return requestJson<SlotOccurrenceView[]>(
    `/api/v1/college-admin/campus-delivery/occurrences?days=${days}`,
    {},
    accessToken,
  )
}

export function closeCollegeOccurrence(
  accessToken: string,
  occurrenceId: string,
  payload: { reason: string; targetStatus?: SlotOccurrenceStatus },
): Promise<SlotOccurrenceView> {
  return requestJson<SlotOccurrenceView>(
    `/api/v1/college-admin/campus-delivery/occurrences/${encodeURIComponent(occurrenceId)}/close`,
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function createCollegeSlotException(
  accessToken: string,
  payload: {
    slotId?: string | null
    exceptionDate: string
    exceptionType: SlotExceptionType
    reason: string
  },
): Promise<SlotExceptionView> {
  return requestJson<SlotExceptionView>(
    '/api/v1/college-admin/campus-delivery/exceptions',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function fetchCollegeDeliveryBatches(accessToken: string): Promise<CampusDeliveryBatchSummaryView[]> {
  return requestJson<CampusDeliveryBatchSummaryView[]>('/api/v1/college-admin/campus-delivery/batches', {}, accessToken)
}

export function createCollegeDeliveryBatch(
  accessToken: string,
  payload: {
    occurrenceId: string
    pickupPointId?: string
    vendorId?: string
    vendorName?: string
    operationalNotes?: string
    orderIds?: string[]
  },
): Promise<CampusDeliveryBatchDetailResponse> {
  return requestJson<CampusDeliveryBatchDetailResponse>(
    '/api/v1/college-admin/campus-delivery/batches',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function fetchCollegeDeliveryBatchDetail(
  accessToken: string,
  batchId: string,
): Promise<CampusDeliveryBatchDetailResponse> {
  return requestJson<CampusDeliveryBatchDetailResponse>(
    `/api/v1/college-admin/campus-delivery/batches/${encodeURIComponent(batchId)}`,
    {},
    accessToken,
  )
}

export function assignCollegeOrdersToBatch(
  accessToken: string,
  batchId: string,
  orderIds: string[],
): Promise<CampusDeliveryBatchDetailResponse> {
  return requestJson<CampusDeliveryBatchDetailResponse>(
    `/api/v1/college-admin/campus-delivery/batches/${encodeURIComponent(batchId)}/orders`,
    { method: 'POST', body: JSON.stringify({ orderIds }) },
    accessToken,
  )
}

export function updateCollegeBatchStatus(
  accessToken: string,
  batchId: string,
  payload: { status: CampusDeliveryBatchStatus; operationalNote?: string },
): Promise<CampusDeliveryBatchDetailResponse> {
  return requestJson<CampusDeliveryBatchDetailResponse>(
    `/api/v1/college-admin/campus-delivery/batches/${encodeURIComponent(batchId)}/status`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function markCollegeOrderCollected(
  accessToken: string,
  orderId: string,
  note?: string,
): Promise<CampusOrderView> {
  return requestJson<CampusOrderView>(
    `/api/v1/college-admin/campus-delivery/orders/${encodeURIComponent(orderId)}/mark-collected`,
    { method: 'POST', body: JSON.stringify(note ? { note } : {}) },
    accessToken,
  )
}

// Phase 6: Campus Pool, Demand Collection & Analytics APIs
export function fetchStudentCampusPool(
  accessToken: string,
  date?: string,
  slotId?: string,
): Promise<StudentCampusPoolResponse> {
  const params = new URLSearchParams()
  if (date) params.set('date', date)
  if (slotId) params.set('slotId', slotId)
  const suffix = params.toString() ? `?${params.toString()}` : ''
  return requestJson<StudentCampusPoolResponse>(`/api/v1/campus-ordering/pool${suffix}`, {}, accessToken)
}

export function withdrawCampusSlotInterest(
  accessToken: string,
  interestId: string,
): Promise<{ withdrawn: boolean; interestId: string }> {
  return requestJson<{ withdrawn: boolean; interestId: string }>(
    `/api/v1/campus-ordering/interests/${encodeURIComponent(interestId)}`,
    { method: 'DELETE' },
    accessToken,
  )
}

export function fetchCollegePoolAnalytics(
  accessToken: string,
  collegeId?: string,
  date?: string,
): Promise<CollegePoolAnalyticsResponse> {
  const params = new URLSearchParams()
  if (date) params.set('date', date)
  const suffix = params.toString() ? `?${params.toString()}` : ''
  const base = collegeId
    ? `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/campus-pool/analytics`
    : '/api/v1/college-admin/campus-pool/analytics'
  return requestJson<CollegePoolAnalyticsResponse>(`${base}${suffix}`, {}, accessToken)
}

export function fetchPlatformPoolAnalytics(accessToken: string): Promise<PlatformPoolAnalyticsResponse> {
  return requestJson<PlatformPoolAnalyticsResponse>('/api/v1/platform-admin/campus-pool/analytics', {}, accessToken)
}

// Phase 7: Student Benefits, Campus Discounts & Rewards APIs
export function fetchStudentBenefitsWallet(accessToken: string): Promise<StudentBenefitsWalletResponse> {
  return requestJson<StudentBenefitsWalletResponse>('/api/v1/campus-ordering/benefits/wallet', {}, accessToken)
}

export function fetchPlatformBenefitsOverview(accessToken: string): Promise<AdminBenefitsOverviewResponse> {
  return requestJson<AdminBenefitsOverviewResponse>('/api/v1/platform-admin/benefits', {}, accessToken)
}

export function createPlatformBenefitOffer(
  accessToken: string,
  payload: UpsertBenefitOfferPayload,
): Promise<BenefitOfferView> {
  return requestJson<BenefitOfferView>(
    '/api/v1/platform-admin/benefits',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function updatePlatformBenefitStatus(
  accessToken: string,
  offerId: string,
  status: CampusBenefitStatus,
): Promise<BenefitOfferView> {
  return requestJson<BenefitOfferView>(
    `/api/v1/platform-admin/benefits/${encodeURIComponent(offerId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    accessToken,
  )
}

export function fetchCollegeBenefitsOverview(
  accessToken: string,
  collegeId: string,
): Promise<AdminBenefitsOverviewResponse> {
  return requestJson<AdminBenefitsOverviewResponse>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/benefits`,
    {},
    accessToken,
  )
}

export function createCollegeBenefitOffer(
  accessToken: string,
  collegeId: string,
  payload: UpsertBenefitOfferPayload,
): Promise<BenefitOfferView> {
  return requestJson<BenefitOfferView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/benefits`,
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function updateCollegeBenefitStatus(
  accessToken: string,
  collegeId: string,
  offerId: string,
  status: CampusBenefitStatus,
): Promise<BenefitOfferView> {
  return requestJson<BenefitOfferView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/benefits/${encodeURIComponent(offerId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    accessToken,
  )
}

// Phase 8: Separate Flexible Off-Slot Campus Delivery APIs
export function fetchStudentFlexibleOffSlotWorkspace(
  accessToken: string,
  date?: string,
): Promise<StudentFlexibleOffSlotWorkspaceResponse> {
  const qs = date ? `?date=${encodeURIComponent(date)}` : ''
  return requestJson<StudentFlexibleOffSlotWorkspaceResponse>(
    `/api/v1/campus-ordering/flexible-off-slot/workspace${qs}`,
    {},
    accessToken,
  )
}

export function quoteFlexibleOffSlot(
  accessToken: string,
  payload: FlexibleOffSlotQuoteRequest,
): Promise<FlexibleOffSlotQuoteResponse> {
  return requestJson<FlexibleOffSlotQuoteResponse>(
    '/api/v1/campus-ordering/flexible-off-slot/quote',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function submitFlexibleOffSlotRequest(
  accessToken: string,
  payload: SubmitFlexibleOffSlotPayload,
): Promise<FlexibleOffSlotRequestView> {
  return requestJson<FlexibleOffSlotRequestView>(
    '/api/v1/campus-ordering/flexible-off-slot/requests',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function cancelFlexibleOffSlotRequest(
  accessToken: string,
  requestId: string,
): Promise<FlexibleOffSlotRequestView> {
  return requestJson<FlexibleOffSlotRequestView>(
    `/api/v1/campus-ordering/flexible-off-slot/requests/${encodeURIComponent(requestId)}/cancel`,
    { method: 'POST' },
    accessToken,
  )
}

export function fetchCollegeFlexibleOffSlotOverview(
  accessToken: string,
  collegeId: string,
  date?: string,
): Promise<CollegeFlexibleOffSlotOverviewResponse> {
  const qs = date ? `?date=${encodeURIComponent(date)}` : ''
  return requestJson<CollegeFlexibleOffSlotOverviewResponse>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/flexible-off-slot/overview${qs}`,
    {},
    accessToken,
  )
}

export function reviewCollegeFlexibleOffSlotRequest(
  accessToken: string,
  collegeId: string,
  requestId: string,
  targetStatus: FlexibleOffSlotRequestStatus,
  reason?: string,
): Promise<AdminFlexibleOffSlotRequestView> {
  return requestJson<AdminFlexibleOffSlotRequestView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/flexible-off-slot/requests/${encodeURIComponent(requestId)}/review`,
    { method: 'POST', body: JSON.stringify({ targetStatus, reason: reason?.trim() || undefined }) },
    accessToken,
  )
}

export function createCollegeFlexibleBatch(
  accessToken: string,
  collegeId: string,
  payload: {
    deliveryDate: string
    pickupPointId?: string
    vendorId?: string
    vendorName?: string
    operationalNotes?: string
    requestIds: string[]
  },
): Promise<FlexibleDeliveryBatchView> {
  return requestJson<FlexibleDeliveryBatchView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/flexible-off-slot/batches`,
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken,
  )
}

export function updateCollegeFlexibleBatchStatus(
  accessToken: string,
  collegeId: string,
  batchId: string,
  status: CampusDeliveryBatchStatus,
  operationalNote?: string,
): Promise<FlexibleDeliveryBatchView> {
  return requestJson<FlexibleDeliveryBatchView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/flexible-off-slot/batches/${encodeURIComponent(batchId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status, operationalNote: operationalNote?.trim() || undefined }) },
    accessToken,
  )
}

export function markCollegeFlexibleRequestCompleted(
  accessToken: string,
  collegeId: string,
  requestId: string,
  note?: string,
): Promise<AdminFlexibleOffSlotRequestView> {
  return requestJson<AdminFlexibleOffSlotRequestView>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/flexible-off-slot/requests/${encodeURIComponent(requestId)}/mark-completed`,
    { method: 'POST', body: JSON.stringify(note?.trim() ? { note: note.trim() } : {}) },
    accessToken,
  )
}

// Phase 9: Foxy AI Campus Food Assistant APIs (Student Role Only, Backend-Proxied Gemini)
export function fetchFoxyStatus(accessToken: string): Promise<FoxyStatusResponse> {
  return requestJson<FoxyStatusResponse>('/api/v1/foxy/status', {}, accessToken)
}

export function sendFoxyChat(
  accessToken: string,
  message: string,
  history: FoxyConversationTurn[],
  locale?: string,
): Promise<FoxyChatResponse> {
  return requestJson<FoxyChatResponse>(
    '/api/v1/foxy/chat',
    {
      method: 'POST',
      body: JSON.stringify({
        message,
        history,
        locale: locale ?? 'en-IN',
      }),
    },
    accessToken,
  )
}

export function confirmFoxyAction(
  accessToken: string,
  proposal: FoxyProposedActionView,
  note?: string,
): Promise<FoxyConfirmActionResponse> {
  return requestJson<FoxyConfirmActionResponse>(
    '/api/v1/foxy/actions/confirm',
    {
      method: 'POST',
      body: JSON.stringify({
        actionType: proposal.actionType as FoxyActionType,
        confirmAction: true,
        slotId: proposal.slotId,
        pickupPointId: proposal.pickupPointId,
        vendorId: proposal.vendorId,
        targetDeliveryDate: proposal.targetDeliveryDate,
        requestedStartTime: proposal.requestedStartTime,
        requestedEndTime: proposal.requestedEndTime,
        preferredCategory: proposal.preferredCategory,
        couponCode: proposal.couponCode,
        note: note?.trim() || undefined,
        items: proposal.items,
      }),
    },
    accessToken,
  )
}

export interface CampusNotificationItem {
  id: string
  category: string
  title: string
  message: string
  relatedOrderId: string | null
  read: boolean
  createdAt: string
}

export interface CampusNotificationsPage {
  unreadCount: number
  page: number
  totalPages: number
  items: CampusNotificationItem[]
}

export function fetchNotifications(accessToken: string, page: number) {
  return requestJson<CampusNotificationsPage>(
    `/api/v1/students/notifications?page=${page}&size=10`,
    {},
    accessToken,
  )
}

export function markNotificationRead(accessToken: string, id: string) {
  return requestJson<unknown>(
    `/api/v1/students/notifications/${encodeURIComponent(id)}/read`,
    { method: 'PATCH' },
    accessToken,
  )
}

export function markAllNotificationsRead(accessToken: string) {
  return requestJson<unknown>('/api/v1/students/notifications/read-all', { method: 'POST' }, accessToken)
}

export interface AdminOutboxEvent {
  id: string
  eventType: string
  subject: string
  maskedRecipientEmail: string
  status: string
  attemptCount: number
  maxAttempts: number
  lastError: string | null
  createdAt: string
}

export interface AdminNotificationsOverview {
  emailConfigured: boolean
  emailProvider: string
  pendingOrFailedCount: number
  smtpAcceptedCount: number
  inAppOnlyCount: number
  recentEvents: AdminOutboxEvent[]
}

export interface PlatformGovernanceOverview {
  totalColleges: number
  pendingColleges: number
  verifiedColleges: number
  suspendedColleges: number
  serviceableColleges: number
  unservicedColleges: number
  registeredStudents: number
  verifiedStudents: number
  confirmedCampusOrders: number
  deliveredCampusOrders: number
  activeDeliveryBatches: number
}

export function fetchGovernanceOverview(accessToken: string) {
  return requestJson<PlatformGovernanceOverview>('/api/v1/platform-admin/governance/overview', {}, accessToken)
}

export function fetchAdminNotifications(accessToken: string, collegeId?: string) {
  const path = collegeId
    ? `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/notifications/outbox`
    : '/api/v1/platform-admin/notifications/outbox'
  return requestJson<AdminNotificationsOverview>(path, {}, accessToken)
}

export function retryCollegeOutbox(accessToken: string, collegeId: string) {
  return requestJson<unknown>(
    `/api/v1/college-admin/colleges/${encodeURIComponent(collegeId)}/notifications/outbox/retry`,
    { method: 'POST' },
    accessToken,
  )
}

export interface UserSessionSummary {
  id: string
  deviceLabel: string
  maskedIpAddress: string
  lastUsedAt: string | null
  expiresAt: string
  createdAt: string
}

export function fetchPlatformUsers(accessToken: string) {
  return requestJson<UserProfile[]>('/api/v1/platform-admin/users', {}, accessToken)
}

export function updatePlatformUserStatus(accessToken: string, userId: string, accountStatus: AccountStatus) {
  return requestJson<UserProfile>(
    `/api/v1/platform-admin/users/${encodeURIComponent(userId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ accountStatus }) },
    accessToken,
  )
}

export function updatePlatformUserRole(accessToken: string, userId: string, role: UserRole, collegeId?: string) {
  return requestJson<UserProfile>(
    `/api/v1/platform-admin/users/${encodeURIComponent(userId)}/role`,
    { method: 'PATCH', body: JSON.stringify({ role, collegeId: collegeId || null }) },
    accessToken,
  )
}

export function fetchPlatformUserSessions(accessToken: string, userId: string) {
  return requestJson<UserSessionSummary[]>(
    `/api/v1/platform-admin/users/${encodeURIComponent(userId)}/sessions`,
    {},
    accessToken,
  )
}
