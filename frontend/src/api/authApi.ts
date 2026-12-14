import type {
  AccountStatus,
  ActionMessageResponse,
  AdminCollegeListResponse,
  ApiErrorPayload,
  AuthTokenResponse,
  CartRevalidationResponse,
  CheckPaymentStatusPayload,
  CollegeAdminDashboardResponse,
  CollegeApplicationDetail,
  CollegeOnboardingStatus,
  CollegeServiceabilityStatus,
  CollegeSummary,
  ConfirmOrderPayload,
  CreateAddressPayload,
  PlaceOrderPayload,
  PlatformDashboardResponse,
  RegistrationResponse,
  SessionView,
  SwiggyCartItemPayload,
  SwiggyConnectionStatusView,
  SwiggyInitiateConnectionResponse,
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
