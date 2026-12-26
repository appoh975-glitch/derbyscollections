import { CartItem, Order, PromoCode, StoreSettings } from "@/types/store";

export function evaluatePromoCode(
  rawCode: string,
  subtotal: number,
  deliveryFee: number,
  promoCodes: PromoCode[]
): {
  valid: boolean;
  code?: string;
  discount: number;
  waivesDelivery: boolean;
  message: string;
} {
  const clean = rawCode.trim().toUpperCase();
  if (!clean) {
    return { valid: false, discount: 0, waivesDelivery: false, message: "" };
  }
  const match = (promoCodes || []).find(
    (p) => p.active && p.code.trim().toUpperCase() === clean
  );
  if (!match) {
    return {
      valid: false,
      discount: 0,
      waivesDelivery: false,
      message: "Promo code not recognized or expired.",
    };
  }
  if (match.minSubtotal && subtotal < match.minSubtotal) {
    return {
      valid: false,
      discount: 0,
      waivesDelivery: false,
      message: `Minimum order of ${formatGHS(match.minSubtotal)} required for ${match.code}.`,
    };
  }
  if (match.type === "free_delivery") {
    return {
      valid: true,
      code: match.code,
      discount: deliveryFee,
      waivesDelivery: true,
      message: `${match.label} applied!`,
    };
  }
  if (match.type === "percent") {
    const discount = Math.round((subtotal * match.value) / 100);
    return {
      valid: true,
      code: match.code,
      discount,
      waivesDelivery: false,
      message: `${match.label} (-${formatGHS(discount)}) applied!`,
    };
  }
  const discount = Math.min(subtotal, Math.round(match.value));
  return {
    valid: true,
    code: match.code,
    discount,
    waivesDelivery: false,
    message: `${match.label} (-${formatGHS(discount)}) applied!`,
  };
}

export const GHANA_REGIONS = [
  { name: "Greater Accra", zone: "accra" as const },
  { name: "Ashanti (Kumasi)", zone: "major" as const },
  { name: "Western (Takoradi)", zone: "major" as const },
  { name: "Central (Cape Coast)", zone: "major" as const },
  { name: "Eastern (Koforidua)", zone: "major" as const },
  { name: "Northern (Tamale)", zone: "regional" as const },
  { name: "Volta (Ho)", zone: "regional" as const },
  { name: "Bono (Sunyani)", zone: "regional" as const },
  { name: "Bono East (Techiman)", zone: "regional" as const },
  { name: "Ahafo", zone: "regional" as const },
  { name: "Upper East (Bolgatanga)", zone: "regional" as const },
  { name: "Upper West (Wa)", zone: "regional" as const },
  { name: "Western North", zone: "regional" as const },
  { name: "Oti", zone: "regional" as const },
  { name: "Savannah", zone: "regional" as const },
  { name: "North East", zone: "regional" as const },
];

export function formatGHS(amount: number): string {
  return `GH₵ ${Math.round(amount).toLocaleString("en-GH")}`;
}

export function getDeliveryFee(
  regionName: string,
  deliveryType: "delivery" | "pickup",
  subtotal: number,
  settings: StoreSettings
): number {
  if (deliveryType === "pickup") return 0;
  if (subtotal >= settings.freeDeliveryThreshold) return 0;
  const found = GHANA_REGIONS.find((r) => r.name === regionName);
  if (!found || found.zone === "accra") return settings.accraDeliveryFee;
  if (found.zone === "major") return settings.majorCityDeliveryFee;
  return settings.regionalDeliveryFee;
}

export function calculateBagPricing(
  items: CartItem[],
  wholesaleMinSets: number
) {
  const totalSets = items.reduce((sum, i) => sum + i.quantity, 0);
  const isWholesale = totalSets >= wholesaleMinSets;
  const retailSubtotal = items.reduce(
    (sum, i) => sum + i.retailPrice * i.quantity,
    0
  );
  const subtotal = items.reduce(
    (sum, i) =>
      sum + (isWholesale ? i.wholesalePrice : i.retailPrice) * i.quantity,
    0
  );
  const savings = Math.max(0, retailSubtotal - subtotal);
  const setsNeededForWholesale = Math.max(0, wholesaleMinSets - totalSets);

  return {
    totalSets,
    isWholesale,
    pricingTier: (isWholesale ? "wholesale" : "retail") as
      | "retail"
      | "wholesale",
    retailSubtotal,
    subtotal,
    savings,
    setsNeededForWholesale,
  };
}

