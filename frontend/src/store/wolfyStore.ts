import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  INITIAL_COLLEGES,
  INITIAL_COUPONS,
  INITIAL_DELIVERY_SLOTS,
  INITIAL_DEMO_USERS,
  INITIAL_EXPRESS_CONFIG,
  INITIAL_EXPRESS_REQUESTS,
  INITIAL_MENU_ITEMS,
  INITIAL_NOTIFICATIONS,
  INITIAL_RESTAURANTS,
  INITIAL_VERIFICATION_REQUESTS,
  createInitialBatches,
  createInitialOrders,
} from '../data/seedData'
import type {
  AppNotification,
  BatchStatus,
  CampusOrderRecord,
  CartItem,
  CollegeApprovalStatus,
  CollegeRecord,
  CouponRecord,
  DeliveryBatchRecord,
  DeliveryMode,
  DeliverySlotConfig,
  DemoUserProfile,
  ExpressConfig,
  ExpressRequestRecord,
  MenuItemRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RestaurantRecord,
  StudentVerificationRequest,
} from '../types/app'

export interface CouponValidationResult {
  valid: boolean
  discount: number
  freeDelivery: boolean
  message: string
  coupon?: CouponRecord
}

interface PlaceOrderInput {
  deliveryMode: DeliveryMode
  slotId: string
  deliveryDate: string
  collectionPoint: string
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  paymentReference: string
  couponCode?: string
  note?: string
}

interface WolfyStoreState {
  selectedCollegeId: string
  colleges: CollegeRecord[]
  deliverySlots: DeliverySlotConfig[]
  expressConfig: ExpressConfig
  restaurants: RestaurantRecord[]
  menuItems: MenuItemRecord[]
  coupons: CouponRecord[]
  batches: DeliveryBatchRecord[]
  expressRequests: ExpressRequestRecord[]
  orders: CampusOrderRecord[]
  users: DemoUserProfile[]
  currentDemoUser: DemoUserProfile | null
  verificationRequests: StudentVerificationRequest[]
  notifications: AppNotification[]
  cart: CartItem[]
  appliedCouponCode: string
  cartDrawerOpen: boolean
  demoBannerDismissed: boolean
  toastMessage: string | null

  // Navigation / UI helpers
  setSelectedCollege: (collegeId: string) => void
  setCartDrawerOpen: (open: boolean) => void
  showToast: (msg: string) => void
  clearToast: () => void
  dismissDemoBanner: () => void

  // Demo Auth
  demoLogin: (email: string) => { ok: boolean; user?: DemoUserProfile; error?: string }
  demoLogout: () => void
  registerDemoStudent: (input: {
    fullName: string
    email: string
    phone: string
    collegeId: string
    department: string
    yearOfStudy: string
    studentIdCode: string
  }) => DemoUserProfile
  updateDemoProfile: (patch: Partial<Pick<DemoUserProfile, 'fullName' | 'phone' | 'department' | 'yearOfStudy' | 'savedLocations'>>) => void
  toggleFavouriteRestaurant: (restaurantId: string) => void
  toggleSavedItem: (itemId: string) => void

  // Cart & Coupons
  addToCart: (item: MenuItemRecord, restaurant: RestaurantRecord, replaceIfDifferent?: boolean) => { conflict?: boolean; existingRestaurantName?: string }
  updateCartQty: (menuItemId: string, delta: number) => void
  removeFromCart: (menuItemId: string) => void
  clearCart: () => void
  reorderItems: (order: CampusOrderRecord) => void
  setAppliedCouponCode: (code: string) => void
  validateCoupon: (code: string, subtotal: number, restaurantId?: string) => CouponValidationResult

  // Orders & Pooling
  placeOrder: (input: PlaceOrderInput) => { ok: boolean; order?: CampusOrderRecord; error?: string }
  simulatePeerJoinBatch: (batchId: string) => { ok: boolean; message: string; status?: BatchStatus }
  advanceBatchStatus: (batchId: string, nextStatus: BatchStatus) => void
  advanceOrderStatus: (orderId: string, nextStatus: OrderStatus, note?: string) => void
  cancelOrderWithRefund: (orderId: string) => void
  joinExpressPool: (collegeId: string, amount: number) => { ok: boolean; message: string }

  // College Registration & Admin
  registerCollege: (input: Omit<CollegeRecord, 'id' | 'approvalStatus' | 'campusDeliveryEnabled' | 'registeredStudents' | 'verifiedStudents' | 'dailyOrders' | 'createdAt' | 'minParticipants' | 'deliveryFrequency' | 'scheduledSlots' | 'studentOfferBanner' | 'emailDomain' | 'campusCode'> & { campusCode?: string }) => CollegeRecord
  updateCollegeApproval: (collegeId: string, status: CollegeApprovalStatus, enableDelivery?: boolean) => void
  updateCollegeConfig: (collegeId: string, patch: Partial<Pick<CollegeRecord, 'minParticipants' | 'deliveryLocation' | 'campusDeliveryEnabled' | 'studentOfferBanner' | 'deliveryFrequency'>>) => void
  decideStudentVerification: (requestId: string, status: 'APPROVED' | 'REJECTED') => void
  updateSlotConfig: (slotId: string, patch: Partial<DeliverySlotConfig>) => void
  updateExpressConfig: (patch: Partial<ExpressConfig>) => void

