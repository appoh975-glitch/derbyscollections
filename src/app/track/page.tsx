"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Package,
  Search,
  Truck,
} from "lucide-react";
import { BrandLoader } from "@/components/BrandLoader";
import { formatGHS } from "@/lib/ghana";
import { Order, OrderStatus } from "@/types/store";
import { trackPixelOrderCompleted } from "@/lib/metaPixel";

const STEPS: { key: OrderStatus; label: string; icon: React.ReactNode }[] = [
  { key: "pending", label: "Received", icon: <Clock className="w-4 h-4" /> },
  { key: "paid", label: "Paid", icon: <CreditCard className="w-4 h-4" /> },
  { key: "packing", label: "Packing", icon: <Package className="w-4 h-4" /> },
  { key: "dispatched", label: "Dispatched", icon: <Truck className="w-4 h-4" /> },
  {
    key: "delivered",
    label: "Delivered",
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
];

function TrackContent() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(
    searchParams.get("ref") || searchParams.get("reference") || ""
  );
  const [orders, setOrders] = useState<Order[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifyBanner, setVerifyBanner] = useState<string | null>(null);

  const performLookup = async (q: string) => {
    if (!q.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/orders?q=${encodeURIComponent(q.trim())}`);
      const data = await res.json();
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const paystackRef = searchParams.get("reference") || searchParams.get("trxref");
    const orderRef = searchParams.get("ref");
    if (paystackRef) {
      fetch(`/api/paystack/verify?reference=${encodeURIComponent(paystackRef)}`)
        .then((r) => r.json())
        .then((data) => {
          if (data.verified && data.order) {
            setVerifyBanner(`Payment confirmed for ${data.order.id}!`);
            setOrders([data.order]);
            setSearched(true);
            trackPixelOrderCompleted(data.order);
          } else {
            performLookup(paystackRef);
          }
        })
        .catch(() => performLookup(paystackRef));
    } else if (orderRef) {
      performLookup(orderRef);
    }
  }, [searchParams]);

  return (
    <div className="bg-white max-w-3xl mx-auto px-3 sm:px-6 py-8 sm:py-12 overflow-x-clip">
      <div className="text-center mb-6">
        <p className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#4A730B] font-semibold">
          Derby&apos;s Dispatch Tracker
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#111612] mt-0.5">
          Track Your Order
        </h1>
        <p className="text-xs sm:text-sm text-[#5A655C] mt-1.5">
          Enter your Order ID (e.g. <code>DC-2026-4821</code>) or the phone
          number you checked out with.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          performLookup(query);
        }}
        className="flex gap-2 mb-6"
      >
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#5A655C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Order ID or Phone Number..."
            className="w-full pl-10 pr-3 py-3 bg-[#F7FAF2] border border-[#E5ECE0] text-sm focus:outline-none focus:border-[#4A730B]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-4 sm:px-6 py-3 bg-[#111612] text-white text-[10px] sm:text-[11px] tracking-[0.16em] uppercase font-semibold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60 shrink-0"
        >
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B8E639]" />}
          {loading ? "Checking..." : "Track"}
        </button>
      </form>

      {verifyBanner && (
        <div className="mb-6 p-4 bg-[#F7FAF2] border border-[#4A730B] text-sm text-[#4A730B] font-semibold text-center">
          {verifyBanner}
        </div>
      )}

      {searched && orders.length === 0 && !loading && (
        <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-8 text-center">
          <p className="font-display text-2xl text-[#111612]">
            No matching order found
          </p>
          <p className="text-xs text-[#5A655C] mt-1">
            Double-check your Order ID or reach out on WhatsApp with your name.
          </p>
        </div>
      )}

      <div className="space-y-6">
        {orders.map((order) => {
          const currentIdx = STEPS.findIndex((s) => s.key === order.status);
          return (
            <div
              key={order.id}
              className="bg-white border border-[#E5ECE0] p-6 space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E5ECE0]">
                <div>
                  <p className="text-xs text-[#5A655C]">Order Reference</p>
                  <p className="text-lg font-semibold text-[#111612]">
                    {order.id}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[#5A655C]">Total</p>
                  <p className="text-lg font-semibold text-[#4A730B]">
                    {formatGHS(order.total)}
                  </p>
                </div>
              </div>

              {order.status === "cancelled" ? (
                <div className="p-3 bg-red-50 text-red-700 text-xs font-semibold">
                  This order has been cancelled.
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-1 sm:gap-2">
                  {STEPS.map((step, idx) => {
                    const done = idx <= currentIdx;
                    return (
                      <div
                        key={step.key}
                        className="flex flex-col items-center text-center gap-1"
                      >
                        <div
                          className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center border transition-colors ${
                            done
                              ? "bg-[#111612] text-[#B8E639] border-[#111612]"
                              : "bg-[#F7FAF2] text-[#5A655C] border-[#E5ECE0]"
                          }`}
                        >
                          {step.icon}
                        </div>
                        <span
                          className={`text-[9px] sm:text-[10px] font-semibold leading-tight ${
                            done ? "text-[#111612]" : "text-[#5A655C]"
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="bg-[#F7FAF2] border border-[#E5ECE0] p-4 text-xs space-y-1.5">
                {order.items.map((item) => (
                  <div
                    key={`${item.productId}-${item.size}`}
                    className="flex justify-between"
                  >
                    <span>
                      {item.name} (Size {item.size}) × {item.quantity}
                    </span>
                    <span className="font-semibold">
                      {formatGHS(item.lineTotal)}
                    </span>
                  </div>
                ))}
                <p className="pt-2 border-t border-[#E5ECE0] text-[#5A655C]">
                  Delivery:{" "}
                  <strong className="text-[#111612]">
                    {order.deliveryType === "pickup"
                      ? "Showroom Pickup"
                      : `${order.city}, ${order.region} (${order.landmark})`}
                  </strong>
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={<BrandLoader label="Loading Order Tracker" fullScreen={false} />}
    >
      <TrackContent />
    </Suspense>
  );
}
