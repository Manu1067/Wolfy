import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react'
import {
  ApiRequestError,
  applySwiggyCoupon,
  checkSwiggyPaymentStatus,
  confirmSwiggyOrder,
  createSwiggyAddress,
  fetchSwiggyAddresses,
  fetchSwiggyCoupons,
  fetchSwiggyDeliveryStatus,
  fetchSwiggyOrderDetails,
  fetchSwiggyOrders,
  fetchSwiggyRestaurantMenu,
  flushSwiggyCart,
  getSwiggyCart,
  placeSwiggyOrder,
  revalidateSwiggyCart,
  searchSwiggyMenu,
  searchSwiggyRestaurants,
  trackSwiggyOrder,
  updateSwiggyCart,
} from '../api/authApi'
import type {
  CartRevalidationResponse,
  CreateAddressPayload,
  SwiggyAddonGroup,
  SwiggyAddressItem,
  SwiggyCartItemPayload,
  SwiggyConnectionStatusView,
  SwiggyMenuItem,
  SwiggyMenuVariantGroup,
  SwiggyRestaurantItem,
  SwiggySortOption,
} from '../types/auth'

type WorkspaceTab = 'discover' | 'menu' | 'cart' | 'orders'

interface FoodOrderingWorkspaceProps {
  accessToken: string
  connection: SwiggyConnectionStatusView
  studentName: string
  studentPhone?: string | null
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—'
  return `₹${amount.toFixed(amount % 1 === 0 ? 0 : 2)}`
}

function extractCartInner(rawCart: Record<string, unknown> | null): Record<string, unknown> {
  if (!rawCart) return {}
  const nested = asRecord(rawCart.data)
  return Object.keys(nested).length > 0 ? nested : rawCart
}

function isItemInStock(value: unknown): boolean {
  if (value === undefined || value === null) return true
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  return true
}

function parseMenuCategories(menuPayload: Record<string, unknown>): Array<{ name: string; items: SwiggyMenuItem[] }> {
  const root = Object.keys(asRecord(menuPayload.data)).length > 0 ? asRecord(menuPayload.data) : menuPayload
  const rawCategories = asArray(root.categories)
  if (rawCategories.length > 0) {
    return rawCategories
      .map((entry) => {
        const cat = asRecord(entry)
        const name = asString(cat.name) ?? asString(cat.title) ?? 'Menu'
        const items = asArray(cat.items).map((item) => asRecord(item) as unknown as SwiggyMenuItem)
        return { name, items }
      })
      .filter((cat) => cat.items.length > 0)
  }

  const directItems = asArray(root.items ?? root.menuItems ?? root.dishes)
  if (directItems.length > 0) {
    return [
      {
        name: 'Menu Items',
        items: directItems.map((item) => asRecord(item) as unknown as SwiggyMenuItem),
      },
    ]
  }
  return []
}

function parseVariantGroups(item: SwiggyMenuItem): SwiggyMenuVariantGroup[] {
  const source = item.variantsV2 && item.variantsV2.length > 0 ? item.variantsV2 : item.variations ?? []
  return source.filter((g) => g && Array.isArray(g.variations) && g.variations.length > 0)
}

