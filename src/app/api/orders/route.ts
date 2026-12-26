import { NextRequest, NextResponse } from "next/server";
import { evaluatePromoCode, getDeliveryFee } from "@/lib/ghana";
import {
  createOrder,
  findOrder,
  generateOrderCode,
  getStoreDb,
} from "@/lib/storage";
import { Order, OrderItem, PaymentMethod, SizeCode } from "@/types/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") || "";
  if (!q.trim()) {
    return NextResponse.json({ orders: [] });
  }
  const orders = await findOrder(q);
  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = await getStoreDb();
    const settings = db.settings;

    const rawItems: { productId: string; size: SizeCode; quantity: number }[] =
      Array.isArray(body.items) ? body.items : [];

    if (rawItems.length === 0) {
      return NextResponse.json(
        { error: "Cart cannot be empty." },
        { status: 400 }
      );
    }

    const totalSets = rawItems.reduce(
      (sum, i) => sum + Math.max(1, Number(i.quantity) || 1),
      0
    );
    const isWholesale = totalSets >= settings.wholesaleMinSets;

    let retailSubtotal = 0;
    let subtotal = 0;
    const verifiedItems: OrderItem[] = [];

    for (const reqItem of rawItems) {
      const product = db.products.find((p) => p.id === reqItem.productId);
      if (!product) {
        return NextResponse.json(
          { error: `Unknown product: ${reqItem.productId}` },
          { status: 400 }
        );
      }
      const qty = Math.max(1, Math.min(200, Math.floor(Number(reqItem.quantity) || 1)));
      const unitPrice = isWholesale ? product.wholesalePrice : product.retailPrice;
      const lineTotal = unitPrice * qty;
      retailSubtotal += product.retailPrice * qty;
      subtotal += lineTotal;
      verifiedItems.push({
        productId: product.id,
        slug: product.slug,
        name: product.name,
        colorName: product.colorName,
        size: reqItem.size,
        quantity: qty,
        unitPrice,
        lineTotal,
      });
    }

    const deliveryType =
      body.deliveryType === "pickup" ? "pickup" : "delivery";
    const region = String(body.region || "Greater Accra");
    let deliveryFee = getDeliveryFee(region, deliveryType, subtotal, settings);
    const promoResult = evaluatePromoCode(
      String(body.promoCode || ""),
      subtotal,
      deliveryFee,
      settings.promoCodes || []
    );
    let promoDiscount = 0;
    if (promoResult.valid) {
      if (promoResult.waivesDelivery) {
        deliveryFee = 0;
      } else {
        promoDiscount = promoResult.discount;
      }
    }
    const total = Math.max(0, subtotal - promoDiscount + deliveryFee);
    const savings = Math.max(0, retailSubtotal - subtotal);

    const paymentMethod: PaymentMethod =
      body.paymentMethod === "paystack_card" ||
      body.paymentMethod === "whatsapp_order"
        ? body.paymentMethod
        : "paystack_momo";

    const now = new Date().toISOString();
    const order: Order = {
      id: generateOrderCode(),
      createdAt: now,
      updatedAt: now,
      customerName: String(body.customerName || "").trim(),
      customerPhone: String(body.customerPhone || "").trim(),
      customerEmail: body.customerEmail ? String(body.customerEmail).trim() : undefined,
      region,
      city: String(body.city || region).trim(),
      landmark: String(body.landmark || "").trim(),
      digitalAddress: body.digitalAddress
        ? String(body.digitalAddress).trim()
        : undefined,
      deliveryType,
      deliveryFee,
      pricingTier: isWholesale ? "wholesale" : "retail",
      items: verifiedItems,
      totalSets,
      subtotal,
      savings,
      promoCode: promoResult.valid ? promoResult.code : undefined,
      promoDiscount: promoDiscount > 0 ? promoDiscount : undefined,
      total,
      paymentMethod,
      paymentStatus: "unpaid",
      status: "pending",
      notes: body.notes ? String(body.notes).trim() : undefined,
    };

    if (!order.customerName || !order.customerPhone) {
      return NextResponse.json(
        { error: "Customer name and phone number are required." },
        { status: 400 }
      );
    }

    const saved = await createOrder(order);
    return NextResponse.json({ order: saved }, { status: 201 });
  } catch (err) {
    console.error("Order creation error:", err);
    return NextResponse.json(
      { error: "Failed to create order." },
      { status: 500 }
    );
  }
}
