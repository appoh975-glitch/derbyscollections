"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown, Ruler } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { InteractiveShowroom } from "@/components/InteractiveShowroom";
import { ProductCard } from "@/components/ProductCard";
import { COLLECTION_META } from "@/lib/catalog";
import { buildWhatsAppLink, formatGHS } from "@/lib/ghana";
import { CollectionSlug } from "@/types/store";

const FAQ_ITEMS = [
  {
    q: "How does Wholesale pricing (GH₵ 240/set) work?",
    a: "Add any 3 or more 2-piece sets to your bag. You can mix styles, colors, and sizes (L to 3XL) freely. Your bag automatically updates from GH₵ 270 retail to GH₵ 240 wholesale per set.",
  },
  {
    q: "How long does delivery take across Ghana?",
    a: "Greater Accra orders placed before 3 PM dispatch the same day. Kumasi, Takoradi, Cape Coast, and Koforidua arrive next day via express parcel courier. All other regions arrive within 24 to 48 hours.",
  },
  {
    q: "Can I exchange my size between L and 3XL?",
    a: "Yes. Every trouser has a flexible drawstring waist, and unworn sets with tags intact can be exchanged for another size within 48 hours of delivery.",
  },
  {
    q: "Which payment methods are accepted?",
    a: "MTN MoMo, Telecel Cash, AirtelTigo Money, Visa, and Mastercard via Paystack Ghana — or direct order confirmation on WhatsApp.",
  },
];

const LOOKBOOK_COLLECTIONS: {
  slug: CollectionSlug;
  title: string;
  subtitle: string;
  countLabel: string;
  image: string;
}[] = [
  {
    slug: "portrait",
    title: "Brushstroke Portrait",
    subtitle: "White graphic shirts with tailored pressed-crease trousers",
    countLabel: "4 Colorways",
    image: "/images/products/portrait-emerald.jpg",
  },
  {
    slug: "peacock",
    title: "Peacock Crest",
    subtitle: "Botanical print camp-collar sets with side-snap trousers",
    countLabel: "2 Colorways",
    image: "/images/products/peacock-emerald.jpg",
  },
  {
    slug: "geometric",
    title: "Abstract Geometric",
    subtitle: "Painterly color-block panels with matching cuff trim",
    countLabel: "5 Colorways",
    image: "/images/products/geometric-camel.jpg",
  },
  {
    slug: "patchwork",
    title: "Diamond Patchwork",
    subtitle: "Fringed fabric appliqués on side-snap relaxed sets",
    countLabel: "2 Colorways",
    image: "/images/products/patchwork-black.jpg",
  },
];

const DELIVERY_ZONES = [
  {
    zone: "Greater Accra",
    eta: "Same Day (2–5 hrs)",
    method: "Dispatch Rider or Showroom Pickup",
    feeKey: "accra" as const,
  },
  {
    zone: "Kumasi · Takoradi · Cape Coast · Koforidua",
    eta: "Next Day (12–24 hrs)",
    method: "VIP / Express Parcel Dispatch",
    feeKey: "major" as const,
  },
  {
    zone: "Tamale · Sunyani · Ho · Bolga · Other Regions",
    eta: "24 – 48 Hours",
    method: "Tracked Regional Courier",
    feeKey: "regional" as const,
  },
];

