"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  ShieldCheck,
  Smartphone,
  Store,
  Truck,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import {
  buildOrderWhatsAppMessage,
  buildWhatsAppLink,
  evaluatePromoCode,
  formatGHS,
  getDeliveryFee,
  GHANA_REGIONS,
} from "@/lib/ghana";
import { Order, PaymentMethod } from "@/types/store";
import {
  trackPixelInitiateCheckout,
  trackPixelOrderCompleted,
} from "@/lib/metaPixel";

const CHECKOUT_PROFILE_KEY = "derbys_customer_profile_v1";

export default function CheckoutPage() {
  const { cart, settings, bagSummary, clearBag } = useStore();
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [deliveryType, setDeliveryType] = useState<"delivery" | "pickup">(
    "delivery"
  );
  const [region, setRegion] = useState("Ashanti (Kumasi)");
  const [city, setCity] = useState("Kumasi");
  const [landmark, setLandmark] = useState("");
  const [digitalAddress, setDigitalAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [profileHydrated, setProfileHydrated] = useState(false);

  // Restore saved customer phone & delivery location on repeat visits
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CHECKOUT_PROFILE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.customerName) setCustomerName(String(saved.customerName));
        if (saved?.customerPhone) setCustomerPhone(String(saved.customerPhone));
        if (saved?.customerEmail) setCustomerEmail(String(saved.customerEmail));
        if (saved?.deliveryType === "pickup" || saved?.deliveryType === "delivery") {
          setDeliveryType(saved.deliveryType);
        }
        if (saved?.region) setRegion(String(saved.region));
        if (saved?.city) setCity(String(saved.city));
        if (saved?.landmark) setLandmark(String(saved.landmark));
        if (saved?.digitalAddress) setDigitalAddress(String(saved.digitalAddress));
      }
    } catch {
      // Ignore storage errors
    } finally {
      setProfileHydrated(true);
    }
  }, []);

  // Persist customer phone & delivery details locally for 1-tap repeat checkout
  useEffect(() => {
    if (!profileHydrated) return;
    try {
      if (!customerName && !customerPhone && !landmark && !customerEmail) return;
      window.localStorage.setItem(
        CHECKOUT_PROFILE_KEY,
        JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          deliveryType,
          region,
          city,
          landmark,
          digitalAddress,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    profileHydrated,
    customerName,
    customerPhone,
    customerEmail,
    deliveryType,
    region,
    city,
    landmark,
    digitalAddress,
  ]);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("paystack_momo");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (cart.length > 0) {
      trackPixelInitiateCheckout(cart, bagSummary.subtotal);
    }
    // Fire once when opening checkout with items
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (confirmedOrder) {
      trackPixelOrderCompleted(confirmedOrder);
    }
  }, [confirmedOrder]);

  const baseDeliveryFee = getDeliveryFee(
    region,
    deliveryType,
    bagSummary.subtotal,
    settings
  );
  const promoEval = evaluatePromoCode(
    appliedPromoCode,
    bagSummary.subtotal,
    baseDeliveryFee,
    settings.promoCodes || []
  );
  const promoDiscount =
    promoEval.valid && !promoEval.waivesDelivery ? promoEval.discount : 0;
  const grandTotal = Math.max(0, bagSummary.subtotal - promoDiscount);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (cart.length === 0) {
      setError("Your bag is empty.");
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setError("Please enter your full name and Ghana phone number.");
      return;
    }

    setLoading(true);
    try {
      const orderPayload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        region,
        city: city.trim() || region,
        landmark:
          deliveryType === "pickup"
            ? settings.pickupAddress
            : landmark.trim() || city.trim(),
        digitalAddress: digitalAddress.trim() || undefined,
        deliveryType,
        paymentMethod,
        promoCode: promoEval.valid ? promoEval.code : undefined,
        notes: notes.trim() || undefined,
        items: cart.map((item) => ({
          productId: item.productId,
          size: item.size,
          quantity: item.quantity,
        })),
      };

      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderPayload),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.order) {
        throw new Error(orderData.error || "Could not create order.");
      }

      const createdOrder: Order = orderData.order;

      if (paymentMethod === "whatsapp_order") {
        setConfirmedOrder(createdOrder);
        clearBag();
        const waUrl = buildWhatsAppLink(
          settings.whatsappNumber,
          buildOrderWhatsAppMessage(createdOrder, settings.storeName)
        );
        window.open(waUrl, "_blank");
        return;
      }

      const payRes = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: createdOrder.id,
          email:
            customerEmail.trim() ||
            `${createdOrder.id.toLowerCase()}@derbyscollection.gh`,
          amountGHS: createdOrder.total,
          channel: paymentMethod === "paystack_momo" ? "mobile_money" : "card",
        }),
      });
      const payData = await payRes.json();

      if (payData.authorization_url) {
        clearBag();
        window.location.href = payData.authorization_url;
        return;
      }

      if (payData.demoMode && payData.order) {
        setConfirmedOrder(payData.order);
        clearBag();
        return;
      }

      throw new Error(payData.error || "Payment initialization failed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed.");
    } finally {
      setLoading(false);
    }
  };

  if (confirmedOrder) {
    const waReceipt = buildWhatsAppLink(
      settings.whatsappNumber,
      buildOrderWhatsAppMessage(confirmedOrder, settings.storeName)
    );
    return (
      <div className="bg-white max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="border border-[#E5ECE0] p-8 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 bg-[#F7FAF2] border border-[#B8E639] text-[#4A730B] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#4A730B] font-semibold">
              Order Received
            </p>
            <h1 className="font-display text-4xl font-medium text-[#111612] mt-1">
              Thank You, {confirmedOrder.customerName}
            </h1>
            <p className="text-sm text-[#5A655C] mt-2">
              Order Reference:{" "}
              <strong className="text-[#111612]">{confirmedOrder.id}</strong>
            </p>
          </div>

          {confirmedOrder.paymentStatus === "demo_paid" && (
            <div className="p-3.5 bg-[#F7FAF2] border border-[#E5ECE0] text-xs text-[#111612]">
              <strong>Paystack Test Mode:</strong> Add your live{" "}
              <code>PAYSTACK_SECRET_KEY</code> in <code>.env.local</code> to
              enable live MoMo charges. Order saved to your Admin Dashboard.
            </div>
          )}

          <div className="text-left bg-[#F7FAF2] border border-[#E5ECE0] p-4 sm:p-5 space-y-2 text-xs">
            {confirmedOrder.items.map((i) => (
              <div
                key={`${i.productId}-${i.size}`}
                className="flex justify-between gap-2"
              >
                <span>
                  {i.name} (Size {i.size}) × {i.quantity}
                </span>
                <span className="font-semibold shrink-0">
                  {formatGHS(i.lineTotal)}
                </span>
              </div>
            ))}
            <div className="pt-2 border-t border-[#E5ECE0] flex justify-between font-semibold text-sm text-[#111612]">
              <span>Outfit Total</span>
              <span>{formatGHS(confirmedOrder.total)}</span>
            </div>
            {confirmedOrder.deliveryType === "delivery" && (
              <p className="text-[11px] text-[#5A655C] pt-1">
                Our team will contact you shortly to confirm and communicate
                your delivery arrangement to {confirmedOrder.city},{" "}
                {confirmedOrder.region}.
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <a
              href={waReceipt}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3.5 px-5 bg-[#25D366] text-white text-[11px] tracking-[0.16em] uppercase font-semibold flex items-center justify-center"
            >
              Send Receipt on WhatsApp
            </a>
            <Link
              href={`/track?ref=${encodeURIComponent(confirmedOrder.id)}`}
              className="flex-1 py-3.5 px-5 bg-[#111612] text-white text-[11px] tracking-[0.16em] uppercase font-semibold flex items-center justify-center"
            >
              Track Order Status
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="bg-white max-w-xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-4xl font-medium">Your bag is empty</h1>
        <p className="text-sm text-[#5A655C]">
          Select an outfit from our showroom or catalog to begin checkout.
        </p>
        <Link
          href="/#showroom"
          className="inline-block px-6 py-3.5 bg-[#111612] text-white text-[11px] tracking-[0.18em] uppercase font-semibold"
        >
          Return to Showroom
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-10 overflow-x-clip">
      <div className="pb-4 mb-5 sm:mb-7 border-b border-[#E5ECE0]">
        <p className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#4A730B] font-semibold">
          Derby&apos;s Collection · {settings.city}
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#111612] mt-0.5">
          Checkout
        </h1>
      </div>

      <form
        onSubmit={handleCheckout}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start"
      >
        {/* Left: Customer & Delivery */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-5 min-w-0">
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {/* Contact */}
          <div className="border border-[#E5ECE0] p-4 sm:p-5 space-y-3.5">
            <h2 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#4A730B]">
              1. Customer Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Full Name *
                </label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2] text-sm focus:outline-none focus:border-[#4A730B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Phone / WhatsApp Number *
                </label>
                <input
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="024 / 055 / 020 XXX XXXX"
                  className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2] text-sm focus:outline-none focus:border-[#4A730B]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Email Address (for Paystack receipt, optional)
              </label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2] text-sm focus:outline-none focus:border-[#4A730B]"
              />
            </div>
          </div>

          {/* Delivery */}
          <div className="border border-[#E5ECE0] p-4 sm:p-5 space-y-3.5">
            <h2 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#4A730B]">
              2. Ghana Delivery or Pickup
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeliveryType("delivery")}
                className={`p-3 border text-left flex items-center gap-2.5 cursor-pointer ${
                  deliveryType === "delivery"
                    ? "bg-[#111612] text-white border-[#111612]"
                    : "bg-[#F7FAF2] text-[#111612] border-[#E5ECE0]"
                }`}
              >
                <Truck className="w-4 h-4 text-[#B8E639] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">
                    Nationwide Delivery
                  </p>
                  <p className="text-[10px] opacity-75 truncate">
                    All 16 Regions
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setDeliveryType("pickup")}
                className={`p-3 border text-left flex items-center gap-2.5 cursor-pointer ${
                  deliveryType === "pickup"
                    ? "bg-[#111612] text-white border-[#111612]"
                    : "bg-[#F7FAF2] text-[#111612] border-[#E5ECE0]"
                }`}
              >
                <Store className="w-4 h-4 text-[#B8E639] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">
                    Showroom Pickup
                  </p>
                  <p className="text-[10px] opacity-75 truncate">
                    {settings.city}
                  </p>
                </div>
              </button>
            </div>

            {deliveryType === "delivery" ? (
              <div className="space-y-3.5 pt-1">
                <div className="p-3 bg-[#F7FAF2] border border-[#E5ECE0] text-[11px] text-[#111612] leading-relaxed">
                  We deliver everywhere across Ghana from{" "}
                  <strong>{settings.city}</strong>. Delivery is not free — our
                  team will confirm and communicate the delivery charge to you
                  directly once your order is placed.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Region *
                    </label>
                    <select
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2] text-sm focus:outline-none focus:border-[#4A730B]"
                    >
                      {GHANA_REGIONS.map((r) => (
                        <option key={r.name} value={r.name}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Area / Town *
                    </label>
                    <input
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Abuakwa, Adum, East Legon"
                      className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2] text-sm focus:outline-none focus:border-[#4A730B]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Nearest Landmark *
                    </label>
                    <input
                      required
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="e.g. Opposite Shell Filling Station"
                      className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2] text-sm focus:outline-none focus:border-[#4A730B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      GhanaPostGPS (Optional)
                    </label>
                    <input
                      value={digitalAddress}
                      onChange={(e) => setDigitalAddress(e.target.value)}
                      placeholder="e.g. AK-183-9021"
                      className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2] text-sm focus:outline-none focus:border-[#4A730B]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 bg-[#F7FAF2] border border-[#E5ECE0] text-xs flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#4A730B] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#111612]">
                    {settings.pickupAddress}
                  </p>
                  <p className="text-[#5A655C] mt-0.5">
                    Pickup pin and confirmation are sent via WhatsApp once your
                    order is packed.
                  </p>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1">
                Order / Rider Note (Optional)
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred delivery window or note"
                className="w-full px-3.5 py-2.5 border border-[#E5ECE0] bg-[#F7FAF2] text-sm focus:outline-none focus:border-[#4A730B]"
              />
            </div>
          </div>

          {/* Payment */}
          <div className="border border-[#E5ECE0] p-4 sm:p-5 space-y-2.5">
            <h2 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#4A730B]">
              3. Payment Method
            </h2>

            <button
              type="button"
              onClick={() => setPaymentMethod("paystack_momo")}
              className={`w-full p-4 border text-left flex items-center justify-between gap-3 cursor-pointer ${
                paymentMethod === "paystack_momo"
                  ? "border-[#111612] bg-[#F7FAF2]"
                  : "border-[#E5ECE0] bg-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <Smartphone className="w-5 h-5 text-[#4A730B]" />
                <div>
                  <p className="text-sm font-semibold text-[#111612]">
                    Paystack Mobile Money (MTN, Telecel, AT)
                  </p>
                  <p className="text-xs text-[#5A655C]">
                    Direct approval prompt on your phone
                  </p>
                </div>
              </div>
              <div className="hidden sm:flex items-center gap-1.5">
                <Image
                  src="/images/payments/mtn-momo.jpg"
                  alt="MTN"
                  width={32}
                  height={20}
                  className="h-5 w-auto"
                />
                <Image
                  src="/images/payments/telecel-cash.jpg"
                  alt="Telecel"
                  width={36}
                  height={20}
                  className="h-5 w-auto"
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod("paystack_card")}
              className={`w-full p-4 border text-left flex items-center justify-between gap-3 cursor-pointer ${
                paymentMethod === "paystack_card"
                  ? "border-[#111612] bg-[#F7FAF2]"
                  : "border-[#E5ECE0] bg-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <CreditCard className="w-5 h-5 text-[#4A730B]" />
                <div>
                  <p className="text-sm font-semibold text-[#111612]">
                    Visa / Mastercard (via Paystack)
                  </p>
                  <p className="text-xs text-[#5A655C]">
                    Local &amp; international debit/credit cards
                  </p>
                </div>
              </div>
              <div className="hidden sm:flex items-center gap-1.5">
                <Image
                  src="/images/payments/visa.svg"
                  alt="Visa"
                  width={40}
                  height={20}
                  className="h-5 w-auto"
                />
                <Image
                  src="/images/payments/mastercard.svg"
                  alt="Mastercard"
                  width={40}
                  height={20}
                  className="h-5 w-auto"
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod("whatsapp_order")}
              className={`w-full p-4 border text-left flex items-center justify-between gap-3 cursor-pointer ${
                paymentMethod === "whatsapp_order"
                  ? "border-[#25D366] bg-[#25D366]/5"
                  : "border-[#E5ECE0] bg-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <Image
                  src="/images/payments/whatsapp.svg"
                  alt="WhatsApp"
                  width={22}
                  height={22}
                />
                <div>
                  <p className="text-sm font-semibold text-[#111612]">
                    Confirm &amp; Pay via WhatsApp
                  </p>
                  <p className="text-xs text-[#5A655C]">
                    Logs your order reference &amp; opens WhatsApp
                  </p>
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5 bg-[#F7FAF2] border border-[#E5ECE0] p-6 space-y-5 sticky top-24">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold tracking-[0.18em] uppercase">
              Order Summary ({bagSummary.totalSets})
            </h2>
            <span
              className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                bagSummary.isWholesale
                  ? "bg-[#B8E639] text-[#111612]"
                  : "bg-white text-[#111612] border border-[#E5ECE0]"
              }`}
            >
              {bagSummary.pricingTier} rate
            </span>
          </div>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => {
              const unit = bagSummary.isWholesale
                ? item.wholesalePrice
                : item.retailPrice;
              return (
                <div
                  key={`${item.productId}-${item.size}`}
                  className="flex items-center gap-3 pb-3 border-b border-[#E5ECE0]"
                >
                  <div className="relative w-12 h-14 overflow-hidden bg-white border border-[#E5ECE0] shrink-0">
                    <Image
                      src={item.rackImage}
                      alt={item.name}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{item.name}</p>
                    <p className="text-[11px] text-[#5A655C]">
                      Size {item.size} × {item.quantity}
                    </p>
                  </div>
                  <span className="text-xs font-semibold">
                    {formatGHS(unit * item.quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Promo Code */}
          <div className="space-y-1.5">
            <div className="flex gap-2">
              <input
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="Promo code"
                className="flex-1 px-3.5 py-2 border border-[#E5ECE0] bg-white text-xs font-semibold uppercase focus:outline-none focus:border-[#4A730B]"
              />
              <button
                type="button"
                onClick={() => setAppliedPromoCode(promoInput)}
                className="px-4 py-2 bg-[#111612] text-white text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
              >
                Apply
              </button>
            </div>
            {appliedPromoCode && (
              <p
                className={`text-[11px] font-medium ${
                  promoEval.valid ? "text-[#4A730B]" : "text-red-600"
                }`}
              >
                {promoEval.message}
              </p>
            )}
          </div>

          <div className="space-y-2 text-xs pt-1">
            <div className="flex justify-between">
              <span className="text-[#5A655C]">Subtotal</span>
              <span className="font-semibold">
                {formatGHS(bagSummary.subtotal)}
              </span>
            </div>
            {bagSummary.savings > 0 && (
              <div className="flex justify-between text-[#4A730B] font-semibold">
                <span>Wholesale Savings</span>
                <span>-{formatGHS(bagSummary.savings)}</span>
              </div>
            )}
            {promoDiscount > 0 && (
              <div className="flex justify-between text-[#4A730B] font-semibold">
                <span>Promo ({promoEval.code})</span>
                <span>-{formatGHS(promoDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-[#5A655C]">
                {deliveryType === "pickup"
                  ? "Showroom Pickup"
                  : `Delivery (${region})`}
              </span>
              <span className="font-semibold text-right text-[#111612]">
                {deliveryType === "pickup"
                  ? settings.city
                  : "Confirmed on order"}
              </span>
            </div>
            <div className="pt-3 border-t border-[#E5ECE0] flex justify-between items-baseline text-base font-semibold text-[#111612]">
              <span>Total to Pay</span>
              <span className="text-xl">{formatGHS(grandTotal)}</span>
            </div>
            {deliveryType === "delivery" && (
              <p className="text-[11px] text-[#5A655C] leading-snug">
                Outfit total only. Delivery fee is not free and will be
                communicated directly when your order is confirmed.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-4 text-[11px] tracking-[0.18em] uppercase font-bold transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2 ${
              paymentMethod === "whatsapp_order"
                ? "bg-[#25D366] text-white hover:brightness-95"
                : "bg-[#111612] text-[#B8E639] hover:bg-[#1E2720]"
            }`}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading
              ? paymentMethod === "whatsapp_order"
                ? "Creating Order..."
                : "Connecting to Paystack..."
              : paymentMethod === "whatsapp_order"
              ? `Confirm Order on WhatsApp · ${formatGHS(grandTotal)}`
              : `Pay ${formatGHS(grandTotal)} with Paystack`}
          </button>

          <p className="text-[11px] text-[#5A655C] flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#4A730B]" />
            Secured by Paystack Ghana
          </p>
        </div>
      </form>
    </div>
  );
}
