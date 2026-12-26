"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BarChart3,
  Camera,
  Check,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shirt,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import {
  buildCustomerStatusWhatsApp,
  buildWhatsAppLink,
  formatGHS,
} from "@/lib/ghana";
import {
  ALL_SIZES,
  CollectionSlug,
  Order,
  OrderStatus,
  Product,
  PromoCode,
  SizeCode,
  StoreSettings,
  WholesaleInquiry,
} from "@/types/store";

type AdminTab = "overview" | "orders" | "catalog" | "wholesale" | "settings";

const STATUS_LIST: OrderStatus[] = [
  "pending",
  "paid",
  "packing",
  "dispatched",
  "delivered",
  "cancelled",
];

const PIN_SESSION_KEY = "derbys_admin_pin_v1";

function compressPhotoFile(
  file: File,
  onDone: (dataUrl: string) => void
) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new window.Image();
    img.onload = () => {
      const maxW = 760;
      const scale = Math.min(1, maxW / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const isPng = file.type === "image/png";
      onDone(
        isPng
          ? canvas.toDataURL("image/png")
          : canvas.toDataURL("image/jpeg", 0.8)
      );
    };
    img.src = String(reader.result);
  };
  reader.readAsDataURL(file);
}

export default function AdminDashboardPage() {
  const { refreshStore } = useStore();
  const [pinInput, setPinInput] = useState("");
  const [authPin, setAuthPin] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>("overview");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<WholesaleInquiry[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [meta, setMeta] = useState<{
    storageMode: "supabase" | "local";
    paystackConfigured: boolean;
  }>({ storageMode: "local", paystackConfigured: false });
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    "all" | OrderStatus
  >("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [catalogSearch, setCatalogSearch] = useState("");

  // Bulk Price Editor
  const [bulkRetail, setBulkRetail] = useState(270);
  const [bulkWholesale, setBulkWholesale] = useState(240);

  // Full Product Create / Edit Drawer
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);

  // New Promo Code Form
  const [newPromoCode, setNewPromoCode] = useState("");
  const [newPromoType, setNewPromoType] = useState<PromoCode["type"]>("percent");
  const [newPromoValue, setNewPromoValue] = useState(10);
  const [newPromoMin, setNewPromoMin] = useState(270);
  const [newPromoLabel, setNewPromoLabel] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const fetchAdminData = useCallback(async (pin: string) => {
    setLoading(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/admin", {
        headers: { "x-admin-pin": pin },
        cache: "no-store",
      });
      if (!res.ok) {
        setAuthPin(null);
        setAuthError("Incorrect PIN. Default PIN is 2026.");
        return false;
      }
      const data = await res.json();
      setProducts(data.products || []);
      setOrders(data.orders || []);
      setInquiries(data.wholesaleInquiries || []);
      setSettings(data.settings || null);
      if (data.settings) {
        setBulkRetail(data.settings.defaultRetailPrice || 270);
        setBulkWholesale(data.settings.defaultWholesalePrice || 240);
      }
      if (data.meta) setMeta(data.meta);
      setAuthPin(pin);
      try {
        window.sessionStorage.setItem(PIN_SESSION_KEY, pin);
      } catch {
        // ignore
      }
      return true;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(PIN_SESSION_KEY);
      if (saved) fetchAdminData(saved);
    } catch {
      // ignore
    }
  }, [fetchAdminData]);

  const adminPost = async (payload: Record<string, unknown>) => {
    if (!authPin) return null;
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-pin": authPin,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    await refreshStore();
    return data;
  };

  const openNewProductEditor = () => {
    setIsCreatingProduct(true);
    setEditingProduct({
      id: `set-${Date.now().toString().slice(-5)}`,
      slug: "",
      name: "",
      shortName: "",
      collection: "portrait",
      collectionLabel: "Brushstroke Portrait",
      colorName: "",
      colorHex: "#111612",
      retailPrice: settings?.defaultRetailPrice || 270,
      wholesalePrice: settings?.defaultWholesalePrice || 240,
      modelImage: "/images/models/cutouts/portrait-emerald.png",
      rackImage: "/images/products/portrait-emerald.jpg",
      description:
        "Complete 2-piece matching shirt and tailored drawstring trouser set.",
      details: [
        "Complete 2-piece matching shirt & trouser set",
        "Tailored drawstring comfort waist",
        "Sizes L – 3XL · Retail & Wholesale",
      ],
      collarType: "Open Camp Collar",
      trouserStyle: "Side-Snap Tailored Drawstring",
      stock: { L: 6, XL: 8, "2XL": 6, "3XL": 4 },
      featuredInShowroom: true,
      isActive: true,
    });
  };

  const handleSaveEditedProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.shortName.trim()) return;
    const slug =
      editingProduct.slug.trim() ||
      editingProduct.shortName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
    const collectionLabels: Record<CollectionSlug, string> = {
      portrait: "Brushstroke Portrait",
      peacock: "Peacock Crest",
      geometric: "Abstract Geometric",
      patchwork: "Diamond Patchwork",
    };
    const finalProduct: Product = {
      ...editingProduct,
      slug,
      name:
        editingProduct.name.trim() ||
        `${editingProduct.shortName.trim()} 2-Piece — ${
          editingProduct.colorName || "Signature"
        }`,
      collectionLabel: collectionLabels[editingProduct.collection],
    };

    const res = await adminPost({ action: "save_product", product: finalProduct });
    if (res?.product) {
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === res.product.id);
        return exists
          ? prev.map((p) => (p.id === res.product.id ? res.product : p))
          : [res.product, ...prev];
      });
      setEditingProduct(null);
      setIsCreatingProduct(false);
      showToast(isCreatingProduct ? "New outfit published live!" : "Outfit updated!");
    }
  };

  const handleAdjustStock = async (
    product: Product,
    size: SizeCode,
    delta: number
  ) => {
    const updated: Product = {
      ...product,
      stock: {
        ...product.stock,
        [size]: Math.max(0, (product.stock[size] ?? 0) + delta),
      },
    };
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    await adminPost({ action: "save_product", product: updated });
  };

  const handleRestockAllSizes = async (product: Product, amount = 5) => {
    const updated: Product = {
      ...product,
      stock: {
        L: (product.stock.L ?? 0) + amount,
        XL: (product.stock.XL ?? 0) + amount,
        "2XL": (product.stock["2XL"] ?? 0) + amount,
        "3XL": (product.stock["3XL"] ?? 0) + amount,
      },
    };
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    await adminPost({ action: "save_product", product: updated });
    showToast(`Restocked +${amount} across L–3XL for ${product.shortName}`);
  };

  const handleToggleProductField = async (
    product: Product,
    field: "isActive" | "featuredInShowroom"
  ) => {
    const updated: Product = { ...product, [field]: !product[field] };
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    await adminPost({ action: "save_product", product: updated });
    showToast(
      field === "isActive"
        ? updated.isActive
          ? `${product.shortName} is now Visible`
          : `${product.shortName} Hidden from Shop`
        : updated.featuredInShowroom
        ? `${product.shortName} shown in Showroom`
        : `${product.shortName} removed from Showroom`
    );
  };

  const handleBulkPriceApply = async () => {
    const res = await adminPost({
      action: "bulk_update_prices",
      retailPrice: bulkRetail,
      wholesalePrice: bulkWholesale,
    });
    if (res?.products) {
      setProducts(res.products);
      if (settings) {
        setSettings({
          ...settings,
          defaultRetailPrice: bulkRetail,
          defaultWholesalePrice: bulkWholesale,
        });
      }
      showToast(
        `All ${res.products.length} outfits updated to Retail GH₵ ${bulkRetail} / Wholesale GH₵ ${bulkWholesale}`
      );
    }
  };

  const handleOrderPatch = async (orderId: string, patch: Partial<Order>) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, ...patch } : o))
    );
    await adminPost({ action: "update_order", orderId, patch });
    showToast(`Updated order ${orderId}`);
  };

  const handleExportOrdersCSV = () => {
    const headers = [
      "OrderID",
      "Date",
      "Customer",
      "Phone",
      "Region",
      "City",
      "Tier",
      "Sets",
      "TotalGHS",
      "PaymentStatus",
      "OrderStatus",
      "Items",
    ];
    const rows = orders.map((o) => [
      o.id,
      new Date(o.createdAt).toISOString(),
      `"${o.customerName.replace(/"/g, '""')}"`,
      o.customerPhone,
      `"${o.region}"`,
      `"${o.city}"`,
      o.pricingTier,
      o.totalSets,
      o.total,
      o.paymentStatus,
      o.status,
      `"${o.items.map((i) => `${i.name} (${i.size}) x${i.quantity}`).join("; ")}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `derbys-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddPromoCode = () => {
    if (!settings || !newPromoCode.trim()) return;
    const code = newPromoCode.trim().toUpperCase();
    const nextPromo: PromoCode = {
      code,
      type: newPromoType,
      value: newPromoType === "free_delivery" ? 0 : Number(newPromoValue) || 10,
      minSubtotal: Number(newPromoMin) || 0,
      active: true,
      label:
        newPromoLabel.trim() ||
        (newPromoType === "free_delivery"
          ? "Free Ghana Delivery"
          : newPromoType === "percent"
          ? `${newPromoValue}% Off`
          : `GH₵ ${newPromoValue} Off`),
    };
    const filtered = (settings.promoCodes || []).filter((p) => p.code !== code);
    setSettings({ ...settings, promoCodes: [nextPromo, ...filtered] });
    setNewPromoCode("");
    setNewPromoLabel("");
    showToast(`Added promo ${code} — click Save Settings Live to publish`);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const res = await adminPost({ action: "save_settings", settings });
    if (res?.settings) {
      setSettings(res.settings);
      showToast("All store settings saved live!");
    }
  };

  const handleSyncSupabase = async () => {
    const res = await adminPost({ action: "sync_to_supabase" });
    if (res?.message) showToast(res.message);
  };

  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== "cancelled");
    const revenue = activeOrders.reduce((s, o) => s + o.total, 0);
    const totalSetsSold = activeOrders.reduce((s, o) => s + o.totalSets, 0);
    const wholesaleOrders = activeOrders.filter(
      (o) => o.pricingTier === "wholesale"
    ).length;
    const pendingOrders = orders.filter((o) => o.status === "pending").length;
    const lowStockItems = products.filter((p) =>
      ALL_SIZES.some((sz) => (p.stock[sz] ?? 0) <= 2)
    );
    return {
      revenue,
      totalSetsSold,
      wholesaleOrders,
      pendingOrders,
      lowStockItems,
    };
  }, [orders, products]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== "all" && o.status !== orderStatusFilter)
        return false;
      if (
        q &&
        !`${o.id} ${o.customerName} ${o.customerPhone} ${o.city}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.shortName} ${p.colorName} ${p.collectionLabel}`
        .toLowerCase()
        .includes(q)
    );
  }, [products, catalogSearch]);

  // PIN Login Screen
  if (!authPin) {
    return (
      <div className="min-h-screen bg-[#111612] text-white flex items-center justify-center p-5">
        <div className="w-full max-w-sm bg-[#161D18] border border-[#B8E639]/35 p-7 shadow-2xl space-y-6 text-center">
          <div className="relative w-16 h-16 overflow-hidden mx-auto border border-[#B8E639]/50">
            <Image
              src="/images/brand/derbys-monogram.svg"
              alt="Derby's Collection"
              fill
              sizes="64px"
              className="object-cover"
            />
          </div>
          <div>
            <p className="text-[10px] tracking-[0.3em] uppercase text-[#B8E639]">
              Owner Control Center
            </p>
            <h1 className="font-display text-3xl font-medium mt-1">
              Derby&apos;s Admin
            </h1>
            <p className="text-xs text-white/60 mt-1">
              Manage orders, L–3XL inventory, pricing, wholesale &amp; settings.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchAdminData(pinInput);
            }}
            className="space-y-4"
          >
            <div className="relative">
              <Lock className="w-4 h-4 text-[#B8E639] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter PIN (default: 2026)"
                className="w-full pl-11 pr-4 py-3.5 bg-black/40 border border-white/15 text-center tracking-[0.4em] text-base font-bold focus:outline-none focus:border-[#B8E639]"
              />
            </div>

            {authError && (
              <p className="text-xs text-red-400 font-medium">{authError}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-[#B8E639] hover:bg-[#A8DC2C] text-[#111612] text-xs tracking-[0.18em] uppercase font-bold cursor-pointer"
            >
              {loading ? "Unlocking..." : "Unlock Dashboard"}
            </button>
          </form>

          <Link
            href="/"
            className="inline-block text-xs text-white/55 hover:text-white"
          >
            ← Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7FAF2] pb-24">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#111612] text-white px-4 py-3.5 border-b border-[#B8E639]/30">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="relative w-8 h-8 overflow-hidden border border-[#B8E639]/50">
              <Image
                src="/images/brand/derbys-monogram.svg"
                alt="DC"
                fill
                sizes="32px"
                className="object-cover"
              />
            </div>
            <div>
              <p className="font-display text-lg font-semibold leading-none tracking-[0.14em]">
                DERBY&apos;S ADMIN
              </p>
              <p className="text-[9px] tracking-[0.22em] uppercase text-[#B8E639]">
                {meta.storageMode === "supabase"
                  ? "Supabase Live DB"
                  : "Local Mode · Ready for Supabase"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchAdminData(authPin)}
              className="p-2 bg-white/10 hover:bg-white/20 cursor-pointer"
              title="Refresh data"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <Link
              href="/"
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-[11px] font-medium inline-flex items-center gap-1"
            >
              Store <ExternalLink className="w-3 h-3" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setAuthPin(null);
                window.sessionStorage.removeItem(PIN_SESSION_KEY);
              }}
              className="p-2 bg-white/10 hover:bg-red-600 cursor-pointer"
              title="Lock dashboard"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="fixed top-18 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-[#111612] border border-[#B8E639] text-white text-xs font-semibold shadow-xl flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-[#B8E639]" />
          {toast}
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* TAB 1: OVERVIEW */}
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white border border-[#E5ECE0] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#5A655C] font-semibold">
                  Total Revenue
                </p>
                <p className="text-2xl font-bold text-[#111612] mt-1">
                  {formatGHS(stats.revenue)}
                </p>
                <p className="text-[11px] text-[#4A730B] mt-0.5">
                  {stats.totalSetsSold} sets sold · {orders.length} order(s)
                </p>
              </div>
              <div className="bg-white border border-[#E5ECE0] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#5A655C] font-semibold">
                  Pending Action
                </p>
                <p className="text-2xl font-bold text-[#4A730B] mt-1">
                  {stats.pendingOrders}
                </p>
                <p className="text-[11px] text-[#5A655C] mt-0.5">
                  Awaiting confirmation
                </p>
              </div>
              <div className="bg-white border border-[#E5ECE0] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#5A655C] font-semibold">
                  Wholesale ({settings?.wholesaleMinSets || 3}+)
                </p>
                <p className="text-2xl font-bold text-[#111612] mt-1">
                  {stats.wholesaleOrders}
                </p>
                <p className="text-[11px] text-[#5A655C] mt-0.5">
                  {inquiries.length} bulk inquiries
                </p>
              </div>
              <div className="bg-white border border-[#E5ECE0] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#5A655C] font-semibold">
                  Catalog &amp; Alerts
                </p>
                <p className="text-2xl font-bold text-[#111612] mt-1">
                  {products.filter((p) => p.isActive).length}/{products.length}
                </p>
                <p className="text-[11px] text-[#5A655C] mt-0.5">
                  {stats.lowStockItems.length} low-stock alert(s)
                </p>
              </div>
            </div>

            {/* Quick Owner Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => {
                  setTab("catalog");
                  openNewProductEditor();
                }}
                className="p-4 bg-[#111612] text-white flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3 text-left">
                  <Camera className="w-5 h-5 text-[#B8E639]" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider">
                      Add Outfit
                    </p>
                    <p className="text-[11px] text-white/65">
                      Upload from phone gallery
                    </p>
                  </div>
                </div>
                <Plus className="w-4 h-4 text-[#B8E639]" />
              </button>

              <button
                type="button"
                onClick={handleExportOrdersCSV}
                disabled={orders.length === 0}
                className="p-4 bg-white border border-[#E5ECE0] flex items-center justify-between cursor-pointer disabled:opacity-50"
              >
                <div className="flex items-center gap-3 text-left">
                  <Download className="w-5 h-5 text-[#4A730B]" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#111612]">
                      Export Orders CSV
                    </p>
                    <p className="text-[11px] text-[#5A655C]">
                      Download sales sheet
                    </p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleSyncSupabase}
                className="p-4 bg-white border border-[#E5ECE0] flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3 text-left">
                  <Database className="w-5 h-5 text-[#4A730B]" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#111612]">
                      Sync to Supabase
                    </p>
                    <p className="text-[11px] text-[#5A655C]">
                      {meta.storageMode === "supabase"
                        ? "Connected"
                        : "Add env keys to enable"}
                    </p>
                  </div>
                </div>
              </button>
            </div>

            {/* Low Stock Alerts */}
            {stats.lowStockItems.length > 0 && (
              <div className="bg-white border border-[#E5ECE0] p-5 space-y-3">
                <h2 className="text-xs font-bold tracking-[0.16em] uppercase text-[#4A730B]">
                  Low Stock Alerts (2 or fewer left)
                </h2>
                <div className="divide-y divide-[#EFF4EA]">
                  {stats.lowStockItems.map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#111612]">
                          {item.shortName}
                        </p>
                        <p className="text-[#5A655C]">
                          {ALL_SIZES.map((s) => `${s}:${item.stock[s] ?? 0}`).join(
                            " · "
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRestockAllSizes(item, 5)}
                        className="px-3 py-1.5 bg-[#B8E639] text-[#111612] text-[10px] uppercase tracking-wider font-bold cursor-pointer"
                      >
                        +5 All Sizes
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Latest Orders */}
            <div className="bg-white border border-[#E5ECE0] p-5">
              <h2 className="text-xs font-bold tracking-[0.16em] uppercase text-[#5A655C] mb-4">
                Latest Orders
              </h2>
              {orders.length === 0 ? (
                <p className="text-xs text-[#5A655C] py-6 text-center">
                  No orders yet. Orders from Paystack MoMo and WhatsApp Checkout
                  will appear here automatically.
                </p>
              ) : (
                <div className="divide-y divide-[#EFF4EA]">
                  {orders.slice(0, 6).map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#111612]">
                          {o.id} · {o.customerName}
                        </p>
                        <p className="text-[#5A655C]">
                          {o.totalSets} set(s) ({o.pricingTier}) · {o.city}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#111612]">
                          {formatGHS(o.total)}
                        </p>
                        <span className="inline-block px-2 py-0.5 bg-[#F7FAF2] border border-[#E5ECE0] text-[10px] uppercase font-semibold">
                          {o.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ORDERS */}
        {tab === "orders" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h1 className="font-display text-3xl font-medium">
                Orders ({filteredOrders.length})
              </h1>
              <div className="relative min-w-[220px]">
                <Search className="w-4 h-4 text-[#5A655C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search ID, name, phone..."
                  className="w-full pl-9 pr-3 py-2 bg-white border border-[#E5ECE0] text-xs focus:outline-none focus:border-[#4A730B]"
                />
              </div>
            </div>

            {/* Status Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(["all", ...STATUS_LIST] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderStatusFilter(st)}
                  className={`px-3 py-1.5 text-[11px] uppercase tracking-wider font-semibold cursor-pointer whitespace-nowrap border ${
                    orderStatusFilter === st
                      ? "bg-[#111612] text-[#B8E639] border-[#111612]"
                      : "bg-white text-[#5A655C] border-[#E5ECE0]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white border border-[#E5ECE0] p-10 text-center text-sm text-[#5A655C]">
                No orders match this filter.
              </div>
            ) : (
              filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white border border-[#E5ECE0] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-base text-[#111612]">
                          {order.id}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                            order.pricingTier === "wholesale"
                              ? "bg-[#B8E639] text-[#111612]"
                              : "bg-[#F7FAF2] text-[#111612] border border-[#E5ECE0]"
                          }`}
                        >
                          {order.pricingTier}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleOrderPatch(order.id, {
                              paymentStatus:
                                order.paymentStatus === "paid"
                                  ? "unpaid"
                                  : "paid",
                              status:
                                order.paymentStatus !== "paid" &&
                                order.status === "pending"
                                  ? "paid"
                                  : order.status,
                            })
                          }
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer ${
                            order.paymentStatus === "paid" ||
                            order.paymentStatus === "demo_paid"
                              ? "bg-[#4A730B] text-white"
                              : "bg-amber-100 text-amber-900"
                          }`}
                          title="Tap to toggle Paid / Unpaid"
                        >
                          {order.paymentStatus.replace("_", " ")} (tap to toggle)
                        </button>
                      </div>
                      <p className="text-sm font-medium text-[#111612] mt-1">
                        {order.customerName} · {order.customerPhone}
                      </p>
                      <p className="text-xs text-[#5A655C]">
                        {order.deliveryType === "pickup"
                          ? "Showroom Pickup"
                          : `${order.city}, ${order.region} — ${order.landmark}${
                              order.digitalAddress
                                ? ` (GPS: ${order.digitalAddress})`
                                : ""
                            }`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold text-[#111612]">
                        {formatGHS(order.total)}
                      </p>
                      <p className="text-[11px] text-[#5A655C]">
                        {new Date(order.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3.5 text-xs space-y-1">
                    {order.items.map((item) => (
                      <div
                        key={`${item.productId}-${item.size}`}
                        className="flex justify-between"
                      >
                        <span>
                          {item.name} · <strong>Size {item.size}</strong> ×{" "}
                          {item.quantity}
                        </span>
                        <span className="font-semibold">
                          {formatGHS(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Status Stepper */}
                  <div className="flex flex-wrap gap-1.5">
                    {STATUS_LIST.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleOrderPatch(order.id, { status: st })}
                        className={`px-3 py-1.5 text-[11px] uppercase tracking-wider font-semibold cursor-pointer ${
                          order.status === st
                            ? "bg-[#111612] text-[#B8E639]"
                            : "bg-[#F7FAF2] text-[#5A655C] border border-[#E5ECE0]"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  {/* Rider / Order Note */}
                  <input
                    defaultValue={order.notes || ""}
                    onBlur={(e) => {
                      if (e.target.value !== (order.notes || "")) {
                        handleOrderPatch(order.id, { notes: e.target.value });
                      }
                    }}
                    placeholder="Add dispatch rider or internal note..."
                    className="w-full px-3 py-2 text-xs bg-[#F7FAF2] border border-[#E5ECE0] focus:outline-none focus:border-[#4A730B]"
                  />

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={`tel:${order.customerPhone}`}
                      className="px-4 py-2 bg-[#F7FAF2] border border-[#E5ECE0] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#4A730B]" />
                      Call
                    </a>
                    <a
                      href={buildWhatsAppLink(
                        order.customerPhone.startsWith("0")
                          ? `233${order.customerPhone.slice(1)}`
                          : order.customerPhone,
                        buildCustomerStatusWhatsApp(
                          order,
                          settings?.storeName || "Derby's Collection"
                        )
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 bg-[#25D366] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      WhatsApp Status Update
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Delete order ${order.id}?`)) return;
                        setOrders((prev) =>
                          prev.filter((o) => o.id !== order.id)
                        );
                        await adminPost({
                          action: "delete_order",
                          orderId: order.id,
                        });
                        showToast(`Order ${order.id} deleted`);
                      }}
                      className="ml-auto px-3 py-2 text-xs text-red-600 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: COMPLETE CATALOG & L-3XL INVENTORY */}
        {tab === "catalog" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h1 className="font-display text-3xl font-medium">
                Catalog &amp; Stock ({products.length})
              </h1>
              <div className="flex items-center gap-2">
                <input
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search outfits..."
                  className="px-3 py-2 bg-white border border-[#E5ECE0] text-xs focus:outline-none focus:border-[#4A730B]"
                />
                <button
                  type="button"
                  onClick={openNewProductEditor}
                  className="px-4 py-2 bg-[#111612] text-[#B8E639] text-xs uppercase tracking-wider font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Add Outfit
                </button>
              </div>
            </div>

            {/* 1-Tap Bulk Price Update Bar */}
            <div className="bg-white border border-[#E5ECE0] p-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[#5A655C] font-semibold mb-1">
                  All Retail (GH₵)
                </label>
                <input
                  type="number"
                  value={bulkRetail}
                  onChange={(e) => setBulkRetail(Number(e.target.value))}
                  className="w-24 px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2] text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[#5A655C] font-semibold mb-1">
                  All Wholesale (GH₵)
                </label>
                <input
                  type="number"
                  value={bulkWholesale}
                  onChange={(e) => setBulkWholesale(Number(e.target.value))}
                  className="w-24 px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2] text-xs font-bold"
                />
              </div>
              <button
                type="button"
                onClick={handleBulkPriceApply}
                className="px-4 py-2 bg-[#B8E639] hover:bg-[#A8DC2C] text-[#111612] text-[11px] uppercase tracking-wider font-bold cursor-pointer"
              >
                Apply Prices to All {products.length} Outfits
              </button>
            </div>

            {/* Product List */}
            <div className="space-y-3">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className={`bg-white border p-4 space-y-3 ${
                    product.isActive
                      ? "border-[#E5ECE0]"
                      : "border-red-200 opacity-70"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="relative w-16 h-20 overflow-hidden bg-[#F7FAF2] border border-[#E5ECE0] shrink-0">
                      <Image
                        src={product.rackImage}
                        alt={product.shortName}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#111612]">
                            {product.shortName}{" "}
                            {!product.isActive && (
                              <span className="text-[10px] uppercase text-red-600">
                                (Hidden)
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[#5A655C]">
                            {product.collectionLabel} · {product.colorName} ·
                            Retail {formatGHS(product.retailPrice)} · Whls{" "}
                            {formatGHS(product.wholesalePrice)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsCreatingProduct(false);
                              setEditingProduct(product);
                            }}
                            className="px-2.5 py-1.5 bg-[#F7FAF2] border border-[#E5ECE0] hover:border-[#4A730B] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleProductField(product, "isActive")
                            }
                            className="p-1.5 border border-[#E5ECE0] text-[#5A655C] hover:text-[#111612] cursor-pointer"
                            title={
                              product.isActive ? "Hide from Shop" : "Show in Shop"
                            }
                          >
                            {product.isActive ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                !window.confirm(`Delete ${product.shortName}?`)
                              )
                                return;
                              setProducts((prev) =>
                                prev.filter((p) => p.id !== product.id)
                              );
                              await adminPost({
                                action: "delete_product",
                                productId: product.id,
                              });
                              showToast("Outfit deleted");
                            }}
                            className="p-1.5 text-[#5A655C] hover:text-red-600 cursor-pointer"
                            title="Delete outfit"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleProductField(
                              product,
                              "featuredInShowroom"
                            )
                          }
                          className={`px-2.5 py-1 border font-semibold cursor-pointer ${
                            product.featuredInShowroom
                              ? "bg-[#B8E639]/30 border-[#4A730B] text-[#111612]"
                              : "bg-[#F7FAF2] border-[#E5ECE0] text-[#5A655C]"
                          }`}
                        >
                          {product.featuredInShowroom
                            ? "In Showroom: ON"
                            : "In Showroom: OFF"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRestockAllSizes(product, 5)}
                          className="px-2.5 py-1 bg-[#F7FAF2] border border-[#E5ECE0] hover:border-[#4A730B] font-semibold cursor-pointer"
                        >
                          +5 All Sizes
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Per-Size L-3XL Stock Steppers */}
                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[#EFF4EA]">
                    {ALL_SIZES.map((sz) => {
                      const qty = product.stock[sz] ?? 0;
                      return (
                        <div
                          key={sz}
                          className={`p-2 border text-center ${
                            qty === 0
                              ? "bg-red-50 border-red-200"
                              : qty <= 2
                              ? "bg-amber-50 border-amber-200"
                              : "bg-[#F7FAF2] border-[#E5ECE0]"
                          }`}
                        >
                          <span className="block text-[10px] font-bold">
                            {sz}
                          </span>
                          <div className="flex items-center justify-center gap-1.5 mt-1">
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(product, sz, -1)}
                              className="w-6 h-6 bg-white border border-[#E5ECE0] font-bold text-xs cursor-pointer"
                            >
                              -
                            </button>
                            <span className="text-xs font-bold w-5">{qty}</span>
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(product, sz, 1)}
                              className="w-6 h-6 bg-[#111612] text-white font-bold text-xs cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: WHOLESALE INQUIRIES */}
        {tab === "wholesale" && (
          <div className="space-y-4">
            <h1 className="font-display text-3xl font-medium">
              Wholesale Inquiries ({inquiries.length})
            </h1>
            {inquiries.length === 0 ? (
              <div className="bg-white border border-[#E5ECE0] p-10 text-center text-sm text-[#5A655C]">
                No wholesale inquiries yet. Bulk requests submitted on{" "}
                <code>/wholesale</code> ({settings?.wholesaleMinSets || 3}+
                sets) appear here immediately.
              </div>
            ) : (
              inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="bg-white border border-[#E5ECE0] p-5 space-y-3"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <p className="font-bold text-sm">
                        {inq.businessName} ({inq.contactName})
                      </p>
                      <p className="text-xs text-[#5A655C]">
                        {inq.phone} · {inq.city}
                      </p>
                    </div>
                    <span className="font-bold text-base text-[#4A730B]">
                      {inq.totalSets} sets · {formatGHS(inq.estimatedTotal)}
                    </span>
                  </div>
                  <p className="text-xs bg-[#F7FAF2] border border-[#E5ECE0] p-3">
                    {inq.itemsSummary}
                  </p>
                  {inq.notes && (
                    <p className="text-xs text-[#5A655C]">Note: {inq.notes}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    {(["new", "contacted", "converted"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={async () => {
                          setInquiries((prev) =>
                            prev.map((q) =>
                              q.id === inq.id ? { ...q, status: st } : q
                            )
                          );
                          await adminPost({
                            action: "update_wholesale_status",
                            inquiryId: inq.id,
                            status: st,
                          });
                        }}
                        className={`px-3 py-1 text-[11px] uppercase font-semibold cursor-pointer ${
                          inq.status === st
                            ? "bg-[#111612] text-[#B8E639]"
                            : "bg-[#F7FAF2] text-[#5A655C] border border-[#E5ECE0]"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                    <a
                      href={buildWhatsAppLink(
                        inq.phone.startsWith("0")
                          ? `233${inq.phone.slice(1)}`
                          : inq.phone,
                        `Hello ${inq.contactName}, thank you for contacting Derby's Collection Wholesale regarding ${inq.totalSets} sets.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-1.5 bg-[#25D366] text-white text-xs font-semibold"
                    >
                      Reply on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        setInquiries((prev) =>
                          prev.filter((q) => q.id !== inq.id)
                        );
                        await adminPost({
                          action: "delete_wholesale_inquiry",
                          inquiryId: inq.id,
                        });
                        showToast("Inquiry deleted");
                      }}
                      className="ml-auto text-xs text-red-600 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 5: COMPLETE STORE SETTINGS */}
        {tab === "settings" && settings && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-[#E5ECE0] p-6 space-y-6 max-w-3xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5ECE0] pb-4">
              <h1 className="font-display text-3xl font-medium">
                Complete Store Settings
              </h1>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#111612] text-[#B8E639] text-[11px] tracking-[0.16em] uppercase font-bold cursor-pointer"
              >
                Save Live
              </button>
            </div>

            {/* Brand & Contact */}
            <div className="space-y-3">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A730B]">
                Brand &amp; Contact
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Store Name
                  </label>
                  <input
                    value={settings.storeName}
                    onChange={(e) =>
                      setSettings({ ...settings, storeName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    WhatsApp Business Number (233...)
                  </label>
                  <input
                    value={settings.whatsappNumber}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        whatsappNumber: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Business City
                  </label>
                  <input
                    value={settings.city}
                    onChange={(e) =>
                      setSettings({ ...settings, city: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Showroom Pickup Address
                  </label>
                  <input
                    value={settings.pickupAddress}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        pickupAddress: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Instagram Handle
                  </label>
                  <input
                    value={settings.instagramHandle}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        instagramHandle: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    TikTok Handle
                  </label>
                  <input
                    value={settings.tiktokHandle}
                    onChange={(e) =>
                      setSettings({ ...settings, tiktokHandle: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Top Announcement Bar Text
                </label>
                <input
                  value={settings.announcementText}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      announcementText: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2] text-xs"
                />
              </div>
            </div>

            {/* Pricing, Wholesale & Delivery */}
            <div className="space-y-3 pt-4 border-t border-[#E5ECE0]">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A730B]">
                Pricing, Wholesale (3+) &amp; Ghana Delivery
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Default Retail (GH₵)
                  </label>
                  <input
                    type="number"
                    value={settings.defaultRetailPrice}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        defaultRetailPrice: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Default Wholesale (GH₵)
                  </label>
                  <input
                    type="number"
                    value={settings.defaultWholesalePrice}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        defaultWholesalePrice: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Wholesale Min Sets
                  </label>
                  <input
                    type="number"
                    min={2}
                    value={settings.wholesaleMinSets}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        wholesaleMinSets: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Accra Delivery (GH₵)
                  </label>
                  <input
                    type="number"
                    value={settings.accraDeliveryFee}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        accraDeliveryFee: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Major Cities (GH₵)
                  </label>
                  <input
                    type="number"
                    value={settings.majorCityDeliveryFee}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        majorCityDeliveryFee: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Other Regions (GH₵)
                  </label>
                  <input
                    type="number"
                    value={settings.regionalDeliveryFee}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        regionalDeliveryFee: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Free Delivery Over (GH₵)
                  </label>
                  <input
                    type="number"
                    value={settings.freeDeliveryThreshold}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        freeDeliveryThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Admin PIN
                  </label>
                  <input
                    value={settings.adminPin}
                    onChange={(e) =>
                      setSettings({ ...settings, adminPin: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
              </div>
            </div>

            {/* Hero Showroom Controls */}
            <div className="space-y-3 pt-4 border-t border-[#E5ECE0]">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A730B]">
                Hero Showroom Defaults
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold mb-1">
                    Default Room Lighting
                  </label>
                  <select
                    value={settings.defaultShowroomLighting || "evening"}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        defaultShowroomLighting: e.target.value as
                          | "evening"
                          | "daylight",
                      })
                    }
                    className="w-full px-3 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2]"
                  >
                    <option value="evening">Dark Evening Showroom (Default)</option>
                    <option value="daylight">Daylight Gallery Showroom</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        showroomAutoplay: !settings.showroomAutoplay,
                      })
                    }
                    className={`w-full py-2.5 border font-semibold cursor-pointer ${
                      settings.showroomAutoplay
                        ? "bg-[#111612] text-[#B8E639] border-[#111612]"
                        : "bg-[#F7FAF2] text-[#5A655C] border-[#E5ECE0]"
                    }`}
                  >
                    Showroom Autoplay:{" "}
                    {settings.showroomAutoplay ? "ON" : "OFF"}
                  </button>
                </div>
              </div>
            </div>

            {/* Promo Codes Full Manager */}
            <div className="pt-4 border-t border-[#E5ECE0] space-y-3">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A730B]">
                Promo Codes Manager
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                <input
                  value={newPromoCode}
                  onChange={(e) =>
                    setNewPromoCode(e.target.value.toUpperCase())
                  }
                  placeholder="CODE (e.g. VIP20)"
                  className="px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2] uppercase font-bold"
                />
                <select
                  value={newPromoType}
                  onChange={(e) =>
                    setNewPromoType(e.target.value as PromoCode["type"])
                  }
                  className="px-2 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                >
                  <option value="percent">% Off</option>
                  <option value="fixed">GH₵ Off</option>
                  <option value="free_delivery">Free Delivery</option>
                </select>
                <input
                  type="number"
                  value={newPromoValue}
                  onChange={(e) => setNewPromoValue(Number(e.target.value))}
                  placeholder="Value"
                  className="px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
                <input
                  type="number"
                  value={newPromoMin}
                  onChange={(e) => setNewPromoMin(Number(e.target.value))}
                  placeholder="Min GH₵"
                  className="px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
                <button
                  type="button"
                  onClick={handleAddPromoCode}
                  className="px-3 py-2 bg-[#B8E639] text-[#111612] font-bold uppercase cursor-pointer"
                >
                  + Add Code
                </button>
              </div>

              {(settings.promoCodes || []).map((promo, idx) => (
                <div
                  key={promo.code}
                  className="flex items-center justify-between gap-3 p-3 bg-[#F7FAF2] border border-[#E5ECE0] text-xs"
                >
                  <div>
                    <p className="font-bold text-[#111612]">{promo.code}</p>
                    <p className="text-[11px] text-[#5A655C]">
                      {promo.label} · Min {formatGHS(promo.minSubtotal || 0)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...(settings.promoCodes || [])];
                        next[idx] = { ...promo, active: !promo.active };
                        setSettings({ ...settings, promoCodes: next });
                      }}
                      className={`px-3 py-1 text-[10px] font-bold uppercase cursor-pointer ${
                        promo.active
                          ? "bg-[#B8E639] text-[#111612]"
                          : "bg-white text-[#5A655C] border border-[#E5ECE0]"
                      }`}
                    >
                      {promo.active ? "Active" : "Paused"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSettings({
                          ...settings,
                          promoCodes: (settings.promoCodes || []).filter(
                            (p) => p.code !== promo.code
                          ),
                        });
                      }}
                      className="p-1 text-red-600 cursor-pointer"
                      aria-label="Delete promo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto px-7 py-3.5 bg-[#111612] text-[#B8E639] text-xs tracking-[0.16em] uppercase font-bold cursor-pointer"
            >
              Save All Store Settings Live
            </button>
          </form>
        )}
      </main>

      {/* FULL PRODUCT CREATE / EDIT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditedProduct}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-[#E5ECE0] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E5ECE0]">
              <h2 className="font-display text-2xl font-medium">
                {isCreatingProduct
                  ? "Add New Outfit"
                  : `Edit ${editingProduct.shortName}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Short Name *</label>
                <input
                  required
                  value={editingProduct.shortName}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      shortName: e.target.value,
                    })
                  }
                  placeholder="e.g. Peacock Emerald"
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Full Title</label>
                <input
                  value={editingProduct.name}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      name: e.target.value,
                    })
                  }
                  placeholder="e.g. Peacock Crest 2-Piece — Emerald"
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Collection</label>
                <select
                  value={editingProduct.collection}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      collection: e.target.value as CollectionSlug,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                >
                  <option value="portrait">Brushstroke Portrait</option>
                  <option value="peacock">Peacock Crest</option>
                  <option value="geometric">Abstract Geometric</option>
                  <option value="patchwork">Diamond Patchwork</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">Color Name</label>
                  <input
                    value={editingProduct.colorName}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        colorName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Swatch</label>
                  <input
                    type="color"
                    value={editingProduct.colorHex}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        colorHex: e.target.value,
                      })
                    }
                    className="w-full h-9 border border-[#E5ECE0] bg-[#F7FAF2] cursor-pointer"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Retail Price (GH₵)
                </label>
                <input
                  type="number"
                  value={editingProduct.retailPrice}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      retailPrice: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Wholesale Price (GH₵)
                </label>
                <input
                  type="number"
                  value={editingProduct.wholesalePrice}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      wholesalePrice: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Collar Type</label>
                <input
                  value={editingProduct.collarType}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      collarType: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Trouser Style
                </label>
                <input
                  value={editingProduct.trouserStyle}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      trouserStyle: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold mb-1">Description</label>
              <textarea
                rows={2}
                value={editingProduct.description}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    description: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
              />
            </div>

            {/* Rack Photo + Model Photo Upload */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-center justify-center gap-2 p-3 border border-dashed border-[#4A730B] bg-[#F7FAF2] font-semibold cursor-pointer">
                <Camera className="w-4 h-4 text-[#4A730B]" />
                Upload / Replace Rack Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f)
                      compressPhotoFile(f, (url) =>
                        setEditingProduct((prev) =>
                          prev ? { ...prev, rackImage: url } : null
                        )
                      );
                  }}
                  className="hidden"
                />
              </label>

              <label className="flex items-center justify-center gap-2 p-3 border border-dashed border-[#4A730B] bg-[#F7FAF2] font-semibold cursor-pointer">
                <Camera className="w-4 h-4 text-[#4A730B]" />
                Upload / Replace Model Photo (PNG)
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f)
                      compressPhotoFile(f, (url) =>
                        setEditingProduct((prev) =>
                          prev ? { ...prev, modelImage: url } : null
                        )
                      );
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="px-6 py-3 bg-[#111612] text-[#B8E639] text-xs uppercase tracking-wider font-bold cursor-pointer"
              >
                {isCreatingProduct ? "Publish Live" : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-5 py-3 bg-[#F7FAF2] border border-[#E5ECE0] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bottom Phone Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5ECE0] px-2 py-2">
        <div className="max-w-xl mx-auto grid grid-cols-5 gap-1">
          {(
            [
              { id: "overview", label: "Home", icon: BarChart3 },
              { id: "orders", label: "Orders", icon: ShoppingBag },
              { id: "catalog", label: "Stock", icon: Shirt },
              { id: "wholesale", label: "Bulk", icon: Package },
              { id: "settings", label: "Settings", icon: Settings },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#111612] text-[#B8E639]"
                    : "text-[#5A655C] hover:text-[#111612]"
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
