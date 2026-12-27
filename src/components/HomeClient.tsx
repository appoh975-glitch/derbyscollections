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
    q: "Do you deliver across Ghana?",
    a: "Yes. We are based in Kumasi, Abuakwa and deliver everywhere across all 16 regions of Ghana. Delivery is not free — once you place your order, our team confirms and communicates the delivery arrangement directly with you based on your location.",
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
    subtitle: "Painterly color-block & architectural line-art sets",
    countLabel: "8 Colorways",
    image: "/images/products/geometric-camel.jpg",
  },
  {
    slug: "patchwork",
    title: "Diamond Patchwork",
    subtitle: "Fringed fabric appliqués on side-snap relaxed sets",
    countLabel: "3 Colorways",
    image: "/images/products/patchwork-black.jpg",
  },
  {
    slug: "resort",
    title: "Resort & Prints",
    subtitle: "Brush camo, winged splatter & golden pagoda statements",
    countLabel: "4 Colorways",
    image: "/images/products/pagoda-black.jpg",
  },
  {
    slug: "minimal",
    title: "Tailored Minimal",
    subtitle: "Quiet-luxury utility pockets, ribbed & black crochet sets",
    countLabel: "4 Colorways",
    image: "/images/products/crochet-black.jpg",
  },
];

const DELIVERY_ZONES = [
  {
    zone: "All 16 Regions Nationwide",
    eta: "Nationwide",
    method: "Doorstep rider & tracked parcel dispatch across Ghana",
  },
  {
    zone: "Express Intercity Parcel",
    eta: "Express Parcel",
    method: "Fast VIP & courier station dispatch anywhere in Ghana",
  },
  {
    zone: "Direct Showroom Pickup",
    eta: "Pickup Available",
    method: "Collect your order directly when confirmed on WhatsApp",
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
    <div className="bg-white w-full max-w-full overflow-x-clip">
      {/* 1. INTERACTIVE SHOWROOM */}
      <InteractiveShowroom />

      {/* 2. MINIMAL EDITORIAL SPECS BAR — Horizontal on Mobile & Desktop */}
      <section className="bg-[#F7FAF2] border-y border-[#E5ECE0]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3.5 flex overflow-x-auto snap-x snap-mandatory no-scrollbar lg:grid lg:grid-cols-4 gap-3 lg:gap-0 lg:divide-x divide-[#E5ECE0]">
          <div className="shrink-0 w-[68vw] sm:w-[44vw] lg:w-auto snap-start bg-white lg:bg-transparent border border-[#E5ECE0] lg:border-0 px-3.5 py-2.5 lg:py-0 lg:px-5 first:lg:pl-0">
            <p className="text-[10px] sm:text-[11px] tracking-[0.16em] uppercase font-semibold text-[#111612]">
              Retail {formatGHS(settings.defaultRetailPrice)}
            </p>
            <p className="text-[11px] sm:text-xs text-[#5A655C] mt-0.5">
              Complete shirt &amp; trouser 2-piece set
            </p>
          </div>
          <div className="shrink-0 w-[68vw] sm:w-[44vw] lg:w-auto snap-start bg-white lg:bg-transparent border border-[#E5ECE0] lg:border-0 px-3.5 py-2.5 lg:py-0 lg:px-5">
            <p className="text-[10px] sm:text-[11px] tracking-[0.16em] uppercase font-semibold text-[#4A730B]">
              Wholesale {formatGHS(settings.defaultWholesalePrice)}
            </p>
            <p className="text-[11px] sm:text-xs text-[#5A655C] mt-0.5">
              Mix any {settings.wholesaleMinSets}+ sets across all styles
            </p>
          </div>
          <div className="shrink-0 w-[68vw] sm:w-[44vw] lg:w-auto snap-start bg-white lg:bg-transparent border border-[#E5ECE0] lg:border-0 px-3.5 py-2.5 lg:py-0 lg:px-5">
            <p className="text-[10px] sm:text-[11px] tracking-[0.16em] uppercase font-semibold text-[#111612]">
              Sizes L – 3XL
            </p>
            <p className="text-[11px] sm:text-xs text-[#5A655C] mt-0.5">
              48-hour size exchange across Ghana
            </p>
          </div>
          <div className="shrink-0 w-[68vw] sm:w-[44vw] lg:w-auto snap-start bg-white lg:bg-transparent border border-[#E5ECE0] lg:border-0 px-3.5 py-2.5 lg:py-0 lg:px-5">
            <p className="text-[10px] sm:text-[11px] tracking-[0.16em] uppercase font-semibold text-[#111612]">
              Nationwide Delivery
            </p>
            <p className="text-[11px] sm:text-xs text-[#5A655C] mt-0.5">
              Based in {settings.city} · Paystack MoMo &amp; WhatsApp
            </p>
          </div>
        </div>
      </section>

      {/* 3. EDITORIAL 4-COLLECTION LOOKBOOK — Horizontal Rail on Mobile & Grid on Desktop */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
          <div>
            <p className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#4A730B] font-semibold">
              Editorial Lookbook
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-medium text-[#111612] mt-0.5">
              Four Distinct Families
            </h2>
          </div>
          <p className="text-xs text-[#5A655C] max-w-sm">
            Swipe or select any family to filter the catalog. All 13 colorways
            stocked in L – 3XL.
          </p>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-3 lg:grid lg:grid-cols-4 lg:gap-4 pb-1">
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
                className={`group relative w-[58vw] sm:w-[38vw] lg:w-auto shrink-0 snap-start aspect-[3/4] overflow-hidden border text-left transition-all cursor-pointer ${
                  active
                    ? "border-[#111612] ring-2 ring-[#B8E639]"
                    : "border-[#E5ECE0] hover:border-[#4A730B]"
                }`}
              >
                <Image
                  src={col.image}
                  alt={col.title}
                  fill
                  sizes="(max-width: 768px) 60vw, 25vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111612]/85 via-[#111612]/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 text-white">
                  <span className="inline-block text-[9px] tracking-[0.2em] uppercase text-[#B8E639] font-semibold mb-0.5">
                    {col.countLabel}
                  </span>
                  <h3 className="font-display text-lg sm:text-2xl font-medium leading-tight">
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
        className="max-w-7xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5 sm:mb-7">
          <div>
            <p className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#4A730B] font-semibold">
              Collection
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#111612] mt-0.5">
              Two-Piece Co-ords
            </h1>
            <p className="text-xs sm:text-sm text-[#5A655C] mt-1.5 max-w-lg">
              Retail{" "}
              <strong className="text-[#111612]">
                {formatGHS(settings.defaultRetailPrice)}
              </strong>{" "}
              per set ·{" "}
              <strong className="text-[#4A730B]">
                {formatGHS(settings.defaultWholesalePrice)} wholesale
              </strong>{" "}
              from {settings.wholesaleMinSets}+ sets mix &amp; match.
            </p>
          </div>

          <div className="inline-flex items-center border border-[#E5ECE0] bg-white self-start max-w-full">
            <button
              type="button"
              onClick={() => setPricingMode("retail")}
              className={`px-3 sm:px-4 py-2 text-[10px] sm:text-[11px] tracking-[0.12em] uppercase font-semibold transition-colors cursor-pointer ${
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
              className={`px-3 sm:px-4 py-2 text-[10px] sm:text-[11px] tracking-[0.12em] uppercase font-semibold transition-colors cursor-pointer ${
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
        <div className="flex items-center gap-5 border-b border-[#E5ECE0] overflow-x-auto no-scrollbar mb-5 sm:mb-7">
          {COLLECTION_META.map((col) => {
            const active = selectedCollection === col.slug;
            return (
              <button
                key={col.slug}
                type="button"
                onClick={() => setSelectedCollection(col.slug)}
                className={`pb-2.5 text-[11px] sm:text-xs tracking-[0.15em] uppercase whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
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
            className="ml-auto hidden sm:inline-flex items-center gap-1.5 pb-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4A730B] hover:text-[#111612] shrink-0"
          >
            View All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              siblingProducts={byCollection[product.collection]}
            />
          ))}
        </div>
      </section>

      {/* 5. WHOLESALE EDITORIAL SPLIT */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-12 sm:pt-16">
        <div className="border border-[#E5ECE0] bg-[#111612] text-white grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center space-y-4">
            <p className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#B8E639] font-semibold">
              Wholesale &amp; Bulk Orders
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-medium leading-[1.08]">
              {formatGHS(settings.defaultWholesalePrice)} Per Set From{" "}
              {settings.wholesaleMinSets}+ Pieces
            </h2>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              For boutique resellers, event groups, and bulk buyers across
              Ghana. Mix styles, colorways, and sizes{" "}
              <strong className="text-white">L to 3XL</strong> freely — save{" "}
              {formatGHS(
                settings.defaultRetailPrice - settings.defaultWholesalePrice
              )}{" "}
              per set automatically at checkout or request a WhatsApp invoice.
            </p>
            <div className="pt-1 flex flex-wrap gap-2.5">
              <Link
                href="/wholesale"
                className="px-5 py-3 bg-[#B8E639] hover:bg-[#A8DC2C] text-[#111612] text-[10px] sm:text-[11px] tracking-[0.16em] uppercase font-bold inline-flex items-center gap-2 transition-colors"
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
                className="px-5 py-3 border border-white/25 hover:border-[#B8E639] text-white text-[10px] sm:text-[11px] tracking-[0.14em] uppercase font-medium inline-flex items-center gap-2 transition-colors"
              >
                WhatsApp Wholesale
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[220px] sm:min-h-[280px] lg:min-h-[380px]">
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

      {/* 6. NATIONWIDE DELIVERY & FAQ */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-12 sm:pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Nationwide Delivery & Size Guide */}
          <div className="lg:col-span-5 space-y-4">
            <div>
              <p className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#4A730B] font-semibold">
                {settings.city} · Ghana Delivery
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-medium text-[#111612] mt-0.5">
                Nationwide Delivery
              </h2>
              <p className="text-xs text-[#5A655C] mt-1.5 leading-relaxed">
                We deliver everywhere across all 16 regions of Ghana from{" "}
                <strong className="text-[#111612]">{settings.city}</strong>.
                Delivery details and charges are confirmed and communicated
                directly when you place your order.
              </p>
            </div>

            <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-2.5 lg:block lg:border-t lg:border-[#E5ECE0] lg:divide-y lg:divide-[#E5ECE0] pb-1 lg:pb-0">
              {DELIVERY_ZONES.map((z) => (
                <div
                  key={z.zone}
                  className="shrink-0 w-[72vw] sm:w-[46vw] lg:w-auto snap-start bg-[#F7FAF2] lg:bg-transparent border border-[#E5ECE0] lg:border-0 p-3 lg:px-0 lg:py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5"
                >
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-[#111612]">
                      {z.zone}
                    </p>
                    <p className="text-[11px] text-[#5A655C] mt-0.5">
                      {z.method}
                    </p>
                  </div>
                  <span className="text-[10px] tracking-[0.14em] uppercase font-semibold text-[#4A730B] shrink-0">
                    {z.eta}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="px-4 py-2.5 bg-[#F7FAF2] hover:bg-[#ECF7D2] border border-[#E5ECE0] text-[#111612] text-[10px] sm:text-[11px] tracking-[0.14em] uppercase font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5 text-[#4A730B]" />
                Size Guide (L–3XL)
              </button>
              <a
                href={buildWhatsAppLink(
                  settings.whatsappNumber,
                  `Hello ${settings.storeName}, I need help choosing a size or arranging delivery.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 bg-[#111612] hover:bg-[#1E2720] text-white text-[10px] sm:text-[11px] tracking-[0.14em] uppercase font-semibold inline-flex items-center gap-2 transition-colors"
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
                    className="w-full py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-xs sm:text-sm font-medium text-[#111612]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#4A730B] shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-4 text-xs sm:text-sm text-[#5A655C] leading-relaxed">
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
