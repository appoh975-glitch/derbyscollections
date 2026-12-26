import { NextRequest, NextResponse } from "next/server";
import {
  getAdminDb,
  isSupabaseConfigured,
  runAdminMutation,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const pin = req.headers.get("x-admin-pin") || "";
  const db = await getAdminDb(pin);
  if (!db) {
    return NextResponse.json({ error: "Invalid Admin PIN" }, { status: 401 });
  }
  return NextResponse.json({
    products: db.products,
    orders: db.orders,
    wholesaleInquiries: db.wholesaleInquiries,
    settings: db.settings,
    meta: {
      storageMode: isSupabaseConfigured() ? "supabase" : "local",
      paystackConfigured: Boolean(process.env.PAYSTACK_SECRET_KEY),
    },
  });
}

export async function POST(req: NextRequest) {
  const pin = req.headers.get("x-admin-pin") || "";
  try {
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "sync_to_supabase") {
      return NextResponse.json({
        synced: isSupabaseConfigured(),
        message: isSupabaseConfigured()
          ? "Connected directly to live Supabase Postgres — all changes save automatically."
          : "Supabase environment variables are not configured yet.",
      });
    }

    const { unauthorized, result } = await runAdminMutation(pin, action, body);
    if (unauthorized) {
      return NextResponse.json({ error: "Invalid Admin PIN" }, { status: 401 });
    }
    return NextResponse.json(result || { ok: true });
  } catch (err) {
    console.error("Admin API error:", err);
    return NextResponse.json({ error: "Admin action failed" }, { status: 500 });
  }
}
