"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DEFAULT_SETTINGS, INITIAL_PRODUCTS } from "@/lib/catalog";
import { calculateBagPricing } from "@/lib/ghana";
import { CartItem, Product, SizeCode, StoreSettings } from "@/types/store";
import {
  trackPixelAddToCart,
  trackPixelViewContent,
} from "@/lib/metaPixel";

interface StoreContextValue {
  products: Product[];
  settings: StoreSettings;
  cart: CartItem[];
  wishlist: string[];
  isBagOpen: boolean;
  isClosetOpen: boolean;
  isSearchOpen: boolean;
  isSizeGuideOpen: boolean;
  quickViewProduct: Product | null;
  pricingMode: "retail" | "wholesale";
  lightingMode: "daylight" | "evening";
  bagPulse: number;
  setBagOpen: (open: boolean) => void;
  setClosetOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setSizeGuideOpen: (open: boolean) => void;
  setQuickViewProduct: (product: Product | null) => void;
  setPricingMode: (mode: "retail" | "wholesale") => void;
  setLightingMode: (mode: "daylight" | "evening") => void;
  toggleWishlist: (productId: string) => void;
  addToBag: (
    product: Product,
    size: SizeCode,
    quantity?: number,
    openDrawer?: boolean
  ) => void;
  updateQty: (productId: string, size: SizeCode, delta: number) => void;
  removeFromBag: (productId: string, size: SizeCode) => void;
  clearBag: () => void;
  refreshStore: () => Promise<void>;
  bagSummary: ReturnType<typeof calculateBagPricing>;
}

const StoreContext = createContext<StoreContextValue | null>(null);
const CART_STORAGE_KEY = "derbys_collection_bag_v1";
const WISHLIST_STORAGE_KEY = "derbys_collection_closet_v1";

export function StoreProvider({
  children,
  initialProducts,
  initialSettings,
}: {
  children: React.ReactNode;
  initialProducts?: Product[];
  initialSettings?: StoreSettings;
}) {
  const [products, setProducts] = useState<Product[]>(
    initialProducts && initialProducts.length > 0
      ? initialProducts
      : INITIAL_PRODUCTS
  );
  const [settings, setSettings] = useState<StoreSettings>(
    initialSettings || DEFAULT_SETTINGS
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [isBagOpen, setBagOpen] = useState(false);
  const [isClosetOpen, setClosetOpen] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [isSizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(
    null
  );

  useEffect(() => {
    if (quickViewProduct) {
      trackPixelViewContent(quickViewProduct);
    }
  }, [quickViewProduct]);
  const [pricingMode, setPricingMode] = useState<"retail" | "wholesale">(
    "retail"
  );
  const [lightingMode, setLightingMode] = useState<"daylight" | "evening">(
    initialSettings?.defaultShowroomLighting || "evening"
  );
  const [bagPulse, setBagPulse] = useState(0);
  const [hydrated, setHydrated] = useState(false);

  const refreshStore = useCallback(async () => {
    try {
      const res = await fetch("/api/store", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.products) && data.products.length > 0) {
        setProducts(data.products);
      }
      if (data.settings) {
        setSettings((prev) => ({
          ...prev,
          ...data.settings,
          promoCodes: data.settings.promoCodes || prev.promoCodes,
        }));
      }
    } catch {
      // keep initial catalog
    }
  }, []);

  useEffect(() => {
    try {
      const savedCart = window.localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
      const savedCloset = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (savedCloset) {
        const parsed = JSON.parse(savedCloset);
        if (Array.isArray(parsed)) setWishlist(parsed);
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
    refreshStore();
  }, [refreshStore]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
      window.localStorage.setItem(
        WISHLIST_STORAGE_KEY,
        JSON.stringify(wishlist)
      );
    } catch {
      // ignore
    }
  }, [cart, wishlist, hydrated]);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [productId, ...prev]
    );
  }, []);

  const addToBag = useCallback(
    (product: Product, size: SizeCode, quantity = 1, openDrawer = true) => {
      trackPixelAddToCart(product, quantity);
      setCart((prev) => {
        const idx = prev.findIndex(
          (item) => item.productId === product.id && item.size === size
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + quantity,
            retailPrice: product.retailPrice,
            wholesalePrice: product.wholesalePrice,
          };
          return next;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            colorName: product.colorName,
            size,
            quantity,
            rackImage: product.rackImage,
            modelImage: product.modelImage,
            retailPrice: product.retailPrice,
            wholesalePrice: product.wholesalePrice,
          },
        ];
      });
      setBagPulse((n) => n + 1);
      if (openDrawer) setBagOpen(true);
    },
    []
  );

  const updateQty = useCallback(
    (productId: string, size: SizeCode, delta: number) => {
      setCart((prev) =>
        prev
          .map((item) =>
            item.productId === productId && item.size === size
              ? { ...item, quantity: item.quantity + delta }
              : item
          )
          .filter((item) => item.quantity > 0)
      );
    },
    []
  );

  const removeFromBag = useCallback((productId: string, size: SizeCode) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.size === size)
      )
    );
  }, []);

  const clearBag = useCallback(() => {
    setCart([]);
  }, []);

  const bagSummary = useMemo(
    () => calculateBagPricing(cart, settings.wholesaleMinSets),
    [cart, settings.wholesaleMinSets]
  );

  return (
    <StoreContext.Provider
      value={{
        products,
        settings,
        cart,
        wishlist,
        isBagOpen,
        isClosetOpen,
        isSearchOpen,
        isSizeGuideOpen,
        quickViewProduct,
        pricingMode,
        lightingMode,
        bagPulse,
        setBagOpen,
        setClosetOpen,
        setSearchOpen,
        setSizeGuideOpen,
        setQuickViewProduct,
        setPricingMode,
        setLightingMode,
        toggleWishlist,
        addToBag,
        updateQty,
        removeFromBag,
        clearBag,
        refreshStore,
        bagSummary,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