export function FoodOrderingWorkspace({
  accessToken,
  connection,
  studentName,
  studentPhone,
}: FoodOrderingWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('discover')
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  // Addresses
  const [addresses, setAddresses] = useState<SwiggyAddressItem[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [showAddAddress, setShowAddAddress] = useState(false)
  const [newAddress, setNewAddress] = useState<CreateAddressPayload>({
    fullAddress: '',
    addressLine: '',
    addressLine2: '',
    locality: '',
    city: '',
    postalCode: '',
    addressCategory: 'OTHER',
    addressTag: 'Campus Hostel',
    userName: studentName || '',
    userPhone: (studentPhone ?? '').replace(/\D/g, '').slice(-10),
    receiverName: '',
    receiverPhone: '',
  })

  // Discovery
  const [searchQuery, setSearchQuery] = useState('biryani')
  const [restaurants, setRestaurants] = useState<SwiggyRestaurantItem[]>([])
  const [availableFilters, setAvailableFilters] = useState<string[]>([])
  const [selectedFilters, setSelectedFilters] = useState<string[]>([])
  const [availableSorts, setAvailableSorts] = useState<SwiggySortOption[]>([])
  const [selectedSortKey, setSelectedSortKey] = useState('')
  const [nextOffset, setNextOffset] = useState<number | null>(null)
  const [hasSearchedRestaurants, setHasSearchedRestaurants] = useState(false)

  // Menu & Customizer
  const [activeRestaurant, setActiveRestaurant] = useState<SwiggyRestaurantItem | null>(null)
  const [menuData, setMenuData] = useState<Record<string, unknown> | null>(null)
  const [menuPage, setMenuPage] = useState(1)
  const [dishQuery, setDishQuery] = useState('')
  const [dishVegFilter, setDishVegFilter] = useState<'all' | 'veg' | 'nonveg'>('all')
  const [dishSearchResults, setDishSearchResults] = useState<SwiggyMenuItem[] | null>(null)
  const [customizingItem, setCustomizingItem] = useState<SwiggyMenuItem | null>(null)
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({})
  const [selectedAddons, setSelectedAddons] = useState<Record<string, string[]>>({})
  const [customQty, setCustomQty] = useState(1)

  // Cart & Coupons & Revalidation
  const [rawCart, setRawCart] = useState<Record<string, unknown> | null>(null)
  const [cutleryOptIn, setCutleryOptIn] = useState(false)
  const [couponsList, setCouponsList] = useState<Array<Record<string, unknown>>>([])
  const [couponInput, setCouponInput] = useState('')
  const [revalidation, setRevalidation] = useState<CartRevalidationResponse | null>(null)

  // Checkout & UPI flow
  const [paymentMethod, setPaymentMethod] = useState('Cash')
  const [intentApp, setIntentApp] = useState('')
  const [generateUpiQr, setGenerateUpiQr] = useState(true)
  const [noteToRestaurant, setNoteToRestaurant] = useState('')
  const [confirmModalOpen, setConfirmModalOpen] = useState(false)
  const [pendingPayment, setPendingPayment] = useState<Record<string, unknown> | null>(null)
  const [orderResult, setOrderResult] = useState<Record<string, unknown> | null>(null)

  // Orders & Tracking
  const [ordersList, setOrdersList] = useState<Array<Record<string, unknown>>>([])
  const [ordersActiveOnly, setOrdersActiveOnly] = useState(false)
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [orderDetailsData, setOrderDetailsData] = useState<Record<string, unknown> | null>(null)
  const [orderTrackData, setOrderTrackData] = useState<Record<string, unknown> | null>(null)
  const [deliveryStatusData, setDeliveryStatusData] = useState<Record<string, unknown> | null>(null)

  const loadedAddressesOnceRef = useRef(false)
  const paymentPollTimerRef = useRef<number | null>(null)

  const stopPaymentPolling = useCallback(() => {
    if (paymentPollTimerRef.current !== null) {
      window.clearInterval(paymentPollTimerRef.current)
      paymentPollTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => stopPaymentPolling()
  }, [stopPaymentPolling])

  const loadAddresses = useCallback(async () => {
    setErrorMsg(null)
    setBusy(true)
    try {
      const res = await fetchSwiggyAddresses(accessToken)
      const root = Object.keys(asRecord(res.data)).length > 0 ? asRecord(res.data) : res
      const list = asArray(root.addresses).map((a) => asRecord(a) as unknown as SwiggyAddressItem)
      setAddresses(list)
      if (list.length > 0) {
        setSelectedAddressId((prev) => (prev && list.some((a) => a.id === prev) ? prev : list[0].id))
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to fetch saved Swiggy addresses.')
    } finally {
      setBusy(false)
    }
  }, [accessToken])

  useEffect(() => {
    if (connection.status === 'CONNECTED' && !loadedAddressesOnceRef.current) {
      loadedAddressesOnceRef.current = true
      void loadAddresses()
    }
    if (connection.status !== 'CONNECTED') {
      loadedAddressesOnceRef.current = false
    }
  }, [connection.status, loadAddresses])

  const cartInner = useMemo(() => extractCartInner(rawCart), [rawCart])
  const cartItems = useMemo(() => asArray(cartInner.items).map((i) => asRecord(i)), [cartInner])
  const cartRestaurant = useMemo(() => asRecord(cartInner.restaurant), [cartInner])
  const cartRestaurantId = asString(cartRestaurant.id) ?? activeRestaurant?.id ?? ''
  const cartRestaurantName = asString(cartRestaurant.name) ?? activeRestaurant?.name ?? ''
  const cartPricing = useMemo(() => asRecord(cartInner.pricing), [cartInner])
  const cartOffers = useMemo(() => asRecord(cartInner.offers), [cartInner])
  const cartItemCount =
    asNumber(cartInner.item_count) ??
    cartItems.reduce((sum, item) => sum + (asNumber(item.quantity) ?? 1), 0)

  const handleRefreshCart = useCallback(
    async (addressIdOverride?: string, restaurantNameOverride?: string) => {
      const targetAddr = addressIdOverride ?? selectedAddressId
      if (!targetAddr) return
      setErrorMsg(null)
      setBusy(true)
      try {
        const cartRes = await getSwiggyCart(accessToken, targetAddr, restaurantNameOverride ?? (cartRestaurantName || undefined))
        setRawCart(cartRes)
        setRevalidation(null)
      } catch (err) {
        setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load current Swiggy cart.')
      } finally {
        setBusy(false)
      }
    },
    [accessToken, cartRestaurantName, selectedAddressId],
  )

  const handleCreateAddress = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setStatusMsg(null)
    setBusy(true)
    try {
      await createSwiggyAddress(accessToken, newAddress)
      setShowAddAddress(false)
      setStatusMsg('Delivery address saved to your Swiggy account.')
      await loadAddresses()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to create delivery address.')
    } finally {
      setBusy(false)
    }
  }

  const runRestaurantSearch = async (offset = 0, append = false, filtersOverride?: string[], sortOverride?: string) => {
    if (!selectedAddressId) {
      setErrorMsg('Select or add a delivery address before searching live restaurants.')
      return
    }
    setErrorMsg(null)
    setStatusMsg(null)
    setBusy(true)
    try {
      const filtersToSend = filtersOverride ?? selectedFilters
      const sortToSend = sortOverride !== undefined ? sortOverride : selectedSortKey
      const data = await searchSwiggyRestaurants(accessToken, {
        query: searchQuery.trim() || 'biryani',
        addressId: selectedAddressId,
        offset,
        filters: filtersToSend.length > 0 ? filtersToSend : undefined,
        sortKey: sortToSend || undefined,
      })
      const root = Object.keys(asRecord(data.data)).length > 0 ? asRecord(data.data) : data
      const list = asArray(root.restaurants).map((r) => asRecord(r) as unknown as SwiggyRestaurantItem)
      setRestaurants((prev) => (append ? [...prev, ...list] : list))
      setAvailableFilters(asArray(root.availableFilters).filter((f): f is string => typeof f === 'string'))
      setAvailableSorts(asArray(root.sorts).map((s) => asRecord(s) as unknown as SwiggySortOption))
      setNextOffset(asNumber(root.nextOffset) ?? null)
      setHasSearchedRestaurants(true)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to search live restaurants from Swiggy.')
    } finally {
      setBusy(false)
    }
  }

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    void runRestaurantSearch(0, false)
  }

  const handleOpenRestaurant = async (restaurant: SwiggyRestaurantItem, page = 1) => {
    if (!restaurant.id || !selectedAddressId) return
    setErrorMsg(null)
    setStatusMsg(null)
    setBusy(true)
    try {
      const data = await fetchSwiggyRestaurantMenu(accessToken, restaurant.id, selectedAddressId, page, 25)
      setActiveRestaurant(restaurant)
      setMenuData(data)
      setMenuPage(page)
      setDishSearchResults(null)
      setActiveTab('menu')
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to retrieve restaurant menu from Swiggy.')
    } finally {
      setBusy(false)
    }
  }

  const handleSearchDishes = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedAddressId || !dishQuery.trim()) return
    setErrorMsg(null)
    setBusy(true)
    try {
      const data = await searchSwiggyMenu(accessToken, {
        query: dishQuery.trim(),
        addressId: selectedAddressId,
        restaurantIdOfAddedItem: activeRestaurant?.id,
        vegFilter: dishVegFilter === 'veg' ? 1 : dishVegFilter === 'nonveg' ? 0 : undefined,
      })
      const root = Object.keys(asRecord(data.data)).length > 0 ? asRecord(data.data) : data
      const rawItems = asArray(root.items ?? root.dishes ?? root.menuItems)
      setDishSearchResults(rawItems.map((i) => asRecord(i) as unknown as SwiggyMenuItem))
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to search dishes in Swiggy menu.')
    } finally {
      setBusy(false)
    }
  }

  const serializeCurrentCartItems = (): SwiggyCartItemPayload[] => {
    return cartItems.map((item) => {
      const payload: SwiggyCartItemPayload = {
        menu_item_id: asString(item.menu_item_id) ?? asString(item.id) ?? '',
        quantity: asNumber(item.quantity) ?? 1,
      }
      const variants = asArray(item.variants)
        .map((v) => asRecord(v))
        .filter((v) => asString(v.group_id) && asString(v.variation_id))
        .map((v) => ({ group_id: asString(v.group_id)!, variation_id: asString(v.variation_id)! }))
      const addons = asArray(item.addons)
        .map((a) => asRecord(a))
        .filter((a) => asString(a.group_id) && asString(a.choice_id))
        .map((a) => ({ group_id: asString(a.group_id)!, choice_id: asString(a.choice_id)! }))
      if (variants.length > 0) payload.variants = variants
      if (addons.length > 0) payload.addons = addons
      return payload
    })
  }

  const pushUpdatedCart = async (
    restaurantId: string,
    restaurantName: string,
    items: SwiggyCartItemPayload[],
    nextCutlery = cutleryOptIn,
  ) => {
    if (!selectedAddressId) return
    setErrorMsg(null)
    setStatusMsg(null)
    setBusy(true)
    try {
      if (items.length === 0) {
        await flushSwiggyCart(accessToken)
        setRawCart(null)
        setRevalidation(null)
        setStatusMsg('Cart cleared.')
      } else {
        const updated = await updateSwiggyCart(accessToken, {
          restaurantId,
          restaurantName,
          addressId: selectedAddressId,
          cartItems: items,
          cutleryOptIn: nextCutlery,
        })
        setRawCart(updated)
        setRevalidation(null)
        setStatusMsg('Cart synchronized with Swiggy.')
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to update Swiggy cart.')
    } finally {
      setBusy(false)
    }
  }

  const openItemCustomizer = (item: SwiggyMenuItem) => {
    const groups = parseVariantGroups(item)
    const defaults: Record<string, string> = {}
    for (const g of groups) {
      const firstAvailable = g.variations.find((v) => isItemInStock(v.inStock)) ?? g.variations[0]
      if (firstAvailable) defaults[g.groupId] = firstAvailable.id
    }
    setSelectedVariants(defaults)
    setSelectedAddons({})
    setCustomQty(1)
    setCustomizingItem(item)
  }

  const handleAddSimpleOrCustomItem = async (
    item: SwiggyMenuItem,
    variants: Array<{ group_id: string; variation_id: string }> = [],
    addons: Array<{ group_id: string; choice_id: string }> = [],
    qtyDelta = 1,
  ) => {
    if (!activeRestaurant?.id) return
    const existing =
      cartRestaurantId && cartRestaurantId !== activeRestaurant.id ? [] : serializeCurrentCartItems()
    const matchIndex = existing.findIndex(
      (entry) =>
        entry.menu_item_id === item.id &&
        JSON.stringify(entry.variants ?? []) === JSON.stringify(variants) &&
        JSON.stringify(entry.addons ?? []) === JSON.stringify(addons),
    )

    if (matchIndex >= 0) {
      existing[matchIndex] = { ...existing[matchIndex], quantity: existing[matchIndex].quantity + qtyDelta }
    } else {
      const entry: SwiggyCartItemPayload = { menu_item_id: item.id, quantity: qtyDelta }
      if (variants.length > 0) entry.variants = variants
      if (addons.length > 0) entry.addons = addons
      existing.push(entry)
    }

    await pushUpdatedCart(activeRestaurant.id, activeRestaurant.name, existing)
    setCustomizingItem(null)
  }

  const handleConfirmCustomItem = () => {
    if (!customizingItem) return
    const variantPayload = Object.entries(selectedVariants)
      .filter(([, variationId]) => Boolean(variationId))
      .map(([group_id, variation_id]) => ({ group_id, variation_id }))

    const addonGroups: SwiggyAddonGroup[] = customizingItem.addons ?? []
    for (const group of addonGroups) {
      const chosen = selectedAddons[group.groupId] ?? []
      if (group.minAddons && chosen.length < group.minAddons) {
        setErrorMsg(`Please select at least ${group.minAddons} option(s) for "${group.groupName}".`)
        return
      }
      if (group.maxAddons && chosen.length > group.maxAddons) {
        setErrorMsg(`You can select up to ${group.maxAddons} option(s) for "${group.groupName}".`)
        return
      }
    }

    const addonPayload = Object.entries(selectedAddons).flatMap(([group_id, choiceIds]) =>
      choiceIds.map((choice_id) => ({ group_id, choice_id })),
    )
    void handleAddSimpleOrCustomItem(customizingItem, variantPayload, addonPayload, customQty)
  }

  const handleCartQuantityChange = (index: number, delta: number) => {
    if (!cartRestaurantId) return
    const current = serializeCurrentCartItems()
    if (!current[index]) return
    const nextQty = current[index].quantity + delta
    if (nextQty <= 0) {
      current.splice(index, 1)
    } else {
      current[index] = { ...current[index], quantity: nextQty }
    }
    void pushUpdatedCart(cartRestaurantId, cartRestaurantName, current)
  }

  const handleLoadCoupons = async () => {
    if (!cartRestaurantId || !selectedAddressId) return
    setErrorMsg(null)
    setBusy(true)
    try {
      const res = await fetchSwiggyCoupons(accessToken, cartRestaurantId, selectedAddressId)
      const root = Object.keys(asRecord(res.data)).length > 0 ? asRecord(res.data) : res
      setCouponsList(asArray(root.coupons ?? root.offers).map((c) => asRecord(c)))
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to fetch coupons for this restaurant.')
    } finally {
      setBusy(false)
    }
  }

  const handleApplyCoupon = async (code: string) => {
    if (!selectedAddressId || !code.trim()) return
    setErrorMsg(null)
    setStatusMsg(null)
    setBusy(true)
    try {
      const res = await applySwiggyCoupon(accessToken, code.trim(), selectedAddressId)
      const inner = extractCartInner(res)
      const offers = asRecord(inner.offers)
      const discount = asNumber(offers.coupon_discount) ?? 0
      setRawCart(res)
      setRevalidation(null)
      if (discount > 0) {
        setStatusMsg(`Coupon ${code.trim()} applied (₹${discount} off).`)
      } else {
        setErrorMsg(`Coupon ${code.trim()} did not apply a discount to the current cart.`)
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to apply coupon.')
    } finally {
      setBusy(false)
    }
  }

  const handleRevalidateCart = async (): Promise<CartRevalidationResponse | null> => {
    if (!selectedAddressId) {
      setErrorMsg('Select a delivery address before validating checkout totals.')
      return null
    }
    setErrorMsg(null)
    setStatusMsg(null)
    setBusy(true)
    try {
      const expectedToPay = asNumber(cartPricing.to_pay)
      const res = await revalidateSwiggyCart(accessToken, {
        addressId: selectedAddressId,
        restaurantName: cartRestaurantName || undefined,
        expectedToPay: expectedToPay ?? undefined,
        expectedItemCount: cartItemCount || undefined,
      })
      setRevalidation(res)
      setRawCart(res.cart)
      const methods = extractPaymentMethods(res.paymentOptions)
      if (methods.length > 0 && !methods.some((m) => m.name === paymentMethod)) {
        setPaymentMethod(methods[0].name)
      }
      if (!res.validForCheckout) {
        setErrorMsg('Cart failed server revalidation. Resolve unavailable items or modifier issues below before ordering.')
      } else {
        setStatusMsg('Cart and Swiggy server pricing revalidated for checkout.')
      }
      return res
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to revalidate cart before checkout.')
      return null
    } finally {
      setBusy(false)
    }
  }

  const handlePlaceOrderConfirmed = async () => {
    setConfirmModalOpen(false)
    if (!selectedAddressId) return

    const latest = await handleRevalidateCart()
    if (!latest || !latest.validForCheckout || latest.priceChanged) {
      if (latest?.priceChanged) {
        setErrorMsg('Swiggy updated the cart total during checkout validation. Review the updated total before confirming.')
      }
      return
    }

    setErrorMsg(null)
    setStatusMsg(null)
    setOrderResult(null)
    setPendingPayment(null)
    setBusy(true)
    try {
      const response = await placeSwiggyOrder(accessToken, {
        addressId: selectedAddressId,
        paymentMethod,
        intentApp: paymentMethod.toUpperCase() === 'UPI' && intentApp.trim() ? intentApp.trim() : undefined,
        generateUPIQR: paymentMethod.toUpperCase() === 'UPI' ? generateUpiQr : undefined,
        noteToRestaurant: noteToRestaurant.trim() || undefined,
        userConfirmed: true,
      })
      const status = asString(response.status) ?? ''
      const normalized = asString(response.normalizedStatus) ?? ''
      if (status.toUpperCase() === 'PENDING_PAYMENT' || normalized.toLowerCase() === 'pending') {
        setPendingPayment(response)
        setStatusMsg('Order created with PENDING PAYMENT. Complete UPI payment, then verify status to confirm.')
      } else {
        setOrderResult(response)
        setRawCart(null)
        setRevalidation(null)
        setStatusMsg('Order confirmed by Swiggy.')
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to place Swiggy order.')
    } finally {
      setBusy(false)
    }
  }

  const handleCheckPaymentOnce = useCallback(async () => {
    if (!pendingPayment) return
    const paasId = asString(pendingPayment.paasId)
    if (!paasId) return
    setErrorMsg(null)
    setBusy(true)
    try {
      const statusRes = await checkSwiggyPaymentStatus(accessToken, {
        paasId,
        orderId: asString(pendingPayment.orderId),
        addressId: selectedAddressId || undefined,
        cartId: asString(pendingPayment.cartId),
        lat: asNumber(pendingPayment.lat),
        lng: asNumber(pendingPayment.lng),
      })

      if (statusRes.isTerminalSuccess === true && statusRes.confirmed !== true) {
        stopPaymentPolling()
        const orderId = asString(pendingPayment.orderId)
        if (orderId && selectedAddressId) {
          const confirmRes = await confirmSwiggyOrder(accessToken, {
            orderId,
            addressId: selectedAddressId,
            cartId: asString(pendingPayment.cartId),
            lat: asNumber(pendingPayment.lat),
            lng: asNumber(pendingPayment.lng),
          })
          setOrderResult(confirmRes)
          setPendingPayment(null)
          setRawCart(null)
          setRevalidation(null)
          setStatusMsg('UPI payment verified and order confirmed with Swiggy.')
        }
      } else if (statusRes.confirmed === true) {
        stopPaymentPolling()
        setOrderResult(statusRes)
        setPendingPayment(null)
        setStatusMsg('Order confirmed with Swiggy.')
      } else if (asString(statusRes.normalizedStatus)?.toLowerCase() === 'failed') {
        stopPaymentPolling()
        setErrorMsg('UPI payment reported failed by Swiggy. Please retry payment or place a new order.')
      } else {
        setStatusMsg('Payment is still pending confirmation from your UPI app.')
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to check Swiggy payment status.')
    } finally {
      setBusy(false)
    }
  }, [accessToken, pendingPayment, selectedAddressId, stopPaymentPolling])

  const startAutoPaymentPoll = () => {
    if (!pendingPayment) return
    stopPaymentPolling()
    const interval = Math.max(2500, asNumber(pendingPayment.pollingIntervalInMs) ?? 3000)
    const maxTime = Math.min(180000, asNumber(pendingPayment.maxTimeToPollForInMs) ?? 120000)
    const startedAt = Date.now()

    paymentPollTimerRef.current = window.setInterval(() => {
      if (Date.now() - startedAt > maxTime) {
        stopPaymentPolling()
        setErrorMsg('Payment verification timed out. Check order status manually in the Orders tab.')
        return
      }
      void handleCheckPaymentOnce()
    }, interval)
  }

  const handleLoadOrders = async (activeOnlyFlag = ordersActiveOnly) => {
    setErrorMsg(null)
    setBusy(true)
    try {
      const res = await fetchSwiggyOrders(accessToken, selectedAddressId || undefined, activeOnlyFlag)
      const root = Object.keys(asRecord(res.data)).length > 0 ? asRecord(res.data) : res
      setOrdersList(asArray(root.orders).map((o) => asRecord(o)))
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to retrieve Swiggy orders.')
    } finally {
      setBusy(false)
    }
  }

  const handleInspectOrder = async (orderId: string) => {
    setErrorMsg(null)
    setBusy(true)
    setSelectedOrderId(orderId)
    try {
      const [details, track, delivery] = await Promise.all([
        fetchSwiggyOrderDetails(accessToken, orderId),
        trackSwiggyOrder(accessToken, orderId).catch(() => ({})),
        fetchSwiggyDeliveryStatus(accessToken, orderId).catch(() => ({})),
      ])
      setOrderDetailsData(details)
      setOrderTrackData(track)
      setDeliveryStatusData(delivery)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to fetch order details from Swiggy.')
    } finally {
      setBusy(false)
    }
  }

  const menuCategories = useMemo(() => (menuData ? parseMenuCategories(menuData) : []), [menuData])
  const paymentMethods = useMemo(
    () => extractPaymentMethods(revalidation?.paymentOptions ?? null),
    [revalidation?.paymentOptions],
  )

  return (
    <div className="swiggy-ordering-shell">
      <div className="ordering-top-bar">
        <div className="ordering-brand-note">
          <UtensilsCrossed size={18} />
          <div>
            <strong>Wolfy Individual Ordering (via Swiggy MCP · {connection.mode})</strong>
            <span>
              Live discovery, menus, carts &amp; individual checkout. Wolfy&apos;s recurring campus slot schedule
              remains separate and has no minimum student count or order threshold.
            </span>
          </div>
        </div>

        <div className="ordering-tabs" role="tablist" aria-label="Food ordering sections">
          <button
            type="button"
            className={activeTab === 'discover' ? 'ordering-tab active' : 'ordering-tab'}
            onClick={() => setActiveTab('discover')}
          >
            <Search size={15} /> Discover
          </button>
          <button
            type="button"
            className={activeTab === 'menu' ? 'ordering-tab active' : 'ordering-tab'}
            disabled={!activeRestaurant}
            onClick={() => setActiveTab('menu')}
          >
            <UtensilsCrossed size={15} /> Menu
          </button>
          <button
            type="button"
            className={activeTab === 'cart' ? 'ordering-tab active' : 'ordering-tab'}
            onClick={() => {
              setActiveTab('cart')
              if (selectedAddressId && !rawCart) {
                void handleRefreshCart()
              }
            }}
          >
            <ShoppingBag size={15} /> Cart {cartItemCount > 0 ? `(${cartItemCount})` : ''}
          </button>
          <button
            type="button"
            className={activeTab === 'orders' ? 'ordering-tab active' : 'ordering-tab'}
            onClick={() => {
              setActiveTab('orders')
              if (ordersList.length === 0) {
                void handleLoadOrders(ordersActiveOnly)
              }
            }}
          >
            <Clock size={15} /> Orders
          </button>
        </div>
      </div>

      {/* Delivery Address Selector + Add Address */}
      <div className="ordering-address-bar">
        <div className="ordering-address-select">
          <MapPin size={17} />
          {addresses.length > 0 ? (
            <select
              aria-label="Delivery address"
              value={selectedAddressId}
              onChange={(e) => {
                setSelectedAddressId(e.target.value)
                setRevalidation(null)
              }}
            >
              {addresses.map((addr) => (
                <option key={addr.id} value={addr.id}>
                  {addr.addressTag || addr.addressCategory ? `[${addr.addressTag ?? addr.addressCategory}] ` : ''}
                  {addr.addressLine}
                  {addr.city ? `, ${addr.city}` : ''}
                </option>
              ))}
            </select>
          ) : (
            <span className="dashboard-meta">No saved delivery addresses yet. Load or add an address to browse food.</span>
          )}
        </div>

        <div className="registration-success-actions">
          <button
            type="button"
            className="secondary-dark-action small"
            disabled={busy}
            onClick={() => void loadAddresses()}
          >
            <RefreshCw size={14} /> Refresh Addresses
          </button>
          <button
            type="button"
            className="secondary-dark-action small"
            onClick={() => setShowAddAddress((prev) => !prev)}
          >
            <PlusCircle size={14} /> {showAddAddress ? 'Cancel' : 'Add Address'}
          </button>
        </div>
      </div>

      {showAddAddress && (
        <form className="ordering-address-form" onSubmit={handleCreateAddress}>
          <h4>Add Swiggy Delivery Address</h4>
          <div className="ordering-form-grid">
            <label className="auth-field">
              <span>Full Address</span>
              <input
                required
                value={newAddress.fullAddress}
                onChange={(e) => setNewAddress((prev) => ({ ...prev, fullAddress: e.target.value }))}
                placeholder="Hostel Block B, IIIT Campus, City 620012"
              />
            </label>
            <label className="auth-field">
              <span>Building / Hostel Line</span>
              <input
                required
                value={newAddress.addressLine}
                onChange={(e) => setNewAddress((prev) => ({ ...prev, addressLine: e.target.value }))}
                placeholder="Hostel Block B, Room 204"
              />
            </label>
            <label className="auth-field">
              <span>Street / Landmark</span>
              <input
                required
                value={newAddress.addressLine2}
                onChange={(e) => setNewAddress((prev) => ({ ...prev, addressLine2: e.target.value }))}
                placeholder="Campus Main Gate"
              />
            </label>
            <label className="auth-field">
              <span>City</span>
              <input
                required
                value={newAddress.city}
                onChange={(e) => setNewAddress((prev) => ({ ...prev, city: e.target.value }))}
                placeholder="Tiruchirappalli"
              />
            </label>
            <label className="auth-field">
              <span>Postal Code</span>
              <input
                required
                value={newAddress.postalCode}
                onChange={(e) => setNewAddress((prev) => ({ ...prev, postalCode: e.target.value }))}
                placeholder="620012"
              />
            </label>
            <label className="auth-field">
              <span>Category</span>
              <select
                value={newAddress.addressCategory}
                onChange={(e) =>
                  setNewAddress((prev) => ({
                    ...prev,
                    addressCategory: e.target.value as CreateAddressPayload['addressCategory'],
                  }))
                }
              >
                <option value="OTHER">Other (Hostel / Campus)</option>
                <option value="HOME">Home</option>
                <option value="WORK">Work</option>
                <option value="OFFICE">Office</option>
                <option value="FRIENDS_AND_FAMILY">Friends &amp; Family</option>
              </select>
            </label>
            <label className="auth-field">
              <span>Address Tag</span>
              <input
                value={newAddress.addressTag ?? ''}
                onChange={(e) => setNewAddress((prev) => ({ ...prev, addressTag: e.target.value }))}
                placeholder="Campus Gate"
              />
            </label>
            <label className="auth-field">
              <span>Recipient Name</span>
              <input
                required
                value={newAddress.userName}
                onChange={(e) => setNewAddress((prev) => ({ ...prev, userName: e.target.value }))}
              />
            </label>
            <label className="auth-field">
              <span>10-digit Mobile</span>
              <input
                required
                pattern="[0-9]{10}"
                value={newAddress.userPhone}
                onChange={(e) => setNewAddress((prev) => ({ ...prev, userPhone: e.target.value }))}
                placeholder="9876543210"
              />
            </label>
          </div>
          <div className="registration-success-actions">
            <button type="submit" className="primary-action" disabled={busy}>
              {busy ? <Loader2 size={15} className="spin" /> : <MapPin size={15} />} Save Delivery Address
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="auth-alert success" role="status">
          <CheckCircle2 size={18} />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* TAB 1: RESTAURANT DISCOVERY */}
      {activeTab === 'discover' && (
        <div className="dashboard-stack">
          <form className="swiggy-search-bar" onSubmit={handleSearchSubmit}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search live restaurants or cuisines (e.g., biryani, masala dosa, pizza)..."
              aria-label="Search live restaurants"
            />
            <button className="primary-action" type="submit" disabled={busy || !selectedAddressId}>
              {busy ? <Loader2 size={15} className="spin" /> : <Search size={15} />}
              Find Restaurants
            </button>
          </form>

          {(availableFilters.length > 0 || availableSorts.length > 0) && (
            <div className="ordering-filter-row">
              {availableFilters.length > 0 && (
                <div className="ordering-filter-chips">
                  <SlidersHorizontal size={14} />
                  {availableFilters.map((filterToken) => {
                    const active = selectedFilters.includes(filterToken)
                    return (
                      <button
                        key={filterToken}
                        type="button"
                        className={active ? 'filter-chip active' : 'filter-chip'}
                        onClick={() => {
                          const next = active
                            ? selectedFilters.filter((f) => f !== filterToken)
                            : [...selectedFilters, filterToken]
                          setSelectedFilters(next)
                          void runRestaurantSearch(0, false, next, selectedSortKey)
                        }}
                      >
                        {filterToken}
                      </button>
                    )
                  })}
                </div>
              )}

              {availableSorts.length > 0 && (
                <select
                  aria-label="Sort restaurants"
                  className="ordering-sort-select"
                  value={selectedSortKey}
                  onChange={(e) => {
                    setSelectedSortKey(e.target.value)
                    void runRestaurantSearch(0, false, selectedFilters, e.target.value)
                  }}
                >
                  <option value="">Sort: Recommended</option>
                  {availableSorts.map((sortOpt) => (
                    <option key={sortOpt.key} value={sortOpt.key}>
                      {sortOpt.title ?? sortOpt.label ?? sortOpt.key}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {restaurants.length === 0 && hasSearchedRestaurants && !busy && (
            <div className="ordering-empty-state">
              <UtensilsCrossed size={24} />
              <strong>No restaurants returned by Swiggy for this location &amp; query.</strong>
              <p>Try another food keyword or select a different delivery address.</p>
            </div>
          )}

          {restaurants.length > 0 && (
            <div className="wolfy-discovery-grid">
              {restaurants.map((rest, idx) => {
                const isOpen = (rest.availabilityStatus ?? 'OPEN').toUpperCase() === 'OPEN'
                return (
                  <article key={rest.id ?? `${rest.name}-${idx}`} className="wolfy-discovery-card">
                    <div className="wolfy-discovery-card-media">
                      {rest.imageUrl ? (
                        <img src={rest.imageUrl} alt={rest.name} loading="lazy" />
                      ) : (
                        <div className="wolfy-discovery-card-placeholder">
                          <UtensilsCrossed size={28} />
                        </div>
                      )}
                      {rest.offer && <span className="wolfy-discovery-offer-badge">{rest.offer}</span>}
                      <span className={isOpen ? 'status-pill ok' : 'status-pill warn'}>
                        {rest.availabilityStatus ?? 'UNKNOWN'}
                      </span>
                    </div>

                    <div className="wolfy-discovery-card-body">
                      <h3>{rest.name}</h3>
                      <p className="wolfy-discovery-cuisines">
                        {rest.cuisines?.join(', ') || 'Cuisine unavailable'}
                      </p>

                      <div className="wolfy-discovery-metrics">
                        {rest.avgRating !== undefined && (
                          <span className="metric-rating">
                            <Star size={13} /> {rest.avgRating}
                            {rest.totalRatings ? ` (${rest.totalRatings})` : ''}
                          </span>
                        )}
                        {(rest.deliveryTimeRange || rest.deliveryTimeMinutes !== undefined) && (
                          <span>
                            {rest.deliveryTimeRange ?? `${rest.deliveryTimeMinutes} min`}
                          </span>
                        )}
                        {rest.costForTwo && <span>{rest.costForTwo}</span>}
                      </div>

                      <div className="wolfy-discovery-card-footer">
                        <span className="table-sub">
                          {rest.areaName ?? '—'}
                          {rest.distanceKm !== undefined ? ` · ${rest.distanceKm} km` : ''}
                        </span>
                        {rest.id && (
                          <button
                            type="button"
                            className="primary-action small"
                            disabled={busy}
                            onClick={() => void handleOpenRestaurant(rest, 1)}
                          >
                            View Menu
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          {nextOffset !== null && (
            <div className="registration-success-actions">
              <button
                type="button"
                className="secondary-dark-action"
                disabled={busy}
                onClick={() => void runRestaurantSearch(nextOffset, true)}
              >
                Load More Restaurants
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RESTAURANT MENU & CUSTOMIZER */}
      {activeTab === 'menu' && activeRestaurant && (
        <div className="dashboard-stack">
          <div className="menu-header-bar">
            <div>
              <button
                type="button"
                className="auth-back-link dark"
                onClick={() => setActiveTab('discover')}
              >
                <ArrowLeft size={15} /> Back to Restaurants
              </button>
              <h3>{activeRestaurant.name}</h3>
              <p className="dashboard-meta">
                {activeRestaurant.cuisines?.join(', ')}
                {activeRestaurant.areaName ? ` · ${activeRestaurant.areaName}` : ''}
                {activeRestaurant.deliveryTimeRange ? ` · ${activeRestaurant.deliveryTimeRange}` : ''}
              </p>
            </div>

            {cartItemCount > 0 && (
              <button type="button" className="primary-action" onClick={() => setActiveTab('cart')}>
                <ShoppingBag size={16} /> View Cart ({cartItemCount})
              </button>
            )}
          </div>

          <form className="menu-dish-search-bar" onSubmit={handleSearchDishes}>
            <input
              type="text"
              value={dishQuery}
              onChange={(e) => setDishQuery(e.target.value)}
              placeholder={`Search dishes in ${activeRestaurant.name}...`}
            />
            <select
              aria-label="Dietary filter"
              value={dishVegFilter}
              onChange={(e) => setDishVegFilter(e.target.value as 'all' | 'veg' | 'nonveg')}
            >
              <option value="all">All Dishes</option>
              <option value="veg">Veg Only</option>
              <option value="nonveg">Non-Veg Only</option>
            </select>
            <button type="submit" className="secondary-dark-action" disabled={busy || !dishQuery.trim()}>
              <Search size={14} /> Search Dishes
            </button>
            {dishSearchResults && (
              <button
                type="button"
                className="secondary-dark-action"
                onClick={() => setDishSearchResults(null)}
              >
                Show Full Menu
              </button>
            )}
          </form>

          {dishSearchResults && (
            <div className="menu-category-block">
              <h4>Dish Search Results ({dishSearchResults.length})</h4>
              <div className="menu-item-list">
                {dishSearchResults.map((item) => (
                  <MenuItemRow
                    key={item.id}
                    item={item}
                    busy={busy}
                    onAdd={() => {
                      const hasCustomization =
                        parseVariantGroups(item).length > 0 || (item.addons && item.addons.length > 0)
                      if (hasCustomization) {
                        openItemCustomizer(item)
                      } else {
                        void handleAddSimpleOrCustomItem(item)
                      }
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {!dishSearchResults &&
            (menuCategories.length === 0 ? (
              <div className="ordering-empty-state">
                <UtensilsCrossed size={24} />
                <strong>No menu items available right now.</strong>
                <p>Swiggy returned an empty menu for this restaurant or page.</p>
              </div>
            ) : (
              menuCategories.map((category) => (
                <div key={category.name} className="menu-category-block">
                  <h4>
                    {category.name} ({category.items.length})
                  </h4>
                  <div className="menu-item-list">
                    {category.items.map((item) => (
                      <MenuItemRow
                        key={item.id}
                        item={item}
                        busy={busy}
                        onAdd={() => {
                          const hasCustomization =
                            parseVariantGroups(item).length > 0 || (item.addons && item.addons.length > 0)
                          if (hasCustomization) {
                            openItemCustomizer(item)
                          } else {
                            void handleAddSimpleOrCustomItem(item)
                          }
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))
            ))}

          <div className="registration-success-actions">
            {menuPage > 1 && (
              <button
                type="button"
                className="secondary-dark-action small"
                disabled={busy}
                onClick={() => void handleOpenRestaurant(activeRestaurant, menuPage - 1)}
              >
                Previous Menu Page
              </button>
            )}
            <button
              type="button"
              className="secondary-dark-action small"
              disabled={busy}
              onClick={() => void handleOpenRestaurant(activeRestaurant, menuPage + 1)}
            >
              Next Menu Page (Page {menuPage + 1})
            </button>
          </div>
        </div>
      )}

      {/* CUSTOMIZATION MODAL */}
      {customizingItem && (
        <div className="wolfy-modal-backdrop" role="dialog" aria-modal="true" aria-label="Customize item">
          <div className="wolfy-modal-card">
            <div className="card-header-split">
              <h3>Customize {customizingItem.name}</h3>
              <button
                type="button"
                className="secondary-dark-action small"
                onClick={() => setCustomizingItem(null)}
              >
                Close
              </button>
            </div>

            {parseVariantGroups(customizingItem).map((group) => (
              <div key={group.groupId} className="customizer-group">
                <strong>{group.name}</strong>
                {group.variations.map((variant) => {
                  const available = isItemInStock(variant.inStock)
                  return (
                    <label key={variant.id} className="customizer-option">
                      <input
                        type="radio"
                        name={`variant-${group.groupId}`}
                        disabled={!available}
                        checked={selectedVariants[group.groupId] === variant.id}
                        onChange={() =>
                          setSelectedVariants((prev) => ({ ...prev, [group.groupId]: variant.id }))
                        }
                      />
                      <span>
                        {variant.name} {!available ? '(Unavailable)' : ''}
                      </span>
                      {variant.price !== undefined && <b>{formatInr(variant.price)}</b>}
                    </label>
                  )
                })}
              </div>
            ))}

            {(customizingItem.addons ?? []).map((group) => {
              const currentChosen = selectedAddons[group.groupId] ?? []
              return (
                <div key={group.groupId} className="customizer-group">
                  <strong>
                    {group.groupName}{' '}
                    {group.minAddons || group.maxAddons
                      ? `(Select ${group.minAddons ?? 0}–${group.maxAddons ?? 'any'})`
                      : ''}
                  </strong>
                  {group.choices.map((choice) => {
                    const available = isItemInStock(choice.inStock)
                    const checked = currentChosen.includes(choice.id)
                    return (
                      <label key={choice.id} className="customizer-option">
                        <input
                          type="checkbox"
                          disabled={!available}
                          checked={checked}
                          onChange={() => {
                            setSelectedAddons((prev) => {
                              const prevList = prev[group.groupId] ?? []
                              const nextList = prevList.includes(choice.id)
                                ? prevList.filter((id) => id !== choice.id)
                                : [...prevList, choice.id]
                              return { ...prev, [group.groupId]: nextList }
                            })
                          }}
                        />
                        <span>
                          {choice.name} {!available ? '(Unavailable)' : ''}
                        </span>
                        {choice.price !== undefined && <b>+{formatInr(choice.price)}</b>}
                      </label>
                    )
                  })}
                </div>
              )
            })}

            <div className="customizer-footer">
              <div className="qty-stepper">
                <button type="button" onClick={() => setCustomQty((q) => Math.max(1, q - 1))}>
                  <Minus size={14} />
                </button>
                <span>{customQty}</span>
                <button type="button" onClick={() => setCustomQty((q) => q + 1)}>
                  <Plus size={14} />
                </button>
              </div>
              <button
                type="button"
                className="primary-action"
                disabled={busy}
                onClick={handleConfirmCustomItem}
              >
                Add Customized Item to Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CART & CHECKOUT */}
      {activeTab === 'cart' && (
        <div className="ordering-cart-layout">
          <div className="ordering-cart-panel">
            <div className="card-header-split">
              <div>
                <h3>{cartRestaurantName || 'Your Swiggy Cart'}</h3>
                <p className="dashboard-meta">
                  Server-verified Swiggy cart items &amp; live pricing
                </p>
              </div>
              <div className="registration-success-actions">
                <button
                  type="button"
                  className="secondary-dark-action small"
                  disabled={busy || !selectedAddressId}
                  onClick={() => void handleRefreshCart()}
                >
                  <RefreshCw size={14} /> Sync Cart
                </button>
                {cartItems.length > 0 && (
                  <button
                    type="button"
                    className="danger-action"
                    disabled={busy}
                    onClick={() => void pushUpdatedCart(cartRestaurantId, cartRestaurantName, [])}
                  >
                    <Trash2 size={14} /> Clear Cart
                  </button>
                )}
              </div>
            </div>

            {cartItems.length === 0 ? (
              <div className="ordering-empty-state">
                <ShoppingBag size={24} />
                <strong>Your live cart is currently empty.</strong>
                <p>Browse restaurants and add items to begin checkout.</p>
              </div>
            ) : (
              <>
                <div className="cart-items-list">
                  {cartItems.map((item, idx) => {
                    const name = asString(item.name) ?? `Item ${idx + 1}`
                    const qty = asNumber(item.quantity) ?? 1
                    const finalPrice = asNumber(item.final_price ?? item.price)
                    const inStock = isItemInStock(item.in_stock)
                    return (
                      <div key={`${asString(item.menu_item_id) ?? idx}-${idx}`} className="cart-item-row">
                        <div>
                          <strong>{name}</strong>
                          {!inStock && <span className="status-pill warn">Out of stock</span>}
                          <div className="table-sub">
                            {finalPrice !== undefined ? formatInr(finalPrice) : 'Price verified on revalidation'}
                          </div>
                        </div>
                        <div className="qty-stepper">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleCartQuantityChange(idx, -1)}
                            aria-label={`Decrease quantity of ${name}`}
                          >
                            <Minus size={14} />
                          </button>
                          <span>{qty}</span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleCartQuantityChange(idx, 1)}
                            aria-label={`Increase quantity of ${name}`}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <label className="consent-checkbox" style={{ marginTop: 10 }}>
                  <input
                    type="checkbox"
                    checked={cutleryOptIn}
                    onChange={(e) => {
                      setCutleryOptIn(e.target.checked)
                      if (cartRestaurantId) {
                        void pushUpdatedCart(
                          cartRestaurantId,
                          cartRestaurantName,
                          serializeCurrentCartItems(),
                          e.target.checked,
                        )
                      }
                    }}
                  />
                  <span>Request cutlery from restaurant</span>
                </label>

                <div className="coupon-box">
                  <div className="coupon-input-row">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Enter promo code"
                    />
                    <button
                      type="button"
                      className="secondary-dark-action small"
                      disabled={busy || !couponInput.trim()}
                      onClick={() => void handleApplyCoupon(couponInput)}
                    >
                      <Tag size={14} /> Apply Coupon
                    </button>
                    <button
                      type="button"
                      className="secondary-dark-action small"
                      disabled={busy || !cartRestaurantId}
                      onClick={() => void handleLoadCoupons()}
                    >
                      <Sparkles size={14} /> Available Coupons
                    </button>
                  </div>

                  {couponsList.length > 0 && (
                    <div className="tool-chip-list">
                      {couponsList.map((coupon, i) => {
                        const code = asString(coupon.couponCode ?? coupon.code) ?? ''
                        const desc = asString(coupon.description ?? coupon.title) ?? ''
                        return (
                          <button
                            key={code || i}
                            type="button"
                            className="filter-chip"
                            onClick={() => code && void handleApplyCoupon(code)}
                          >
                            {code} {desc ? `· ${desc}` : ''}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* RIGHT COLUMN: REVALIDATION + CHECKOUT */}
          <div className="ordering-checkout-panel">
            <h3>Server Bill &amp; Checkout</h3>
            <p className="dashboard-meta">
              Wolfy revalidates availability, charges, and payment options directly against Swiggy before checkout.
            </p>

            <button
              type="button"
              className="secondary-dark-action"
              disabled={busy || !selectedAddressId}
              onClick={() => void handleRevalidateCart()}
            >
              {busy ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
              Revalidate Cart &amp; Load Bill
            </button>

            {revalidation && (
              <div className="bill-breakdown">
                {revalidation.cartExpiredOrEmpty && (
                  <div className="auth-alert error">
                    <AlertCircle size={16} />
                    <span>Cart is empty or expired. Add items again before ordering.</span>
                  </div>
                )}
                {revalidation.hasUnavailableItems && (
                  <div className="auth-alert error">
                    <AlertCircle size={16} />
                    <span>Unavailable item(s): {revalidation.unavailableItemNames.join(', ')}</span>
                  </div>
                )}
                {revalidation.modifierIssue && (
                  <div className="auth-alert error">
                    <AlertCircle size={16} />
                    <span>Customization issue: {revalidation.modifierIssue}</span>
                  </div>
                )}
                {revalidation.priceChanged && (
                  <div className="rule-note">
                    Swiggy server pricing updated since your last view. Review the verified total below.
                  </div>
                )}

                <div className="bill-line">
                  <span>Item Subtotal</span>
                  <span>{formatInr(revalidation.itemTotal)}</span>
                </div>
                <div className="bill-line">
                  <span>Delivery Charge</span>
                  <span>{formatInr(revalidation.deliveryCharge)}</span>
                </div>
                <div className="bill-line">
                  <span>Taxes &amp; Charges</span>
                  <span>{formatInr(revalidation.taxesAndCharges)}</span>
                </div>
                {(revalidation.couponDiscount ?? asNumber(cartOffers.coupon_discount) ?? 0) > 0 && (
                  <div className="bill-line discount">
                    <span>Coupon Discount</span>
                    <span>-{formatInr(revalidation.couponDiscount ?? asNumber(cartOffers.coupon_discount))}</span>
                  </div>
                )}
                <div className="bill-line total">
                  <span>Authoritative To Pay</span>
                  <span>{formatInr(revalidation.toPay)}</span>
                </div>
              </div>
            )}

            {revalidation?.validForCheckout && (
              <div className="checkout-payment-box">
                <label className="auth-field">
                  <span>Payment Method</span>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    {paymentMethods.length > 0 ? (
                      paymentMethods.map((method) => (
                        <option key={method.name} value={method.name}>
                          {method.label}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="Cash">Cash on Delivery</option>
                        <option value="UPI">UPI</option>
                        <option value="SwiggyPay">SwiggyPay</option>
                      </>
                    )}
                  </select>
                </label>

                {paymentMethod.toUpperCase() === 'UPI' && (
                  <div className="dashboard-stack">
                    <label className="auth-field">
                      <span>UPI App Intent (optional, e.g. GPAY, PHONEPE, PAYTM)</span>
                      <input
                        value={intentApp}
                        onChange={(e) => setIntentApp(e.target.value)}
                        placeholder="Leave blank for UPI QR flow"
                      />
                    </label>
                    <label className="consent-checkbox">
                      <input
                        type="checkbox"
                        checked={generateUpiQr}
                        onChange={(e) => setGenerateUpiQr(e.target.checked)}
                      />
                      <span>Generate UPI QR / intent link</span>
                    </label>
                  </div>
                )}

                <label className="auth-field">
                  <span>Cooking Note for Restaurant (optional)</span>
                  <input
                    value={noteToRestaurant}
                    onChange={(e) => setNoteToRestaurant(e.target.value)}
                    placeholder="No plastic spoon, ring hostel gate bell..."
                  />
                </label>

                <button
                  type="button"
                  className="primary-action"
                  disabled={busy}
                  onClick={() => setConfirmModalOpen(true)}
                >
                  <CreditCard size={16} /> Review &amp; Place Order ({formatInr(revalidation.toPay)})
                </button>
              </div>
            )}

            {pendingPayment && (
              <div className="pending-payment-box">
                <div className="card-heading">
                  <ShieldAlert size={18} />
                  <h4>Awaiting UPI Payment Confirmation</h4>
                </div>
                <p className="dashboard-meta">
                  Order ID: <b>{asString(pendingPayment.orderId) ?? 'Pending'}</b> · Status: <b>PENDING PAYMENT</b>.
                  Wolfy will not mark this order placed until Swiggy confirms payment.
                </p>
                {(asString(pendingPayment.upiIntentUrl) || asString(pendingPayment.bridgeUrl)) && (
                  <a
                    className="primary-action small"
                    href={asString(pendingPayment.upiIntentUrl) ?? asString(pendingPayment.bridgeUrl)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open UPI Payment Link
                  </a>
                )}
                <div className="registration-success-actions">
                  <button
                    type="button"
                    className="secondary-dark-action small"
                    disabled={busy}
                    onClick={() => void handleCheckPaymentOnce()}
                  >
                    Check Payment Status Now
                  </button>
                  <button
                    type="button"
                    className="primary-action small"
                    onClick={startAutoPaymentPoll}
                  >
                    Auto-Verify Payment
                  </button>
                </div>
              </div>
            )}

            {orderResult && (
              <div className="auth-alert success">
                <CheckCircle2 size={18} />
                <div>
                  <strong>Order Confirmed!</strong>{' '}
                  Order ID: <code>{asString(orderResult.orderId) ?? asString(asRecord(orderResult.order).order_id) ?? 'Confirmed'}</code>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* EXPLICIT PLACE ORDER CONFIRMATION DIALOG */}
      {confirmModalOpen && revalidation && (
        <div className="wolfy-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm order placement">
          <div className="wolfy-modal-card">
            <h3>Confirm Real Swiggy Order Placement</h3>
            <p className="dashboard-meta">
              This will submit an actual individual order through your connected Swiggy account.
            </p>
            <div className="detail-grid">
              <div>
                <span>Restaurant</span>
                <strong>{cartRestaurantName || 'Selected Restaurant'}</strong>
              </div>
              <div>
                <span>Payment Method</span>
                <strong>{paymentMethod}</strong>
              </div>
              <div>
                <span>Total Payable</span>
                <strong>{formatInr(revalidation.toPay)}</strong>
              </div>
              <div>
                <span>Items</span>
                <strong>{revalidation.itemCount} item(s)</strong>
              </div>
            </div>
            <div className="registration-success-actions" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="secondary-dark-action"
                onClick={() => setConfirmModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-action"
                disabled={busy}
                onClick={() => void handlePlaceOrderConfirmed()}
              >
                {busy ? <Loader2 size={15} className="spin" /> : <CheckCircle2 size={15} />}
                Confirm &amp; Submit Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS & TRACKING */}
      {activeTab === 'orders' && (
        <div className="dashboard-stack">
          <div className="card-header-split">
            <div className="registration-success-actions">
              <button
                type="button"
                className="secondary-dark-action small"
                disabled={busy}
                onClick={() => void handleLoadOrders(ordersActiveOnly)}
              >
                <RefreshCw size={14} /> Refresh Orders
              </button>
              <label className="consent-checkbox">
                <input
                  type="checkbox"
                  checked={ordersActiveOnly}
                  onChange={(e) => {
                    setOrdersActiveOnly(e.target.checked)
                    void handleLoadOrders(e.target.checked)
                  }}
                />
                <span>Active orders only</span>
              </label>
            </div>
          </div>

          {ordersList.length === 0 ? (
            <div className="ordering-empty-state">
              <Clock size={24} />
              <strong>No orders returned from Swiggy for this filter.</strong>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="wolfy-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Restaurant</th>
                    <th>Status</th>
                    <th>Total</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {ordersList.map((ord, idx) => {
                    const oid = asString(ord.order_id ?? ord.orderId ?? ord.id) ?? `order-${idx}`
                    const restName = asString(asRecord(ord.restaurant).name ?? ord.restaurant_name ?? ord.restaurantName) ?? '—'
                    const ordStatus = asString(ord.order_status ?? ord.status) ?? 'UNKNOWN'
                    const total = asNumber(ord.order_total ?? ord.to_pay ?? ord.total)
                    return (
                      <tr key={oid}>
                        <td><code>{oid}</code></td>
                        <td>{restName}</td>
                        <td>{ordStatus}</td>
                        <td>{formatInr(total)}</td>
                        <td>
                          <button
                            type="button"
                            className="secondary-dark-action small"
                            disabled={busy}
                            onClick={() => void handleInspectOrder(oid)}
                          >
                            <Navigation size={13} /> Details &amp; Track
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {selectedOrderId && orderDetailsData && (
            <div className="order-detail-card">
              <div className="card-header-split">
                <h4>Order #{selectedOrderId} Live Details</h4>
                <span className="status-pill info">
                  {asRecord(orderDetailsData.order).is_cancellable === true
                    ? 'Eligible for cancellation in Swiggy app'
                    : 'Not cancellable via MCP'}
                </span>
              </div>
              <p className="rule-note">
                Swiggy Food MCP provides read-only order status &amp; live tracking (`get_food_order_details`,
                `track_food_order`, `get_food_delivery_status`). To cancel an eligible order, use the official Swiggy app.
              </p>
              <pre className="mcp-json-preview">
                {JSON.stringify(
                  {
                    details: orderDetailsData,
                    tracking: orderTrackData,
                    deliveryStatus: deliveryStatusData,
                  },
                  null,
                  2,
                )}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MenuItemRow({
  item,
  busy,
  onAdd,
}: {
  item: SwiggyMenuItem
  busy: boolean
  onAdd: () => void
}) {
  const available = isItemInStock(item.inStock)
  const price = item.finalPrice ?? item.price ?? item.defaultPrice
  const isCustomizable =
    (item.variations && item.variations.length > 0) ||
    (item.variantsV2 && item.variantsV2.length > 0) ||
    (item.addons && item.addons.length > 0)

  return (
    <div className={available ? 'menu-item-row' : 'menu-item-row unavailable'}>
      <div className="menu-item-info">
        <div className="menu-item-title-line">
          <span
            className={item.isVeg === false ? 'veg-badge nonveg' : 'veg-badge veg'}
            title={item.isVeg === false ? 'Non-Veg' : 'Veg'}
          />
          <strong>{item.name}</strong>
          {!available && <span className="status-pill warn">Unavailable</span>}
        </div>
        {price !== undefined && <div className="menu-item-price">{formatInr(price)}</div>}
        {item.description && <p className="table-sub">{item.description}</p>}
      </div>

      <div className="menu-item-action">
        {item.imageUrl && <img className="menu-item-thumb" src={item.imageUrl} alt={item.name} loading="lazy" />}
        <button
          type="button"
          className={available ? 'primary-action small' : 'secondary-dark-action small'}
          disabled={busy || !available}
          onClick={onAdd}
        >
          {available ? (isCustomizable ? 'Customize +' : 'Add +') : 'Sold Out'}
        </button>
      </div>
    </div>
  )
}

function extractPaymentMethods(
  paymentOptions: Record<string, unknown> | null,
): Array<{ name: string; label: string }> {
  if (!paymentOptions) return []
  const root = Object.keys(asRecord(paymentOptions.data)).length > 0 ? asRecord(paymentOptions.data) : paymentOptions
  const rawList = asArray(root.methods ?? root.paymentMethods ?? root.payment_options)
  const results: Array<{ name: string; label: string }> = []
  for (const entry of rawList) {
    if (typeof entry === 'string') {
      results.push({ name: entry, label: entry })
    } else {
      const rec = asRecord(entry)
      const name = asString(rec.method ?? rec.name ?? rec.code ?? rec.type)
      if (name) {
        const label = asString(rec.displayName ?? rec.label) ?? name
        results.push({ name, label })
      }
    }
  }
  return results
}