export function HomeClient() {
  const {
    products,
    settings,
    pricingMode,
    setPricingMode,
    setSizeGuideOpen,
  } = useStore();
  const [selectedCollection, setSelectedCollection] = useState<
    "all" | CollectionSlug
  >("all");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  const filteredProducts = useMemo(() => {
    if (selectedCollection === "all") return activeProducts;
    return activeProducts.filter((p) => p.collection === selectedCollection);
  }, [activeProducts, selectedCollection]);

  const byCollection = useMemo(() => {
    const map: Record<string, typeof activeProducts> = {};
    for (const p of activeProducts) {
      map[p.collection] = map[p.collection] || [];
      map[p.collection].push(p);
    }
    return map;
  }, [activeProducts]);

  return (
    <div className="bg-white">
      {/* 1. INTERACTIVE SHOWROOM */}
      <InteractiveShowroom />

      {/* 2. MINIMAL EDITORIAL SPECS BAR */}
      <section className="bg-[#F7FAF2] border-y border-[#E5ECE0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 text-center sm:text-left divide-y sm:divide-y-0 lg:divide-x divide-[#E5ECE0]">
          <div className="pt-2 sm:pt-0 lg:px-5 first:lg:pl-0">
            <p className="text-[11px] tracking-[0.16em] uppercase font-semibold text-[#111612]">
              Retail {formatGHS(settings.defaultRetailPrice)}
            </p>
            <p className="text-xs text-[#5A655C] mt-0.5">
              Complete shirt &amp; trouser 2-piece set
            </p>
          </div>
          <div className="pt-2 sm:pt-0 lg:px-5">
            <p className="text-[11px] tracking-[0.16em] uppercase font-semibold text-[#4A730B]">
              Wholesale {formatGHS(settings.defaultWholesalePrice)}
            </p>
            <p className="text-xs text-[#5A655C] mt-0.5">
              Mix any {settings.wholesaleMinSets}+ sets across all styles
            </p>
          </div>
          <div className="pt-2 sm:pt-0 lg:px-5">
            <p className="text-[11px] tracking-[0.16em] uppercase font-semibold text-[#111612]">
              Sizes L – 3XL
            </p>
            <p className="text-xs text-[#5A655C] mt-0.5">
              48-hour size exchange across Ghana
            </p>
          </div>
          <div className="pt-2 sm:pt-0 lg:px-5">
            <p className="text-[11px] tracking-[0.16em] uppercase font-semibold text-[#111612]">
              Paystack MoMo &amp; WhatsApp
            </p>
            <p className="text-xs text-[#5A655C] mt-0.5">
              MTN, Telecel, AT Money, Visa &amp; Mastercard
            </p>
          </div>
        </div>
      </section>

      {/* 3. EDITORIAL 4-COLLECTION LOOKBOOK */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#4A730B] font-semibold">
              Editorial Lookbook
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#111612] mt-1">
              Four Distinct Families
            </h2>
          </div>
          <p className="text-xs text-[#5A655C] max-w-sm">
            Select any family to filter the catalog below. All 13 colorways are
            stocked in sizes L through 3XL.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {LOOKBOOK_COLLECTIONS.map((col) => {
            const active = selectedCollection === col.slug;
            return (
              <button
                key={col.slug}
                type="button"
                onClick={() => {
                  setSelectedCollection(col.slug);
                  document
                    .getElementById("catalog-section")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className={`group relative aspect-[3/4] overflow-hidden border text-left transition-all cursor-pointer ${
                  active
                    ? "border-[#111612] ring-2 ring-[#B8E639]"
                    : "border-[#E5ECE0] hover:border-[#4A730B]"
                }`}
              >
                <Image
                  src={col.image}
                  alt={col.title}
                  fill
                  sizes="(max-width: 768px) 50vw, 25vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111612]/85 via-[#111612]/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
                  <span className="inline-block text-[9px] tracking-[0.22em] uppercase text-[#B8E639] font-semibold mb-1">
                    {col.countLabel}
                  </span>
                  <h3 className="font-display text-xl sm:text-2xl font-medium leading-tight">
                    {col.title}
                  </h3>
                  <p className="hidden sm:block text-[11px] text-white/75 mt-1 leading-snug">
                    {col.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. THE COLLECTION */}
      <section
        id="catalog-section"
        className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#4A730B] font-semibold">
              Collection
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#111612] mt-1">
              Two-Piece Co-ords
            </h1>
            <p className="text-sm text-[#5A655C] mt-2 max-w-lg">
              Hover any garment to preview it worn. Retail is{" "}
              <strong className="text-[#111612]">
                {formatGHS(settings.defaultRetailPrice)}
              </strong>{" "}
              per set, or{" "}
              <strong className="text-[#4A730B]">
                {formatGHS(settings.defaultWholesalePrice)} wholesale
              </strong>{" "}
              from {settings.wholesaleMinSets}+ sets.
            </p>
          </div>

          <div className="inline-flex items-center border border-[#E5ECE0] bg-white self-start">
            <button
              type="button"
              onClick={() => setPricingMode("retail")}
              className={`px-4 py-2.5 text-[11px] tracking-[0.14em] uppercase font-semibold transition-colors cursor-pointer ${
                pricingMode === "retail"
                  ? "bg-[#111612] text-white"
                  : "text-[#5A655C] hover:text-[#111612]"
              }`}
            >
              Retail · {formatGHS(settings.defaultRetailPrice)}
            </button>
            <button
              type="button"
              onClick={() => setPricingMode("wholesale")}
              className={`px-4 py-2.5 text-[11px] tracking-[0.14em] uppercase font-semibold transition-colors cursor-pointer ${
                pricingMode === "wholesale"
                  ? "bg-[#B8E639] text-[#111612]"
                  : "text-[#5A655C] hover:text-[#111612]"
              }`}
            >
              Wholesale · {formatGHS(settings.defaultWholesalePrice)}
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-6 border-b border-[#E5ECE0] overflow-x-auto no-scrollbar mb-8">
          {COLLECTION_META.map((col) => {
            const active = selectedCollection === col.slug;
            return (
              <button
                key={col.slug}
                type="button"
                onClick={() => setSelectedCollection(col.slug)}
                className={`pb-3 text-xs tracking-[0.16em] uppercase whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  active
                    ? "border-[#8BC31F] text-[#111612] font-semibold"
                    : "border-transparent text-[#5A655C] hover:text-[#111612]"
                }`}
              >
                {col.label}
              </button>
            );
          })}
          <Link
            href="/shop"
            className="ml-auto hidden sm:inline-flex items-center gap-1.5 pb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4A730B] hover:text-[#111612]"
          >
            View All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              siblingProducts={byCollection[product.collection]}
            />
          ))}
        </div>
      </section>

      {/* 4. WHOLESALE EDITORIAL SPLIT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-20 sm:pt-24">
        <div className="border border-[#E5ECE0] bg-[#111612] text-white grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center space-y-5">
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#B8E639] font-semibold">
              Wholesale &amp; Bulk Orders
            </p>
            <h2 className="font-display text-4xl sm:text-5xl font-medium leading-[1.08]">
              {formatGHS(settings.defaultWholesalePrice)} Per Set From{" "}
              {settings.wholesaleMinSets}+ Pieces
            </h2>
            <p className="text-sm text-white/75 leading-relaxed">
              For boutique resellers, event groups, and bulk buyers across
              Ghana. Mix styles, colorways, and sizes{" "}
              <strong className="text-white">L to 3XL</strong> freely — save{" "}
              {formatGHS(
                settings.defaultRetailPrice - settings.defaultWholesalePrice
              )}{" "}
              per set automatically at checkout or request a WhatsApp invoice.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/wholesale"
                className="px-6 py-3.5 bg-[#B8E639] hover:bg-[#A8DC2C] text-[#111612] text-[11px] tracking-[0.18em] uppercase font-bold inline-flex items-center gap-2 transition-colors"
              >
                Build Wholesale Pack
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={buildWhatsAppLink(
                  settings.whatsappNumber,
                  `Hello ${settings.storeName}, I want to place a Wholesale order (${formatGHS(
                    settings.defaultWholesalePrice
                  )}/set, sizes L–3XL).`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3.5 border border-white/25 hover:border-[#B8E639] text-white text-[11px] tracking-[0.16em] uppercase font-medium inline-flex items-center gap-2 transition-colors"
              >
                WhatsApp Wholesale
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[430px]">
            <Image
              src="/images/brand/wholesale-atelier.jpg"
              alt="Derby's Collection Folded Wholesale 2-Piece Sets"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* 5. DELIVERY TIMELINES & FAQ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Delivery & Size Guide */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-[11px] tracking-[0.24em] uppercase text-[#4A730B] font-semibold">
                Ghana Delivery &amp; Sizing
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#111612] mt-1">
                Nationwide Dispatch
              </h2>
              <p className="text-xs text-[#5A655C] mt-2 leading-relaxed">
                Free delivery on orders over{" "}
                <strong className="text-[#111612]">
                  {formatGHS(settings.freeDeliveryThreshold)}
                </strong>
                . Showroom pickup in {settings.city} is free.
              </p>
            </div>

            <div className="border-t border-[#E5ECE0] divide-y divide-[#E5ECE0]">
              {DELIVERY_ZONES.map((z) => {
                const fee =
                  z.feeKey === "accra"
                    ? settings.accraDeliveryFee
                    : z.feeKey === "major"
                    ? settings.majorCityDeliveryFee
                    : settings.regionalDeliveryFee;
                return (
                  <div
                    key={z.zone}
                    className="py-4 flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#111612]">
                        {z.zone}
                      </p>
                      <p className="text-xs text-[#5A655C] mt-0.5">
                        {z.eta} · {z.method}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-[#111612] shrink-0">
                      {formatGHS(fee)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="px-5 py-3 bg-[#F7FAF2] hover:bg-[#ECF7D2] border border-[#E5ECE0] text-[#111612] text-[11px] tracking-[0.16em] uppercase font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5 text-[#4A730B]" />
                Size Guide (L–3XL)
              </button>
              <a
                href={buildWhatsAppLink(
                  settings.whatsappNumber,
                  `Hello ${settings.storeName}, I need help choosing a size between L and 3XL.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 bg-[#111612] hover:bg-[#1E2720] text-white text-[11px] tracking-[0.16em] uppercase font-semibold inline-flex items-center gap-2 transition-colors"
              >
                Ask on WhatsApp
              </a>
            </div>
          </div>

          {/* Clean Architectural FAQ */}
          <div className="lg:col-span-7 border-t border-[#E5ECE0] divide-y divide-[#E5ECE0]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-sm font-medium text-[#111612]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#4A730B] shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 text-xs sm:text-sm text-[#5A655C] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
