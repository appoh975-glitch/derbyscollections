export type SizeCode = "L" | "XL" | "2XL" | "3XL";

export const ALL_SIZES: SizeCode[] = ["L", "XL", "2XL", "3XL"];

export type CollectionSlug =
  | "portrait"
  | "peacock"
  | "geometric"
  | "patchwork"
  | "resort"
  | "minimal";

export interface Product {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  collection: CollectionSlug;
  collectionLabel: string;
  colorName: string;
  colorHex: string;
  retailPrice: number; // GH₵ 270
  wholesalePrice: number; // GH₵ 240
  modelImage: string; // Transparent PNG cutout for Interactive Showroom
  rackImage: string; // Real studio rack photo
  description: string;
  details: string[];
  collarType: string;
  trouserStyle: string;
  stock: Record<SizeCode, number>;
  featuredInShowroom: boolean;
  isActive: boolean;
  badge?: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  colorName: string;
  size: SizeCode;
  quantity: number;
  rackImage: string;
  modelImage: string;
  retailPrice: number;
  wholesalePrice: number;
}

export type OrderStatus =
  | "pending"
  | "paid"
  | "packing"
  | "dispatched"
  | "delivered"
  | "cancelled";

export type PaymentMethod =
  | "paystack_momo"
  | "paystack_card"
  | "whatsapp_order";

export interface OrderItem {
  productId: string;
  slug: string;
  name: string;
  colorName: string;
  size: SizeCode;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  image?: string;
}

export interface PromoCode {
  code: string;
  type: "percent" | "fixed" | "free_delivery";
  value: number; // percent (e.g. 10) or GHS (e.g. 30) or 0 for free_delivery
  minSubtotal?: number;
  active: boolean;
  label: string;
}

export interface Order {
  id: string; // e.g. DC-2026-4821
  createdAt: string;
  updatedAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  region: string;
  city: string;
  landmark: string;
  digitalAddress?: string;
  deliveryType: "delivery" | "pickup";
  deliveryFee: number;
  pricingTier: "retail" | "wholesale";
  items: OrderItem[];
  totalSets: number;
  subtotal: number;
  savings: number;
  promoCode?: string;
  promoDiscount?: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: "unpaid" | "paid" | "demo_paid";
  paystackReference?: string;
  status: OrderStatus;
  notes?: string;
}

export interface WholesaleInquiry {
  id: string;
  createdAt: string;
  businessName: string;
  contactName: string;
  phone: string;
  city: string;
  totalSets: number;
  estimatedTotal: number;
  itemsSummary: string;
  notes?: string;
  status: "new" | "contacted" | "converted";
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  whatsappNumber: string; // 233...
  city: string;
  pickupAddress: string;
  instagramHandle: string;
  tiktokHandle: string;
  announcementText: string;
  wholesaleMinSets: number;
  defaultRetailPrice: number;
  defaultWholesalePrice: number;
  accraDeliveryFee: number;
  majorCityDeliveryFee: number;
  regionalDeliveryFee: number;
  freeDeliveryThreshold: number;
  adminPin: string;
  defaultShowroomLighting: "evening" | "daylight";
  showroomAutoplay: boolean;
  promoCodes: PromoCode[];
}

export interface StoreDatabase {
  products: Product[];
  orders: Order[];
  wholesaleInquiries: WholesaleInquiry[];
  settings: StoreSettings;
}
