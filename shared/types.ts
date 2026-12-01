export type ProductCategory =
  | 'care'
  | 'devices'
  | 'lighting'
  | 'airbuds'
  | 'chargers'
  | 'cases'
  | 'desk';

export interface ProductFinish {
  id: string;
  name: string;
  swatchHex: string;
  priceDelta: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: ProductCategory;
  categoryLabel: string;
  tagline: string;
  description: string;
  basePrice: number;
  engravingFee: number;
  giftWrapFee: number;
  leadTimeDays: number;
  availability: 'Made to Order' | 'In Stock' | 'Small Batch';
  imageUrl?: string;
  svgVariant?: 'airbuds-shell' | 'cork-sleeve';
  flashOfferRate?: number;
  fixedFlashPrice?: number;
  isTopFeatured?: boolean;
  finishes: ProductFinish[];
  deviceOptions: string[];
  craftSpecs: string[];
}

export interface CustomBuildConfig {
  productId: string;
  finishId: string;
  deviceOption: string;
  engraving: string;
  giftWrap: boolean;
}

export interface CartItem extends CustomBuildConfig {
  id: string;
  quantity: number;
}

export type OrderStage =
  | 'payment_verified'
  | 'artisan_crafting'
  | 'quality_inspection'
  | 'shipped'
  | 'delivered';

export interface OrderTimelineEvent {
  stage: OrderStage;
  title: string;
  detail: string;
  timestamp: string;
  location: string;
  completed: boolean;
}

export interface OrderItemSnapshot {
  productId: string;
  productName: string;
  categoryLabel: string;
  imageUrl?: string;
  svgVariant?: 'airbuds-shell' | 'cork-sleeve';
  finishName: string;
  finishHex: string;
  deviceOption: string;
  engraving: string;
  giftWrap: boolean;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface ShippingAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface SavedPaymentMethod {
  id: string;
  type: 'card' | 'upi' | 'wallet';
  label: string;
  detail: string;
  isDefault: boolean;
}

export interface SavedBuild extends CustomBuildConfig {
  id: string;
  savedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  preferredMonogram: string;
  preferredMaterial: string;
  orderAlerts: boolean;
  addresses: ShippingAddress[];
  savedPaymentMethods: SavedPaymentMethod[];
  savedBuilds: SavedBuild[];
  createdAt: string;
}

export type OnlinePaymentMethod =
  | 'card'
  | 'upi'
  | 'paytm'
  | 'phonepe'
  | 'apple_pay'
  | 'google_pay'
  | 'stripe_checkout';

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: ShippingAddress;
  items: OrderItemSnapshot[];
  subtotal: number;
  shippingFee: number;
  tax: number;
  total: number;
  paymentMethod: OnlinePaymentMethod;
  paymentBrandLabel: string;
  paymentStatus: 'pending' | 'paid';
  codAllowed: false;
  transactionId: string;
  stage: OrderStage;
  artisanName: string;
  carrierName: string;
  trackingCode: string;
  estimatedDelivery: string;
  timeline: OrderTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}
