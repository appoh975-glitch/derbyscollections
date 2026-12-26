import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { findOrder, markOrderPaid } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json({ received: true, mode: "unconfigured" });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature") || "";
  const expected = crypto
    .createHmac("sha512", secretKey)
    .update(rawBody)
    .digest("hex");

  if (signature !== expected) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const event = JSON.parse(rawBody);
    if (event.event === "charge.success") {
      const ref = String(event.data?.reference || "");
      const metaOrderId = String(event.data?.metadata?.orderId || "");
      const matches = await findOrder(metaOrderId || ref);
      const order = matches[0];
      if (order && event.data?.amount >= Math.round(order.total * 100)) {
        await markOrderPaid(order.id, ref, "paid");
      }
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }
}