export function buildWhatsAppLink(phone: string, text: string): string {
  const cleanPhone = phone.replace(/[^\d]/g, "");
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
}

export function buildSingleItemWhatsAppMessage(params: {
  name: string;
  size: string;
  quantity: number;
  unitPrice: number;
  isWholesale: boolean;
  storeName: string;
}): string {
  const tier = params.isWholesale ? "WHOLESALE" : "RETAIL";
  const total = params.unitPrice * params.quantity;
  return [
    `Hello ${params.storeName}! I'd like to order:`,
    ``,
    `• Outfit: ${params.name}`,
    `• Size: ${params.size}`,
    `• Quantity: ${params.quantity} set(s) (${tier} rate)`,
    `• Unit Price: ${formatGHS(params.unitPrice)}`,
    `• Estimated Total: ${formatGHS(total)}`,
    ``,
    `Please confirm availability and delivery details.`,
  ].join("\n");
}

export function buildOrderWhatsAppMessage(order: Order, storeName: string): string {
  const lines = order.items.map(
    (item) =>
      `• ${item.name} — Size ${item.size} × ${item.quantity} (${formatGHS(
        item.lineTotal
      )})`
  );
  const paymentNote =
    order.paymentStatus === "paid"
      ? `PAID via Paystack (${order.paystackReference || "Verified"})`
      : order.paymentStatus === "demo_paid"
      ? `TEST PAYMENT CONFIRMED (${order.paystackReference || "Demo"})`
      : "WhatsApp / Mobile Money Confirmation";

  return [
    `*NEW ORDER — ${storeName.toUpperCase()}*`,
    `Order Ref: *${order.id}*`,
    `Tier: ${order.pricingTier.toUpperCase()} (${order.totalSets} set${
      order.totalSets > 1 ? "s" : ""
    })`,
    ``,
    `*Items:*`,
    ...lines,
    ``,
    `Subtotal: ${formatGHS(order.subtotal)}`,
    order.savings > 0 ? `Wholesale Savings: -${formatGHS(order.savings)}` : "",
    `Delivery (${
      order.deliveryType === "pickup" ? "Showroom Pickup" : order.region
    }): ${order.deliveryFee === 0 ? "FREE" : formatGHS(order.deliveryFee)}`,
    `*Grand Total: ${formatGHS(order.total)}*`,
    `Payment: ${paymentNote}`,
    ``,
    `*Customer Details:*`,
    `Name: ${order.customerName}`,
    `Phone: ${order.customerPhone}`,
    order.deliveryType === "delivery"
      ? `Location: ${order.city}, ${order.region} (${order.landmark}${
          order.digitalAddress ? ` · GPS: ${order.digitalAddress}` : ""
        })`
      : `Location: Showroom Pickup`,
    order.notes ? `Note: ${order.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildCustomerStatusWhatsApp(order: Order, storeName: string) {
  const statusMap: Record<Order["status"], string> = {
    pending: "has been received and is awaiting confirmation",
    paid: "payment is confirmed — we're preparing your pieces now",
    packing: "is currently being packed and quality-checked",
    dispatched: "is out for delivery! Our dispatch rider will call you shortly",
    delivered: "has been delivered — thank you for wearing Derby's Collection!",
    cancelled: "has been cancelled. Reach out anytime if you'd like to reorder",
  };
  return `Hello ${order.customerName}, update from ${storeName} on your order *${order.id}*: Your order ${statusMap[order.status]}.`;
}

export const SIZE_GUIDE_GHANA = [
  {
    size: "L",
    chestIn: '42–44"',
    waistIn: '32–34"',
    shirtLenIn: '28.5"',
    trouserLenIn: '40.5"',
    fitNote: "Relaxed tailored fit (approx. 70–82 kg)",
  },
  {
    size: "XL",
    chestIn: '45–47"',
    waistIn: '35–37"',
    shirtLenIn: '29.5"',
    trouserLenIn: '41.5"',
    fitNote: "Clean drape with comfort room (approx. 83–94 kg)",
  },
  {
    size: "2XL",
    chestIn: '48–50"',
    waistIn: '38–40"',
    shirtLenIn: '30.5"',
    trouserLenIn: '42.5"',
    fitNote: "Broad-shoulder relaxed cut (approx. 95–108 kg)",
  },
  {
    size: "3XL",
    chestIn: '51–54"',
    waistIn: '41–44"',
    shirtLenIn: '31.5"',
    trouserLenIn: '43.5"',
    fitNote: "Generous elastic drawstring waist (approx. 109–122 kg)",
  },
];
