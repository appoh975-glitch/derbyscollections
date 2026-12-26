import { NextRequest, NextResponse } from "next/server";
import { createWholesaleInquiry } from "@/lib/storage";
import { WholesaleInquiry } from "@/types/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const inquiry: WholesaleInquiry = {
      id: `WH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString(),
      businessName: String(body.businessName || body.contactName || "Reseller").trim(),
      contactName: String(body.contactName || "").trim(),
      phone: String(body.phone || "").trim(),
      city: String(body.city || "Accra").trim(),
      totalSets: Number(body.totalSets) || 3,
      estimatedTotal: Number(body.estimatedTotal) || 720,
      itemsSummary: String(body.itemsSummary || "Bulk inquiry"),
      notes: body.notes ? String(body.notes).trim() : undefined,
      status: "new",
    };

    if (!inquiry.contactName || !inquiry.phone) {
      return NextResponse.json(
        { error: "Contact name and phone number are required." },
        { status: 400 }
      );
    }

    const saved = await createWholesaleInquiry(inquiry);
    return NextResponse.json({ inquiry: saved }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Could not save wholesale inquiry." },
      { status: 500 }
    );
  }
}
