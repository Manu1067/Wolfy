/**
 * Centralized authentic food photography catalog.
 *
 * Verified real local assets in /public/food/:
 *  - /food/dosa.jpg         -> Authentic crispy masala dosa with sambar & chutneys
 *  - /food/hero-pizza.jpg   -> Authentic wood-fired Neapolitan margherita pizza
 *  - /food/hero-burger.jpg  -> Authentic double smash cheeseburger
 *  - /food/hero-wrap.jpg    -> Authentic grilled chicken wrap
 *  - /food/hero-biryani.jpg -> NOTE: This local file is actually a prawn/shrimp noodle skillet photo,
 *                              so it is mapped to noodles/Chinese fallback, NEVER to biryani!
 *
 * Primary high-resolution photos come from authentic Unsplash commercial food photography
 * with natural lighting, realistic restaurant plating, and no watermarks or AI-gloss artifacts.
 */

export const LOCAL_FALLBACKS = {
  // Safe authentic local fallback photos matched by dish type
  dosa: '/food/dosa.jpg',
  pizza: '/food/hero-pizza.jpg',
  burger: '/food/hero-burger.jpg',
  wrap: '/food/hero-wrap.jpg',
  noodles: '/food/hero-biryani.jpg', // actual photograph is pan-seared prawn noodles
  biryani: '/food/dosa.jpg',         // safe authentic Indian restaurant fallback (avoiding noodles mismatch)
}

export const FOOD_PHOTOS = {
  // Biryani & Rice (authentic Indian rice & dum handi photography)
  biryani1: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1000&q=82',
  biryani2: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=1000&q=82',
  biryani3: 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=1000&q=82',
  biryani4: 'https://images.unsplash.com/photo-1642821373181-696a54913e93?auto=format&fit=crop&w=1000&q=82',

  // Pizza (using verified local wood-fired margherita + authentic Unsplash shots)
  pizza1: '/food/hero-pizza.jpg',
  pizza2: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=1000&q=82',
  pizza3: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1000&q=82',
  pizza4: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1000&q=82',

  // Burgers (using verified local smash burger + authentic Unsplash shot)
  burger1: '/food/hero-burger.jpg',
  burger2: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=1000&q=82',

  // South Indian (verified local authentic masala dosa + idli & parotta photography)
  dosa1: '/food/dosa.jpg',
  idli1: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=1000&q=82',
  parotta1: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1000&q=82',
  parotta2: 'https://images.unsplash.com/photo-1626132647523-66f5bf380027?auto=format&fit=crop&w=1000&q=82',

  // North Indian & Curries
  north1: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1000&q=82',
  north2: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=1000&q=82',
  paneer1: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=1000&q=82',
  paneer2: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=1000&q=82',

  // Chinese, Noodles & Momos
  chinese1: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=1000&q=82',
  chinese2: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1000&q=82',
  noodlesLocal: '/food/hero-biryani.jpg', // real prawn noodle pan photo
  momos1: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=1000&q=82',
  momos2: 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=1000&q=82',

  // Rolls & Sandwiches (verified local wrap + authentic sandwich shots)
  roll1: '/food/hero-wrap.jpg',
  roll2: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=1000&q=82',
  sandwich1: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=1000&q=82',
  sandwich2: 'https://images.unsplash.com/photo-1553909489-cd47e0907980?auto=format&fit=crop&w=1000&q=82',

  // Fast Food & Fries
  fastfood1: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=1000&q=82',

  // Desserts & Ice Cream
  dessert1: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=1000&q=82',
  brownie1: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=1000&q=82',
  waffle1: 'https://images.unsplash.com/photo-1562376552-0d160a2f238d?auto=format&fit=crop&w=1000&q=82',
  icecream1: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=1000&q=82',
  gelato2: 'https://images.unsplash.com/photo-1488900128323-21503983a07e?auto=format&fit=crop&w=1000&q=82',

  // Beverages
  coffee1: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1000&q=82',
  chai1: 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?auto=format&fit=crop&w=1000&q=82',
  juice1: 'https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=1000&q=82',
  shake1: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=1000&q=82',

  // Healthy Food & Bowls
  healthy1: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1000&q=82',
  healthy2: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1000&q=82',
}
