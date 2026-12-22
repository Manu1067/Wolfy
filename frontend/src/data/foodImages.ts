/**
 * Centralized, 100% LOCAL authentic restaurant food photography catalog.
 *
 * Every asset under /public/food/ has been visually verified for:
 *  - Authentic, natural restaurant/kitchen photography (no AI-gloss renders, no watermarks)
 *  - Accurate dish-to-photo matching (no samosas as parotta, no doughnuts as waffles,
 *    no prawn noodles as biryani, no latte art as masala chai or filter coffee)
 *  - Zero external CDN dependency — every file loads locally and reliably in production
 *
 * Provenance:
 *  - Wikimedia Commons (CC BY / CC BY-SA / CC0 real food photography):
 *    dindigul-biryani, hyderabadi-handi-closeup, egg-biryani, chicken-65,
 *    south-indian-meals, filter-coffee, madurai-parotta, chicken-kothu-parotta,
 *    dal-makhani, rajma-chawal, honey-chilli-potato, chicken-kathi-roll,
 *    club-sandwich, garlic-bread, masala-chai, red-velvet-cake, gulab-jamun.
 *  - Verified real commercial restaurant photographs (Unsplash / Pexels / local bundle):
 *    hyderabadi-biryani, handi-biryani, chicken-biryani-pot, masala-dosa,
 *    idli-chutney, wood-fired-pizza, margherita-pizza, thin-crust-pizza,
 *    cheese-pizza, smash-burger, crispy-burger, french-fries, butter-chicken,
 *    north-indian-curries, veg-thali, paneer-butter-masala, paneer-tikka,
 *    hakka-noodles, chicken-fried-rice, thukpa-noodle-soup, prawn-noodles,
 *    steamed-momos, chicken-wrap, grilled-sandwich, iced-coffee, cafe-coffee,
 *    punjabi-samosa, pav-bhaji, oreo-milkshake, mango-juice, watermelon-cooler,
 *    rose-milk, chocolate-brownie, chocolate-waffle, chocolate-sundae,
 *    kulfi-falooda, berry-popsicle, doughnuts, salad-bowl, protein-bowl.
 */

export const LOCAL_FALLBACKS = {
  biryani: '/food/hyderabadi-biryani.jpg',
  pizza: '/food/wood-fired-pizza.jpg',
  burger: '/food/smash-burger.jpg',
  dosa: '/food/masala-dosa.jpg',
  wrap: '/food/chicken-kathi-roll.jpg',
  noodles: '/food/hakka-noodles.jpg',
  curry: '/food/butter-chicken.jpg',
  dessert: '/food/chocolate-brownie.jpg',
  beverage: '/food/filter-coffee.jpg',
  healthy: '/food/salad-bowl.jpg',
}

