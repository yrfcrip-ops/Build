import type { Product } from './types.ts';

export const OFFER_DISCOUNT_RATE = 0.89;
export const FLASH_OFFER_DISCOUNT_RATE = 0.97;
export const DEVICE_FLASH_OFFER_DISCOUNT_RATE = 0.99;
export const FLASH_DURATION_SECONDS = 10 * 60;

export const AUTHORITATIVE_CATALOG: Product[] = [
  {
    id: 'kanso-studio-laptop-14',
    slug: 'kanso-studio-laptop-14',
    name: 'Kanso Studio 14" Brass & Slate Laptop',
    category: 'devices',
    categoryLabel: 'Mobiles & Laptops',
    tagline: 'CNC-milled slate aluminum & brushed brass hinge ultrabook with 14" 2.8K OLED.',
    description:
      'Precision-milled anodized slate chassis accented with a solid brushed brass hinge bar. Powered by a 12-core AI-ready processor, 16GB unified memory, backlit tactile keyboard, and 16-hour battery life.',
    basePrice: 120000,
    engravingFee: 1500,
    giftWrapFee: 800,
    leadTimeDays: 3,
    availability: 'In Stock',
    imageUrl: '/src/assets/images/product_studio_laptop_14_1796144928341.jpg',
    flashOfferRate: DEVICE_FLASH_OFFER_DISCOUNT_RATE,
    isTopFeatured: true,
    finishes: [
      { id: 'slate-brass', name: 'Anodized Slate & Brushed Brass', swatchHex: '#474B50', priceDelta: 0 },
      { id: 'obsidian-bronze', name: 'Obsidian Slate & Aged Bronze', swatchHex: '#232321', priceDelta: 2000 },
    ],
    deviceOptions: ['16GB RAM / 512GB NVMe SSD', '32GB RAM / 1TB NVMe SSD'],
    craftSpecs: [
      '14.0" 2.8K 120Hz color-calibrated OLED display (100% DCI-P3)',
      'Dual Thunderbolt 4 / USB-C PD ports + MagSafe-style charging',
      '1.24kg fanless whisper-quiet vapor chamber architecture',
    ],
  },
  {
    id: 'kanso-walnut-5g-mobile',
    slug: 'kanso-walnut-5g-mobile',
    name: 'Kanso Walnut Titanium 5G Mobile',
    category: 'devices',
    categoryLabel: 'Mobiles & Laptops',
    tagline: '6.3" OLED flagship smartphone with titanium chassis & American walnut backplate.',
    description:
      'Unlocked dual-SIM 5G smartphone featuring a Grade-5 matte titanium frame, 120Hz LTPO OLED display, 50MP triple-lens camera array, and a hand-finished stabilized American walnut rear inlay.',
    basePrice: 65000,
    engravingFee: 1000,
    giftWrapFee: 500,
    leadTimeDays: 2,
    availability: 'In Stock',
    imageUrl: '/src/assets/images/product_walnut_mobile_phone_1796144929403.jpg',
    flashOfferRate: DEVICE_FLASH_OFFER_DISCOUNT_RATE,
    isTopFeatured: true,
    finishes: [
      { id: 'walnut-titanium', name: 'American Walnut & Slate Titanium', swatchHex: '#593B28', priceDelta: 0 },
      { id: 'ebony-titanium', name: 'Ebonized Oak & Obsidian Titanium', swatchHex: '#2C2C2A', priceDelta: 1000 },
    ],
    deviceOptions: ['256GB / 12GB RAM (Unlocked 5G)', '512GB / 16GB RAM (Unlocked 5G)'],
    craftSpecs: [
      '6.3" 120Hz LTPO AMOLED display with ceramic glass',
      '50MP OIS main camera + 48MP ultrawide + 3x telephoto',
      '5000mAh silicon-carbon cell with 65W USB-C PD & Qi2 wireless',
    ],
  },
  {
    id: 'bamboo-charcoal-facewash',
    slug: 'bamboo-charcoal-facewash',
    name: 'Bamboo Charcoal Botanical Facewash',
    category: 'care',
    categoryLabel: 'Facewash & Care',
    tagline: 'Cold-processed activated bamboo charcoal, aloe & vetiver daily face cleanser.',
    description:
      'Small-batch handmade botanical facewash formulated with activated bamboo charcoal, organic aloe juice, and wild vetiver root to clear urban grime without stripping natural skin moisture. Bottled in reusable amber glass.',
    basePrice: 499,
    engravingFee: 90,
    giftWrapFee: 50,
    leadTimeDays: 1,
    availability: 'In Stock',
    imageUrl: '/src/assets/images/product_charcoal_facewash_1796144859981.jpg',
    fixedFlashPrice: 1,
    isTopFeatured: true,
    finishes: [
      { id: 'charcoal-vetiver', name: 'Activated Charcoal & Vetiver', swatchHex: '#2C2C2A', priceDelta: 0 },
      { id: 'aloe-cedar', name: 'Charcoal, Aloe & Cedarwood', swatchHex: '#1E4D3B', priceDelta: 0 },
    ],
    deviceOptions: ['100ml Amber Glass Pump', '150ml Travel Refill Pouch'],
    craftSpecs: [
      'Sulfate-free, paraben-free botanical surfactant blend',
      'pH 5.5 balanced for all skin types',
      'Refillable UV-shielded amber apothecary bottle',
    ],
  },
  {
    id: 'neem-tulsi-facewash',
    slug: 'neem-tulsi-facewash',
    name: 'Neem & Tulsi Clarifying Facewash Gel',
    category: 'care',
    categoryLabel: 'Facewash & Care',
    tagline: 'Fresh pressed neem leaf & holy basil clarifying gel in frosted glass.',
    description:
      'Hand-blended botanical gel cleanser infused with cold-pressed neem extract, wild tulsi hydrosol, and gentle plant saponins to calm blemishes and leave skin matte and refreshed.',
    basePrice: 449,
    engravingFee: 90,
    giftWrapFee: 50,
    leadTimeDays: 1,
    availability: 'In Stock',
    imageUrl: '/src/assets/images/product_neem_facewash_1796144860489.jpg',
    fixedFlashPrice: 1,
    isTopFeatured: true,
    finishes: [
      { id: 'neem-tulsi', name: 'Neem & Holy Basil', swatchHex: '#4C6B4B', priceDelta: 0 },
      { id: 'neroli-aloe', name: 'Citrus Neroli & Aloe', swatchHex: '#7A8C5E', priceDelta: 0 },
    ],
    deviceOptions: ['100ml Frosted Glass Bottle', '100ml Twin Travel Pack'],
    craftSpecs: [
      'Steam-distilled organic tulsi & cold-pressed neem',
      '100% biodegradable natural gel texture',
      'Brushed brass travel seal cap',
    ],
  },
  {
    id: 'vetiver-cleansing-duo',
    slug: 'vetiver-cleansing-duo',
    name: 'Vetiver Cleansing Bar & Lip Balm Duo',
    category: 'care',
    categoryLabel: 'Facewash & Care',
    tagline: 'Raw shea & vetiver facial soap bar paired with organic rosemary lip balm.',
    description:
      'A pocket daily care pairing cured for 6 weeks on cedar racks: a mineral-rich vetiver root & raw shea facial cleansing bar accompanied by a brass-tin rosemary beeswax lip balm.',
    basePrice: 399,
    engravingFee: 90,
    giftWrapFee: 50,
    leadTimeDays: 1,
    availability: 'In Stock',
    imageUrl: '/src/assets/images/product_vetiver_care_duo_1796144861421.jpg',
    fixedFlashPrice: 1,
    isTopFeatured: true,
    finishes: [
      { id: 'vetiver-shea', name: 'Smoked Vetiver & Raw Shea', swatchHex: '#7A634E', priceDelta: 0 },
      { id: 'oat-honey', name: 'Colloidal Oat & Wild Honey', swatchHex: '#B89D7A', priceDelta: 0 },
    ],
    deviceOptions: ['90g Facial Bar + 10g Lip Balm', '120g Bar + Travel Tin Set'],
    craftSpecs: [
      'Cold-cured 6 weeks with unrefined shea & olive oil',
      'Zero synthetic fragrance or mineral oil',
      'Reusable brushed brass pocket balm tin',
    ],
  },
  {
    id: 'lumina-laptop-led-bar',
    slug: 'lumina-laptop-led-bar',
    name: 'Lumina Walnut Laptop LED Bar',
    category: 'lighting',
    categoryLabel: 'Mobile & Laptop LED',
    tagline: 'Asymmetrical USB-C walnut & brass LED light bar for glare-free laptop focus.',
    description:
      'Hand-turned American black walnut housing with solid brass collars and an optical-grade anti-glare LED array. Clips securely onto any laptop or studio monitor bezel via weighted counterweight and stepless rotary dimming.',
    basePrice: 11000,
    engravingFee: 900,
    giftWrapFee: 500,
    leadTimeDays: 2,
    availability: 'In Stock',
    imageUrl: '/src/assets/images/product_laptop_led_bar_1796144526939.jpg',
    flashOfferRate: FLASH_OFFER_DISCOUNT_RATE,
    isTopFeatured: true,
    finishes: [
      { id: 'walnut-brass', name: 'American Walnut & Brushed Brass', swatchHex: '#593B28', priceDelta: 0 },
      { id: 'ebony-slate', name: 'Ebonized Ash & Matte Slate', swatchHex: '#2C2C2A', priceDelta: 500 },
      { id: 'pine-brass', name: 'Forest Pine & Satin Brass', swatchHex: '#1E4D3B', priceDelta: 500 },
    ],
    deviceOptions: ['13"–16" Laptop Display Clasp', '27"–34" Desktop Monitor Mount'],
    craftSpecs: [
      'CRI 97+ flicker-free LEDs (2700K–6500K stepless dial)',
      'Zero screen reflection asymmetrical optical louver',
      'Braided 1.5m USB-C power cable with brass right-angle plug',
    ],
  },
  {
    id: 'magglow-mobile-led',
    slug: 'magglow-mobile-led',
    name: 'MagGlow Mobile Clip-On LED',
    category: 'lighting',
    categoryLabel: 'Mobile & Laptop LED',
    tagline: 'Pocket-sized walnut & frosted diffuser LED fill light with brass dial.',
    description:
      'Crafted for mobile video calls, creators, and low-light photography. Pairs a solid brass clip and N52 MagSafe ring with a warm optical acrylic diffuser and knurled brightness knob.',
    basePrice: 6500,
    engravingFee: 700,
    giftWrapFee: 400,
    leadTimeDays: 1,
    availability: 'In Stock',
    imageUrl: '/src/assets/images/product_mobile_led_ring_1796144527651.jpg',
    flashOfferRate: FLASH_OFFER_DISCOUNT_RATE,
    isTopFeatured: true,
    finishes: [
      { id: 'walnut-gold', name: 'Walnut & Knurled Brass', swatchHex: '#6E472B', priceDelta: 0 },
      { id: 'obsidian-brass', name: 'Obsidian Ash & Brass', swatchHex: '#232321', priceDelta: 400 },
    ],
    deviceOptions: ['MagSafe + Universal Phone/Laptop Clip', 'Cold-Shoe Creator Kit'],
    craftSpecs: [
      '3-hour rechargeable USB-C battery at full output',
      'Bi-color 3000K warm to 5600K studio daylight',
      'Silicone-lined brass spring clip protects glass screens',
    ],
  },
  {
    id: 'brass-usb-desk-led',
    slug: 'brass-usb-desk-led',
    name: 'Anodized Brass USB-C Desk LED',
    category: 'lighting',
    categoryLabel: 'Mobile & Laptop LED',
    tagline: 'Portable opal glass & machined brass LED lantern powered by laptop USB-C.',
    description:
      'Machined brass cylinder housing an acid-etched opal glass diffuser that casts a warm 360-degree halo beside your laptop or mobile dock. Runs cordless for 14 hours or directly over braided USB-C.',
    basePrice: 9000,
    engravingFee: 800,
    giftWrapFee: 500,
    leadTimeDays: 2,
    availability: 'Small Batch',
    imageUrl: '/src/assets/images/product_brass_desk_led_1796144527432.jpg',
    flashOfferRate: FLASH_OFFER_DISCOUNT_RATE,
    isTopFeatured: true,
    finishes: [
      { id: 'satin-brass', name: 'Satin Brushed Brass & Opal', swatchHex: '#B6924E', priceDelta: 0 },
      { id: 'aged-bronze', name: 'Aged Bronze & Warm Opal', swatchHex: '#6B523B', priceDelta: 600 },
    ],
    deviceOptions: ['USB-C Laptop & Adapter Powered', 'USB-C + Wireless Qi Base Edition'],
    craftSpecs: [
      '3-stage capacitive touch dimming (15% / 50% / 100%)',
      '2600mAh internal cell with 14h cordless runtime',
      'Weighted machined brass base with cork desk pad',
    ],
  },
  {
    id: 'bridle-mobile-sling-grip',
    slug: 'bridle-mobile-sling-grip',
    name: 'Bridle MagSafe Mobile Grip & Sling',
    category: 'desk',
    categoryLabel: 'Desk & Carry',
    tagline: 'Hand-stitched bridle leather magnetic mobile stand with braided wrist lanyard.',
    description:
      'Vegetable-tanned full-grain bridle leather stitched over an N52 magnetic ring and solid brass hinge. Folds flat in your pocket, props vertically or horizontally on any desk, and locks to a hand-braided leather tether.',
    basePrice: 5500,
    engravingFee: 700,
    giftWrapFee: 400,
    leadTimeDays: 2,
    availability: 'In Stock',
    imageUrl: '/src/assets/images/product_mobile_leather_grip_1796144527639.jpg',
    flashOfferRate: FLASH_OFFER_DISCOUNT_RATE,
    isTopFeatured: true,
    finishes: [
      { id: 'pine-chestnut', name: 'Forest Pine & Chestnut Bridle', swatchHex: '#1E4D3B', priceDelta: 0 },
      { id: 'saddle-brass', name: 'Natural Saddle & Brass', swatchHex: '#8C532C', priceDelta: 0 },
    ],
    deviceOptions: ['MagSafe iPhone & Magnetic Cases', 'Universal Adhesive Ring + Any Mobile'],
    craftSpecs: [
      'Dual-axis solid brass hinge for portrait or landscape stand',
      'Hand-plaited 8-strand bridle leather wrist strap',
      '1.2kg magnetic shear hold for secure one-hand grip',
    ],
  },
  {
    id: 'kanso-studio-airbuds',
    slug: 'kanso-studio-airbuds',
    name: 'Kanso Studio AirBuds Pro',
    category: 'airbuds',
    categoryLabel: 'AirBuds & Audio',
    tagline: 'Hand-lacquered walnut acoustic inlays with saddle leather charging case.',
    description:
      'Custom-tuned 11mm beryllium drivers housed in matte obsidian shells with hand-finished American walnut faceplates. Includes a vegetable-tanned saddle leather wireless charging case stamped to order.',
    basePrice: 18000,
    engravingFee: 1000,
    giftWrapFee: 500,
    leadTimeDays: 3,
    availability: 'Made to Order',
    imageUrl: '/src/assets/images/product_airbuds_walnut_1796142512371.jpg',
    finishes: [
      { id: 'walnut-cognac', name: 'Walnut & Cognac Bridle', swatchHex: '#6E472B', priceDelta: 0 },
      { id: 'ebony-pine', name: 'Smoked Oak & Forest Pine', swatchHex: '#1E4D3B', priceDelta: 1000 },
      { id: 'ash-obsidian', name: 'Charred Ash & Slate', swatchHex: '#2C2C2A', priceDelta: 500 },
    ],
    deviceOptions: ['Universal Bluetooth 5.4 (ANC)', 'Studio Lossless USB-C Dongle Kit'],
    craftSpecs: [
      '38h combined battery with Qi wireless leather dock',
      'Hybrid 42dB adaptive noise cancellation',
      'Hand-waxed saddle stitch charging case',
    ],
  },
  {
    id: 'gan-65w-linen-charger',
    slug: 'gan-65w-linen-charger',
    name: '65W GaN Brass & Linen Charger',
    category: 'chargers',
    categoryLabel: 'Chargers & Docks',
    tagline: 'Ceramic-matte 65W dual USB-C GaN brick paired with hand-braided linen cable.',
    description:
      'Precision-machined solid brass bezel around a cool-running 65W Gallium Nitride power module. Paired with a 2-meter Belgian flax linen braided 100W PD cable and vegetable-tanned cord strap.',
    basePrice: 7500,
    engravingFee: 800,
    giftWrapFee: 500,
    leadTimeDays: 2,
    availability: 'In Stock',
    imageUrl: '/src/assets/images/product_gan_charger_1796142513021.jpg',
    finishes: [
      { id: 'bone-brass', name: 'Bone Ceramic & Brushed Brass', swatchHex: '#D9D2C5', priceDelta: 0 },
      { id: 'charcoal-brass', name: 'Matte Slate & Aged Brass', swatchHex: '#3A3A38', priceDelta: 500 },
      { id: 'pine-brass', name: 'Forest Ceramic & Satin Brass', swatchHex: '#1E4D3B', priceDelta: 500 },
    ],
    deviceOptions: ['India BIS Plug (Type C/D) + USB-C', 'Universal Travel Adapter Kit', 'USB-C to MagSafe / Lightning Combo'],
    craftSpecs: [
      'Dual USB-C PD 3.0 + PPS fast charging up to 65W',
      'Hand-loomed 2.0m anti-fray Belgian linen jacket',
      'Solid brass snap cord keeper included',
    ],
  },
  {
    id: 'walnut-magsafe-valet',
    slug: 'walnut-magsafe-valet',
    name: 'Turned Walnut 3-in-1 Valet Dock',
    category: 'chargers',
    categoryLabel: 'Chargers & Docks',
    tagline: 'Hand-turned solid black walnut stand with weighted solid brass plinth.',
    description:
      'Lathe-turned from kiln-dried American black walnut and anchored by a 680g machined brass base. Charges your smartphone magnetically at 15W alongside dedicated watch and AirBuds induction pads.',
    basePrice: 12000,
    engravingFee: 1200,
    giftWrapFee: 700,
    leadTimeDays: 4,
    availability: 'Made to Order',
    imageUrl: '/src/assets/images/product_mag_dock_1796142513564.jpg',
    finishes: [
      { id: 'american-walnut', name: 'American Black Walnut & Brass', swatchHex: '#593B28', priceDelta: 0 },
      { id: 'smoked-white-oak', name: 'Fumed White Oak & Bronze', swatchHex: '#7A634E', priceDelta: 800 },
      { id: 'ebonized-ash', name: 'Ebonized Ash & Brushed Steel', swatchHex: '#232321', priceDelta: 800 },
    ],
    deviceOptions: ['MagSafe iPhone + Watch + AirBuds', 'Qi2 Android + Watch + AirBuds'],
    craftSpecs: [
      'Qi2 15W certified magnetic alignment array',
      'Hand-rubbed Danish tung oil satin finish',
      'Includes 2m braided power cable and 30W adapter',
    ],
  },
  {
    id: 'saddle-armor-case',
    slug: 'saddle-armor-case',
    name: 'Saddle-Stitched Armor Case',
    category: 'cases',
    categoryLabel: 'Protective Cases',
    tagline: 'Vegetable-tanned full-grain leather bonded to an aramid shock frame.',
    description:
      'Hand-skived Tuscan bridle leather stitched at 7 stitches per inch over a slim recycled aramid impact shell. Finished with a CNC-machined brass camera collar and micro-suede lining.',
    basePrice: 6500,
    engravingFee: 900,
    giftWrapFee: 500,
    leadTimeDays: 2,
    availability: 'Made to Order',
    imageUrl: '/src/assets/images/product_leather_case_1796142512631.jpg',
    finishes: [
      { id: 'forest-pine', name: 'Forest Pine & Brushed Brass', swatchHex: '#1E4D3B', priceDelta: 0 },
      { id: 'chestnut-bridle', name: 'Chestnut Bridle & Brass', swatchHex: '#7B4628', priceDelta: 0 },
      { id: 'obsidian-gunmetal', name: 'Obsidian Leather & Gunmetal', swatchHex: '#1D1D1C', priceDelta: 400 },
    ],
    deviceOptions: ['iPhone 16 Pro / Pro Max', 'iPhone 15 Pro', 'Google Pixel 9 Pro', 'Galaxy S25 Ultra'],
    craftSpecs: [
      '2.4m drop-tested aerospace aramid internal core',
      'Integrated N52 MagSafe & Qi2 magnetic ring',
      'Custom 24k gold or blind deboss monogramming',
    ],
  },
  {
    id: 'stoneware-folio-set',
    slug: 'stoneware-folio-set',
    name: 'Stoneware Tray & Canvas Folio',
    category: 'desk',
    categoryLabel: 'Desk & Carry',
    tagline: 'Wheel-pressed stoneware catchall paired with a waxed canvas tech organizer.',
    description:
      'A complete desk and travel carry pairing: a speckled stoneware tray shaped for chargers, watches, and AirBuds, bundled with a Halley Stevensons waxed cotton folio featuring saddle leather pockets.',
    basePrice: 9500,
    engravingFee: 900,
    giftWrapFee: 600,
    leadTimeDays: 3,
    availability: 'Small Batch',
    imageUrl: '/src/assets/images/product_ceramic_folio_1796142512587.jpg',
    finishes: [
      { id: 'olive-wax-bone', name: 'Field Olive Canvas & Bone Clay', swatchHex: '#5C6148', priceDelta: 0 },
      { id: 'slate-wax-ash', name: 'Storm Slate Canvas & Charcoal Clay', swatchHex: '#3E4246', priceDelta: 500 },
    ],
    deviceOptions: ['Standard 9" Travel Folio + Tray', 'Compact Pocket Folio + Tray'],
    craftSpecs: [
      '12oz Scottish dry-waxed cotton canvas exterior',
      'Solid brass snap closures & leather cable loops',
      'High-fired stoneware glazed with food-safe matte silica',
    ],
  },
  {
    id: 'heritage-airbuds-shell',
    slug: 'heritage-airbuds-shell',
    name: 'Heritage Bridle AirBuds Shell',
    category: 'airbuds',
    categoryLabel: 'AirBuds & Audio',
    tagline: 'Hand-molded bridle leather protective shell with solid brass lanyard clip.',
    description:
      'Wet-molded around precision hardwood lasts for a glove-tight fit over your existing AirPods or AirBuds charging case. Features visible LED charge port aperture and wireless pass-through.',
    basePrice: 4900,
    engravingFee: 800,
    giftWrapFee: 500,
    leadTimeDays: 2,
    availability: 'In Stock',
    svgVariant: 'airbuds-shell',
    finishes: [
      { id: 'saddle-tan', name: 'Natural Saddle Tan', swatchHex: '#9C6234', priceDelta: 0 },
      { id: 'pine-green', name: 'British Racing Pine', swatchHex: '#1E4D3B', priceDelta: 400 },
      { id: 'espresso', name: 'Dark Espresso Bridle', swatchHex: '#3D271D', priceDelta: 0 },
    ],
    deviceOptions: ['AirPods Pro (Gen 1 & 2)', 'AirPods 4 / Gen 3', 'Kanso Studio AirBuds'],
    craftSpecs: [
      '2.0mm full-grain English bridle leather',
      'Zero adhesive friction-fit with micro-velvet interior',
      'Removable solid brass carabiner ring',
    ],
  },
  {
    id: 'cork-merino-sleeve',
    slug: 'cork-merino-sleeve',
    name: 'Carved Cork & Merino Sleeve',
    category: 'cases',
    categoryLabel: 'Protective Cases',
    tagline: 'Portuguese smoked cork protective laptop sleeve lined with 3mm merino felt.',
    description:
      'Naturally water-repellent harvested cork exterior bonded to thick German merino wool felt to cushion laptops and tablets without bulk. Includes a magnetic leather charger & pen pocket.',
    basePrice: 8000,
    engravingFee: 900,
    giftWrapFee: 600,
    leadTimeDays: 3,
    availability: 'Made to Order',
    svgVariant: 'cork-sleeve',
    finishes: [
      { id: 'smoked-cork', name: 'Smoked Cork & Charcoal Wool', swatchHex: '#6F5B4B', priceDelta: 0 },
      { id: 'natural-cork', name: 'Natural Cork & Oatmeal Wool', swatchHex: '#B89D7A', priceDelta: 0 },
    ],
    deviceOptions: ['14" MacBook Pro / Air', '16" MacBook Pro', '13" iPad Pro / Tablet'],
    craftSpecs: [
      '100% sustainably harvested Portuguese bark cork',
      '3mm dense merino wool shock-dampening liner',
      'Integrated concealed magnetic closure',
    ],
  },
];

