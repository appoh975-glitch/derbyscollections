import fs from "fs";
import path from "path";
import { DEFAULT_SETTINGS, INITIAL_PRODUCTS } from "@/lib/catalog";
import {
  Order,
  OrderStatus,
  Product,
  StoreDatabase,
  StoreSettings,
  WholesaleInquiry,
} from "@/types/store";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "store-runtime.json");

function createInitialDb(): StoreDatabase {
  return {
    products: INITIAL_PRODUCTS,
    orders: [],
    wholesaleInquiries: [],
    settings: DEFAULT_SETTINGS,
  };
}

function ensureLocalFile(): StoreDatabase {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      const seed = createInitialDb();
      fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), "utf8");
      return seed;
    }
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
    return {
      products:
        parsed.products && parsed.products.length > 0
          ? parsed.products
          : INITIAL_PRODUCTS,
      orders: parsed.orders || [],
      wholesaleInquiries: parsed.wholesaleInquiries || [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    };
  } catch {
    return createInitialDb();
  }
}

function writeLocalFile(db: StoreDatabase): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), "utf8");
  } catch {
    // Vercel serverless filesystem is read-only; Supabase persists in production
  }
}

function getSupabaseKey(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  );
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && getSupabaseKey());
}

async function supabaseRpc<T = unknown>(
  fnName: string,
  args: Record<string, unknown> = {}
): Promise<T> {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const apiKey = getSupabaseKey();
  const res = await fetch(`${baseUrl}/rest/v1/rpc/${fnName}`, {
    method: "POST",
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) {
    const errText = await res.text();
    const err = new Error(`Supabase RPC ${fnName} (${res.status}): ${errText}`);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export async function getStoreDb(): Promise<StoreDatabase> {
  if (isSupabaseConfigured()) {
    try {
      const pub = await supabaseRpc<{
        products: Product[];
        settings: Partial<StoreSettings>;
      }>("derbys_get_public_store");

      return {
        products:
          pub?.products && pub.products.length > 0
            ? pub.products
            : INITIAL_PRODUCTS,
        orders: [],
        wholesaleInquiries: [],
        settings: {
          ...DEFAULT_SETTINGS,
          ...(pub?.settings || {}),
          promoCodes:
            pub?.settings?.promoCodes && pub.settings.promoCodes.length > 0
              ? pub.settings.promoCodes
              : DEFAULT_SETTINGS.promoCodes,
        },
      };
    } catch (err) {
      console.warn("Supabase public store RPC failed, falling back:", err);
    }
  }
  return ensureLocalFile();
}

export async function getAdminDb(pin: string): Promise<StoreDatabase | null> {
  if (isSupabaseConfigured()) {
    try {
      const data = await supabaseRpc<{
        products: Product[];
        orders: Order[];
        wholesaleInquiries: WholesaleInquiry[];
        settings: Partial<StoreSettings>;
      }>("derbys_admin_get", { p_pin: pin });

      return {
        products:
          data?.products && data.products.length > 0
            ? data.products
            : INITIAL_PRODUCTS,
        orders: data?.orders || [],
        wholesaleInquiries: data?.wholesaleInquiries || [],
        settings: { ...DEFAULT_SETTINGS, ...(data?.settings || {}) },
      };
    } catch (err) {
      const status = (err as Error & { status?: number }).status;
      if (status === 401 || status === 403 || String(err).includes("42501")) {
        return null;
      }
      console.warn("Supabase admin get failed:", err);
    }
  }
  const localDb = ensureLocalFile();
  const validPin = process.env.ADMIN_PIN || localDb.settings.adminPin || "2026";
  return pin === validPin ? localDb : null;
}

export async function runAdminMutation(
  pin: string,
  action: string,
  payload: Record<string, unknown>
): Promise<{ unauthorized?: boolean; result?: Record<string, unknown> }> {
  if (isSupabaseConfigured()) {
    try {
      const result = await supabaseRpc<Record<string, unknown>>(
        "derbys_admin_mutate",
        { p_pin: pin, p_action: action, p_payload: payload }
      );
      return { result };
    } catch (err) {
      if (String(err).includes("42501")) {
        return { unauthorized: true };
      }
      throw err;
    }
  }

  // Local fallback
  const localDb = ensureLocalFile();
  const validPin = process.env.ADMIN_PIN || localDb.settings.adminPin || "2026";
  if (pin !== validPin) return { unauthorized: true };

  if (action === "save_product") {
    const prod = payload.product as Product;
    const idx = localDb.products.findIndex((p) => p.id === prod.id);
    if (idx >= 0) localDb.products[idx] = prod;
    else localDb.products.unshift(prod);
    writeLocalFile(localDb);
    return { result: { product: prod } };
  }
  if (action === "delete_product") {
    localDb.products = localDb.products.filter(
      (p) => p.id !== String(payload.productId)
    );
    writeLocalFile(localDb);
    return { result: { deleted: true } };
  }
  if (action === "bulk_update_prices") {
    const retail = Number(payload.retailPrice) || 270;
    const wholesale = Number(payload.wholesalePrice) || 240;
    localDb.products = localDb.products.map((p) => ({
      ...p,
      retailPrice: retail,
      wholesalePrice: wholesale,
    }));
    localDb.settings.defaultRetailPrice = retail;
    localDb.settings.defaultWholesalePrice = wholesale;
    writeLocalFile(localDb);
    return { result: { products: localDb.products } };
  }
  if (action === "update_order_status" || action === "update_order") {
    const orderId = String(payload.orderId);
    const idx = localDb.orders.findIndex((o) => o.id === orderId);
    if (idx < 0) return { result: { order: null } };
    const patch =
      action === "update_order_status"
        ? { status: payload.status as OrderStatus }
        : (payload.patch as Partial<Order>);
    localDb.orders[idx] = {
      ...localDb.orders[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    writeLocalFile(localDb);
    return { result: { order: localDb.orders[idx] } };
  }
  if (action === "delete_order") {
    localDb.orders = localDb.orders.filter(
      (o) => o.id !== String(payload.orderId)
    );
    writeLocalFile(localDb);
    return { result: { deleted: true } };
  }
  if (action === "update_wholesale_status") {
    const idx = localDb.wholesaleInquiries.findIndex(
      (q) => q.id === String(payload.inquiryId)
    );
    if (idx >= 0) {
      localDb.wholesaleInquiries[idx].status =
        payload.status as WholesaleInquiry["status"];
      writeLocalFile(localDb);
      return { result: { inquiry: localDb.wholesaleInquiries[idx] } };
    }
    return { result: { inquiry: null } };
  }
  if (action === "delete_wholesale_inquiry") {
    localDb.wholesaleInquiries = localDb.wholesaleInquiries.filter(
      (q) => q.id !== String(payload.inquiryId)
    );
    writeLocalFile(localDb);
    return { result: { deleted: true } };
  }
  if (action === "save_settings") {
    localDb.settings = {
      ...localDb.settings,
      ...((payload.settings as Partial<StoreSettings>) || {}),
    };
    writeLocalFile(localDb);
    return { result: { settings: localDb.settings } };
  }

  return { result: {} };
}

export async function createOrder(order: Order): Promise<Order> {
  if (isSupabaseConfigured()) {
    return await supabaseRpc<Order>("derbys_create_order", { p_order: order });
  }
  const db = ensureLocalFile();
  db.orders.unshift(order);
  for (const item of order.items) {
    const prod = db.products.find((p) => p.id === item.productId);
    if (prod && typeof prod.stock[item.size] === "number") {
      prod.stock[item.size] = Math.max(0, prod.stock[item.size] - item.quantity);
    }
  }
  writeLocalFile(db);
  return order;
}

export async function markOrderPaid(
  orderId: string,
  reference: string,
  paymentStatus: "paid" | "demo_paid" | "unpaid" = "paid"
): Promise<Order | null> {
  if (isSupabaseConfigured()) {
    return await supabaseRpc<Order | null>("derbys_mark_order_paid", {
      p_order_id: orderId,
      p_reference: reference,
      p_payment_status: paymentStatus,
    });
  }
  const db = ensureLocalFile();
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx < 0) return null;
  db.orders[idx] = {
    ...db.orders[idx],
    paymentStatus,
    paystackReference: reference,
    status:
      paymentStatus !== "unpaid" && db.orders[idx].status === "pending"
        ? "paid"
        : db.orders[idx].status,
    updatedAt: new Date().toISOString(),
  };
  writeLocalFile(db);
  return db.orders[idx];
}

export async function findOrder(query: string): Promise<Order[]> {
  if (isSupabaseConfigured()) {
    const found = await supabaseRpc<Order[]>("derbys_find_orders", {
      p_query: query,
    });
    return Array.isArray(found) ? found : [];
  }
  const db = ensureLocalFile();
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const digits = q.replace(/[^\d]/g, "");
  return db.orders.filter((o) => {
    if (
      o.id.toLowerCase() === q ||
      o.id.toLowerCase().includes(q) ||
      (o.paystackReference && o.paystackReference.toLowerCase() === q)
    ) {
      return true;
    }
    const phoneDigits = o.customerPhone.replace(/[^\d]/g, "");
    if (digits.length >= 6 && phoneDigits.endsWith(digits.slice(-9)))
      return true;
    return false;
  });
}

export async function createWholesaleInquiry(
  inquiry: WholesaleInquiry
): Promise<WholesaleInquiry> {
  if (isSupabaseConfigured()) {
    return await supabaseRpc<WholesaleInquiry>(
      "derbys_create_wholesale_inquiry",
      { p_inquiry: inquiry }
    );
  }
  const db = ensureLocalFile();
  db.wholesaleInquiries.unshift(inquiry);
  writeLocalFile(db);
  return inquiry;
}

export function generateOrderCode(): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const year = new Date().getFullYear();
  return `DC-${year}-${rand}`;
}

export interface StoredAdminPasskey {
  credentialId: string;
  publicKeySpki?: string;
  encryptedVault?: string;
  deviceLabel: string;
  createdAt: string;
  lastUsedAt?: string | null;
}

const LOCAL_PASSKEY_FILE = path.join(DATA_DIR, "admin-passkeys.json");

function readLocalPasskeys(): StoredAdminPasskey[] {
  try {
    if (!fs.existsSync(LOCAL_PASSKEY_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(LOCAL_PASSKEY_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalPasskeys(list: StoredAdminPasskey[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(LOCAL_PASSKEY_FILE, JSON.stringify(list, null, 2), "utf8");
  } catch {
    // Read-only filesystem in serverless; Supabase handles persistence
  }
}

export async function listAdminPasskeys(): Promise<StoredAdminPasskey[]> {
  if (isSupabaseConfigured()) {
    try {
      const list = await supabaseRpc<StoredAdminPasskey[]>("derbys_list_passkeys");
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }
  return readLocalPasskeys().map(({ credentialId, deviceLabel, createdAt, lastUsedAt }) => ({
    credentialId,
    deviceLabel,
    createdAt,
    lastUsedAt,
  }));
}

export async function getAdminPasskeyById(
  credentialId: string
): Promise<StoredAdminPasskey | null> {
  if (isSupabaseConfigured()) {
    try {
      return await supabaseRpc<StoredAdminPasskey | null>("derbys_get_passkey", {
        p_credential_id: credentialId,
      });
    } catch {
      return null;
    }
  }
  return readLocalPasskeys().find((k) => k.credentialId === credentialId) || null;
}

export async function touchAdminPasskey(credentialId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    await supabaseRpc("derbys_touch_passkey", {
      p_credential_id: credentialId,
    }).catch(() => {});
    return;
  }
  const list = readLocalPasskeys();
  const idx = list.findIndex((k) => k.credentialId === credentialId);
  if (idx >= 0) {
    list[idx].lastUsedAt = new Date().toISOString();
    writeLocalPasskeys(list);
  }
}

export async function registerAdminPasskeyRecord(params: {
  pin: string;
  credentialId: string;
  publicKeySpki: string;
  encryptedVault: string;
  deviceLabel: string;
}): Promise<{ ok: boolean; unauthorized?: boolean }> {
  if (isSupabaseConfigured()) {
    try {
      await supabaseRpc("derbys_register_passkey", {
        p_pin: params.pin,
        p_credential_id: params.credentialId,
        p_public_key_spki: params.publicKeySpki,
        p_encrypted_vault: params.encryptedVault,
        p_device_label: params.deviceLabel,
      });
      return { ok: true };
    } catch (err) {
      if (String(err).includes("42501")) return { ok: false, unauthorized: true };
      throw err;
    }
  }
  const db = ensureLocalFile();
  const validPin = process.env.ADMIN_PIN || db.settings.adminPin || "2026";
  if (params.pin !== validPin) return { ok: false, unauthorized: true };
  const list = readLocalPasskeys().filter(
    (k) => k.credentialId !== params.credentialId
  );
  const now = new Date().toISOString();
  list.unshift({
    credentialId: params.credentialId,
    publicKeySpki: params.publicKeySpki,
    encryptedVault: params.encryptedVault,
    deviceLabel: params.deviceLabel,
    createdAt: now,
    lastUsedAt: now,
  });
  writeLocalPasskeys(list);
  return { ok: true };
}

export async function deleteAdminPasskeyRecord(
  pin: string,
  credentialId: string
): Promise<{ ok: boolean; unauthorized?: boolean }> {
  if (isSupabaseConfigured()) {
    try {
      await supabaseRpc("derbys_delete_passkey", {
        p_pin: pin,
        p_credential_id: credentialId,
      });
      return { ok: true };
    } catch (err) {
      if (String(err).includes("42501")) return { ok: false, unauthorized: true };
      throw err;
    }
  }
  const db = ensureLocalFile();
  const validPin = process.env.ADMIN_PIN || db.settings.adminPin || "2026";
  if (pin !== validPin) return { ok: false, unauthorized: true };
  writeLocalPasskeys(
    readLocalPasskeys().filter((k) => k.credentialId !== credentialId)
  );
  return { ok: true };
}
