import type {
  CampusOrderRecord,
  CollegeRecord,
  CouponRecord,
  DeliveryBatchRecord,
  DeliverySlotConfig,
  ExpressConfig,
  MenuItemRecord,
  RestaurantRecord,
} from '../types/app'

export interface FoxyLiveContext {
  college: CollegeRecord | undefined
  restaurants: RestaurantRecord[]
  menuItems: MenuItemRecord[]
  batches: DeliveryBatchRecord[]
  slots: DeliverySlotConfig[]
  coupons: CouponRecord[]
  orders: CampusOrderRecord[]
  expressConfig: ExpressConfig
}

export interface FoxyLocalReply {
  text: string
  suggestions?: Array<{
    title: string
    subtitle: string
    restaurantId: string
    menuItemId?: string
    price?: number
  }>
  followUps: string[]
}

export function answerFoxyLocally(query: string, ctx: FoxyLiveContext): FoxyLocalReply {
  const q = query.trim().toLowerCase()
  const collegeName = ctx.college?.name ?? 'your campus'
  const activeBatches = ctx.batches.filter((b) => b.collegeId === ctx.college?.id && b.mode === 'SCHEDULED')
  const dinnerBatch =
    activeBatches.find((b) => b.slotName === 'Dinner') ?? activeBatches[0]

  // Budget query e.g. "I have ₹150" / "under 200"
  const budgetMatch = q.match(/(?:₹|rs\.?|inr|under|below|have|budget)\s*(\d{2,4})/)
  if (budgetMatch) {
    const budget = Number(budgetMatch[1])
    const affordable = ctx.menuItems
      .filter((m) => m.available && m.price <= budget)
      .filter((m) => (q.includes('veg') && !q.includes('non') ? m.veg : true))
      .sort((a, b) => (b.bestseller ? 1 : 0) - (a.bestseller ? 1 : 0) || a.price - b.price)
      .slice(0, 4)

    if (affordable.length === 0) {
      return {
        text: `I couldn't find items under ₹${budget} right now. Try bumping your budget to ₹150 for hearty dosas, rolls, or fried rice bowls!`,
        followUps: ['What can I get under ₹150?', 'Best biryani tonight', 'Active student coupons'],
      }
    }
    return {
      text: `Here are top picks under ₹${budget} for ${collegeName}${dinnerBatch ? ` (Dinner batch is ${dinnerBatch.participants.length}/${dinnerBatch.minParticipants})` : ''}:`,
      suggestions: affordable.map((m) => {
        const rest = ctx.restaurants.find((r) => r.id === m.restaurantId)
        return {
          title: m.name,
          subtitle: `${rest?.name ?? 'Campus Kitchen'} · ${m.veg ? 'Veg' : 'Non-Veg'}`,
          restaurantId: m.restaurantId,
          menuItemId: m.id,
          price: m.price,
        }
      }),
      followUps: ['Show pure veg options', 'Any active student discounts?', 'How many more students needed?'],
    }
  }

  // Batch progress / threshold / how many more students
  if (
    q.includes('how many') ||
    q.includes('batch') ||
    q.includes('threshold') ||
    q.includes('students needed') ||
    q.includes('more students') ||
    q.includes('progress') ||
    q.includes('pool')
  ) {
    if (!dinnerBatch) {
      return {
        text: `${collegeName} doesn't have an active scheduled batch right now. Check the Campus Delivery Hub to view upcoming slots.`,
        followUps: ['When is the next delivery slot?', 'Show express delivery rules'],
      }
    }
    const joined = dinnerBatch.participants.length
    const needed = Math.max(0, dinnerBatch.minParticipants - joined)
    return {
      text:
        needed > 0
          ? `Live update: ${collegeName}'s **${dinnerBatch.slotName} batch (${dinnerBatch.windowLabel})** currently has **${joined}/${dinnerBatch.minParticipants} unique students**. Just **${needed} more student${needed === 1 ? '' : 's'}** needed to lock in ₹12 verified delivery!`
          : `Awesome news! ${collegeName}'s **${dinnerBatch.slotName} batch (${dinnerBatch.windowLabel})** has reached **${joined}/${dinnerBatch.minParticipants} students** (${dinnerBatch.status.replace(/_/g, ' ')}). Your order joins the confirmed collective delivery!`,
      followUps: ['Best dinner meals under ₹200', 'Active offers for my college', 'Show delivery slots'],
    }
  }

  // Biryani query
  if (q.includes('biryani')) {
    const items = ctx.menuItems
      .filter((m) => m.available && m.name.toLowerCase().includes('biryani'))
      .slice(0, 4)
    return {
      text: `Yes! ${items.length} fresh biryani options are available for ${collegeName}'s upcoming delivery slot. Remember you can also apply **BIRYANI15** at Dindigul Thalappakatti Kitchen (if verified at IIIT Tiruchirappalli)!`,
      suggestions: items.map((m) => {
        const rest = ctx.restaurants.find((r) => r.id === m.restaurantId)
        return {
          title: m.name,
          subtitle: `${rest?.name ?? ''} · ${m.veg ? 'Veg' : 'Non-Veg'}`,
          restaurantId: m.restaurantId,
          menuItemId: m.id,
          price: m.price,
        }
      }),
      followUps: ['How many more students needed?', 'Show vegetarian meals under ₹150', 'What offers are active?'],
    }
  }

  // Veg query
  if (q.includes('veg') || q.includes('vegetarian') || q.includes('healthy')) {
    const isHealthy = q.includes('healthy') || q.includes('protein')
    const rests = ctx.restaurants
      .filter((r) => (isHealthy ? r.categories.includes('Healthy Food') : r.vegOnly))
      .slice(0, 4)
    return {
      text: isHealthy
        ? `Here are healthy, high-protein campus options available for ${collegeName}:`
        : `Here are top-rated 100% vegetarian kitchens delivering to ${collegeName}:`,
      suggestions: rests.map((r) => ({
        title: r.name,
        subtitle: `★ ${r.rating} · ${r.cuisines.slice(0, 2).join(', ')} · ${r.prepTime}`,
        restaurantId: r.id,
      })),
      followUps: ['Best veg food under ₹150', 'Any desserts available?', 'Show delivery slots'],
    }
  }

  // Offers / coupons / discounts
  if (q.includes('offer') || q.includes('coupon') || q.includes('discount') || q.includes('code') || q.includes('save')) {
    const active = ctx.coupons.filter((c) => c.active).slice(0, 4)
    const lines = active.map((c) => `• **${c.code}** — ${c.title} (min ₹${c.minOrderValue})`).join('\n')
    return {
      text: `Active campus coupons for verified students:\n${lines}\n\nStudent-exclusive offers apply automatically at checkout once your college student identity is verified.`,
      followUps: ['I have ₹150, what can I order?', 'How many more students needed?', 'Compare Express vs Scheduled'],
    }
  }

  // Slots / schedule / express
  if (q.includes('slot') || q.includes('time') || q.includes('when') || q.includes('express') || q.includes('delivery')) {
    const slotLines = ctx.slots
      .filter((s) => s.enabled)
      .map((s) => `• **${s.name}**: ${s.windowLabel} (Cutoff ${s.cutoffLabel}, ₹${s.verifiedDeliveryFee} verified)`)
      .join('\n')
    return {
      text: `Scheduled campus delivery slots for ${collegeName}:\n${slotLines}\n\nNeed food outside slots? **Express Delivery** is available with a collective minimum order of **₹${ctx.expressConfig.minCollectiveOrderValue.toLocaleString('en-IN')}** and an extra **₹${ctx.expressConfig.additionalFee}** delivery fee (shown transparently before checkout).`,
      followUps: ['How many more students needed?', 'Is biryani available tonight?', 'Show active coupons'],
    }
  }

  // Orders / track
  if (q.includes('order') || q.includes('track') || q.includes('status') || q.includes('where')) {
    const latest = ctx.orders[0]
    if (!latest) {
      return {
        text: `You haven't placed an order yet! Browse restaurants and join ${collegeName}'s Dinner batch to get started.`,
        followUps: ['I have ₹150, what can I order?', 'Is biryani available tonight?'],
      }
    }
    return {
      text: `Your latest order **${latest.orderCode}** from **${latest.restaurantName}** is currently **${latest.status.replace(/_/g, ' ')}**.\n• Collection point: ${latest.collectionPoint}\n• Pickup code: **${latest.pickupCode}**\n• Expected: ${latest.expectedArrival}`,
      followUps: ['How many more students needed?', 'Show active offers'],
    }
  }

  // Default dessert/pizza/burger/compare
  if (q.includes('pizza') || q.includes('burger') || q.includes('dessert') || q.includes('chai') || q.includes('coffee') || q.includes('momo') || q.includes('roll')) {
    const keyword = ['pizza', 'burger', 'dessert', 'chai', 'coffee', 'momo', 'roll'].find((k) => q.includes(k)) ?? ''
    const matches = ctx.menuItems
      .filter(
        (m) =>
          m.available &&
          (m.name.toLowerCase().includes(keyword) || m.category.toLowerCase().includes(keyword)),
      )
      .slice(0, 4)
    return {
      text: `Here are popular ${keyword} picks you can add to your campus order:`,
      suggestions: matches.map((m) => {
        const rest = ctx.restaurants.find((r) => r.id === m.restaurantId)
        return {
          title: m.name,
          subtitle: `${rest?.name ?? ''} · ${m.veg ? 'Veg' : 'Non-Veg'}`,
          restaurantId: m.restaurantId,
          menuItemId: m.id,
          price: m.price,
        }
      }),
      followUps: ['I have ₹150, what can I order?', 'Show active offers', 'How many more students needed?'],
    }
  }

  return {
    text: `Hey! I'm **FOXY**, grounded in live data for **${collegeName}** (${dinnerBatch ? `${dinnerBatch.participants.length}/${dinnerBatch.minParticipants} students in ${dinnerBatch.slotName} batch` : 'ready to order'}).\n\nTry asking me about budgets ("I have ₹150"), cravings ("Is biryani available?"), vegetarian meals, live batch progress, or student coupons!`,
    followUps: [
      'I have ₹150, what can I order?',
      'Is biryani available tonight?',
      'How many more students are required?',
      'Show student offers',
    ],
  }
}
