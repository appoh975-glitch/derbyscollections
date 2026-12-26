"use client";

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ProductCard } from "@/components/ProductCard";
import { COLLECTION_META } from "@/lib/catalog";
import { formatGHS } from "@/lib/ghana";
import { ALL_SIZES, CollectionSlug, SizeCode } from "@/types/store";

export default function ShopPage() {
  const { products, settings, pricingMode, setPricingMode } = useStore();
  const [collection, setCollection] = useState<"all" | CollectionSlug>("all");
  const [sizeFilter, setSizeFilter] = useState<"all" | SizeCode>("all");
  const [query, setQuery] = useState("");

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  const byCollection = useMemo(() => {
    const map: Record<string, typeof activeProducts> = {};
    for (const p of activeProducts) {
      map[p.collection] = map[p.collection] || [];
      map[p.collection].push(p);
    }
    return map;
  }, [activeProducts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (collection !== "all" && p.collection !== collection) return false;
      if (sizeFilter !== "all" && (p.stock[sizeFilter] ?? 0) <= 0) return false;
      if (
        q &&
        !`${p.name} ${p.colorName} ${p.collectionLabel}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeProducts, collection, sizeFilter, query]);

  return (
    <div className="bg-white max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-10 overflow-x-clip">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E5ECE0]">
        <div>
          <p className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#4A730B] font-semibold">
            Derby&apos;s Collection · {settings.city}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#111612] mt-0.5">
            Shop All Sets
          </h1>
          <p className="text-xs sm:text-sm text-[#5A655C] mt-1">
            Retail {formatGHS(settings.defaultRetailPrice)} · Wholesale{" "}
            {formatGHS(settings.defaultWholesalePrice)} (mix{" "}
            {settings.wholesaleMinSets}+ sets) · Sizes L – 3XL.
          </p>
        </div>

        <div className="inline-flex items-center border border-[#E5ECE0] bg-white self-start max-w-full">
          <button
            type="button"
            onClick={() => setPricingMode("retail")}
            className={`px-3 sm:px-4 py-2 text-[10px] sm:text-[11px] tracking-[0.12em] uppercase font-semibold cursor-pointer ${
              pricingMode === "retail"
                ? "bg-[#111612] text-white"
                : "text-[#5A655C] hover:text-[#111612]"
            }`}
          >
            Retail ({formatGHS(settings.defaultRetailPrice)})
          </button>
          <button
            type="button"
            onClick={() => setPricingMode("wholesale")}
            className={`px-3 sm:px-4 py-2 text-[10px] sm:text-[11px] tracking-[0.12em] uppercase font-semibold cursor-pointer ${
              pricingMode === "wholesale"
                ? "bg-[#B8E639] text-[#111612]"
                : "text-[#5A655C] hover:text-[#111612]"
            }`}
          >
            Wholesale ({formatGHS(settings.defaultWholesalePrice)})
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="py-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 border-b border-[#E5ECE0] mb-5 sm:mb-7">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
          {COLLECTION_META.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => setCollection(c.slug)}
              className={`pb-2 text-[11px] sm:text-xs tracking-[0.15em] uppercase whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                collection === c.slug
                  ? "border-[#8BC31F] text-[#111612] font-semibold"
                  : "border-transparent text-[#5A655C] hover:text-[#111612]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 min-w-0">
          <div className="inline-flex items-center gap-1 border border-[#E5ECE0] bg-[#F7FAF2] p-1 overflow-x-auto no-scrollbar max-w-full">
            <span className="text-[10px] uppercase tracking-wider text-[#5A655C] px-2 shrink-0">
              Size
            </span>
            <button
              type="button"
              onClick={() => setSizeFilter("all")}
              className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer shrink-0 ${
                sizeFilter === "all"
                  ? "bg-[#111612] text-white"
                  : "text-[#5A655C] hover:text-[#111612]"
              }`}
            >
              All
            </button>
            {ALL_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSizeFilter(sz)}
                className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer shrink-0 ${
                  sizeFilter === sz
                    ? "bg-[#111612] text-white"
                    : "text-[#5A655C] hover:text-[#111612]"
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-0 sm:min-w-[190px]">
            <Search className="w-4 h-4 text-[#5A655C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search color or style..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-[#E5ECE0] text-xs focus:outline-none focus:border-[#4A730B]"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-14 border border-[#E5ECE0] bg-[#F7FAF2]">
          <p className="font-display text-2xl text-[#111612]">
            No outfits match that filter
          </p>
          <button
            type="button"
            onClick={() => {
              setCollection("all");
              setSizeFilter("all");
              setQuery("");
            }}
            className="mt-4 px-5 py-2.5 bg-[#111612] text-white text-[11px] uppercase tracking-[0.16em] font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              siblingProducts={byCollection[product.collection]}
            />
          ))}
        </div>
      )}
    </div>
  );
}