export function computeBuildOriginalUnitPrice(
  product: Product,
  finishId: string,
  engraving: string,
  giftWrap: boolean
): number {
  const finish = product.finishes.find((f) => f.id === finishId) ?? product.finishes[0];
  const hasEngraving = engraving.trim().length > 0;
  return (
    product.basePrice +
    (finish ? finish.priceDelta : 0) +
    (hasEngraving ? product.engravingFee : 0) +
    (giftWrap ? product.giftWrapFee : 0)
  );
}

export function getProductOfferRate(product: Product, flashActive = true): number {
  if (flashActive && typeof product.fixedFlashPrice === 'number' && product.basePrice > 0) {
    return Number((1 - product.fixedFlashPrice / product.basePrice).toFixed(4));
  }
  if (flashActive && typeof product.flashOfferRate === 'number') {
    return product.flashOfferRate;
  }
  return OFFER_DISCOUNT_RATE;
}

export function computeOfferPrice(
  originalAmount: number,
  discountRate: number = OFFER_DISCOUNT_RATE
): number {
  return Number((originalAmount * (1 - discountRate)).toFixed(2));
}

export function computeProductDisplayPrice(product: Product, flashActive = true): number {
  if (flashActive && typeof product.fixedFlashPrice === 'number') {
    return product.fixedFlashPrice;
  }
  return computeOfferPrice(product.basePrice, getProductOfferRate(product, flashActive));
}

