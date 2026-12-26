import { NextResponse } from "next/server";
import { getStoreDb } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getStoreDb();
  const { adminPin: _hiddenPin, ...publicSettings } = db.settings;
  void _hiddenPin;
  return NextResponse.json({
    products: db.products,
    settings: publicSettings,
  });
}
