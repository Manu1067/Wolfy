export type RouteView =
  | 'home'
  | 'restaurants'
  | 'restaurant-detail'
  | 'campus-delivery'
  | 'how-it-works'
  | 'offers'
  | 'orders'
  | 'order-detail'
  | 'checkout'
  | 'register-college'
  | 'login'
  | 'register'
  | 'register-student'
  | 'register-college-admin'
  | 'verify-email'
  | 'forgot-password'
  | 'reset-password'
  | 'dashboard'
  | 'college-admin'
  | 'admin'
  | 'partner'

export type DeliveryMode = 'SCHEDULED' | 'EXPRESS'

export type BatchStatus =
  | 'COLLECTING_ORDERS'
  | 'THRESHOLD_REACHED'
  | 'CONFIRMED'
  | 'ORDERS_CLOSED'
  | 'PREPARING'
  | 'DISPATCHED'
  | 'ARRIVED_AT_CAMPUS'
  | 'READY_FOR_COLLECTION'
  | 'COMPLETED'
  | 'CANCELLED'

export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'DISPATCHED'
  | 'ARRIVED_AT_CAMPUS'
  | 'READY_FOR_COLLECTION'
  | 'COMPLETED'
  | 'CANCELLED'

export type CollegeApprovalStatus =
  | 'PENDING_APPROVAL'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'

export type PaymentMethod = 'UPI' | 'CARD' | 'NET_BANKING' | 'COD'
export type PaymentStatus = 'PENDING' | 'PAID_SANDBOX' | 'FAILED' | 'REFUNDED'

export type DemoUserRole = 'STUDENT' | 'ADMIN' | 'RESTAURANT_PARTNER' | 'COLLEGE_ADMIN'

export interface CollegeRecord {
  id: string
  name: string
  campusCode: string
  location: string
  address: string
  city: string
  state: string
  pinCode: string
  website: string
  officialEmail: string
  emailDomain: string
  studentPopulation: number
  expectedDailyOrders: number
  preferredTimings: string
  deliveryLocation: string
  contactPerson: string
  contactPhone: string
  minParticipants: number
  deliveryFrequency: string
  scheduledSlots: string[]
  approvalStatus: CollegeApprovalStatus
  campusDeliveryEnabled: boolean
  registeredStudents: number
  verifiedStudents: number
  dailyOrders: number
  studentOfferBanner: string
  createdAt: string
}

export interface DeliverySlotConfig {
  id: string
  name: 'Breakfast' | 'Lunch' | 'Evening Snacks' | 'Dinner'
  windowLabel: string
  deliveryTime: string // e.g. "20:00"
  cutoffTime: string // e.g. "18:30"
  cutoffLabel: string // e.g. "6:30 PM"
  deliveryFee: number
  verifiedDeliveryFee: number
  minParticipants: number
  enabled: boolean
}

export interface ExpressConfig {
  enabled: boolean
  additionalFee: number
  minCollectiveOrderValue: number
  estimatedTimeRange: string
  partnersAvailable: boolean
}

export interface MenuItemRecord {
  id: string
  restaurantId: string
  name: string
  category: string
  description: string
  price: number
  veg: boolean
  bestseller: boolean
  available: boolean
  image: string
  fallbackImage: string
}

export interface RestaurantRecord {
  id: string
  name: string
  tagline: string
  cuisines: string[]
  categories: string[]
  rating: number
  reviewsCount: string
  prepTime: string
  prepTimeMins: number
  priceRange: '₹' | '₹₹' | '₹₹₹'
  avgPriceForTwo: number
  image: string
  bannerImage: string
  fallbackImage: string
  availableSlots: string[]
  studentOffer: string
  description: string
  campusSpecial: boolean
  isOpen: boolean
  vegOnly: boolean
  distanceKm: number
  area: string
  activeCollegeIds: string[]
  partnerEmail: string
}

export interface CartItem {
  menuItemId: string
  restaurantId: string
  restaurantName: string
  name: string
  price: number
  veg: boolean
  image: string
  fallbackImage: string
  quantity: number
}

export interface CouponRecord {
  id: string
  code: string
  title: string
  description: string
  discountType: 'PERCENT' | 'FLAT' | 'FREE_DELIVERY'
  discountValue: number
  maxDiscount?: number
  minOrderValue: number
  expiryDate: string
  eligibleCollegeIds: string[] // empty means all approved colleges
  maxUsage: number
  usedCount: number
  active: boolean
  requiresVerification: boolean
  restaurantId?: string
  tag: string
}

export interface BatchParticipant {
  studentId: string
  studentName: string
  orderId: string
  orderValue: number
  joinedAt: string
}

export interface DeliveryBatchRecord {
  id: string
  collegeId: string
  slotId: string
  slotName: string
  windowLabel: string
  deliveryDate: string
  cutoffIso: string
  minParticipants: number
  participants: BatchParticipant[]
  totalOrderValue: number
  minOrderValue?: number
  status: BatchStatus
  mode: DeliveryMode
  collectionPoint: string
  autoRefundPolicy: string
  partnerName?: string
  notes?: string
  updatedAt: string
}

export interface ExpressPoolContribution {
  id: string
  studentId: string
  studentName: string
  amount: number
  createdAt: string
}

export interface ExpressRequestRecord {
  id: string
  collegeId: string
  status: 'COLLECTING' | 'ELIGIBLE' | 'CONFIRMED' | 'DISPATCHED' | 'CANCELLED'
  targetAmount: number
  currentAmount: number
  additionalFee: number
  contributions: ExpressPoolContribution[]
  etaLabel: string
  createdAt: string
}

export interface OrderTimelineEntry {
  status: OrderStatus
  label: string
  timestamp: string
  note?: string
}

export interface CampusOrderRecord {
  id: string
  orderCode: string
  studentId: string
  studentName: string
  collegeId: string
  collegeName: string
  restaurantId: string
  restaurantName: string
  items: CartItem[]
  deliveryMode: DeliveryMode
  slotId: string
  slotName: string
  deliveryDate: string
  batchId: string
  collectionPoint: string
  subtotal: number
  tax: number
  deliveryFee: number
  discount: number
  couponCode?: string
  total: number
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  paymentReference: string
  isSandbox: boolean
  status: OrderStatus
  expectedArrival: string
  pickupCode: string
  note?: string
  timeline: OrderTimelineEntry[]
  createdAt: string
  updatedAt: string
}

export interface DemoUserProfile {
  id: string
  fullName: string
  email: string
  phone: string
  role: DemoUserRole
  collegeId: string
  department: string
  yearOfStudy: string
  studentIdCode: string
  emailVerified: boolean
  collegeVerified: boolean
  walletBalance: number
  savedLocations: string[]
  favouriteRestaurantIds: string[]
  savedItemIds: string[]
  managedRestaurantId?: string
  createdAt: string
}

export interface AppNotification {
  id: string
  title: string
  message: string
  type: 'BATCH' | 'ORDER' | 'OFFER' | 'SYSTEM'
  read: boolean
  createdAt: string
}

export interface StudentVerificationRequest {
  id: string
  userId: string
  studentName: string
  email: string
  collegeId: string
  department: string
  yearOfStudy: string
  studentIdCode: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  submittedAt: string
}