  // Restaurant & Menu CRUD
  addRestaurant: (rest: Omit<RestaurantRecord, 'id'>) => RestaurantRecord
  updateRestaurant: (id: string, patch: Partial<RestaurantRecord>) => void
  deleteRestaurant: (id: string) => void
  addMenuItem: (item: Omit<MenuItemRecord, 'id'>) => MenuItemRecord
  updateMenuItem: (id: string, patch: Partial<MenuItemRecord>) => void
  deleteMenuItem: (id: string) => void

  // Notifications
  markAllNotificationsRead: () => void
  markNotificationRead: (id: string) => void
  pushNotification: (n: Omit<AppNotification, 'id' | 'read' | 'createdAt'>) => void

  // Demo reset
  resetDemoData: () => void
}

const SIMULATED_PEERS = [
  'Nandini Krishnan',
  'Vishal Menon',
  'Harini Raj',
  'Tarun Gupta',
  'Shruti Verma',
  'Akash Nair',
  'Bhavana S.',
  'Gokul Nath',
  'Lakshmi Devi',
  'Manoj Kumar',
  'Ishaan Bhatt',
  'Keerthana P.',
]

const BATCH_TO_ORDER_STATUS: Partial<Record<BatchStatus, OrderStatus>> = {
  CONFIRMED: 'CONFIRMED',
  PREPARING: 'PREPARING',
  DISPATCHED: 'DISPATCHED',
  ARRIVED_AT_CAMPUS: 'ARRIVED_AT_CAMPUS',
  READY_FOR_COLLECTION: 'READY_FOR_COLLECTION',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
}

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PLACED: 'Order Placed',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  DISPATCHED: 'Dispatched',
  ARRIVED_AT_CAMPUS: 'Arrived at Campus',
  READY_FOR_COLLECTION: 'Ready for Collection',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

const makeId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

