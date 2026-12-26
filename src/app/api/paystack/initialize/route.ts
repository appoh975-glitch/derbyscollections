import { NextRequest, NextResponse } from "next/server";
import { findOrder, markOrderPaid } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orderId = String(body.orderId || "");
    const email = String(body.email || "orders@derbyscollection.gh");
    const channel = body.channel === "card" ? "card" : "mobile_money";

    const matches = await findOrder(orderId);
    const order = matches.find((o) => o.id === orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    const reference = `${order.id}-${Date.now().toString().slice(-5)}`;

    if (secretKey) {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;

      const psRes = await fetch(
        "https://api.paystack.co/transaction/initialize",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${secretKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            amount: Math.round(order.total * 100),
            currency: "GHS",
            reference,
            channels:
              channel === "mobile_money"
                ? ["mobile_money", "card"]
                : ["card", "mobile_money"],
            callback_url: `${siteUrl}/track?ref=${encodeURIComponent(order.id)}`,
            metadata: {
              orderId: order.id,
              customerName: order.customerName,
              customerPhone: order.customerPhone,
              pricingTier: order.pricingTier,
              totalSets: order.totalSets,
            },
          }),
        }
      );

      const psData = await psRes.json();
      if (!psRes.ok || !psData.status) {
        return NextResponse.json(
          { error: psData.message || "Paystack rejected initialization." },
          { status: 502 }
        );
      }

      await markOrderPaid(order.id, reference, "unpaid");
      return NextResponse.json({
        authorization_url: psData.data.authorization_url,
        reference: psData.data.reference,
      });
    }

    const updated = await markOrderPaid(
      order.id,
      `DEMO-${reference}`,
      "demo_paid"
    );

    return NextResponse.json({
      demoMode: true,
      order: updated,
    });
  } catch (err) {
    console.error("Paystack init error:", err);
    return NextResponse.json(
      { error: "Unable to initialize Paystack payment." },
      { status: 500 }
    );
  }
}
