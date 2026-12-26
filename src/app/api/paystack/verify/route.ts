import { NextRequest, NextResponse } from "next/server";
import { findOrder, markOrderPaid } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const reference = req.nextUrl.searchParams.get("reference") || "";
  if (!reference) {
    return NextResponse.json(
      { verified: false, error: "Missing reference" },
      { status: 400 }
    );
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  const matches = await findOrder(reference);
  const order = matches[0] || null;

  if (!secretKey) {
    return NextResponse.json({
      verified: Boolean(order && order.paymentStatus !== "unpaid"),
      order,
    });
  }

  try {
    const psRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
        cache: "no-store",
      }
    );
    const psData = await psRes.json();

    if (psRes.ok && psData.status && psData.data?.status === "success") {
      const orderId = psData.data.metadata?.orderId || order?.id;
      if (orderId) {
        const expectedPesewas = order ? Math.round(order.total * 100) : 0;
        if (!order || psData.data.amount >= expectedPesewas) {
          const updated = await markOrderPaid(orderId, reference, "paid");
          return NextResponse.json({ verified: true, order: updated });
        }
      }
    }

    return NextResponse.json({ verified: false, order });
  } catch {
    return NextResponse.json({ verified: false, order }, { status: 500 });
  }
}