export const useWolfyStore = create<WolfyStoreState>()(
  persist(
    (set, get) => ({
      selectedCollegeId: INITIAL_COLLEGES[0].id,
      colleges: INITIAL_COLLEGES,
      deliverySlots: INITIAL_DELIVERY_SLOTS,
      expressConfig: INITIAL_EXPRESS_CONFIG,
      restaurants: INITIAL_RESTAURANTS,
      menuItems: INITIAL_MENU_ITEMS,
      coupons: INITIAL_COUPONS,
      batches: createInitialBatches(),
      expressRequests: INITIAL_EXPRESS_REQUESTS,
      orders: createInitialOrders(),
      users: INITIAL_DEMO_USERS,
      currentDemoUser: null,
      verificationRequests: INITIAL_VERIFICATION_REQUESTS,
      notifications: INITIAL_NOTIFICATIONS,
      cart: [],
      appliedCouponCode: '',
      cartDrawerOpen: false,
      demoBannerDismissed: false,
      toastMessage: null,

      setSelectedCollege: (collegeId) => {
        set({ selectedCollegeId: collegeId })
      },

      setCartDrawerOpen: (open) => set({ cartDrawerOpen: open }),

      showToast: (msg) => {
        set({ toastMessage: msg })
        window.setTimeout(() => {
          if (get().toastMessage === msg) {
            set({ toastMessage: null })
          }
        }, 3200)
      },

      clearToast: () => set({ toastMessage: null }),
      dismissDemoBanner: () => set({ demoBannerDismissed: true }),

      demoLogin: (email) => {
        const clean = email.trim().toLowerCase()
        const found = get().users.find((u) => u.email.toLowerCase() === clean)
        if (!found) {
          return { ok: false, error: 'No demo account found with that email. Use one of the demo credentials shown below.' }
        }
        set({ currentDemoUser: found, selectedCollegeId: found.collegeId || get().selectedCollegeId })
        get().showToast(`Signed in as ${found.fullName} (${found.role.replace('_', ' ')})`)
        return { ok: true, user: found }
      },

      demoLogout: () => {
        set({ currentDemoUser: null })
        get().showToast('Signed out of demo session.')
      },

      registerDemoStudent: (input) => {
        const college = get().colleges.find((c) => c.id === input.collegeId)
        const emailDomainMatches =
          college && input.email.toLowerCase().endsWith(`@${college.emailDomain.toLowerCase()}`)
        const newUser: DemoUserProfile = {
          id: makeId('usr'),
          fullName: input.fullName.trim(),
          email: input.email.trim().toLowerCase(),
          phone: input.phone.trim(),
          role: 'STUDENT',
          collegeId: input.collegeId,
          department: input.department,
          yearOfStudy: input.yearOfStudy,
          studentIdCode: input.studentIdCode.trim().toUpperCase(),
          emailVerified: Boolean(emailDomainMatches),
          // Never auto-treat unverified account as verified student — needs admin or official domain check
          collegeVerified: false,
          walletBalance: 0,
          savedLocations: [college?.deliveryLocation ?? 'Main Academic Gate Collection Point'],
          favouriteRestaurantIds: [],
          savedItemIds: [],
          createdAt: new Date().toISOString(),
        }
        const vr: StudentVerificationRequest = {
          id: makeId('vr'),
          userId: newUser.id,
          studentName: newUser.fullName,
          email: newUser.email,
          collegeId: newUser.collegeId,
          department: newUser.department,
          yearOfStudy: newUser.yearOfStudy,
          studentIdCode: newUser.studentIdCode,
          status: 'PENDING',
          submittedAt: new Date().toISOString(),
        }
        set((s) => ({
          users: [newUser, ...s.users],
          verificationRequests: [vr, ...s.verificationRequests],
          currentDemoUser: newUser,
          selectedCollegeId: newUser.collegeId,
          colleges: s.colleges.map((c) =>
            c.id === newUser.collegeId ? { ...c, registeredStudents: c.registeredStudents + 1 } : c,
          ),
        }))
        get().pushNotification({
          title: 'Verification Pending',
          message: `Welcome ${newUser.fullName}! Your student ID (${newUser.studentIdCode}) has been submitted for college verification. Student coupons unlock once approved.`,
          type: 'SYSTEM',
        })
        return newUser
      },

      updateDemoProfile: (patch) => {
        const current = get().currentDemoUser
        if (!current) return
        const updated = { ...current, ...patch }
        set((s) => ({
          currentDemoUser: updated,
          users: s.users.map((u) => (u.id === current.id ? updated : u)),
        }))
        get().showToast('Profile updated.')
      },

      toggleFavouriteRestaurant: (restaurantId) => {
        const current = get().currentDemoUser
        if (!current) {
          get().showToast('Sign in to save favourite restaurants.')
          return
        }
        const exists = current.favouriteRestaurantIds.includes(restaurantId)
        const nextIds = exists
          ? current.favouriteRestaurantIds.filter((id) => id !== restaurantId)
          : [...current.favouriteRestaurantIds, restaurantId]
        const updated = { ...current, favouriteRestaurantIds: nextIds }
        set((s) => ({
          currentDemoUser: updated,
          users: s.users.map((u) => (u.id === current.id ? updated : u)),
        }))
        get().showToast(exists ? 'Removed from favourites.' : 'Saved to favourites!')
      },

      toggleSavedItem: (itemId) => {
        const current = get().currentDemoUser
        if (!current) {
          get().showToast('Sign in to save dishes.')
          return
        }
        const exists = current.savedItemIds.includes(itemId)
        const nextIds = exists
          ? current.savedItemIds.filter((id) => id !== itemId)
          : [...current.savedItemIds, itemId]
        const updated = { ...current, savedItemIds: nextIds }
        set((s) => ({
          currentDemoUser: updated,
          users: s.users.map((u) => (u.id === current.id ? updated : u)),
        }))
      },

      addToCart: (item, restaurant, replaceIfDifferent = false) => {
        const currentCart = get().cart
        if (currentCart.length > 0 && currentCart[0].restaurantId !== restaurant.id && !replaceIfDifferent) {
          return { conflict: true, existingRestaurantName: currentCart[0].restaurantName }
        }
        const baseCart = replaceIfDifferent ? [] : currentCart
        const existing = baseCart.find((c) => c.menuItemId === item.id)
        const nextCart = existing
          ? baseCart.map((c) => (c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c))
          : [
              ...baseCart,
              {
                menuItemId: item.id,
                restaurantId: restaurant.id,
                restaurantName: restaurant.name,
                name: item.name,
                price: item.price,
                veg: item.veg,
                image: item.image,
                fallbackImage: item.fallbackImage,
                quantity: 1,
              },
            ]
        set({ cart: nextCart })
        get().showToast(`Added ${item.name} to cart`)
        return { conflict: false }
      },

      updateCartQty: (menuItemId, delta) => {
        set((s) => ({
          cart: s.cart
            .map((c) => (c.menuItemId === menuItemId ? { ...c, quantity: c.quantity + delta } : c))
            .filter((c) => c.quantity > 0),
        }))
      },

      removeFromCart: (menuItemId) => {
        set((s) => ({ cart: s.cart.filter((c) => c.menuItemId !== menuItemId) }))
      },

      clearCart: () => set({ cart: [], appliedCouponCode: '' }),

      reorderItems: (order) => {
        set({ cart: order.items.map((item) => ({ ...item })), cartDrawerOpen: true })
        get().showToast(`Loaded ${order.items.length} item(s) from ${order.orderCode} into cart`)
      },

      setAppliedCouponCode: (code) => set({ appliedCouponCode: code.trim().toUpperCase() }),

      validateCoupon: (rawCode, subtotal, restaurantId) => {
        const code = rawCode.trim().toUpperCase()
        if (!code) return { valid: false, discount: 0, freeDelivery: false, message: 'Enter a coupon code.' }
        const coupon = get().coupons.find((c) => c.code.toUpperCase() === code)
        if (!coupon || !coupon.active) {
          return { valid: false, discount: 0, freeDelivery: false, message: `Coupon "${code}" is invalid or inactive.` }
        }
        const today = new Date().toISOString().slice(0, 10)
        if (coupon.expiryDate < today) {
          return { valid: false, discount: 0, freeDelivery: false, message: `Coupon "${code}" has expired.` }
        }
        if (coupon.usedCount >= coupon.maxUsage) {
          return { valid: false, discount: 0, freeDelivery: false, message: `Coupon "${code}" usage limit reached.` }
        }
        const user = get().currentDemoUser
        const collegeId = user?.collegeId ?? get().selectedCollegeId
        const college = get().colleges.find((c) => c.id === collegeId)
        if (coupon.requiresVerification) {
          if (!user) {
            return {
              valid: false,
              discount: 0,
              freeDelivery: false,
              message: 'Sign in with a verified student account to unlock student-exclusive coupons.',
            }
          }
          if (!user.collegeVerified) {
            return {
              valid: false,
              discount: 0,
              freeDelivery: false,
              message: 'Only verified students can apply this offer. Your account is pending college verification.',
            }
          }
          if (college && college.approvalStatus !== 'APPROVED') {
            return {
              valid: false,
              discount: 0,
              freeDelivery: false,
              message: 'Your college must be approved for active campus delivery before student coupons apply.',
            }
          }
        }
        if (coupon.eligibleCollegeIds.length > 0 && !coupon.eligibleCollegeIds.includes(collegeId)) {
          return {
            valid: false,
            discount: 0,
            freeDelivery: false,
            message: `Coupon "${code}" is not eligible for ${college?.name ?? 'this college'}.`,
          }
        }
        if (coupon.restaurantId && restaurantId && coupon.restaurantId !== restaurantId) {
          return {
            valid: false,
            discount: 0,
            freeDelivery: false,
            message: `Coupon "${code}" is only valid for its partner restaurant.`,
          }
        }
        if (subtotal < coupon.minOrderValue) {
          return {
            valid: false,
            discount: 0,
            freeDelivery: false,
            message: `Add ₹${coupon.minOrderValue - subtotal} more to unlock ${coupon.code}.`,
          }
        }
        if (coupon.discountType === 'FREE_DELIVERY') {
          return { valid: true, discount: 0, freeDelivery: true, message: `${coupon.code} applied! Delivery fee waived.`, coupon }
        }
        const rawDiscount =
          coupon.discountType === 'FLAT'
            ? coupon.discountValue
            : Math.round((subtotal * coupon.discountValue) / 100)
        const discount = coupon.maxDiscount ? Math.min(rawDiscount, coupon.maxDiscount) : rawDiscount
        return {
          valid: true,
          discount,
          freeDelivery: false,
          message: `${coupon.code} applied — you save ₹${discount}!`,
          coupon,
        }
      },

      placeOrder: (input) => {
        const state = get()
        if (state.cart.length === 0) {
          return { ok: false, error: 'Your cart is empty.' }
        }
        if (input.paymentStatus === 'FAILED') {
          return { ok: false, error: 'Payment failed in sandbox. Order was not created. Please retry.' }
        }
        const user = state.currentDemoUser
        const college = state.colleges.find((c) => c.id === state.selectedCollegeId) ?? state.colleges[0]
        const slot = state.deliverySlots.find((s) => s.id === input.slotId) ?? state.deliverySlots[3]
        const restaurantId = state.cart[0].restaurantId
        const restaurantName = state.cart[0].restaurantName
        const subtotal = state.cart.reduce((acc, item) => acc + item.price * item.quantity, 0)
        const tax = Math.round(subtotal * 0.05)

        const couponResult = input.couponCode
          ? state.validateCoupon(input.couponCode, subtotal, restaurantId)
          : { valid: false, discount: 0, freeDelivery: false, message: '' }

        const isVerified = Boolean(user?.collegeVerified) && college.approvalStatus === 'APPROVED'
        const baseDeliveryFee =
          input.deliveryMode === 'EXPRESS'
            ? state.expressConfig.additionalFee
            : isVerified
              ? slot.verifiedDeliveryFee
              : slot.deliveryFee
        const deliveryFee = couponResult.freeDelivery && input.deliveryMode === 'SCHEDULED' ? 0 : baseDeliveryFee
        const discount = couponResult.valid ? couponResult.discount : 0
        const total = Math.max(0, subtotal + tax + deliveryFee - discount)

        const orderId = makeId('ord')
        const orderCode = `WLF-${Math.floor(1000 + Math.random() * 9000)}`
        const pickupCode = String(Math.floor(1000 + Math.random() * 9000))
        const nowIso = new Date().toISOString()

        const studentId = user?.id ?? 'guest-student'
        const studentName = user?.fullName ?? 'Guest Student'

        let batchId = ''
        let batchStatusAfterJoin: BatchStatus = 'COLLECTING_ORDERS'

        const updatedBatches = [...state.batches]
        if (input.deliveryMode === 'SCHEDULED') {
          let batchIdx = updatedBatches.findIndex(
            (b) =>
              b.collegeId === college.id &&
              b.slotId === slot.id &&
              b.mode === 'SCHEDULED',
          )
          if (batchIdx === -1) {
            const newBatch: DeliveryBatchRecord = {
              id: makeId('batch'),
              collegeId: college.id,
              slotId: slot.id,
              slotName: slot.name,
              windowLabel: slot.windowLabel,
              deliveryDate: input.deliveryDate,
              cutoffIso: new Date(Date.now() + 2 * 3600000).toISOString(),
              minParticipants: slot.minParticipants,
              participants: [],
              totalOrderValue: 0,
              status: 'COLLECTING_ORDERS',
              mode: 'SCHEDULED',
              collectionPoint: input.collectionPoint || college.deliveryLocation,
              autoRefundPolicy: 'Auto-reschedule or full refund within 24 hrs if minimum threshold is unmet at cutoff.',
              updatedAt: nowIso,
            }
            updatedBatches.unshift(newBatch)
            batchIdx = 0
          }
          const batch = { ...updatedBatches[batchIdx] }
          // Enforce unique student participation counting!
          const alreadyJoined = batch.participants.some((p) => p.studentId === studentId)
          const nextParticipants = alreadyJoined
            ? batch.participants
            : [
                ...batch.participants,
                { studentId, studentName, orderId, orderValue: total, joinedAt: nowIso },
              ]
          batch.participants = nextParticipants
          batch.totalOrderValue += total
          if (batch.status === 'COLLECTING_ORDERS' && batch.participants.length >= batch.minParticipants) {
            batch.status = 'THRESHOLD_REACHED'
          }
          batch.updatedAt = nowIso
          batchStatusAfterJoin = batch.status
          batchId = batch.id
          updatedBatches[batchIdx] = batch
        } else {
          batchId = `exp-${college.id.slice(0, 6)}-${Date.now()}`
        }

        const initialStatus: OrderStatus =
          input.deliveryMode === 'SCHEDULED' &&
          (batchStatusAfterJoin === 'THRESHOLD_REACHED' || batchStatusAfterJoin === 'CONFIRMED')
            ? 'CONFIRMED'
            : 'PLACED'

        const newOrder: CampusOrderRecord = {
          id: orderId,
          orderCode,
          studentId,
          studentName,
          collegeId: college.id,
          collegeName: college.name,
          restaurantId,
          restaurantName,
          items: state.cart.map((item) => ({ ...item })),
          deliveryMode: input.deliveryMode,
          slotId: slot.id,
          slotName: input.deliveryMode === 'EXPRESS' ? 'Express On-Demand' : slot.name,
          deliveryDate: input.deliveryDate,
          batchId,
          collectionPoint: input.collectionPoint || college.deliveryLocation,
          subtotal,
          tax,
          deliveryFee,
          discount,
          couponCode: couponResult.valid ? input.couponCode?.toUpperCase() : undefined,
          total,
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentStatus,
          paymentReference: input.paymentReference,
          isSandbox: true,
          status: initialStatus,
          expectedArrival:
            input.deliveryMode === 'EXPRESS' ? state.expressConfig.estimatedTimeRange : slot.windowLabel.split('–')[0].trim(),
          pickupCode,
          note: input.note,
          timeline: [
            {
              status: 'PLACED',
              label: 'Order Placed',
              timestamp: nowIso,
              note:
                input.paymentMethod === 'COD'
                  ? 'Cash on delivery selected (prototype)'
                  : `Sandbox ${input.paymentMethod} payment verified (${input.paymentReference})`,
            },
            ...(initialStatus === 'CONFIRMED'
              ? [
                  {
                    status: 'CONFIRMED' as OrderStatus,
                    label: 'Confirmed',
                    timestamp: nowIso,
                    note: 'Batch threshold met — delivery confirmed!',
                  },
                ]
              : []),
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
        }

        const updatedExpress =
          input.deliveryMode === 'EXPRESS'
            ? state.expressRequests.map((req) => {
                if (req.collegeId !== college.id || req.status === 'DISPATCHED' || req.status === 'CANCELLED') return req
                const currentAmount = req.currentAmount + subtotal
                return {
                  ...req,
                  currentAmount,
                  status: currentAmount >= req.targetAmount ? ('ELIGIBLE' as const) : ('COLLECTING' as const),
                  contributions: [
                    ...req.contributions,
                    { id: makeId('c'), studentId, studentName, amount: subtotal, createdAt: nowIso },
                  ],
                }
              })
            : state.expressRequests

        const updatedCoupons = couponResult.valid
          ? state.coupons.map((c) => (c.code === couponResult.coupon?.code ? { ...c, usedCount: c.usedCount + 1 } : c))
          : state.coupons

        set({
          orders: [newOrder, ...state.orders],
          batches: updatedBatches,
          expressRequests: updatedExpress,
          coupons: updatedCoupons,
          cart: [],
          appliedCouponCode: '',
          colleges: state.colleges.map((c) => (c.id === college.id ? { ...c, dailyOrders: c.dailyOrders + 1 } : c)),
        })

        get().pushNotification({
          title: `Order ${orderCode} Placed`,
          message:
            input.deliveryMode === 'SCHEDULED'
              ? batchStatusAfterJoin === 'THRESHOLD_REACHED'
                ? `Threshold reached! ${college.name} ${slot.name} batch is ready for confirmation.`
                : `Joined ${college.name} ${slot.name} batch. Track live progress in Campus Delivery Hub.`
              : `Added ₹${subtotal} to the Express delivery collective pool.`,
          type: 'ORDER',
        })
        return { ok: true, order: newOrder }
      },

      simulatePeerJoinBatch: (batchId) => {
        const batch = get().batches.find((b) => b.id === batchId)
        if (!batch) return { ok: false, message: 'Batch not found.' }
        const peerIdx = batch.participants.length % SIMULATED_PEERS.length
        const peerName = SIMULATED_PEERS[peerIdx]
        const studentId = `sim-peer-${Date.now()}-${Math.floor(Math.random() * 999)}`
        const orderValue = 160 + (peerIdx % 6) * 40
        const nowIso = new Date().toISOString()

        const nextParticipants = [
          ...batch.participants,
          { studentId, studentName: peerName, orderId: makeId('ord-sim'), orderValue, joinedAt: nowIso },
        ]
        const reached = nextParticipants.length >= batch.minParticipants
        const nextStatus: BatchStatus =
          batch.status === 'COLLECTING_ORDERS' && reached ? 'THRESHOLD_REACHED' : batch.status

        set((s) => ({
          batches: s.batches.map((b) =>
            b.id === batchId
              ? {
                  ...b,
                  participants: nextParticipants,
                  totalOrderValue: b.totalOrderValue + orderValue,
                  status: nextStatus,
                  updatedAt: nowIso,
                }
              : b,
          ),
        }))

        if (nextStatus === 'THRESHOLD_REACHED' && batch.status === 'COLLECTING_ORDERS') {
          get().pushNotification({
            title: `Batch Threshold Reached! 🎉`,
            message: `${batch.slotName} batch hit ${nextParticipants.length}/${batch.minParticipants} unique students!`,
            type: 'BATCH',
          })
          return {
            ok: true,
            status: nextStatus,
            message: `${peerName} joined! Batch reached ${nextParticipants.length}/${batch.minParticipants} — Threshold Reached!`,
          }
        }
        return {
          ok: true,
          status: nextStatus,
          message: `${peerName} joined (${nextParticipants.length}/${batch.minParticipants} unique students).`,
        }
      },

      advanceBatchStatus: (batchId, nextStatus) => {
        const nowIso = new Date().toISOString()
        const mappedOrderStatus = BATCH_TO_ORDER_STATUS[nextStatus]
        set((s) => ({
          batches: s.batches.map((b) =>
            b.id === batchId ? { ...b, status: nextStatus, updatedAt: nowIso } : b,
          ),
          orders: mappedOrderStatus
            ? s.orders.map((o) => {
                if (o.batchId !== batchId || o.status === 'CANCELLED') return o
                const alreadyInTimeline = o.timeline.some((t) => t.status === mappedOrderStatus)
                return {
                  ...o,
                  status: mappedOrderStatus,
                  updatedAt: nowIso,
                  timeline: alreadyInTimeline
                    ? o.timeline
                    : [
                        ...o.timeline,
                        {
                          status: mappedOrderStatus,
                          label: ORDER_STATUS_LABELS[mappedOrderStatus],
                          timestamp: nowIso,
                          note: `Batch status updated to ${nextStatus.replace(/_/g, ' ')}`,
                        },
                      ],
                }
              })
            : s.orders,
        }))
        get().pushNotification({
          title: `Batch Updated: ${nextStatus.replace(/_/g, ' ')}`,
          message: `Delivery batch ${batchId.slice(-6).toUpperCase()} moved to ${nextStatus.replace(/_/g, ' ')}.`,
          type: 'BATCH',
        })
      },

      advanceOrderStatus: (orderId, nextStatus, note) => {
        const nowIso = new Date().toISOString()
        set((s) => ({
          orders: s.orders.map((o) => {
            if (o.id !== orderId) return o
            return {
              ...o,
              status: nextStatus,
              updatedAt: nowIso,
              timeline: [
                ...o.timeline,
                {
                  status: nextStatus,
                  label: ORDER_STATUS_LABELS[nextStatus],
                  timestamp: nowIso,
                  note,
                },
              ],
            }
          }),
        }))
        get().showToast(`Order updated to ${ORDER_STATUS_LABELS[nextStatus]}`)
      },

      cancelOrderWithRefund: (orderId) => {
        const nowIso = new Date().toISOString()
        set((s) => ({
          orders: s.orders.map((o) => {
            if (o.id !== orderId) return o
            return {
              ...o,
              status: 'CANCELLED',
              paymentStatus: o.paymentStatus === 'PAID_SANDBOX' ? 'REFUNDED' : o.paymentStatus,
              updatedAt: nowIso,
              timeline: [
                ...o.timeline,
                {
                  status: 'CANCELLED',
                  label: 'Cancelled',
                  timestamp: nowIso,
                  note: o.paymentStatus === 'PAID_SANDBOX' ? 'Sandbox refund initiated' : 'Order cancelled',
                },
              ],
            }
          }),
        }))
        get().showToast('Order cancelled. Sandbox refund tracked.')
      },

      joinExpressPool: (collegeId, amount) => {
        const user = get().currentDemoUser
        const nowIso = new Date().toISOString()
        set((s) => {
          const existing = s.expressRequests.find((r) => r.collegeId === collegeId)
          if (!existing) {
            const target = s.expressConfig.minCollectiveOrderValue
            const newReq: ExpressRequestRecord = {
              id: makeId('exp'),
              collegeId,
              status: amount >= target ? 'ELIGIBLE' : 'COLLECTING',
              targetAmount: target,
              currentAmount: amount,
              additionalFee: s.expressConfig.additionalFee,
              etaLabel: s.expressConfig.estimatedTimeRange,
              contributions: [
                {
                  id: makeId('c'),
                  studentId: user?.id ?? 'guest',
                  studentName: user?.fullName ?? 'Demo Student',
                  amount,
                  createdAt: nowIso,
                },
              ],
              createdAt: nowIso,
            }
            return { expressRequests: [newReq, ...s.expressRequests] }
          }
          const nextAmount = existing.currentAmount + amount
          return {
            expressRequests: s.expressRequests.map((r) =>
              r.id === existing.id
                ? {
                    ...r,
                    currentAmount: nextAmount,
                    status: nextAmount >= r.targetAmount ? 'ELIGIBLE' : 'COLLECTING',
                    contributions: [
                      ...r.contributions,
                      {
                        id: makeId('c'),
                        studentId: user?.id ?? 'guest',
                        studentName: user?.fullName ?? 'Demo Student',
                        amount,
                        createdAt: nowIso,
                      },
                    ],
                  }
                : r,
            ),
          }
        })
        return { ok: true, message: `Added ₹${amount} pledge to the Express collective pool.` }
      },

      registerCollege: (input) => {
        const emailDomain = input.officialEmail.includes('@')
          ? input.officialEmail.split('@')[1].toLowerCase()
          : 'campus.edu'
        const newCollege: CollegeRecord = {
          ...input,
          id: makeId('col'),
          campusCode:
            input.campusCode?.toUpperCase() ||
            input.name
              .toUpperCase()
              .replace(/[^A-Z0-9]+/g, '-')
              .slice(0, 14),
          emailDomain,
          minParticipants: 20,
          deliveryFrequency: 'Daily',
          scheduledSlots: ['Lunch', 'Dinner'],
          approvalStatus: 'PENDING_APPROVAL',
          campusDeliveryEnabled: false,
          registeredStudents: 0,
          verifiedStudents: 0,
          dailyOrders: 0,
          studentOfferBanner: 'Awaiting administrator approval',
          createdAt: new Date().toISOString(),
        }
        set((s) => ({ colleges: [newCollege, ...s.colleges] }))
        get().pushNotification({
          title: 'College Application Submitted',
          message: `${newCollege.name} is now in Pending Approval status. An admin can review it in the Admin Dashboard.`,
          type: 'SYSTEM',
        })
        return newCollege
      },

      updateCollegeApproval: (collegeId, status, enableDelivery) => {
        set((s) => ({
          colleges: s.colleges.map((c) =>
            c.id === collegeId
              ? {
                  ...c,
                  approvalStatus: status,
                  campusDeliveryEnabled: status === 'APPROVED' ? (enableDelivery ?? true) : false,
                  studentOfferBanner:
                    status === 'APPROVED'
                      ? '10% off + campus batch delivery active'
                      : status === 'UNDER_REVIEW'
                        ? 'Campus onboarding under review'
                        : status === 'REJECTED'
                          ? 'Application rejected'
                          : 'Awaiting administrator approval',
                }
              : c,
          ),
        }))
        get().showToast(`College status updated to ${status.replace(/_/g, ' ')}`)
      },

      updateCollegeConfig: (collegeId, patch) => {
        set((s) => ({
          colleges: s.colleges.map((c) => (c.id === collegeId ? { ...c, ...patch } : c)),
        }))
        get().showToast('College delivery configuration saved.')
      },

      decideStudentVerification: (requestId, status) => {
        const currentUser = get().currentDemoUser
        const req = get().verificationRequests.find((r) => r.id === requestId)
        if (!req) return
        if (currentUser?.role === 'STUDENT' || currentUser?.role === 'RESTAURANT_PARTNER') {
          get().showToast('Unauthorized: Only an authorized College Admin can verify students.')
          return
        }
        if (currentUser?.role === 'COLLEGE_ADMIN' && currentUser.collegeId !== req.collegeId) {
          get().showToast('Access denied: You can only manage students of your assigned college.')
          return
        }
        const wasApproved = req.status === 'APPROVED'
        const willBeApproved = status === 'APPROVED'
        const delta = !wasApproved && willBeApproved ? 1 : wasApproved && !willBeApproved ? -1 : 0
        set((s) => ({
          verificationRequests: s.verificationRequests.map((r) =>
            r.id === requestId ? { ...r, status } : r,
          ),
          users: s.users.map((u) =>
            u.id === req.userId ? { ...u, collegeVerified: willBeApproved } : u,
          ),
          currentDemoUser:
            s.currentDemoUser?.id === req.userId
              ? { ...s.currentDemoUser, collegeVerified: willBeApproved }
              : s.currentDemoUser,
          colleges:
            delta !== 0
              ? s.colleges.map((c) =>
                  c.id === req.collegeId
                    ? { ...c, verifiedStudents: Math.max(0, c.verifiedStudents + delta) }
                    : c,
                )
              : s.colleges,
        }))
        get().showToast(`Student verification ${status.toLowerCase()}.`)
      },

      updateSlotConfig: (slotId, patch) => {
        set((s) => ({
          deliverySlots: s.deliverySlots.map((sl) => (sl.id === slotId ? { ...sl, ...patch } : sl)),
        }))
        get().showToast('Delivery slot configuration saved.')
      },

      updateExpressConfig: (patch) => {
        set((s) => ({ expressConfig: { ...s.expressConfig, ...patch } }))
        get().showToast('Express delivery rules updated.')
      },

      addRestaurant: (rest) => {
        const created: RestaurantRecord = { ...rest, id: makeId('rest') }
        set((s) => ({ restaurants: [created, ...s.restaurants] }))
        get().showToast(`Added restaurant ${created.name}`)
        return created
      },

      updateRestaurant: (id, patch) => {
        set((s) => ({
          restaurants: s.restaurants.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        }))
        get().showToast('Restaurant updated.')
      },

      deleteRestaurant: (id) => {
        set((s) => ({
          restaurants: s.restaurants.filter((r) => r.id !== id),
          menuItems: s.menuItems.filter((m) => m.restaurantId !== id),
        }))
        get().showToast('Restaurant removed.')
      },

      addMenuItem: (item) => {
        const created: MenuItemRecord = { ...item, id: makeId('mi') }
        set((s) => ({ menuItems: [created, ...s.menuItems] }))
        get().showToast(`Added ${created.name}`)
        return created
      },

      updateMenuItem: (id, patch) => {
        set((s) => ({
          menuItems: s.menuItems.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        }))
        get().showToast('Menu item updated.')
      },

      deleteMenuItem: (id) => {
        set((s) => ({ menuItems: s.menuItems.filter((m) => m.id !== id) }))
        get().showToast('Menu item deleted.')
      },

      markAllNotificationsRead: () => {
        set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) }))
      },

      markNotificationRead: (id) => {
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        }))
      },

      pushNotification: (n) => {
        const entry: AppNotification = {
          ...n,
          id: makeId('ntf'),
          read: false,
          createdAt: new Date().toISOString(),
        }
        set((s) => ({ notifications: [entry, ...s.notifications].slice(0, 30) }))
      },

      resetDemoData: () => {
        set({
          selectedCollegeId: INITIAL_COLLEGES[0].id,
          colleges: INITIAL_COLLEGES,
          deliverySlots: INITIAL_DELIVERY_SLOTS,
          expressConfig: INITIAL_EXPRESS_CONFIG,
          restaurants: INITIAL_RESTAURANTS,
          menuItems: INITIAL_MENU_ITEMS,
          coupons: INITIAL_COUPONS,
          batches: createInitialBatches(),
          expressRequests: INITIAL_EXPRESS_REQUESTS,
          orders: createInitialOrders(),
          users: INITIAL_DEMO_USERS,
          verificationRequests: INITIAL_VERIFICATION_REQUESTS,
          notifications: INITIAL_NOTIFICATIONS,
          cart: [],
          appliedCouponCode: '',
        })
        get().showToast('Demo data reset to IIIT Tiruchirappalli (14/20 Dinner batch).')
      },
    }),
    {
      name: 'wolfy-campus-store-v2',
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<WolfyStoreState> | undefined) ?? {}
        const mergedUsers = [...(persisted.users ?? currentState.users)]
        for (const seedUser of INITIAL_DEMO_USERS) {
          if (!mergedUsers.some((u) => u.id === seedUser.id || u.email.toLowerCase() === seedUser.email.toLowerCase())) {
            mergedUsers.push(seedUser)
          }
        }
        const mergedRequests = [...(persisted.verificationRequests ?? currentState.verificationRequests)]
        for (const seedReq of INITIAL_VERIFICATION_REQUESTS) {
          if (!mergedRequests.some((r) => r.id === seedReq.id)) {
            mergedRequests.push(seedReq)
          }
        }
        return {
          ...currentState,
          ...persisted,
          users: mergedUsers,
          verificationRequests: mergedRequests,
        }
      },
      partialize: (state) => ({
        selectedCollegeId: state.selectedCollegeId,
        colleges: state.colleges,
        deliverySlots: state.deliverySlots,
        expressConfig: state.expressConfig,
        restaurants: state.restaurants,
        menuItems: state.menuItems,
        coupons: state.coupons,
        batches: state.batches,
        expressRequests: state.expressRequests,
        orders: state.orders,
        users: state.users,
        currentDemoUser: state.currentDemoUser,
        verificationRequests: state.verificationRequests,
        notifications: state.notifications,
        cart: state.cart,
        appliedCouponCode: state.appliedCouponCode,
        demoBannerDismissed: state.demoBannerDismissed,
      }),
    },
  ),
)
