"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { CheckCircle2, Loader2, Minus, Package, Plus, Send } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppLink, formatGHS } from "@/lib/ghana";
import { ALL_SIZES, SizeCode } from "@/types/store";

type PackSelection = Record<string, number>;

export default function WholesalePage() {
  const { products, settings, addToBag } = useStore();
  const [pack, setPack] = useState<PackSelection>({});
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Kumasi");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  const updateCell = (productId: string, size: SizeCode, delta: number) => {
    const key = `${productId}__${size}`;
    setPack((prev) => {
      const nextVal = Math.max(0, (prev[key] || 0) + delta);
      const copy = { ...prev };
      if (nextVal === 0) delete copy[key];
      else copy[key] = nextVal;
      return copy;
    });
  };

  const summary = useMemo(() => {
    let totalSets = 0;
    let retailTotal = 0;
    let wholesaleTotal = 0;
    const lines: {
      productId: string;
      name: string;
      size: SizeCode;
      qty: number;
    }[] = [];

    for (const [key, qty] of Object.entries(pack)) {
      if (qty <= 0) continue;
      const [productId, size] = key.split("__") as [string, SizeCode];
      const prod = activeProducts.find((p) => p.id === productId);
      if (!prod) continue;
      totalSets += qty;
      retailTotal += prod.retailPrice * qty;
      wholesaleTotal += prod.wholesalePrice * qty;
      lines.push({ productId, name: prod.shortName, size, qty });
    }

    const qualified = totalSets >= settings.wholesaleMinSets;
    const activeTotal = qualified ? wholesaleTotal : retailTotal;
    const savings = qualified ? retailTotal - wholesaleTotal : 0;
    return { totalSets, qualified, activeTotal, savings, lines };
  }, [pack, activeProducts, settings.wholesaleMinSets]);

  const handleAddPackToBag = () => {
    for (const line of summary.lines) {
      const prod = activeProducts.find((p) => p.id === line.productId);
      if (prod) addToBag(prod, line.size, line.qty);
    }
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !phone.trim()) return;
    setSubmitting(true);
    try {
      const itemsSummary =
        summary.lines.length > 0
          ? summary.lines
              .map((l) => `${l.name} (${l.size}) × ${l.qty}`)
              .join(", ")
          : `General wholesale inquiry (${settings.wholesaleMinSets}+ sets, L–3XL)`;

      const res = await fetch("/api/wholesale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: businessName || contactName,
          contactName,
          phone,
          city,
          totalSets: Math.max(summary.totalSets, settings.wholesaleMinSets),
          estimatedTotal:
            summary.totalSets > 0
              ? summary.activeTotal
              : settings.wholesaleMinSets * settings.defaultWholesalePrice,
          itemsSummary,
          notes,
        }),
      });
      const data = await res.json();
      setSubmittedId(data.inquiry?.id || "WH-SENT");

      const waMsg = [
        `*WHOLESALE REQUEST — ${settings.storeName.toUpperCase()}*`,
        `Business/Name: ${businessName || contactName}`,
        `Contact: ${contactName} (${phone})`,
        `City: ${city}`,
        `Total Sets: ${Math.max(summary.totalSets, settings.wholesaleMinSets)}`,
        `Estimated Total: ${formatGHS(
          summary.totalSets > 0
            ? summary.activeTotal
            : settings.wholesaleMinSets * settings.defaultWholesalePrice
        )}`,
        `Selection: ${itemsSummary}`,
        notes ? `Notes: ${notes}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      window.open(buildWhatsAppLink(settings.whatsappNumber, waMsg), "_blank");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white pb-24 overflow-x-clip">
      {/* Hero Banner */}
      <section className="relative bg-[#111612] text-white overflow-hidden">
        <div className="absolute inset-0 opacity-35">
          <Image
            src="/images/brand/wholesale-atelier.jpg"
            alt="Derby's Collection Wholesale Co-ords"
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#111612] via-[#111612]/85 to-[#111612]/45" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <p className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#B8E639] font-semibold">
            {settings.city} · Ghana Wholesale &amp; Bulk Orders
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-medium mt-2 max-w-2xl leading-[1.06]">
            {formatGHS(settings.defaultWholesalePrice)} Per Set From{" "}
            {settings.wholesaleMinSets}+ Pieces
          </h1>
          <p className="text-xs sm:text-sm text-white/80 mt-3 max-w-xl leading-relaxed">
            Mix &amp; match any{" "}
            <strong className="text-white">
              {settings.wholesaleMinSets}+ sets
            </strong>{" "}
            across all 13 colorways and sizes{" "}
            <strong className="text-white">L, XL, 2XL &amp; 3XL</strong>. We
            deliver nationwide across Ghana — delivery cost is arranged when
            your order is confirmed.
          </p>
        </div>
      </section>

      {/* Bulk Mix & Match Matrix */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-8 sm:pt-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5 pb-4 border-b border-[#E5ECE0]">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#111612]">
              1. Mix &amp; Match Your Pack (L – 3XL)
            </h2>
            <p className="text-xs text-[#5A655C] mt-0.5">
              Select quantities across any style and size. Once you reach{" "}
              {settings.wholesaleMinSets} sets, every piece prices at{" "}
              {formatGHS(settings.defaultWholesalePrice)}.
            </p>
          </div>
          <div className="px-3.5 py-2 bg-[#F7FAF2] border border-[#E5ECE0] text-xs font-semibold self-start sm:self-auto">
            Selected:{" "}
            <span className="text-[#4A730B]">{summary.totalSets} sets</span> ·{" "}
            {formatGHS(summary.activeTotal)}
          </div>
        </div>

        <div className="divide-y divide-[#E5ECE0] border border-[#E5ECE0]">
          {activeProducts.map((product) => (
            <div
              key={product.id}
              className="bg-white p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-12 h-14 sm:w-14 sm:h-16 overflow-hidden bg-[#F7FAF2] border border-[#E5ECE0] shrink-0">
                  <Image
                    src={product.rackImage}
                    alt={product.shortName}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.16em] text-[#5A655C] font-medium">
                    {product.collectionLabel}
                  </p>
                  <p className="text-sm font-medium text-[#111612] truncate">
                    {product.shortName}
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#5A655C]">
                    Wholesale{" "}
                    <strong className="text-[#4A730B]">
                      {formatGHS(product.wholesalePrice)}
                    </strong>{" "}
                    · Retail {formatGHS(product.retailPrice)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 w-full md:w-auto">
                {ALL_SIZES.map((sz) => {
                  const key = `${product.id}__${sz}`;
                  const qty = pack[key] || 0;
                  return (
                    <div
                      key={sz}
                      className={`p-1.5 sm:p-2 border text-center ${
                        qty > 0
                          ? "bg-[#F7FAF2] border-[#4A730B]"
                          : "bg-white border-[#E5ECE0]"
                      }`}
                    >
                      <span className="block text-[10px] font-semibold text-[#111612] mb-1">
                        {sz}
                      </span>
                      <div className="flex items-center justify-center gap-0.5 sm:gap-1">
                        <button
                          type="button"
                          onClick={() => updateCell(product.id, sz, -1)}
                          className="w-5 h-5 sm:w-6 sm:h-6 bg-[#F7FAF2] border border-[#E5ECE0] flex items-center justify-center hover:bg-[#111612] hover:text-white cursor-pointer shrink-0"
                          aria-label={`Remove ${sz}`}
                        >
                          <Minus className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                        </button>
                        <span className="w-4 sm:w-5 text-[11px] sm:text-xs font-semibold">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCell(product.id, sz, 1)}
                          className="w-5 h-5 sm:w-6 sm:h-6 bg-[#111612] text-white flex items-center justify-center hover:bg-[#B8E639] hover:text-[#111612] cursor-pointer shrink-0"
                          aria-label={`Add ${sz}`}
                        >
                          <Plus className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Wholesale Proforma Form */}
        <div className="mt-10 bg-[#F7FAF2] border border-[#E5ECE0] p-5 sm:p-7 max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#111612]">
            2. Request a Wholesale Invoice on WhatsApp
          </h2>
          <p className="text-xs text-[#5A655C] mt-1 mb-5">
            Ordering 10+, 20+, or stocking a boutique anywhere in Ghana? Submit
            your details to log directly to our wholesale desk and arrange
            nationwide delivery on WhatsApp.
          </p>

          {submittedId && (
            <div className="mb-5 p-4 bg-white border border-[#4A730B] text-xs text-[#4A730B] flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Inquiry saved ({submittedId}). WhatsApp opened with your summary.
            </div>
          )}

          <form onSubmit={handleSubmitInquiry} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5A655C] mb-1">
                  Your Name *
                </label>
                <input
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-4 py-2.5 border border-[#E5ECE0] bg-white text-sm focus:outline-none focus:border-[#4A730B]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5A655C] mb-1">
                  Boutique / Group Name
                </label>
                <input
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-4 py-2.5 border border-[#E5ECE0] bg-white text-sm focus:outline-none focus:border-[#4A730B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5A655C] mb-1">
                  WhatsApp / Phone Number *
                </label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="055 XXX XXXX"
                  className="w-full px-4 py-2.5 border border-[#E5ECE0] bg-white text-sm focus:outline-none focus:border-[#4A730B]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5A655C] mb-1">
                  City / Region
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Accra, Kumasi, Takoradi..."
                  className="w-full px-4 py-2.5 border border-[#E5ECE0] bg-white text-sm focus:outline-none focus:border-[#4A730B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5A655C] mb-1">
                Notes / Event Date
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred color/size breakdown or delivery date"
                className="w-full px-4 py-2.5 border border-[#E5ECE0] bg-white text-sm focus:outline-none focus:border-[#4A730B]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3.5 bg-[#111612] hover:bg-[#1E2720] text-white text-[11px] tracking-[0.16em] uppercase font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 text-[#B8E639] animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5 text-[#B8E639]" />
              )}
              {submitting
                ? "Sending Inquiry..."
                : "Send Wholesale Inquiry via WhatsApp"}
            </button>
          </form>
        </div>
      </section>

      {/* Sticky Bulk Summary Bar */}
      {summary.totalSets > 0 && (
        <div className="fixed bottom-4 inset-x-4 z-30 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-3xl bg-[#111612] text-white px-5 py-3.5 shadow-2xl border border-[#B8E639]/40 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-center sm:text-left">
              <p className="text-xs font-semibold flex items-center justify-center sm:justify-start gap-1.5">
                <Package className="w-4 h-4 text-[#B8E639]" />
                {summary.totalSets} Sets Selected ·{" "}
                <span className="text-[#B8E639]">
                  {formatGHS(summary.activeTotal)}
                </span>
              </p>
              <p className="text-[11px] text-white/75">
                {summary.qualified
                  ? `Wholesale applied — saving ${formatGHS(summary.savings)}`
                  : `Add ${
                      settings.wholesaleMinSets - summary.totalSets
                    } more set(s) for ${formatGHS(
                      settings.defaultWholesalePrice
                    )}/set`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddPackToBag}
              className="px-6 py-2.5 bg-[#B8E639] hover:bg-[#A8DC2C] text-[#111612] text-[11px] tracking-[0.16em] uppercase font-bold cursor-pointer shrink-0"
            >
              Add Pack to Bag
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