export function computeBuildUnitPrice(
  product: Product,
  finishId: string,
  engraving: string,
  giftWrap: boolean,
  flashActive = true
): number {
  const finish = product.finishes.find((f) => f.id === finishId) ?? product.finishes[0];
  const hasEngraving = engraving.trim().length > 0;

  if (flashActive && typeof product.fixedFlashPrice === 'number') {
    const extrasOriginal =
      (finish ? finish.priceDelta : 0) +
      (hasEngraving ? product.engravingFee : 0) +
      (giftWrap ? product.giftWrapFee : 0);
    return Number((product.fixedFlashPrice + computeOfferPrice(extrasOriginal, OFFER_DISCOUNT_RATE)).toFixed(2));
  }

  const rate = getProductOfferRate(product, flashActive);
  return computeOfferPrice(
    computeBuildOriginalUnitPrice(product, finishId, engraving, giftWrap),
    rate
  );
}

export function computeOrderTax(
  items: Array<{ productId: string; lineTotal: number }>,
  products: Product[],
  flashActive = true
): number {
  const taxableSubtotal = items.reduce((sum, item) => {
    const product = products.find((p) => p.id === item.productId);
    const isGstInclusiveOneRupee =
      flashActive && typeof product?.fixedFlashPrice === 'number' && product.fixedFlashPrice <= 1;
    return isGstInclusiveOneRupee ? sum : sum + item.lineTotal;
  }, 0);
  return Number((taxableSubtotal * 0.08).toFixed(2));
}

export function formatINR(amount: number): string {
  const rounded = Number(amount.toFixed(2));
  const isInt = Math.abs(rounded - Math.round(rounded)) < 0.005;
  return rounded.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: isInt ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
