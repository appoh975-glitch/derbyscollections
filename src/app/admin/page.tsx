"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  BarChart3,
  Camera,
  Check,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plus,
  PlusSquare,
  RefreshCw,
  Search,
  Settings,
  Share,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Smartphone,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { BrandLoader } from "@/components/BrandLoader";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import {
  clearLocalDevicePasskey,
  getBiometricLabel,
  hasLocalDevicePasskey,
  isBiometricSupported,
  loginWithAdminBiometric,
  registerAdminBiometric,
} from "@/lib/adminPasskeyClient";
import {
  buildCustomerStatusWhatsApp,
  buildOrderWhatsAppMessage,
  buildWhatsAppLink,
  formatGHS,
  GHANA_REGIONS,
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

type AdminTab =
  | "overview"
  | "orders"
  | "customers"
  | "catalog"
  | "wholesale"
  | "settings";

interface CustomerSummary {
  key: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  landmark: string;
  ordersCount: number;
  setsBought: number;
  totalSpent: number;
  isWholesale: boolean;
  lastOrderAt: string;
  orderIds: string[];
  orderHistory: Order[];
}

interface ConfirmDialogConfig {
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

const STATUS_LIST: OrderStatus[] = [
  "pending",
  "paid",
  "packing",
  "dispatched",
  "delivered",
  "cancelled",
];

const PIN_SESSION_KEY = "derbys_admin_pin_v1";
const TOKEN_SESSION_KEY = "derbys_admin_token_v1";
const IDLE_AUTO_LOCK_MS = 15 * 60 * 1000; // 15 minutes

interface AdminPasskeyInfo {
  credentialId: string;
  deviceLabel: string;
  createdAt: string;
  lastUsedAt?: string | null;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function compressPhotoFile(
  file: File,
  onDone: (dataUrl: string) => void,
  onError?: () => void
) {
  const reader = new FileReader();
  reader.onerror = () => onError?.();
  reader.onload = () => {
    const img = new window.Image();
    img.onerror = () => onError?.();
    img.onload = () => {
      const maxW = 760;
      const scale = Math.min(1, maxW / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        onError?.();
        return;
      }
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

  // Auth & Bootstrapping
  const [pinInput, setPinInput] = useState("");
  const [authPin, setAuthPin] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [initialBooting, setInitialBooting] = useState(true);
  const [unlocking, setUnlocking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Core Data
  const [tab, setTab] = useState<AdminTab>("overview");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<WholesaleInquiry[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [meta, setMeta] = useState<{
    storageMode: "supabase" | "local";
    paystackConfigured: boolean;
  }>({ storageMode: "local", paystackConfigured: false });

  // Toast & Busy States
  const [toast, setToast] = useState<{
    msg: string;
    tone: "ok" | "err";
  } | null>(null);
  const [busyMap, setBusyMap] = useState<Record<string, boolean>>({});
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [busyBulkPrices, setBusyBulkPrices] = useState(false);
  const [compressingField, setCompressingField] = useState<
    "rack" | "model" | null
  >(null);

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    "all" | OrderStatus
  >("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerSummary | null>(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [selectedCustomerKeys, setSelectedCustomerKeys] = useState<string[]>(
    []
  );
  const [confirmDialog, setConfirmDialog] =
    useState<ConfirmDialogConfig | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Bulk Price Editor
  const [bulkRetail, setBulkRetail] = useState(270);
  const [bulkWholesale, setBulkWholesale] = useState(240);

  // Full Product Create / Edit Drawer
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);

  // Create Manual / Walk-In / DM Order Modal
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [moName, setMoName] = useState("");
  const [moPhone, setMoPhone] = useState("");
  const [moRegion, setMoRegion] = useState("Ashanti (Kumasi)");
  const [moCity, setMoCity] = useState("Kumasi");
  const [moLandmark, setMoLandmark] = useState("");
  const [moDeliveryType, setMoDeliveryType] = useState<"delivery" | "pickup">(
    "delivery"
  );
  const [moProductId, setMoProductId] = useState("");
  const [moSize, setMoSize] = useState<SizeCode>("XL");
  const [moQty, setMoQty] = useState(1);
  const [moPaid, setMoPaid] = useState(true);
  const [moNotes, setMoNotes] = useState("Walk-in / WhatsApp manual order");

  // New Promo Code Form
  const [newPromoCode, setNewPromoCode] = useState("");
  const [newPromoType, setNewPromoType] = useState<PromoCode["type"]>("percent");
  const [newPromoValue, setNewPromoValue] = useState(10);
  const [newPromoMin, setNewPromoMin] = useState(270);
  const [newPromoLabel, setNewPromoLabel] = useState("");

  // Security, Biometrics & Installable PWA App State
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [passkeys, setPasskeys] = useState<AdminPasskeyInfo[]>([]);
  const [serverHasPasskeys, setServerHasPasskeys] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState("Fingerprint / Face ID");
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [localPasskeyReady, setLocalPasskeyReady] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [isStandaloneApp, setIsStandaloneApp] = useState(false);
  const [isIosDevice, setIsIosDevice] = useState(false);

  const showToast = useCallback((msg: string, tone: "ok" | "err" = "ok") => {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const setBusy = (key: string, val: boolean) => {
    setBusyMap((prev) => ({ ...prev, [key]: val }));
  };

  const getAuthHeaders = useCallback((): Record<string, string> => {
    if (sessionToken) return { "x-admin-token": sessionToken };
    if (authPin) return { "x-admin-pin": authPin };
    return {};
  }, [sessionToken, authPin]);

  const lockDashboard = useCallback((notice?: string) => {
    setAuthPin(null);
    setSessionToken(null);
    setPinInput("");
    try {
      window.sessionStorage.removeItem(TOKEN_SESSION_KEY);
      window.sessionStorage.removeItem(PIN_SESSION_KEY);
    } catch {
      // ignore
    }
    if (notice) setAuthError(notice);
  }, []);

  // Detect Biometrics, Standalone PWA Mode, Service Worker & Install Prompt
  useEffect(() => {
    setBiometricSupported(isBiometricSupported());
    setBiometricLabel(getBiometricLabel());
    setLocalPasskeyReady(hasLocalDevicePasskey());
    setIsIosDevice(/iphone|ipad|ipod/i.test(navigator.userAgent || ""));
    const navStandalone = (navigator as Navigator & { standalone?: boolean })
      .standalone;
    setIsStandaloneApp(
      Boolean(
        window.matchMedia?.("(display-mode: standalone)")?.matches ||
          navStandalone === true
      )
    );

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    fetch("/api/admin/passkey", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.hasPasskeys) setServerHasPasskeys(true);
      })
      .catch(() => {});

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsStandaloneApp(true);
      setInstallPrompt(null);
      showToast("Derby's Admin app installed!");
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [showToast]);

  const fetchAdminData = useCallback(
    async (
      credential: string,
      silent = false,
      mode: "pin" | "token" = "pin"
    ) => {
      if (!silent) setUnlocking(true);
      else setRefreshing(true);
      setAuthError(null);
      try {
        const headers: Record<string, string> =
          mode === "token"
            ? { "x-admin-token": credential }
            : { "x-admin-pin": credential };
        const res = await fetch("/api/admin", {
          headers,
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setAuthPin(null);
          setSessionToken(null);
          try {
            window.sessionStorage.removeItem(TOKEN_SESSION_KEY);
            window.sessionStorage.removeItem(PIN_SESSION_KEY);
          } catch {
            // ignore
          }
          setAuthError(
            data?.error || "Incorrect Admin PIN. Default PIN is 2026."
          );
          return false;
        }
        setProducts(data.products || []);
        setOrders(data.orders || []);
        setInquiries(data.wholesaleInquiries || []);
        setSettings(data.settings || null);
        if (Array.isArray(data.passkeys)) {
          setPasskeys(data.passkeys);
          setServerHasPasskeys(data.passkeys.length > 0);
        }
        if (data.products?.[0]?.id) {
          setMoProductId((prev) => prev || data.products[0].id);
        }
        if (data.settings) {
          setBulkRetail(data.settings.defaultRetailPrice || 270);
          setBulkWholesale(data.settings.defaultWholesalePrice || 240);
        }
        if (data.meta) setMeta(data.meta);

        const nextToken = data.sessionToken || (mode === "token" ? credential : null);
        setSessionToken(nextToken);
        setAuthPin(nextToken ? "__TOKEN__" : credential);
        setPinInput("");
        setLastSyncedAt(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
        try {
          window.sessionStorage.removeItem(PIN_SESSION_KEY);
          if (nextToken) {
            window.sessionStorage.setItem(TOKEN_SESSION_KEY, nextToken);
          }
        } catch {
          // ignore
        }
        return true;
      } catch {
        setAuthError("Network error reaching server. Please try again.");
        return false;
      } finally {
        setUnlocking(false);
        setRefreshing(false);
        setInitialBooting(false);
      }
    },
    []
  );

  useEffect(() => {
    try {
      const savedToken = window.sessionStorage.getItem(TOKEN_SESSION_KEY);
      if (savedToken) {
        fetchAdminData(savedToken, false, "token");
        return;
      }
      const legacyPin = window.sessionStorage.getItem(PIN_SESSION_KEY);
      if (legacyPin) {
        fetchAdminData(legacyPin, false, "pin");
        return;
      }
    } catch {
      // ignore
    }
    setInitialBooting(false);
  }, [fetchAdminData]);

  // 15-Minute Inactivity Auto-Lock Shield
  useEffect(() => {
    if (!authPin) return;
    let timer: ReturnType<typeof setTimeout>;
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        lockDashboard("Locked automatically after 15 minutes of inactivity.");
      }, IDLE_AUTO_LOCK_MS);
    };
    resetTimer();
    const events = ["pointerdown", "keydown", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [authPin, lockDashboard]);

  const handleBiometricUnlock = async () => {
    setBiometricBusy(true);
    setAuthError(null);
    try {
      const res = await loginWithAdminBiometric();
      if (!res.ok || !res.sessionToken) {
        setAuthError(
          res.message || "Biometric unlock failed. Please use your PIN."
        );
        return;
      }
      const ok = await fetchAdminData(res.sessionToken, false, "token");
      if (ok) {
        showToast(`Unlocked with ${res.deviceLabel || biometricLabel}`);
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleEnableBiometrics = async () => {
    setBiometricBusy(true);
    try {
      const res = await registerAdminBiometric(getAuthHeaders());
      if (!res.ok) {
        showToast(res.message || "Could not enable biometrics.", "err");
        return;
      }
      setLocalPasskeyReady(true);
      setServerHasPasskeys(true);
      if (res.passkeys) setPasskeys(res.passkeys);
      showToast(`${res.deviceLabel || biometricLabel} enabled for 1-tap unlock!`);
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleRevokePasskey = (pk: AdminPasskeyInfo) => {
    setConfirmDialog({
      eyebrow: "Revoke Trusted Device",
      title: `Remove ${pk.deviceLabel}?`,
      highlight: `${pk.deviceLabel} · Added ${new Date(pk.createdAt).toLocaleDateString()}`,
      description:
        "This device will no longer be able to unlock Derby's Admin with Fingerprint or Face ID until re-registered.",
      confirmLabel: "Revoke Device Access",
      onConfirm: async () => {
        const res = await fetch("/api/admin/passkey", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
          body: JSON.stringify({
            action: "delete",
            credentialId: pk.credentialId,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          const next = Array.isArray(data.passkeys) ? data.passkeys : [];
          setPasskeys(next);
          setServerHasPasskeys(next.length > 0);
          if (next.length === 0) {
            clearLocalDevicePasskey();
            setLocalPasskeyReady(false);
          }
          showToast(`Revoked ${pk.deviceLabel}.`);
        } else {
          showToast("Could not revoke device.", "err");
        }
      },
    });
  };

  const handleInstallAppClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstallPrompt(null);
      }
      return;
    }
    setInstallGuideOpen(true);
  };

  const adminPost = async (payload: Record<string, unknown>) => {
    if (!authPin) return null;
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401 || res.status === 429) {
        lockDashboard("Session expired. Please unlock again.");
        return null;
      }
      if (!res.ok) {
        showToast("Action failed — check connection and retry.", "err");
        return null;
      }
      const data = await res.json();
      if (data?.sessionToken) {
        setSessionToken(data.sessionToken);
        try {
          window.sessionStorage.setItem(TOKEN_SESSION_KEY, data.sessionToken);
        } catch {
          // ignore
        }
      }
      await refreshStore();
      setLastSyncedAt(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
      return data;
    } catch {
      showToast("Network error — changes were not saved.", "err");
      return null;
    }
  };

  // Actions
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
    setSavingProduct(true);
    try {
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
        resort: "Resort & Prints",
        minimal: "Tailored Minimal",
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

      const res = await adminPost({
        action: "save_product",
        product: finalProduct,
      });
      if (res?.product) {
        setProducts((prev) => {
          const exists = prev.some((p) => p.id === res.product.id);
          return exists
            ? prev.map((p) => (p.id === res.product.id ? res.product : p))
            : [res.product, ...prev];
        });
        setEditingProduct(null);
        setIsCreatingProduct(false);
        showToast(
          isCreatingProduct
            ? "New outfit published live!"
            : "Outfit saved to database."
        );
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const handleAdjustStock = async (
    product: Product,
    size: SizeCode,
    delta: number
  ) => {
    const key = `prod-${product.id}`;
    setBusy(key, true);
    const updated: Product = {
      ...product,
      stock: {
        ...product.stock,
        [size]: Math.max(0, (product.stock[size] ?? 0) + delta),
      },
    };
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    await adminPost({ action: "save_product", product: updated });
    setBusy(key, false);
  };

  const handleRestockAllSizes = async (product: Product, amount = 5) => {
    const key = `prod-${product.id}`;
    setBusy(key, true);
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
    const ok = await adminPost({ action: "save_product", product: updated });
    setBusy(key, false);
    if (ok) showToast(`Added +${amount} across L–3XL for ${product.shortName}`);
  };

  const handleToggleProductField = async (
    product: Product,
    field: "isActive" | "featuredInShowroom"
  ) => {
    const key = `prod-${product.id}`;
    setBusy(key, true);
    const updated: Product = { ...product, [field]: !product[field] };
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    const ok = await adminPost({ action: "save_product", product: updated });
    setBusy(key, false);
    if (ok) {
      showToast(
        field === "isActive"
          ? updated.isActive
            ? `${product.shortName} is visible in Shop`
            : `${product.shortName} hidden from Shop`
          : updated.featuredInShowroom
          ? `${product.shortName} enabled in Showroom`
          : `${product.shortName} removed from Showroom`
      );
    }
  };

  const handleBulkPriceApply = async () => {
    setBusyBulkPrices(true);
    try {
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
          `Updated all ${res.products.length} outfits to Retail GH₵ ${bulkRetail} / Wholesale GH₵ ${bulkWholesale}`
        );
      }
    } finally {
      setBusyBulkPrices(false);
    }
  };

  const handleOrderPatch = async (orderId: string, patch: Partial<Order>) => {
    const key = `order-${orderId}`;
    setBusy(key, true);
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, ...patch } : o))
    );
    setSelectedOrder((prev) =>
      prev && prev.id === orderId ? { ...prev, ...patch } : prev
    );
    const ok = await adminPost({ action: "update_order", orderId, patch });
    setBusy(key, false);
    if (ok) showToast(`Order ${orderId} updated.`);
  };

  const resolveOrderItemImage = useCallback(
    (item: Order["items"][number]) => {
      if (item.image) return item.image;
      const match = products.find(
        (p) =>
          p.id === item.productId ||
          p.slug === item.slug ||
          p.name.toLowerCase() === item.name.toLowerCase()
      );
      return match?.modelImage || match?.rackImage || "";
    },
    [products]
  );

  const runConfirmAction = async () => {
    if (!confirmDialog) return;
    setConfirmBusy(true);
    try {
      await confirmDialog.onConfirm();
      setConfirmDialog(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const requestDeleteOrder = (order: Order) => {
    setConfirmDialog({
      eyebrow: "Delete Order",
      title: `Delete order ${order.id}?`,
      highlight: `${order.id} · ${order.customerName} · ${formatGHS(order.total)}`,
      description:
        "This permanently removes the order from your dashboard and sales totals. This cannot be undone.",
      confirmLabel: `Delete ${order.id}`,
      onConfirm: async () => {
        setBusy(`order-${order.id}`, true);
        const ok = await adminPost({
          action: "delete_order",
          orderId: order.id,
        });
        setBusy(`order-${order.id}`, false);
        if (ok) {
          setOrders((prev) => prev.filter((o) => o.id !== order.id));
          setSelectedOrderIds((prev) => prev.filter((id) => id !== order.id));
          setSelectedOrder((prev) =>
            prev && prev.id === order.id ? null : prev
          );
          showToast(`Order ${order.id} deleted.`);
        }
      },
    });
  };

  const requestBulkDeleteOrders = () => {
    const visibleIds = new Set(filteredOrders.map((o) => o.id));
    const targetOrders = orders.filter(
      (o) => visibleIds.has(o.id) && selectedOrderIds.includes(o.id)
    );
    if (targetOrders.length === 0) return;
    const combinedTotal = targetOrders.reduce((sum, o) => sum + o.total, 0);
    setConfirmDialog({
      eyebrow: "Bulk Delete Orders",
      title: `Delete ${targetOrders.length} selected order${targetOrders.length === 1 ? "" : "s"}?`,
      highlight: `${targetOrders.length} order${targetOrders.length === 1 ? "" : "s"} · Combined total ${formatGHS(combinedTotal)}`,
      description:
        "All selected orders will be permanently removed from your store database. This cannot be undone.",
      confirmLabel: `Delete ${targetOrders.length} Order${targetOrders.length === 1 ? "" : "s"}`,
      onConfirm: async () => {
        const deletedIds: string[] = [];
        for (const o of targetOrders) {
          const ok = await adminPost({
            action: "delete_order",
            orderId: o.id,
          });
          if (ok) deletedIds.push(o.id);
        }
        if (deletedIds.length > 0) {
          const delSet = new Set(deletedIds);
          setOrders((prev) => prev.filter((o) => !delSet.has(o.id)));
          setSelectedOrderIds((prev) => prev.filter((id) => !delSet.has(id)));
          setSelectedOrder((prev) => (prev && delSet.has(prev.id) ? null : prev));
          showToast(
            `Deleted ${deletedIds.length} order${deletedIds.length === 1 ? "" : "s"}.`
          );
        }
      },
    });
  };

  const requestDeleteCustomer = (customer: CustomerSummary) => {
    setConfirmDialog({
      eyebrow: "Delete Customer",
      title: `Delete ${customer.name}?`,
      highlight: `${customer.name} · ${customer.phone} · ${customer.orderIds.length} order${customer.orderIds.length === 1 ? "" : "s"} (${formatGHS(customer.totalSpent)})`,
      description:
        "Because customer profiles come from their orders, deleting this customer permanently removes them and all their linked orders. This cannot be undone.",
      confirmLabel: `Delete Customer & ${customer.orderIds.length} Order${customer.orderIds.length === 1 ? "" : "s"}`,
      onConfirm: async () => {
        const deletedIds: string[] = [];
        for (const orderId of customer.orderIds) {
          const ok = await adminPost({ action: "delete_order", orderId });
          if (ok) deletedIds.push(orderId);
        }
        if (deletedIds.length > 0) {
          const delSet = new Set(deletedIds);
          setOrders((prev) => prev.filter((o) => !delSet.has(o.id)));
          setSelectedOrderIds((prev) => prev.filter((id) => !delSet.has(id)));
          setSelectedCustomerKeys((prev) =>
            prev.filter((k) => k !== customer.key)
          );
          setSelectedCustomer((prev) =>
            prev && prev.key === customer.key ? null : prev
          );
          setSelectedOrder((prev) => (prev && delSet.has(prev.id) ? null : prev));
          showToast(
            `Deleted ${customer.name} and ${deletedIds.length} linked order${deletedIds.length === 1 ? "" : "s"}.`
          );
        }
      },
    });
  };

  const requestBulkDeleteCustomers = () => {
    const targets = customers.filter((c) => selectedCustomerKeys.includes(c.key));
    if (targets.length === 0) return;
    const allOrderIds = Array.from(new Set(targets.flatMap((c) => c.orderIds)));
    setConfirmDialog({
      eyebrow: "Bulk Delete Customers",
      title: `Delete ${targets.length} selected customer${targets.length === 1 ? "" : "s"}?`,
      highlight: `${targets.length} customer${targets.length === 1 ? "" : "s"} · ${allOrderIds.length} linked order${allOrderIds.length === 1 ? "" : "s"}`,
      description:
        "All selected customers and their linked orders will be permanently removed from your database. This cannot be undone.",
      confirmLabel: `Delete Customers & ${allOrderIds.length} Orders`,
      onConfirm: async () => {
        const deletedIds: string[] = [];
        for (const orderId of allOrderIds) {
          const ok = await adminPost({ action: "delete_order", orderId });
          if (ok) deletedIds.push(orderId);
        }
        if (deletedIds.length > 0) {
          const delSet = new Set(deletedIds);
          const removedKeys = new Set(targets.map((c) => c.key));
          setOrders((prev) => prev.filter((o) => !delSet.has(o.id)));
          setSelectedOrderIds((prev) => prev.filter((id) => !delSet.has(id)));
          setSelectedCustomerKeys((prev) =>
            prev.filter((k) => !removedKeys.has(k))
          );
          setSelectedCustomer((prev) =>
            prev && removedKeys.has(prev.key) ? null : prev
          );
          showToast(
            `Deleted ${targets.length} customer${targets.length === 1 ? "" : "s"} and ${deletedIds.length} order${deletedIds.length === 1 ? "" : "s"}.`
          );
        }
      },
    });
  };

  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moName.trim() || !moPhone.trim() || !moProductId) return;
    setCreatingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: moName.trim(),
          customerPhone: moPhone.trim(),
          region: moRegion,
          city: moCity.trim() || moRegion,
          landmark:
            moDeliveryType === "pickup"
              ? settings?.pickupAddress || "Showroom Pickup"
              : moLandmark.trim() || moCity.trim(),
          deliveryType: moDeliveryType,
          paymentMethod: "whatsapp_order",
          notes: moNotes.trim() || undefined,
          items: [{ productId: moProductId, size: moSize, quantity: moQty }],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.order) {
        showToast(data.error || "Could not create order.", "err");
        return;
      }
      let created: Order = data.order;
      if (moPaid) {
        const patchRes = await adminPost({
          action: "update_order",
          orderId: created.id,
          patch: { paymentStatus: "paid", status: "paid" },
        });
        if (patchRes?.order) created = patchRes.order;
      }
      if (sessionToken) await fetchAdminData(sessionToken, true, "token");
      else if (authPin) await fetchAdminData(authPin, true, "pin");
      setShowNewOrder(false);
      setMoName("");
      setMoPhone("");
      setMoLandmark("");
      setMoQty(1);
      showToast(`Created manual order ${created.id} & updated stock.`);
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const res = await adminPost({ action: "save_settings", settings });
      if (res?.settings) {
        setSettings(res.settings);
        showToast("All store settings saved live to Supabase.");
      }
    } finally {
      setSavingSettings(false);
    }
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
    showToast(`Added ${code} — click Save Settings to publish.`);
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

  const handleExportInventoryCSV = () => {
    const headers = [
      "ID",
      "Name",
      "Collection",
      "Color",
      "RetailGHS",
      "WholesaleGHS",
      "L",
      "XL",
      "2XL",
      "3XL",
      "TotalUnits",
      "Active",
    ];
    const rows = products.map((p) => {
      const total = ALL_SIZES.reduce((s, sz) => s + (p.stock[sz] ?? 0), 0);
      return [
        p.id,
        `"${p.name.replace(/"/g, '""')}"`,
        p.collectionLabel,
        `"${p.colorName}"`,
        p.retailPrice,
        p.wholesalePrice,
        p.stock.L ?? 0,
        p.stock.XL ?? 0,
        p.stock["2XL"] ?? 0,
        p.stock["3XL"] ?? 0,
        total,
        p.isActive ? "Yes" : "Hidden",
      ];
    });
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `derbys-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Computed Analytics
  const analytics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== "cancelled");
    const revenue = activeOrders.reduce((s, o) => s + o.total, 0);
    const paidRevenue = activeOrders
      .filter((o) => o.paymentStatus !== "unpaid")
      .reduce((s, o) => s + o.total, 0);
    const totalSetsSold = activeOrders.reduce((s, o) => s + o.totalSets, 0);
    const wholesaleOrders = activeOrders.filter(
      (o) => o.pricingTier === "wholesale"
    ).length;
    const pendingOrders = orders.filter((o) => o.status === "pending").length;
    const newWholesale = inquiries.filter((i) => i.status === "new").length;
    const lowStockItems = products.filter((p) =>
      ALL_SIZES.some((sz) => (p.stock[sz] ?? 0) <= 2)
    );

    const stockBySize: Record<SizeCode, number> = {
      L: 0,
      XL: 0,
      "2XL": 0,
      "3XL": 0,
    };
    for (const p of products) {
      for (const sz of ALL_SIZES) {
        stockBySize[sz] += p.stock[sz] ?? 0;
      }
    }
    const totalUnitsInStock = ALL_SIZES.reduce(
      (s, sz) => s + stockBySize[sz],
      0
    );

    const soldBySize: Record<SizeCode, number> = {
      L: 0,
      XL: 0,
      "2XL": 0,
      "3XL": 0,
    };
    for (const o of activeOrders) {
      for (const item of o.items) {
        if (item.size in soldBySize) {
          soldBySize[item.size] += item.quantity;
        }
      }
    }

    return {
      revenue,
      paidRevenue,
      totalSetsSold,
      wholesaleOrders,
      pendingOrders,
      newWholesale,
      lowStockItems,
      stockBySize,
      totalUnitsInStock,
      soldBySize,
    };
  }, [orders, products, inquiries]);

  // Customer Directory Aggregation
  const customers = useMemo(() => {
    const map = new Map<string, CustomerSummary>();

    for (const o of orders) {
      const digits =
        o.customerPhone.replace(/[^\d]/g, "").slice(-9) || o.customerName;
      const cur = map.get(digits);
      const isActiveOrder = o.status !== "cancelled";
      if (cur) {
        cur.ordersCount += 1;
        cur.orderIds.push(o.id);
        cur.orderHistory.push(o);
        if (isActiveOrder) {
          cur.setsBought += o.totalSets;
          cur.totalSpent += o.total;
        }
        if (!cur.email && o.customerEmail) cur.email = o.customerEmail;
        if (!cur.landmark && o.landmark) cur.landmark = o.landmark;
        if (o.pricingTier === "wholesale") cur.isWholesale = true;
        if (o.createdAt > cur.lastOrderAt) cur.lastOrderAt = o.createdAt;
      } else {
        map.set(digits, {
          key: digits,
          name: o.customerName,
          phone: o.customerPhone,
          email: o.customerEmail || "",
          city: `${o.city}, ${o.region}`,
          landmark: o.landmark || "",
          ordersCount: 1,
          setsBought: isActiveOrder ? o.totalSets : 0,
          totalSpent: isActiveOrder ? o.total : 0,
          isWholesale: o.pricingTier === "wholesale",
          lastOrderAt: o.createdAt,
          orderIds: [o.id],
          orderHistory: [o],
        });
      }
    }

    const q = customerSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter((c) =>
        !q
          ? true
          : `${c.name} ${c.phone} ${c.city} ${c.landmark}`
              .toLowerCase()
              .includes(q)
      )
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders, customerSearch]);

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

  // Initial Brand Loading State
  if (initialBooting) {
    return <BrandLoader dark label="Loading Derby's Admin Suite" />;
  }

  // PIN Lock Screen
  if (!authPin) {
    return (
      <div className="min-h-screen bg-[#111612] text-white flex items-center justify-center p-5">
        <div className="w-full max-w-md bg-[#161D18] border border-[#B8E639]/35 p-8 sm:p-10 shadow-2xl space-y-6 text-center">
          <div className="relative w-44 h-24 mx-auto">
            <Image
              src="/images/brand/derbys-logo-white.png"
              alt="Derby's Collection"
              fill
              priority
              sizes="176px"
              className="object-contain"
            />
          </div>
          <div>
            <p className="text-[10px] tracking-[0.3em] uppercase text-[#B8E639] font-semibold">
              Store Control Center
            </p>
            <p className="text-xs text-white/60 mt-1.5">
              Sign in with your Admin PIN to manage orders, L–3XL inventory,
              customers, wholesale, and live settings.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchAdminData(pinInput, false, "pin");
            }}
            className="space-y-4"
          >
            <div className="relative">
              <Lock className="w-4 h-4 text-[#B8E639] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter Admin PIN"
                className="w-full pl-11 pr-4 py-3.5 bg-black/40 border border-white/15 text-center tracking-[0.4em] text-base font-bold focus:outline-none focus:border-[#B8E639]"
              />
            </div>

            {authError && (
              <p className="text-xs text-red-400 font-medium">{authError}</p>
            )}

            <button
              type="submit"
              disabled={unlocking || biometricBusy}
              className="w-full py-3.5 bg-[#B8E639] hover:bg-[#A8DC2C] text-[#111612] text-xs tracking-[0.18em] uppercase font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {unlocking && <Loader2 className="w-4 h-4 animate-spin" />}
              {unlocking ? "Verifying PIN..." : "Unlock Dashboard"}
            </button>

            {biometricSupported && (serverHasPasskeys || localPasskeyReady) && (
              <button
                type="button"
                disabled={biometricBusy || unlocking}
                onClick={handleBiometricUnlock}
                className="w-full py-3.5 bg-white/8 hover:bg-white/14 border border-[#B8E639]/45 text-white text-xs tracking-[0.14em] uppercase font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
              >
                {biometricBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#B8E639]" />
                ) : (
                  <Fingerprint className="w-4 h-4 text-[#B8E639]" />
                )}
                {biometricBusy
                  ? "Waiting for Biometrics..."
                  : `Unlock with ${biometricLabel}`}
              </button>
            )}
          </form>

          <div className="pt-2 border-t border-white/10 space-y-3">
            <div className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.12em] uppercase text-white/55">
              <ShieldCheck className="w-3.5 h-3.5 text-[#B8E639]" />
              <span>Rate-Limited · Encrypted Session · 15m Auto-Lock</span>
            </div>

            {!isStandaloneApp && (
              <div>
                <button
                  type="button"
                  onClick={handleInstallAppClick}
                  className="px-4 py-2 bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5 text-[#B8E639]" />
                  Install Admin Phone App
                </button>
              </div>
            )}
          </div>

          <Link
            href="/"
            className="inline-block text-xs text-white/55 hover:text-white"
          >
            ← Return to Storefront
          </Link>
        </div>

        {/* INSTALL APP GUIDE MODAL (ALSO AVAILABLE FROM LOCK SCREEN) */}
        <AnimatePresence>
          {installGuideOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInstallGuideOpen(false)}
              className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-white text-[#111612] border border-[#E5ECE0] border-t-4 border-t-[#B8E639] p-5 space-y-4 text-left shadow-2xl"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-5 h-5 text-[#4A730B]" />
                    <h3 className="font-display text-xl font-semibold">
                      Install Derby&apos;s Admin App
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInstallGuideOpen(false)}
                    className="p-1 text-[#5A655C] hover:text-[#111612] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-3 text-xs text-[#5A655C]">
                  <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3.5 space-y-2">
                    <p className="font-bold uppercase tracking-wider text-[10px] text-[#4A730B]">
                      On iPhone / iPad (Safari)
                    </p>
                    <p className="flex items-center flex-wrap gap-1">
                      1. Tap the <strong>Share</strong> icon{" "}
                      <span className="inline-flex items-center px-1.5 py-0.5 bg-white border border-[#E5ECE0] text-[#111612]">
                        <Share className="w-3 h-3" />
                      </span>{" "}
                      at the bottom of Safari.
                    </p>
                    <p className="flex items-center flex-wrap gap-1">
                      2. Tap{" "}
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-white border border-[#E5ECE0] font-bold text-[#111612]">
                        <PlusSquare className="w-3 h-3" /> Add to Home Screen
                      </span>{" "}
                      → <strong>Add</strong>.
                    </p>
                  </div>
                  <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3.5 space-y-1.5">
                    <p className="font-bold uppercase tracking-wider text-[10px] text-[#4A730B]">
                      On Android / Desktop (Chrome / Edge)
                    </p>
                    <p>
                      Tap the browser menu (<strong>⋮</strong>) → tap{" "}
                      <strong>Install app</strong> or{" "}
                      <strong>Add to Home screen</strong>.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInstallGuideOpen(false)}
                  className="w-full py-2.5 bg-[#111612] text-[#B8E639] text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Got It
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  const navItems: {
    id: AdminTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview", shortLabel: "Home", icon: BarChart3 },
    {
      id: "orders",
      label: "Orders",
      shortLabel: "Orders",
      icon: ShoppingBag,
      badge: analytics.pendingOrders || undefined,
    },
    {
      id: "customers",
      label: "Customers",
      shortLabel: "Clients",
      icon: Users,
    },
    {
      id: "catalog",
      label: "Catalog & Stock",
      shortLabel: "Stock",
      icon: Shirt,
      badge: analytics.lowStockItems.length || undefined,
    },
    {
      id: "wholesale",
      label: "Wholesale Desk",
      shortLabel: "Bulk",
      icon: Package,
      badge: analytics.newWholesale || undefined,
    },
    {
      id: "settings",
      label: "Store Settings",
      shortLabel: "Settings",
      icon: Settings,
    },
  ];

  const activeNav = navItems.find((n) => n.id === tab) || navItems[0];

  return (
    <div className="min-h-screen bg-[#F7FAF2] text-[#111612] flex w-full max-w-full overflow-x-clip">
      {/* DESKTOP EXECUTIVE SIDEBAR (lg+) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#111612] text-white border-r border-white/10 z-30">
        <div className="px-6 py-6 border-b border-white/10">
          <div className="relative w-36 h-16">
            <Image
              src="/images/brand/derbys-logo-white.png"
              alt="Derby's Collection"
              fill
              sizes="144px"
              className="object-contain object-left"
            />
          </div>
          <div className="mt-3 flex items-center gap-2 text-[10px] tracking-[0.18em] uppercase text-white/65">
            <span
              className={`w-2 h-2 rounded-full ${
                meta.storageMode === "supabase"
                  ? "bg-[#B8E639]"
                  : "bg-amber-400"
              }`}
            />
            {meta.storageMode === "supabase"
              ? "Supabase Live DB"
              : "Local Storage Mode"}
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium tracking-wide transition-colors cursor-pointer ${
                  active
                    ? "bg-[#B8E639] text-[#111612] font-bold"
                    : "text-white/75 hover:bg-white/8 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-bold ${
                      active
                        ? "bg-[#111612] text-[#B8E639]"
                        : "bg-white/15 text-[#B8E639]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <Link
            href="/"
            className="w-full px-3.5 py-2.5 bg-white/8 hover:bg-white/15 text-xs font-medium flex items-center justify-between transition-colors"
          >
            <span>Open Live Storefront</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#B8E639]" />
          </Link>
          <button
            type="button"
            onClick={() => lockDashboard()}
            className="w-full px-3.5 py-2 text-left text-xs text-white/60 hover:text-red-400 flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Lock Dashboard
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-24 lg:pb-12">
        {/* TOP EXECUTIVE HEADER */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#E5ECE0] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-24 h-10 lg:hidden shrink-0">
              <Image
                src="/images/brand/derbys-logo.png"
                alt="Derby's Collection"
                fill
                sizes="96px"
                className="object-contain object-left"
              />
            </div>
            <div className="hidden lg:block">
              <h1 className="font-display text-2xl font-medium text-[#111612] leading-none">
                {activeNav.label}
              </h1>
              <p className="text-[11px] text-[#5A655C] mt-0.5">
                {lastSyncedAt
                  ? `Synced at ${lastSyncedAt} · ${
                      meta.paystackConfigured
                        ? "Paystack Live"
                        : "Paystack Sandbox"
                    }`
                  : "Derby's Collection Operations"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isStandaloneApp && (
              <button
                type="button"
                onClick={handleInstallAppClick}
                className="px-2.5 sm:px-3 py-1.5 bg-[#F7FAF2] hover:bg-[#ECF7D2] border border-[#E5ECE0] text-[#111612] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                title="Install Derby's Admin as a phone or desktop app"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#4A730B]" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => lockDashboard()}
              className="lg:hidden p-2 bg-[#F7FAF2] border border-[#E5ECE0] text-[#111612] hover:text-red-600 cursor-pointer"
              title="Lock Dashboard"
              aria-label="Lock Dashboard"
            >
              <Lock className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={refreshing}
              onClick={() =>
                sessionToken
                  ? fetchAdminData(sessionToken, true, "token")
                  : authPin && fetchAdminData(authPin, true, "pin")
              }
              className="px-3 py-2 bg-[#F7FAF2] hover:bg-[#ECF7D2] border border-[#E5ECE0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#4A730B] ${
                  refreshing ? "animate-spin" : ""
                }`}
              />
              <span className="hidden sm:inline">
                {refreshing ? "Syncing..." : "Refresh"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowNewOrder(true)}
              className="px-3.5 py-2 bg-[#111612] hover:bg-[#1E2720] text-[#B8E639] text-[11px] tracking-[0.12em] uppercase font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Order</span>
              <span className="sm:hidden">Order</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthPin(null);
                window.sessionStorage.removeItem(PIN_SESSION_KEY);
              }}
              className="lg:hidden p-2 bg-[#F7FAF2] border border-[#E5ECE0] text-[#5A655C] cursor-pointer"
              title="Lock dashboard"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Live Save Toast */}
        {toast && (
          <div
            className={`fixed top-20 right-5 z-50 px-4 py-3 text-xs font-semibold shadow-2xl flex items-center gap-2 border ${
              toast.tone === "err"
                ? "bg-red-700 text-white border-red-400"
                : "bg-[#111612] text-white border-[#B8E639]"
            }`}
          >
            {toast.tone === "err" ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <Check className="w-4 h-4 text-[#B8E639] shrink-0" />
            )}
            {toast.msg}
          </div>
        )}

        <main className="p-3 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-5 min-w-0">
          {/* ================= TAB 1: OVERVIEW ================= */}
          {tab === "overview" && (
            <div className="space-y-5">
              {/* KPI Row */}
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
                <div className="bg-white border border-[#E5ECE0] p-3.5 sm:p-5">
                  <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.16em] text-[#5A655C] font-semibold">
                    Total Revenue
                  </p>
                  <p className="text-xl sm:text-3xl font-bold text-[#111612] mt-1">
                    {formatGHS(analytics.revenue)}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-[#4A730B] font-medium mt-1">
                    {formatGHS(analytics.paidRevenue)} confirmed paid
                  </p>
                </div>

                <div className="bg-white border border-[#E5ECE0] p-3.5 sm:p-5">
                  <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.16em] text-[#5A655C] font-semibold">
                    Orders &amp; Volume
                  </p>
                  <p className="text-xl sm:text-3xl font-bold text-[#111612] mt-1">
                    {orders.length}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-[#5A655C] mt-1">
                    {analytics.totalSetsSold} sets sold ·{" "}
                    <strong className="text-[#4A730B]">
                      {analytics.pendingOrders} pending
                    </strong>
                  </p>
                </div>

                <div className="bg-white border border-[#E5ECE0] p-3.5 sm:p-5">
                  <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.16em] text-[#5A655C] font-semibold">
                    Wholesale ({settings?.wholesaleMinSets || 3}+)
                  </p>
                  <p className="text-xl sm:text-3xl font-bold text-[#111612] mt-1">
                    {analytics.wholesaleOrders}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-[#5A655C] mt-1">
                    {inquiries.length} inquiries ({analytics.newWholesale} new)
                  </p>
                </div>

                <div className="bg-white border border-[#E5ECE0] p-3.5 sm:p-5">
                  <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.16em] text-[#5A655C] font-semibold">
                    Inventory (L – 3XL)
                  </p>
                  <p className="text-xl sm:text-3xl font-bold text-[#111612] mt-1">
                    {analytics.totalUnitsInStock}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-[#5A655C] mt-1">
                    {products.length} outfits ·{" "}
                    <strong
                      className={
                        analytics.lowStockItems.length > 0
                          ? "text-amber-700"
                          : "text-[#4A730B]"
                      }
                    >
                      {analytics.lowStockItems.length} low-stock
                    </strong>
                  </p>
                </div>
              </div>

              {/* Desktop 2-Column Analytics + Quick Actions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Inventory by Size Distribution */}
                <div className="lg:col-span-7 bg-white border border-[#E5ECE0] p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xs font-bold tracking-[0.18em] uppercase text-[#111612]">
                        Stock &amp; Sales by Size (L – 3XL)
                      </h2>
                      <p className="text-xs text-[#5A655C] mt-0.5">
                        Live inventory balance across all {products.length} sets
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleExportInventoryCSV}
                      className="px-3 py-1.5 bg-[#F7FAF2] hover:bg-[#ECF7D2] border border-[#E5ECE0] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#4A730B]" />
                      Inventory CSV
                    </button>
                  </div>

                  <div className="space-y-3.5">
                    {ALL_SIZES.map((sz) => {
                      const inStock = analytics.stockBySize[sz];
                      const sold = analytics.soldBySize[sz];
                      const pct =
                        analytics.totalUnitsInStock > 0
                          ? Math.round(
                              (inStock / analytics.totalUnitsInStock) * 100
                            )
                          : 0;
                      return (
                        <div key={sz} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[#111612]">
                              Size {sz}
                            </span>
                            <span className="text-[#5A655C]">
                              <strong className="text-[#111612]">
                                {inStock}
                              </strong>{" "}
                              in stock · {sold} sold
                            </span>
                          </div>
                          <div className="h-2.5 w-full bg-[#F7FAF2] border border-[#E5ECE0] overflow-hidden">
                            <div
                              className="h-full bg-[#B8E639]"
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Operations Panel */}
                <div className="lg:col-span-5 bg-white border border-[#E5ECE0] p-6 space-y-3 flex flex-col justify-between">
                  <div>
                    <h2 className="text-xs font-bold tracking-[0.18em] uppercase text-[#111612] mb-4">
                      Quick Operations
                    </h2>
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setTab("catalog");
                          openNewProductEditor();
                        }}
                        className="w-full p-3.5 bg-[#111612] hover:bg-[#1E2720] text-white flex items-center justify-between cursor-pointer"
                      >
                        <span className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wider">
                          <Camera className="w-4 h-4 text-[#B8E639]" />
                          Add New Outfit From Camera / Files
                        </span>
                        <Plus className="w-4 h-4 text-[#B8E639]" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowNewOrder(true)}
                        className="w-full p-3.5 bg-[#F7FAF2] hover:bg-[#ECF7D2] border border-[#E5ECE0] text-[#111612] flex items-center justify-between cursor-pointer"
                      >
                        <span className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wider">
                          <ShoppingBag className="w-4 h-4 text-[#4A730B]" />
                          Record Walk-In / WhatsApp Order
                        </span>
                        <Plus className="w-4 h-4 text-[#4A730B]" />
                      </button>

                      <button
                        type="button"
                        onClick={handleExportOrdersCSV}
                        disabled={orders.length === 0}
                        className="w-full p-3.5 bg-white hover:bg-[#F7FAF2] border border-[#E5ECE0] text-[#111612] flex items-center justify-between cursor-pointer disabled:opacity-45"
                      >
                        <span className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wider">
                          <Download className="w-4 h-4 text-[#4A730B]" />
                          Export All Orders (CSV)
                        </span>
                        <span className="text-[11px] text-[#5A655C]">
                          {orders.length} rows
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#E5ECE0] flex items-center justify-between text-xs text-[#5A655C]">
                    <span className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-[#4A730B]" />
                      {meta.storageMode === "supabase"
                        ? "Connected to Supabase (eu-west-1)"
                        : "Running on Local JSON"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab("settings")}
                      className="text-[#4A730B] font-semibold underline cursor-pointer"
                    >
                      Settings
                    </button>
                  </div>
                </div>
              </div>

              {/* Recent Orders + Low Stock Side by Side on Desktop */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-[#E5ECE0] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xs font-bold tracking-[0.18em] uppercase text-[#111612]">
                      Recent Orders
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab("orders")}
                      className="text-xs font-semibold text-[#4A730B] hover:underline cursor-pointer"
                    >
                      View all ({orders.length})
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <p className="text-xs text-[#5A655C] py-8 text-center">
                      No orders yet. Click <strong>New Order</strong> above or
                      complete a checkout from the storefront to see live
                      orders.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E5ECE0] text-[10px] uppercase tracking-wider text-[#5A655C]">
                          <tr>
                            <th className="py-2.5 pr-3">Ref</th>
                            <th className="py-2.5 pr-3">Customer</th>
                            <th className="py-2.5 pr-3">Sets</th>
                            <th className="py-2.5 pr-3">Total</th>
                            <th className="py-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFF4EA]">
                          {orders.slice(0, 6).map((o) => (
                            <tr key={o.id} className="hover:bg-[#F7FAF2]">
                              <td className="py-3 pr-3 font-bold">{o.id}</td>
                              <td className="py-3 pr-3">
                                <p className="font-medium">{o.customerName}</p>
                                <p className="text-[10px] text-[#5A655C]">
                                  {o.city}
                                </p>
                              </td>
                              <td className="py-3 pr-3">
                                {o.totalSets} ({o.pricingTier})
                              </td>
                              <td className="py-3 pr-3 font-bold">
                                {formatGHS(o.total)}
                              </td>
                              <td className="py-3">
                                <span className="px-2 py-0.5 bg-[#F7FAF2] border border-[#E5ECE0] text-[10px] uppercase font-semibold">
                                  {o.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-[#E5ECE0] p-6">
                  <h2 className="text-xs font-bold tracking-[0.18em] uppercase text-[#111612] mb-4">
                    Low Stock Alerts (≤ 2 units)
                  </h2>
                  {analytics.lowStockItems.length === 0 ? (
                    <p className="text-xs text-[#4A730B] py-8 text-center font-medium">
                      All 13 outfits are well stocked across L, XL, 2XL &amp;
                      3XL.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EFF4EA]">
                      {analytics.lowStockItems.map((item) => {
                        const isBusy = busyMap[`prod-${item.id}`];
                        return (
                          <div
                            key={item.id}
                            className="py-3 flex items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <p className="font-semibold">{item.shortName}</p>
                              <p className="text-[11px] text-[#5A655C]">
                                {ALL_SIZES.map(
                                  (s) => `${s}:${item.stock[s] ?? 0}`
                                ).join(" · ")}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRestockAllSizes(item, 5)}
                              className="px-3 py-1.5 bg-[#B8E639] text-[#111612] text-[10px] uppercase tracking-wider font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              {isBusy && (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              )}
                              +5 All
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: ORDERS ================= */}
          {tab === "orders" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

                <div className="flex flex-wrap items-center gap-2">
                  {filteredOrders.length > 0 && (() => {
                    const visibleIds = filteredOrders.map((o) => o.id);
                    const selectedVisibleCount = visibleIds.filter((id) =>
                      selectedOrderIds.includes(id)
                    ).length;
                    const allSelected =
                      visibleIds.length > 0 &&
                      selectedVisibleCount === visibleIds.length;
                    return (
                      <>
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-2 bg-white border border-[#E5ECE0] text-xs font-semibold text-[#111612] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={() => {
                              if (allSelected) {
                                setSelectedOrderIds((prev) =>
                                  prev.filter((id) => !visibleIds.includes(id))
                                );
                              } else {
                                setSelectedOrderIds((prev) =>
                                  Array.from(new Set([...prev, ...visibleIds]))
                                );
                              }
                            }}
                            className="w-3.5 h-3.5 accent-red-600 cursor-pointer"
                          />
                          <span>{allSelected ? "Clear All" : "Select All"}</span>
                        </label>
                        {selectedVisibleCount > 0 && (
                          <button
                            type="button"
                            onClick={requestBulkDeleteOrders}
                            className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete ({selectedVisibleCount})
                          </button>
                        )}
                      </>
                    );
                  })()}
                  <div className="relative flex-1 sm:w-56">
                    <Search className="w-4 h-4 text-[#5A655C] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search ID, name, phone..."
                      className="w-full pl-9 pr-3 py-2 bg-white border border-[#E5ECE0] text-xs focus:outline-none focus:border-[#4A730B]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleExportOrdersCSV}
                    disabled={orders.length === 0}
                    className="px-3 py-2 bg-white border border-[#E5ECE0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-[#4A730B]" />
                    CSV
                  </button>
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white border border-[#E5ECE0] p-12 text-center space-y-3">
                  <p className="text-sm text-[#5A655C]">
                    No orders match this filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowNewOrder(true)}
                    className="px-4 py-2 bg-[#111612] text-[#B8E639] text-xs uppercase tracking-wider font-bold cursor-pointer"
                  >
                    + Record Walk-In / DM Order
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {filteredOrders.map((order) => {
                    const isBusy = busyMap[`order-${order.id}`];
                    const isSelected = selectedOrderIds.includes(order.id);
                    return (
                      <div
                        key={order.id}
                        className={`bg-white border p-5 space-y-4 transition-all ${
                          isSelected
                            ? "border-red-400 bg-red-50/20"
                            : "border-[#E5ECE0]"
                        } ${isBusy ? "opacity-65" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() =>
                                setSelectedOrderIds((prev) =>
                                  prev.includes(order.id)
                                    ? prev.filter((id) => id !== order.id)
                                    : [...prev, order.id]
                                )
                              }
                              aria-label={`Select order ${order.id}`}
                              className="mt-1 w-4 h-4 accent-red-600 cursor-pointer shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrder(order)}
                                  className="font-bold text-base text-[#111612] hover:text-[#4A730B] underline decoration-dotted underline-offset-2 inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  {order.id}
                                  {isBusy && (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4A730B]" />
                                  )}
                                </button>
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
                                  disabled={isBusy}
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
                                  title="Click to toggle Paid / Unpaid"
                                >
                                  {order.paymentStatus.replace("_", " ")}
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
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-xl font-bold text-[#111612]">
                              {formatGHS(order.total)}
                            </p>
                            <p className="text-[11px] text-[#5A655C]">
                              {new Date(order.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3 text-xs space-y-2">
                          {order.items.map((item) => {
                            const thumb = resolveOrderItemImage(item);
                            return (
                              <div
                                key={`${item.productId}-${item.size}`}
                                className="flex items-center justify-between gap-2.5"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {thumb ? (
                                    <img
                                      src={thumb}
                                      alt={item.name}
                                      className="w-10 h-10 object-cover bg-white border border-[#E5ECE0] shrink-0"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 bg-white border border-[#E5ECE0] flex items-center justify-center shrink-0 text-[#9AA69C]">
                                      <Package className="w-4 h-4" />
                                    </div>
                                  )}
                                  <span className="truncate">
                                    {item.name} · <strong>{item.size}</strong> ×{" "}
                                    {item.quantity}
                                  </span>
                                </div>
                                <span className="font-semibold shrink-0">
                                  {formatGHS(item.lineTotal)}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {STATUS_LIST.map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleOrderPatch(order.id, { status: st })
                              }
                              className={`px-2.5 py-1.5 text-[10px] uppercase tracking-wider font-semibold cursor-pointer ${
                                order.status === st
                                  ? "bg-[#111612] text-[#B8E639]"
                                  : "bg-[#F7FAF2] text-[#5A655C] border border-[#E5ECE0]"
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>

                        <input
                          defaultValue={order.notes || ""}
                          onBlur={(e) => {
                            if (e.target.value !== (order.notes || "")) {
                              handleOrderPatch(order.id, {
                                notes: e.target.value,
                              });
                            }
                          }}
                          placeholder="Add dispatch rider or internal note..."
                          className="w-full px-3 py-2 text-xs bg-[#F7FAF2] border border-[#E5ECE0] focus:outline-none focus:border-[#4A730B]"
                        />

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="px-3 py-1.5 bg-[#111612] text-[#B8E639] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View Details
                          </button>
                          <a
                            href={`tel:${order.customerPhone}`}
                            className="px-3 py-1.5 bg-[#F7FAF2] border border-[#E5ECE0] text-xs font-semibold inline-flex items-center gap-1.5"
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
                            className="px-3 py-1.5 bg-[#25D366] text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(
                                buildOrderWhatsAppMessage(
                                  order,
                                  settings?.storeName || "Derby's Collection"
                                )
                              );
                              showToast(`Copied receipt for ${order.id}`);
                            }}
                            className="px-3 py-1.5 bg-white border border-[#E5ECE0] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" /> Receipt
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => requestDeleteOrder(order)}
                            className="ml-auto px-2.5 py-1.5 border border-red-200 bg-red-50/70 hover:bg-red-600 text-red-700 hover:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 3: CUSTOMERS ================= */}
          {tab === "customers" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-medium">
                    Customer Directory ({customers.length})
                  </h2>
                  <p className="text-xs text-[#5A655C]">
                    Automatically built from orders — tap any customer to view full order history, call, chat, or delete.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {customers.length > 0 && (() => {
                    const visibleKeys = customers.map((c) => c.key);
                    const selectedVisibleCount = visibleKeys.filter((k) =>
                      selectedCustomerKeys.includes(k)
                    ).length;
                    const allSelected =
                      visibleKeys.length > 0 &&
                      selectedVisibleCount === visibleKeys.length;
                    return (
                      <>
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-2 bg-white border border-[#E5ECE0] text-xs font-semibold text-[#111612] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={() => {
                              if (allSelected) {
                                setSelectedCustomerKeys((prev) =>
                                  prev.filter((k) => !visibleKeys.includes(k))
                                );
                              } else {
                                setSelectedCustomerKeys((prev) =>
                                  Array.from(new Set([...prev, ...visibleKeys]))
                                );
                              }
                            }}
                            className="w-3.5 h-3.5 accent-red-600 cursor-pointer"
                          />
                          <span>{allSelected ? "Clear All" : "Select All"}</span>
                        </label>
                        {selectedVisibleCount > 0 && (
                          <button
                            type="button"
                            onClick={requestBulkDeleteCustomers}
                            className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete ({selectedVisibleCount})
                          </button>
                        )}
                      </>
                    );
                  })()}
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-[#5A655C] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Search customer or city..."
                      className="w-full pl-9 pr-3 py-2 bg-white border border-[#E5ECE0] text-xs focus:outline-none focus:border-[#4A730B]"
                    />
                  </div>
                </div>
              </div>

              {customers.length === 0 ? (
                <div className="bg-white border border-[#E5ECE0] p-12 text-center text-sm text-[#5A655C]">
                  Customer profiles appear here automatically as soon as your
                  first order is placed.
                </div>
              ) : (
                <>
                  {/* DESKTOP CUSTOMERS TABLE (>= md) */}
                  <div className="hidden md:block bg-white border border-[#E5ECE0] overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F7FAF2] border-b border-[#E5ECE0] text-[10px] uppercase tracking-wider text-[#5A655C]">
                        <tr>
                          <th className="py-3 px-3 w-10">
                            <input
                              type="checkbox"
                              checked={
                                customers.length > 0 &&
                                customers.every((c) =>
                                  selectedCustomerKeys.includes(c.key)
                                )
                              }
                              onChange={() => {
                                const visibleKeys = customers.map((c) => c.key);
                                const allSel = visibleKeys.every((k) =>
                                  selectedCustomerKeys.includes(k)
                                );
                                setSelectedCustomerKeys(
                                  allSel ? [] : visibleKeys
                                );
                              }}
                              aria-label="Select all customers"
                              className="w-3.5 h-3.5 accent-red-600 cursor-pointer"
                            />
                          </th>
                          <th className="py-3 px-4">Customer</th>
                          <th className="py-3 px-4">Location</th>
                          <th className="py-3 px-4">Tier</th>
                          <th className="py-3 px-4">Orders / Sets</th>
                          <th className="py-3 px-4">Lifetime Value</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFF4EA]">
                        {customers.map((c) => {
                          const isSelected = selectedCustomerKeys.includes(c.key);
                          return (
                            <tr
                              key={c.key}
                              className={`hover:bg-[#F7FAF2]/60 ${
                                isSelected ? "bg-red-50/40" : ""
                              }`}
                            >
                              <td className="py-3.5 px-3">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() =>
                                    setSelectedCustomerKeys((prev) =>
                                      prev.includes(c.key)
                                        ? prev.filter((k) => k !== c.key)
                                        : [...prev, c.key]
                                    )
                                  }
                                  aria-label={`Select ${c.name}`}
                                  className="w-3.5 h-3.5 accent-red-600 cursor-pointer"
                                />
                              </td>
                              <td className="py-3.5 px-4">
                                <button
                                  type="button"
                                  onClick={() => setSelectedCustomer(c)}
                                  className="font-bold text-[#111612] hover:text-[#4A730B] underline decoration-dotted underline-offset-2 cursor-pointer text-left"
                                >
                                  {c.name}
                                </button>
                                <p className="text-[11px] text-[#5A655C]">
                                  {c.phone}
                                </p>
                              </td>
                              <td className="py-3.5 px-4 text-[#5A655C]">
                                {c.city}
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    c.isWholesale
                                      ? "bg-[#B8E639] text-[#111612]"
                                      : "bg-[#F7FAF2] border border-[#E5ECE0]"
                                  }`}
                                >
                                  {c.isWholesale ? "Wholesale" : "Retail"}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                {c.ordersCount} order(s) · {c.setsBought} sets
                              </td>
                              <td className="py-3.5 px-4 font-bold text-[#111612]">
                                {formatGHS(c.totalSpent)}
                              </td>
                              <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setSelectedCustomer(c)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#111612] text-[#B8E639] font-bold cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  Details
                                </button>
                                <a
                                  href={`tel:${c.phone}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E5ECE0] bg-white font-semibold"
                                >
                                  <Phone className="w-3 h-3 text-[#4A730B]" />
                                  Call
                                </a>
                                <a
                                  href={buildWhatsAppLink(
                                    c.phone.startsWith("0")
                                      ? `233${c.phone.slice(1)}`
                                      : c.phone,
                                    `Hello ${c.name}, new drops are live at ${
                                      settings?.storeName || "Derby's Collection"
                                    }!`
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#25D366] text-white font-semibold"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  WhatsApp
                                </a>
                                <button
                                  type="button"
                                  onClick={() => requestDeleteCustomer(c)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-red-200 bg-red-50/70 hover:bg-red-600 text-red-700 hover:text-white font-bold cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Delete
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* MOBILE CUSTOMERS CARDS (< md) */}
                  <div className="md:hidden space-y-3">
                    {customers.map((c) => {
                      const isSelected = selectedCustomerKeys.includes(c.key);
                      return (
                        <div
                          key={c.key}
                          className={`bg-white border p-4 space-y-3 ${
                            isSelected
                              ? "border-red-400 bg-red-50/20"
                              : "border-[#E5ECE0]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() =>
                                  setSelectedCustomerKeys((prev) =>
                                    prev.includes(c.key)
                                      ? prev.filter((k) => k !== c.key)
                                      : [...prev, c.key]
                                  )
                                }
                                aria-label={`Select ${c.name}`}
                                className="mt-1 w-4 h-4 accent-red-600 cursor-pointer shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedCustomer(c)}
                                    className="font-bold text-sm text-[#111612] underline decoration-dotted underline-offset-2 truncate cursor-pointer text-left"
                                  >
                                    {c.name}
                                  </button>
                                  <span
                                    className={`px-2 py-0.5 text-[9.5px] font-bold uppercase ${
                                      c.isWholesale
                                        ? "bg-[#B8E639] text-[#111612]"
                                        : "bg-[#F7FAF2] border border-[#E5ECE0]"
                                    }`}
                                  >
                                    {c.isWholesale ? "Wholesale" : "Retail"}
                                  </span>
                                </div>
                                <p className="text-xs text-[#5A655C] mt-0.5">
                                  {c.phone} · {c.city}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-bold text-sm text-[#111612]">
                                {formatGHS(c.totalSpent)}
                              </p>
                              <p className="text-[10.5px] text-[#5A655C]">
                                {c.ordersCount} order(s)
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-[#EFF4EA]">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomer(c)}
                              className="px-2.5 py-1.5 bg-[#111612] text-[#B8E639] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              Details
                            </button>
                            <a
                              href={`tel:${c.phone}`}
                              className="px-2.5 py-1.5 border border-[#E5ECE0] bg-white text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Phone className="w-3 h-3 text-[#4A730B]" />
                              Call
                            </a>
                            <a
                              href={buildWhatsAppLink(
                                c.phone.startsWith("0")
                                  ? `233${c.phone.slice(1)}`
                                  : c.phone,
                                `Hello ${c.name}, new drops are live at ${
                                  settings?.storeName || "Derby's Collection"
                                }!`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 bg-[#25D366] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <MessageCircle className="w-3 h-3" />
                              Chat
                            </a>
                            <button
                              type="button"
                              onClick={() => requestDeleteCustomer(c)}
                              className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= TAB 4: CATALOG & STOCK ================= */}
          {tab === "catalog" && (
            <div className="space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                {/* Bulk Price Update Bar */}
                <div className="bg-white border border-[#E5ECE0] p-3.5 flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[#5A655C] font-semibold mb-1">
                      All Retail (GH₵)
                    </label>
                    <input
                      type="number"
                      value={bulkRetail}
                      onChange={(e) => setBulkRetail(Number(e.target.value))}
                      className="w-24 px-2.5 py-1.5 border border-[#E5ECE0] bg-[#F7FAF2] text-xs font-bold"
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
                      className="w-24 px-2.5 py-1.5 border border-[#E5ECE0] bg-[#F7FAF2] text-xs font-bold"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busyBulkPrices}
                    onClick={handleBulkPriceApply}
                    className="px-4 py-2 bg-[#B8E639] hover:bg-[#A8DC2C] text-[#111612] text-[11px] uppercase tracking-wider font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {busyBulkPrices && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    {busyBulkPrices
                      ? "Updating All..."
                      : `Update All ${products.length} Prices`}
                  </button>
                </div>

                <div className="flex items-center gap-2">
            {!isStandaloneApp && (
              <button
                type="button"
                onClick={handleInstallAppClick}
                className="px-2.5 sm:px-3 py-1.5 bg-[#F7FAF2] hover:bg-[#ECF7D2] border border-[#E5ECE0] text-[#111612] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                title="Install Derby's Admin as a phone or desktop app"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#4A730B]" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => lockDashboard()}
              className="lg:hidden p-2 bg-[#F7FAF2] border border-[#E5ECE0] text-[#111612] hover:text-red-600 cursor-pointer"
              title="Lock Dashboard"
              aria-label="Lock Dashboard"
            >
              <Lock className="w-4 h-4" />
            </button>
                  <div className="relative flex-1 sm:w-56">
                    <Search className="w-4 h-4 text-[#5A655C] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder="Search outfits..."
                      className="w-full pl-9 pr-3 py-2 bg-white border border-[#E5ECE0] text-xs focus:outline-none focus:border-[#4A730B]"
                    />
                  </div>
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

              {/* 2-Column Desktop Grid / 1-Column Mobile */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {filteredProducts.map((product) => {
                  const isBusy = busyMap[`prod-${product.id}`];
                  return (
                    <div
                      key={product.id}
                      className={`bg-white border p-4 space-y-3 transition-opacity ${
                        product.isActive
                          ? "border-[#E5ECE0]"
                          : "border-red-200 opacity-70"
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="relative w-18 h-22 overflow-hidden bg-[#F7FAF2] border border-[#E5ECE0] shrink-0">
                          <Image
                            src={product.rackImage}
                            alt={product.shortName}
                            fill
                            sizes="72px"
                            className="object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#111612] truncate flex items-center gap-1.5">
                                {product.shortName}
                                {isBusy && (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4A730B] shrink-0" />
                                )}
                              </p>
                              <p className="text-[11px] text-[#5A655C]">
                                {product.collectionLabel} · {product.colorName}
                              </p>
                              <p className="text-xs font-semibold text-[#111612] mt-0.5">
                                Retail {formatGHS(product.retailPrice)} ·{" "}
                                <span className="text-[#4A730B]">
                                  Whls {formatGHS(product.wholesalePrice)}
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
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
                                disabled={isBusy}
                                onClick={() =>
                                  handleToggleProductField(product, "isActive")
                                }
                                className="p-1.5 border border-[#E5ECE0] text-[#5A655C] hover:text-[#111612] cursor-pointer"
                                title={
                                  product.isActive
                                    ? "Hide from Shop"
                                    : "Show in Shop"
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
                                disabled={isBusy}
                                onClick={() => {
                                  setConfirmDialog({
                                    eyebrow: "Remove Outfit",
                                    title: `Delete ${product.shortName}?`,
                                    highlight: `${product.name} · Retail ${formatGHS(product.retailPrice)}`,
                                    description:
                                      "This permanently removes this outfit from your live showroom and storefront.",
                                    confirmLabel: "Delete Outfit",
                                    onConfirm: async () => {
                                      setBusy(`prod-${product.id}`, true);
                                      const ok = await adminPost({
                                        action: "delete_product",
                                        productId: product.id,
                                      });
                                      setBusy(`prod-${product.id}`, false);
                                      if (ok) {
                                        setProducts((prev) =>
                                          prev.filter((p) => p.id !== product.id)
                                        );
                                        showToast("Outfit deleted.");
                                      }
                                    },
                                  });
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
                              disabled={isBusy}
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
                                ? "Showroom: ON"
                                : "Showroom: OFF"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRestockAllSizes(product, 5)}
                              className="px-2.5 py-1 bg-[#F7FAF2] border border-[#E5ECE0] hover:border-[#4A730B] font-semibold cursor-pointer"
                            >
                              +5 All Sizes
                            </button>
                          </div>
                        </div>
                      </div>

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
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleAdjustStock(product, sz, -1)
                                  }
                                  className="w-6 h-6 bg-white border border-[#E5ECE0] font-bold text-xs cursor-pointer disabled:opacity-50"
                                >
                                  -
                                </button>
                                <span className="text-xs font-bold w-5">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleAdjustStock(product, sz, 1)
                                  }
                                  className="w-6 h-6 bg-[#111612] text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= TAB 5: WHOLESALE DESK ================= */}
          {tab === "wholesale" && (
            <div className="space-y-4">
              {inquiries.length === 0 ? (
                <div className="bg-white border border-[#E5ECE0] p-12 text-center text-sm text-[#5A655C]">
                  No wholesale inquiries yet. Bulk requests submitted on{" "}
                  <code>/wholesale</code> ({settings?.wholesaleMinSets || 3}+
                  sets) appear here immediately.
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {inquiries.map((inq) => {
                    const isBusy = busyMap[`wh-${inq.id}`];
                    return (
                      <div
                        key={inq.id}
                        className="bg-white border border-[#E5ECE0] p-5 space-y-3"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <p className="font-bold text-sm flex items-center gap-1.5">
                              {inq.businessName} ({inq.contactName})
                              {isBusy && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4A730B]" />
                              )}
                            </p>
                            <p className="text-xs text-[#5A655C]">
                              {inq.phone} · {inq.city}
                            </p>
                          </div>
                          <span className="font-bold text-base text-[#4A730B]">
                            {inq.totalSets} sets ·{" "}
                            {formatGHS(inq.estimatedTotal)}
                          </span>
                        </div>
                        <p className="text-xs bg-[#F7FAF2] border border-[#E5ECE0] p-3">
                          {inq.itemsSummary}
                        </p>
                        {inq.notes && (
                          <p className="text-xs text-[#5A655C]">
                            Note: {inq.notes}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          {(["new", "contacted", "converted"] as const).map(
                            (st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  setBusy(`wh-${inq.id}`, true);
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
                                  setBusy(`wh-${inq.id}`, false);
                                  showToast(`Inquiry marked ${st}.`);
                                }}
                                className={`px-3 py-1 text-[11px] uppercase font-semibold cursor-pointer ${
                                  inq.status === st
                                    ? "bg-[#111612] text-[#B8E639]"
                                    : "bg-[#F7FAF2] text-[#5A655C] border border-[#E5ECE0]"
                                }`}
                              >
                                {st}
                              </button>
                            )
                          )}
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
                            disabled={isBusy}
                            onClick={async () => {
                              setBusy(`wh-${inq.id}`, true);
                              const ok = await adminPost({
                                action: "delete_wholesale_inquiry",
                                inquiryId: inq.id,
                              });
                              setBusy(`wh-${inq.id}`, false);
                              if (ok) {
                                setInquiries((prev) =>
                                  prev.filter((q) => q.id !== inq.id)
                                );
                                showToast("Inquiry deleted.");
                              }
                            }}
                            className="ml-auto text-xs text-red-600 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 6: STORE SETTINGS ================= */}
          {tab === "settings" && settings && (
            <form onSubmit={handleSaveSettings} className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Brand, Contact, Pricing, Delivery */}
                <div className="lg:col-span-7 bg-white border border-[#E5ECE0] p-6 space-y-6">
                  <div className="space-y-3">
                    <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A730B]">
                      Brand &amp; Contact Information
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Store Name
                        </label>
                        <input
                          value={settings.storeName}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              storeName: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          WhatsApp Number (233...)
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
                            setSettings({
                              ...settings,
                              tiktokHandle: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Top Announcement Banner Text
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

                  <div className="space-y-3 pt-5 border-t border-[#E5ECE0]">
                    <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A730B]">
                      Pricing, Wholesale (3+) &amp; Security
                    </h2>
                    <div className="grid grid-cols-2 gap-4 text-sm">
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
                          Admin PIN
                        </label>
                        <input
                          value={settings.adminPin}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              adminPin: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                        />
                      </div>
                    </div>
                    <div className="p-3 bg-[#F7FAF2] border border-[#E5ECE0] text-xs text-[#5A655C] leading-relaxed">
                      <strong className="text-[#111612]">
                        Nationwide Delivery Policy:
                      </strong>{" "}
                      No delivery fees are displayed or added at checkout.
                      Customers are informed that delivery is available
                      everywhere in Ghana and the delivery fee is communicated
                      directly upon order placement.
                    </div>
                  </div>
                </div>

                {/* Right Column: Security & App + Showroom Defaults + Promo Codes + Save */}
                <div className="lg:col-span-5 space-y-6">
                  {/* BIOMETRIC SECURITY & INSTALLABLE ADMIN APP CARD */}
                  <div className="bg-white border border-[#E5ECE0] border-t-4 border-t-[#111612] p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A730B] inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        Admin Security &amp; Phone App
                      </h2>
                      <span className="px-2 py-0.5 bg-[#ECF7D2] text-[#4A730B] text-[9.5px] font-bold uppercase">
                        15m Auto-Lock
                      </span>
                    </div>

                    {settings.adminPin === "2026" && (
                      <div className="p-3 bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          You are still using the default PIN (<strong>2026</strong>).
                          Change it on the left to a private 4–8 digit PIN and save.
                        </span>
                      </div>
                    )}

                    {/* Fingerprint / Face ID / Windows Hello */}
                    <div className="p-3.5 bg-[#F7FAF2] border border-[#E5ECE0] space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[#111612] flex items-center gap-1.5">
                            <Fingerprint className="w-4 h-4 text-[#4A730B]" />
                            {biometricLabel}
                          </p>
                          <p className="text-[11px] text-[#5A655C] mt-0.5">
                            Unlock Derby&apos;s Admin in 1 tap using your phone or laptop biometrics (hardware-verified).
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!biometricSupported || biometricBusy}
                        onClick={handleEnableBiometrics}
                        className="w-full py-2.5 px-4 bg-[#111612] hover:bg-[#1E2720] disabled:opacity-50 text-[#B8E639] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {biometricBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Fingerprint className="w-4 h-4" />
                        )}
                        {biometricBusy
                          ? "Waiting for Device..."
                          : localPasskeyReady
                          ? `Re-Register ${biometricLabel}`
                          : `Turn On ${biometricLabel}`}
                      </button>

                      {passkeys.length > 0 && (
                        <div className="pt-2 border-t border-[#E5ECE0] space-y-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A655C]">
                            Trusted Biometric Devices ({passkeys.length})
                          </p>
                          {passkeys.map((pk) => (
                            <div
                              key={pk.credentialId}
                              className="flex items-center justify-between gap-2 bg-white border border-[#E5ECE0] px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#111612] truncate">
                                  {pk.deviceLabel}
                                </p>
                                <p className="text-[10px] text-[#5A655C]">
                                  {pk.lastUsedAt
                                    ? `Last used ${new Date(pk.lastUsedAt).toLocaleDateString()}`
                                    : `Added ${new Date(pk.createdAt).toLocaleDateString()}`}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRevokePasskey(pk)}
                                className="px-2 py-1 text-[10px] font-bold uppercase text-red-600 hover:bg-red-50 border border-red-200 cursor-pointer shrink-0"
                              >
                                Revoke
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Install Standalone Phone / Desktop PWA App */}
                    <div className="p-3.5 bg-[#F7FAF2] border border-[#E5ECE0] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#111612] flex items-center gap-1.5">
                          <Smartphone className="w-4 h-4 text-[#4A730B]" />
                          Install Owner App (PWA)
                        </p>
                        <p className="text-[11px] text-[#5A655C] mt-0.5">
                          {isStandaloneApp
                            ? "Running as your installed standalone app."
                            : isIosDevice
                            ? "Tap Share → Add to Home Screen in Safari."
                            : "Install Derby's Admin directly on your phone or PC."}
                        </p>
                      </div>
                      {isStandaloneApp ? (
                        <span className="px-3 py-1.5 bg-[#B8E639] text-[#111612] text-[10px] font-bold uppercase shrink-0">
                          Installed ✓
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleInstallAppClick}
                          className="px-3.5 py-2 bg-[#B8E639] hover:bg-[#A8DC2C] text-[#111612] text-[11px] font-bold uppercase tracking-wider cursor-pointer shrink-0"
                        >
                          Install App
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="bg-white border border-[#E5ECE0] p-6 space-y-4">
                    <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A730B]">
                      Hero Showroom Controls
                    </h2>
                    <div className="space-y-3 text-xs">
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
                          <option value="evening">
                            Dark Evening Showroom (Default)
                          </option>
                          <option value="daylight">
                            Daylight Gallery Showroom
                          </option>
                        </select>
                      </div>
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

                  <div className="bg-white border border-[#E5ECE0] p-6 space-y-3">
                    <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A730B]">
                      Promo Codes Manager
                    </h2>
                    <div className="grid grid-cols-2 gap-2 text-xs">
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
                      </select>
                      <input
                        type="number"
                        value={newPromoValue}
                        onChange={(e) =>
                          setNewPromoValue(Number(e.target.value))
                        }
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
                      <input
                        value={newPromoLabel}
                        onChange={(e) => setNewPromoLabel(e.target.value)}
                        placeholder="Promo label (optional)"
                        className="col-span-2 px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                      />
                      <button
                        type="button"
                        onClick={handleAddPromoCode}
                        className="col-span-2 py-2 bg-[#F7FAF2] hover:bg-[#B8E639] border border-[#E5ECE0] text-[#111612] font-bold uppercase cursor-pointer"
                      >
                        + Add Promo Code
                      </button>
                    </div>

                    <div className="space-y-2 pt-1">
                      {(settings.promoCodes || []).map((promo, idx) => (
                        <div
                          key={promo.code}
                          className="flex items-center justify-between gap-2 p-3 bg-[#F7FAF2] border border-[#E5ECE0] text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#111612]">
                              {promo.code}
                            </p>
                            <p className="text-[11px] text-[#5A655C]">
                              {promo.label} · Min{" "}
                              {formatGHS(promo.minSubtotal || 0)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...(settings.promoCodes || [])];
                                next[idx] = { ...promo, active: !promo.active };
                                setSettings({ ...settings, promoCodes: next });
                              }}
                              className={`px-2.5 py-1 text-[10px] font-bold uppercase cursor-pointer ${
                                promo.active
                                  ? "bg-[#B8E639] text-[#111612]"
                                  : "bg-white text-[#5A655C] border border-[#E5ECE0]"
                              }`}
                            >
                              {promo.active ? "Active" : "Paused"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSettings({
                                  ...settings,
                                  promoCodes: (settings.promoCodes || []).filter(
                                    (p) => p.code !== promo.code
                                  ),
                                })
                              }
                              className="p-1 text-red-600 cursor-pointer"
                              aria-label="Delete promo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="w-full py-4 bg-[#111612] hover:bg-[#1E2720] text-[#B8E639] text-xs tracking-[0.18em] uppercase font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {savingSettings && (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    )}
                    {savingSettings
                      ? "Saving Settings..."
                      : "Save All Settings Live"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </main>
      </div>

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
                  <option value="resort">Resort &amp; Prints</option>
                  <option value="minimal">Tailored Minimal</option>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-center justify-center gap-2 p-3 border border-dashed border-[#4A730B] bg-[#F7FAF2] font-semibold cursor-pointer">
                {compressingField === "rack" ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#4A730B]" />
                ) : (
                  <Camera className="w-4 h-4 text-[#4A730B]" />
                )}
                {compressingField === "rack"
                  ? "Compressing Rack Photo..."
                  : "Upload / Replace Rack Photo"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setCompressingField("rack");
                      compressPhotoFile(
                        f,
                        (url) => {
                          setEditingProduct((prev) =>
                            prev ? { ...prev, rackImage: url } : null
                          );
                          setCompressingField(null);
                          showToast("Rack photo ready.");
                        },
                        () => setCompressingField(null)
                      );
                    }
                  }}
                  className="hidden"
                />
              </label>

              <label className="flex items-center justify-center gap-2 p-3 border border-dashed border-[#4A730B] bg-[#F7FAF2] font-semibold cursor-pointer">
                {compressingField === "model" ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#4A730B]" />
                ) : (
                  <Camera className="w-4 h-4 text-[#4A730B]" />
                )}
                {compressingField === "model"
                  ? "Compressing Model Photo..."
                  : "Upload / Replace Model Photo"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setCompressingField("model");
                      compressPhotoFile(
                        f,
                        (url) => {
                          setEditingProduct((prev) =>
                            prev ? { ...prev, modelImage: url } : null
                          );
                          setCompressingField(null);
                          showToast("Model photo ready.");
                        },
                        () => setCompressingField(null)
                      );
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={savingProduct || compressingField !== null}
                className="px-6 py-3 bg-[#111612] text-[#B8E639] text-xs uppercase tracking-wider font-bold cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
              >
                {savingProduct && <Loader2 className="w-4 h-4 animate-spin" />}
                {savingProduct
                  ? "Saving..."
                  : isCreatingProduct
                  ? "Publish Live"
                  : "Save Changes"}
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

      {/* MANUAL / WALK-IN / WHATSAPP ORDER MODAL */}
      {showNewOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateManualOrder}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-[#E5ECE0] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E5ECE0]">
              <h2 className="font-display text-2xl font-medium">
                Record Walk-In / DM Order
              </h2>
              <button
                type="button"
                onClick={() => setShowNewOrder(false)}
                className="p-1.5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">
                  Customer Name *
                </label>
                <input
                  required
                  value={moName}
                  onChange={(e) => setMoName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Phone Number *
                </label>
                <input
                  required
                  value={moPhone}
                  onChange={(e) => setMoPhone(e.target.value)}
                  placeholder="055 XXX XXXX"
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Outfit *</label>
                <select
                  value={moProductId}
                  onChange={(e) => setMoProductId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortName} ({formatGHS(p.retailPrice)} / Whls{" "}
                      {formatGHS(p.wholesalePrice)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Size</label>
                <select
                  value={moSize}
                  onChange={(e) => setMoSize(e.target.value as SizeCode)}
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                >
                  {ALL_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Quantity (3+ = Wholesale)
                </label>
                <input
                  type="number"
                  min={1}
                  value={moQty}
                  onChange={(e) => setMoQty(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Fulfillment</label>
                <select
                  value={moDeliveryType}
                  onChange={(e) =>
                    setMoDeliveryType(e.target.value as "delivery" | "pickup")
                  }
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                >
                  <option value="delivery">Delivery (Fee arranged)</option>
                  <option value="pickup">
                    Showroom Pickup (Kumasi, Abuakwa)
                  </option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Region</label>
                <select
                  value={moRegion}
                  onChange={(e) => setMoRegion(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                >
                  {GHANA_REGIONS.map((r) => (
                    <option key={r.name} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">City / Area</label>
                <input
                  value={moCity}
                  onChange={(e) => setMoCity(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Landmark</label>
                <input
                  value={moLandmark}
                  onChange={(e) => setMoLandmark(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-[#E5ECE0] bg-[#F7FAF2]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={moPaid}
                onChange={(e) => setMoPaid(e.target.checked)}
                className="accent-[#4A730B]"
              />
              Mark order as Paid immediately (Cash / Manual MoMo received)
            </label>

            <input
              value={moNotes}
              onChange={(e) => setMoNotes(e.target.value)}
              placeholder="Order note"
              className="w-full px-3 py-2 text-xs border border-[#E5ECE0] bg-[#F7FAF2]"
            />

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={creatingOrder}
                className="px-6 py-3 bg-[#111612] text-[#B8E639] text-xs uppercase tracking-wider font-bold cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
              >
                {creatingOrder && <Loader2 className="w-4 h-4 animate-spin" />}
                {creatingOrder ? "Creating Order..." : "Create Order"}
              </button>
              <button
                type="button"
                onClick={() => setShowNewOrder(false)}
                className="px-5 py-3 bg-[#F7FAF2] border border-[#E5ECE0] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ORDER DETAILS MODAL */}
      <AnimatePresence>
        {selectedOrder && (() => {
          const order = selectedOrder;
          const waPhone = order.customerPhone.startsWith("0")
            ? `233${order.customerPhone.slice(1)}`
            : order.customerPhone.replace(/[^\d]/g, "");
          const displayEmail =
            order.customerEmail &&
            !order.customerEmail.toLowerCase().endsWith("@derbyscollection.gh")
              ? order.customerEmail
              : "";

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedOrder(null)}
              className="fixed inset-0 z-[110] bg-[#0B0F0C]/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
            >
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl bg-white border border-[#E5ECE0] border-t-4 border-t-[#111612] shadow-2xl max-h-[92vh] overflow-y-auto"
              >
                <div className="p-4 sm:p-5 border-b border-[#E5ECE0] flex items-start justify-between gap-3 sticky top-0 bg-white z-10">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#111612]">
                        {order.id}
                      </h3>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                          order.pricingTier === "wholesale"
                            ? "bg-[#B8E639] text-[#111612]"
                            : "bg-[#F7FAF2] text-[#111612] border border-[#E5ECE0]"
                        }`}
                      >
                        {order.pricingTier}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                          order.paymentStatus === "paid" ||
                          order.paymentStatus === "demo_paid"
                            ? "bg-[#4A730B] text-white"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {order.paymentStatus.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-xs text-[#5A655C] mt-1">
                      Placed {new Date(order.createdAt).toLocaleString("en-GH")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="p-2 text-[#5A655C] hover:text-[#111612] hover:bg-[#F7FAF2] cursor-pointer"
                    aria-label="Close order details"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  {/* Status Switcher */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A655C]">
                      Order Status
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_LIST.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            handleOrderPatch(order.id, { status: st })
                          }
                          className={`px-3 py-1.5 text-[10.5px] uppercase tracking-wider font-bold cursor-pointer ${
                            order.status === st
                              ? "bg-[#111612] text-[#B8E639]"
                              : "bg-[#F7FAF2] text-[#5A655C] border border-[#E5ECE0]"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Customer & Delivery Location */}
                  <div className="bg-[#F7FAF2] border border-[#E5ECE0] border-l-4 border-l-[#4A730B] p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#4A730B]">
                          Customer &amp; Delivery Location
                        </p>
                        <p className="text-base font-bold text-[#111612] mt-0.5">
                          {order.customerName}
                        </p>
                        <p className="text-xs text-[#5A655C] mt-0.5">
                          {order.customerPhone}
                          {displayEmail
                            ? ` · ${displayEmail}`
                            : " · No email provided"}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={`tel:${order.customerPhone}`}
                          className="px-3 py-1.5 bg-[#111612] text-[#B8E639] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          Call Customer
                        </a>
                        <a
                          href={buildWhatsAppLink(
                            waPhone,
                            buildCustomerStatusWhatsApp(
                              order,
                              settings?.storeName || "Derby's Collection"
                            )
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 bg-[#25D366] text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[#E5ECE0] space-y-1 text-xs">
                      <p className="flex items-start gap-1.5 text-[#111612]">
                        <MapPin className="w-4 h-4 text-[#4A730B] shrink-0 mt-0.5" />
                        <span>
                          <strong>Deliver To:</strong>{" "}
                          {order.deliveryType === "pickup"
                            ? `Showroom Pickup — ${settings?.pickupAddress || "Kumasi, Abuakwa"}`
                            : `${order.city}, ${order.region} — ${order.landmark}${
                                order.digitalAddress
                                  ? ` (GPS: ${order.digitalAddress})`
                                  : ""
                              }`}
                        </span>
                      </p>
                      {order.notes && (
                        <p className="text-[#5A655C] pl-5">
                          <strong>Notes:</strong> {order.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Ordered Items With Product Photos */}
                  <div className="space-y-2">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#5A655C]">
                      Ordered Sets ({order.totalSets})
                    </p>
                    <div className="border border-[#E5ECE0] divide-y divide-[#EFF4EA]">
                      {order.items.map((item) => {
                        const thumb = resolveOrderItemImage(item);
                        return (
                          <div
                            key={`${item.productId}-${item.size}`}
                            className="p-3 flex items-center justify-between gap-3 bg-white"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={item.name}
                                  className="w-14 h-14 object-cover bg-[#F7FAF2] border border-[#E5ECE0] shrink-0"
                                />
                              ) : (
                                <div className="w-14 h-14 bg-[#F7FAF2] border border-[#E5ECE0] flex items-center justify-center shrink-0 text-[#9AA69C]">
                                  <Package className="w-5 h-5" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-bold text-[#111612]">
                                  {item.quantity}× {item.name}
                                </p>
                                <p className="text-[11px] text-[#5A655C] mt-0.5">
                                  Size <strong>{item.size}</strong> ·{" "}
                                  {item.colorName}
                                </p>
                                <p className="text-[10.5px] text-[#5A655C]">
                                  {formatGHS(item.unitPrice)} each
                                </p>
                              </div>
                            </div>
                            <p className="text-sm font-bold text-[#111612] shrink-0">
                              {formatGHS(item.lineTotal)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Totals & Ref */}
                  <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#5A655C]">Payment Method</span>
                      <span className="font-bold uppercase text-[#111612]">
                        {order.paymentMethod.replace("_", " ")}
                      </span>
                    </div>
                    {order.paystackReference && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#5A655C]">Paystack Ref</span>
                        <span className="font-mono text-[11px] font-bold text-[#111612]">
                          {order.paystackReference}
                        </span>
                      </div>
                    )}
                    {order.promoDiscount ? (
                      <div className="flex items-center justify-between text-[#4A730B] font-semibold">
                        <span>Promo ({order.promoCode})</span>
                        <span>-{formatGHS(order.promoDiscount)}</span>
                      </div>
                    ) : null}
                    <div className="flex items-center justify-between pt-2 border-t border-[#E5ECE0] text-sm font-bold text-[#111612]">
                      <span>Order Total</span>
                      <span>{formatGHS(order.total)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          buildOrderWhatsAppMessage(
                            order,
                            settings?.storeName || "Derby's Collection"
                          )
                        );
                        showToast(`Copied receipt for ${order.id}`);
                      }}
                      className="px-4 py-2 bg-[#111612] text-[#B8E639] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Receipt / Dispatch Slip
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteOrder(order)}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Order
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* CUSTOMER DETAILS MODAL */}
      <AnimatePresence>
        {selectedCustomer && (() => {
          const c = selectedCustomer;
          const waPhone = c.phone.startsWith("0")
            ? `233${c.phone.slice(1)}`
            : c.phone.replace(/[^\d]/g, "");
          const displayEmail =
            c.email && !c.email.toLowerCase().endsWith("@derbyscollection.gh")
              ? c.email
              : "";

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedCustomer(null)}
              className="fixed inset-0 z-[110] bg-[#0B0F0C]/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
            >
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 18, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl bg-white border border-[#E5ECE0] border-t-4 border-t-[#B8E639] shadow-2xl max-h-[92vh] overflow-y-auto"
              >
                <div className="p-4 sm:p-5 border-b border-[#E5ECE0] flex items-start justify-between gap-3 sticky top-0 bg-white z-10">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#111612]">
                        {c.name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                          c.isWholesale
                            ? "bg-[#B8E639] text-[#111612]"
                            : "bg-[#F7FAF2] border border-[#E5ECE0]"
                        }`}
                      >
                        {c.isWholesale ? "Wholesale" : "Retail"}
                      </span>
                    </div>
                    <p className="text-xs text-[#5A655C] mt-0.5">
                      {c.phone}
                      {displayEmail
                        ? ` · ${displayEmail}`
                        : " · No email provided"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCustomer(null)}
                    className="p-2 text-[#5A655C] hover:text-[#111612] hover:bg-[#F7FAF2] cursor-pointer"
                    aria-label="Close customer details"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`tel:${c.phone}`}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-[#111612] text-[#B8E639] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5"
                    >
                      <Phone className="w-4 h-4" />
                      Call Customer
                    </a>
                    <a
                      href={buildWhatsAppLink(
                        waPhone,
                        `Hello ${c.name}, warm greetings from ${settings?.storeName || "Derby's Collection"}!`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-[#25D366] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" />
                      WhatsApp Chat
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(null);
                        requestDeleteCustomer(c);
                      }}
                      className="px-3.5 py-2.5 border border-red-200 bg-red-50 hover:bg-red-600 text-red-700 hover:text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#5A655C]">
                        Orders
                      </p>
                      <p className="text-lg font-bold text-[#111612] mt-0.5">
                        {c.ordersCount}
                      </p>
                    </div>
                    <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#5A655C]">
                        Sets Bought
                      </p>
                      <p className="text-lg font-bold text-[#111612] mt-0.5">
                        {c.setsBought}
                      </p>
                    </div>
                    <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#5A655C]">
                        Total Spent
                      </p>
                      <p className="text-lg font-bold text-[#111612] mt-0.5">
                        {formatGHS(c.totalSpent)}
                      </p>
                    </div>
                  </div>

                  <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3.5 text-xs flex items-start gap-1.5 text-[#111612]">
                    <MapPin className="w-4 h-4 text-[#4A730B] shrink-0 mt-0.5" />
                    <span>
                      <strong>Location:</strong> {c.city}
                      {c.landmark ? ` — ${c.landmark}` : ""}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#5A655C]">
                      Order History ({c.orderHistory.length})
                    </p>
                    <div className="space-y-2.5">
                      {c.orderHistory.map((ord) => (
                        <div
                          key={ord.id}
                          className="border border-[#E5ECE0] bg-white p-3 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-[#111612]">
                                {ord.id}
                              </span>
                              <span className="px-2 py-0.5 bg-[#F7FAF2] border border-[#E5ECE0] text-[10px] font-bold uppercase">
                                {ord.status}
                              </span>
                              <span className="text-[11px] text-[#5A655C]">
                                {new Date(ord.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
            {!isStandaloneApp && (
              <button
                type="button"
                onClick={handleInstallAppClick}
                className="px-2.5 sm:px-3 py-1.5 bg-[#F7FAF2] hover:bg-[#ECF7D2] border border-[#E5ECE0] text-[#111612] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                title="Install Derby's Admin as a phone or desktop app"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#4A730B]" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => lockDashboard()}
              className="lg:hidden p-2 bg-[#F7FAF2] border border-[#E5ECE0] text-[#111612] hover:text-red-600 cursor-pointer"
              title="Lock Dashboard"
              aria-label="Lock Dashboard"
            >
              <Lock className="w-4 h-4" />
            </button>
                              <span className="text-xs font-bold text-[#111612]">
                                {formatGHS(ord.total)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCustomer(null);
                                  setSelectedOrder(ord);
                                }}
                                className="px-2.5 py-1 bg-[#111612] text-[#B8E639] text-[10px] font-bold uppercase cursor-pointer"
                              >
                                View Order
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {ord.items.map((it) => {
                              const thumb = resolveOrderItemImage(it);
                              return (
                                <div
                                  key={`${it.productId}-${it.size}`}
                                  className="inline-flex items-center gap-2 bg-[#F7FAF2] border border-[#E5ECE0] pr-2.5 text-[11px]"
                                >
                                  {thumb ? (
                                    <img
                                      src={thumb}
                                      alt={it.name}
                                      className="w-8 h-8 object-cover bg-white shrink-0"
                                    />
                                  ) : (
                                    <div className="w-8 h-8 bg-white flex items-center justify-center text-[#9AA69C]">
                                      <Package className="w-3.5 h-3.5" />
                                    </div>
                                  )}
                                  <span className="font-semibold text-[#111612]">
                                    {it.quantity}× {it.name} ({it.size})
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* INSTALL ADMIN APP GUIDE MODAL */}
      <AnimatePresence>
        {installGuideOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInstallGuideOpen(false)}
            className="fixed inset-0 z-[120] bg-[#0B0F0C]/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white text-[#111612] border border-[#E5ECE0] border-t-4 border-t-[#B8E639] p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#4A730B]" />
                  <h3 className="font-display text-xl font-semibold">
                    Install Derby&apos;s Admin App
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInstallGuideOpen(false)}
                  className="p-1 text-[#5A655C] hover:text-[#111612] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs text-[#5A655C]">
                <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3.5 space-y-2">
                  <p className="font-bold uppercase tracking-wider text-[10px] text-[#4A730B]">
                    On iPhone / iPad (Safari)
                  </p>
                  <p className="flex items-center flex-wrap gap-1">
                    1. Tap the <strong>Share</strong> icon{" "}
                    <span className="inline-flex items-center px-1.5 py-0.5 bg-white border border-[#E5ECE0] text-[#111612]">
                      <Share className="w-3 h-3" />
                    </span>{" "}
                    at the bottom of Safari.
                  </p>
                  <p className="flex items-center flex-wrap gap-1">
                    2. Scroll down and tap{" "}
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-white border border-[#E5ECE0] font-bold text-[#111612]">
                      <PlusSquare className="w-3 h-3" /> Add to Home Screen
                    </span>{" "}
                    → <strong>Add</strong>.
                  </p>
                </div>
                <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-3.5 space-y-1.5">
                  <p className="font-bold uppercase tracking-wider text-[10px] text-[#4A730B]">
                    On Android / Desktop (Chrome / Edge)
                  </p>
                  <p>
                    Tap the browser menu (<strong>⋮</strong>) → tap{" "}
                    <strong>Install app</strong> or{" "}
                    <strong>Add to Home screen</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInstallGuideOpen(false)}
                className="w-full py-2.5 bg-[#111612] text-[#B8E639] text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Got It
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CUSTOM ANIMATED DELETE CONFIRMATION MODAL */}
      <DeleteConfirmModal
        open={Boolean(confirmDialog)}
        busy={confirmBusy}
        eyebrow={confirmDialog?.eyebrow}
        title={confirmDialog?.title}
        highlight={confirmDialog?.highlight}
        description={confirmDialog?.description}
        confirmLabel={confirmDialog?.confirmLabel}
        onConfirm={runConfirmAction}
        onClose={() => !confirmBusy && setConfirmDialog(null)}
      />

      {/* MOBILE BOTTOM NAVIGATION BAR (< lg) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5ECE0] px-1.5 py-2">
        <div className="grid grid-cols-6 gap-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 text-[9px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#111612] text-[#B8E639]"
                    : "text-[#5A655C] hover:text-[#111612]"
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                {item.shortLabel}
                {item.badge !== undefined && (
                  <span className="absolute top-0.5 right-1 w-3.5 h-3.5 rounded-full bg-[#B8E639] text-[#111612] text-[8px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
