"use client";

import { Order, Product } from "@/types/store";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

const firedOrders = new Set<string>();

function safeFbq(...args: unknown[]) {
  try {
    if (typeof window !== "undefined" && typeof window.fbq === "function") {
      window.fbq(...args);
    }
  } catch {
    // Non-blocking
  }
}

export function trackPixelViewContent(product: Product) {
  if (!product) return;
  safeFbq("track", "ViewContent", {
    content_ids: [product.slug || product.id],
    content_name: product.name,
    content_category: product.collectionLabel,
    content_type: "product",
    value: Number(product.retailPrice || 0),
    currency: "GHS",
  });
}

export function trackPixelAddToCart(product: Product, quantity = 1) {
  if (!product) return;
  const qty = Math.max(1, Number(quantity) || 1);
  safeFbq("track", "AddToCart", {
    content_ids: [product.slug || product.id],
    content_name: product.name,
    content_category: product.collectionLabel,
    content_type: "product",
    num_items: qty,
    value: Number(product.retailPrice || 0) * qty,
    currency: "GHS",
  });
}

export function trackPixelInitiateCheckout(
  items: Array<{ slug: string; productId: string; quantity: number }>,
  subtotal: number
) {
  if (!items || items.length === 0) return;
  const numItems = items.reduce((sum, i) => sum + Number(i.quantity || 1), 0);
  safeFbq("track", "InitiateCheckout", {
    content_ids: items.map((i) => i.slug || i.productId),
    content_type: "product",
    num_items: numItems,
    value: Number(subtotal || 0),
    currency: "GHS",
  });
}

export function trackPixelOrderCompleted(order: Order) {
  if (!order) return;
  const isPaid = order.paymentStatus === "paid";
  const dedupeKey = `${order.id}:${isPaid ? "paid" : "lead"}`;
  if (firedOrders.has(dedupeKey)) return;
  firedOrders.add(dedupeKey);

  const payload = {
    content_ids: (order.items || []).map((i) => i.slug || i.productId),
    content_type: "product",
    num_items: Number(order.totalSets || 1),
    value: Number(order.total || 0),
    currency: "GHS",
  };

  if (isPaid) {
    safeFbq("track", "Purchase", payload, { eventID: order.id });
  } else {
    safeFbq("track", "Lead", payload, { eventID: `lead-${order.id}` });
  }
}
