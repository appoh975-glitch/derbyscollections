import { NextRequest, NextResponse } from "next/server";
import {
  getAdminDb,
  isSupabaseConfigured,
  listAdminPasskeys,
  runAdminMutation,
} from "@/lib/storage";
import {
  ADMIN_SECURITY_HEADERS,
  checkPinRateLimit,
  clearFailedPinAttempts,
  createAdminSessionToken,
  getClientIp,
  recordFailedPinAttempt,
  resolveAdminPinFromRequest,
} from "@/lib/adminSecurity";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const { pin, viaToken } = resolveAdminPinFromRequest(req);

  if (!viaToken) {
    const limit = checkPinRateLimit(ip);
    if (!limit.allowed) {
      const mins = Math.ceil(limit.retryAfterSeconds / 60);
      return NextResponse.json(
        {
          error: `Too many wrong PIN attempts. Locked for ${mins} minute${mins === 1 ? "" : "s"}.`,
          locked: true,
          retryAfterSeconds: limit.retryAfterSeconds,
        },
        { status: 429, headers: ADMIN_SECURITY_HEADERS }
      );
    }
  }

  const db = await getAdminDb(pin);
  if (!db) {
    if (!viaToken) {
      const fail = recordFailedPinAttempt(ip);
      return NextResponse.json(
        {
          error: fail.locked
            ? "Too many wrong PIN attempts. Admin locked for 15 minutes."
            : `Invalid Admin PIN (${fail.remaining} attempt${fail.remaining === 1 ? "" : "s"} left).`,
          locked: fail.locked,
          remainingAttempts: fail.remaining,
          retryAfterSeconds: fail.locked ? fail.retryAfterSeconds : 0,
        },
        { status: fail.locked ? 429 : 401, headers: ADMIN_SECURITY_HEADERS }
      );
    }
    return NextResponse.json(
      { error: "Admin session expired. Please unlock again." },
      { status: 401, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  clearFailedPinAttempts(ip);
  const session = createAdminSessionToken(pin, 12);
  const passkeys = await listAdminPasskeys();

  return NextResponse.json(
    {
      products: db.products,
      orders: db.orders,
      wholesaleInquiries: db.wholesaleInquiries,
      settings: db.settings,
      passkeys,
      sessionToken: session.token,
      sessionExpiresAt: session.expiresAt,
      meta: {
        storageMode: isSupabaseConfigured() ? "supabase" : "local",
        paystackConfigured: Boolean(process.env.PAYSTACK_SECRET_KEY),
      },
    },
    { headers: ADMIN_SECURITY_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const { pin, viaToken } = resolveAdminPinFromRequest(req);

  if (!viaToken) {
    const limit = checkPinRateLimit(ip);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Admin temporarily locked due to failed attempts." },
        { status: 429, headers: ADMIN_SECURITY_HEADERS }
      );
    }
  }

  try {
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "sync_to_supabase") {
      return NextResponse.json(
        {
          synced: isSupabaseConfigured(),
          message: isSupabaseConfigured()
            ? "Connected directly to live Supabase Postgres — all changes save automatically."
            : "Supabase environment variables are not configured yet.",
        },
        { headers: ADMIN_SECURITY_HEADERS }
      );
    }

    const { unauthorized, result } = await runAdminMutation(pin, action, body);
    if (unauthorized) {
      if (!viaToken) recordFailedPinAttempt(ip);
      return NextResponse.json(
        { error: "Invalid Admin session or PIN" },
        { status: 401, headers: ADMIN_SECURITY_HEADERS }
      );
    }

    // If admin changed their PIN in settings, issue a fresh session token for the new PIN
    let nextSessionToken: string | undefined;
    if (action === "save_settings" && body?.settings?.adminPin) {
      const newPin = String(body.settings.adminPin).trim();
      if (newPin) {
        nextSessionToken = createAdminSessionToken(newPin, 12).token;
      }
    }

    return NextResponse.json(
      { ...(result || { ok: true }), ...(nextSessionToken ? { sessionToken: nextSessionToken } : {}) },
      { headers: ADMIN_SECURITY_HEADERS }
    );
  } catch (err) {
    console.error("Admin API error:", err);
    return NextResponse.json(
      { error: "Admin action failed" },
      { status: 500, headers: ADMIN_SECURITY_HEADERS }
    );
  }
}