export const FOOD_PHOTOS = {
  // Biryani & Rice
  heroBiryani: '/food/hero-biryani-copper.jpg',   // Copper handi chicken dum biryani w/ egg, raita & salan (Hero)
  biryani1: '/food/hyderabadi-biryani.jpg',       // Dum biryani with raita & salan
  biryani2: '/food/dindigul-biryani.jpg',         // Real Dindigul Thalappakatti seeraga samba on banana leaf
  biryani3: '/food/handi-biryani.jpg',            // Clay handi dum biryani with raita
  biryani4: '/food/hyderabadi-handi-closeup.jpg', // Real Hyderabadi chicken biryani close-up
  biryaniPot: '/food/chicken-biryani-pot.jpg',    // Copper bowl chicken biryani
  eggBiryani: '/food/egg-biryani.jpg',            // Real Indian egg biryani
  chicken65: '/food/chicken-65.jpg',              // Real South Indian crispy Chicken 65

  // Pizza & Sides
  pizza1: '/food/wood-fired-pizza.jpg',           // Neapolitan wood-fired margherita (Hero)
  pizza2: '/food/margherita-pizza.jpg',           // Tomato basil margherita on wood board (distinct!)
  pizza3: '/food/thin-crust-pizza.jpg',           // Sliced rustic thin-crust pizza
  pizza4: '/food/cheese-pizza.jpg',               // Golden wood-fired cheese pizza
  garlicBread: '/food/garlic-bread.jpg',          // Cheesy herb garlic bread

  // Burgers & Fast Food
  heroBurger: '/food/hero-cheeseburger.jpg',      // Classic sesame cheeseburger on dark wood (Hero)
  burger1: '/food/smash-burger.jpg',              // Double smash cheeseburger
  burger2: '/food/crispy-burger.jpg',             // Rustic double burger on wood board
  fastfood1: '/food/french-fries.jpg',            // Loaded fries in metal basket
  samosa: '/food/punjabi-samosa.jpg',             // Crispy Punjabi samosas
  pavBhaji: '/food/pav-bhaji.jpg',                // Soft bakery buns / pav bhaji

  // South Indian
  dosa1: '/food/masala-dosa.jpg',                 // Crispy masala dosa with sambar & chutneys
  idli1: '/food/idli-chutney.jpg',                // Idli & coconut chutney on banana leaf
  southMeals: '/food/south-indian-meals.jpg',     // Authentic South Indian steel-plate meals
  parotta1: '/food/madurai-parotta.jpg',          // Real flaky Tamil Nadu parotta
  parotta2: '/food/chicken-kothu-parotta.jpg',    // Real Tamil Nadu chicken kothu parotta with salna

  // North Indian & Curries
  north1: '/food/north-indian-curries.jpg',       // Copper kadai curries & rice
  north2: '/food/butter-chicken.jpg',             // Butter chicken in iron pan
  dalMakhani: '/food/dal-makhani.jpg',            // Creamy dal makhani in steel kadai
  vegThali: '/food/veg-thali.jpg',                // Steel-plate chapati & sabzi veg thali
  rajmaChawal: '/food/rajma-chawal.jpg',          // Homestyle rajma chawal
  paneer1: '/food/paneer-butter-masala.jpg',      // Paneer butter masala
  paneer2: '/food/paneer-tikka.jpg',              // Sizzling paneer tikka platter

  // Chinese, Fried Rice, Noodles & Momos
  chinese1: '/food/hakka-noodles.jpg',            // Wok-tossed Hakka noodles
  chinese2: '/food/thukpa-noodle-soup.jpg',       // Steaming noodle soup (Thukpa)
  friedRice: '/food/chicken-fried-rice.jpg',      // Real restaurant fried rice
  chilliPotato: '/food/honey-chilli-potato.jpg',  // Crispy sesame honey chilli potato
  noodlesLocal: '/food/prawn-noodles.jpg',        // Pan-seared prawn noodles (renamed honestly)
  momos1: '/food/steamed-momos.jpg',              // Steamed & pan-fried momos
  momos2: '/food/steamed-momos.jpg',

  // Rolls & Sandwiches
  roll1: '/food/chicken-kathi-roll.jpg',          // Real flaky paratha Indian kathi roll
  roll2: '/food/chicken-wrap.jpg',                // Grilled chicken tortilla wrap
  sandwich1: '/food/grilled-sandwich.jpg',        // Mumbai-style grilled sandwich
  sandwich2: '/food/club-sandwich.jpg',           // Cafe club sandwich with fries

  // Desserts, Cakes & Ice Cream
  dessert1: '/food/doughnuts.jpg',                // Sprinkle doughnuts (accurately matched)
  brownie1: '/food/chocolate-brownie.jpg',        // Fudgy stacked chocolate brownies
  waffle1: '/food/chocolate-waffle.jpg',          // Crisp Belgian waffles
  redVelvet: '/food/red-velvet-cake.jpg',         // Red velvet cake
  gulabJamun: '/food/gulab-jamun.jpg',            // Real Indian gulab jamun
  icecream1: '/food/kulfi-falooda.jpg',           // Traditional pistachio kulfi & vermicelli
  sundae1: '/food/chocolate-sundae.jpg',          // Oreo chocolate ice cream sundae
  gelato2: '/food/berry-popsicle.jpg',            // Berry gelato popsicles

  // Beverages
  filterCoffee: '/food/filter-coffee.jpg',        // Real brass davara Kumbakonam degree coffee
  coffee1: '/food/cafe-coffee.jpg',               // Cafe cappuccino latte art
  icedCoffee: '/food/iced-coffee.jpg',            // Iced hazelnut cold brew
  chai1: '/food/masala-chai.jpg',                 // Real earthen kulhad masala chai
  juice1: '/food/mango-juice.jpg',                // Fresh mango drink
  watermelon: '/food/watermelon-cooler.jpg',      // Fresh watermelon cooler
  roseMilk: '/food/rose-milk.jpg',                // Chilled pink milk shake
  shake1: '/food/oreo-milkshake.jpg',             // Oreo thick shake

  // Healthy Food & Bowls
  healthy1: '/food/salad-bowl.jpg',               // Avocado & chickpea salad bowl
  healthy2: '/food/protein-bowl.jpg',             // Grilled protein bowl
}
