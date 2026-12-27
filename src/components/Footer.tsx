"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/context/StoreContext";
import { BuiltByRbtechs } from "@/components/BuiltByRbtechs";
import { buildWhatsAppLink, formatGHS } from "@/lib/ghana";

export function Footer() {
  const pathname = usePathname();
  const { settings } = useStore();

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <footer className="bg-[#111612] text-white mt-12 sm:mt-16 border-t border-[#B8E639]/40 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12 grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8">
        {/* Brand */}
        <div className="col-span-2 md:col-span-1 space-y-3">
          <div className="relative w-32 h-14">
            <Image
              src="/images/brand/derbys-logo-white.png"
              alt="Derby's Collection"
              fill
              sizes="128px"
              className="object-contain object-left"
            />
          </div>
          <p className="text-xs text-white/65 leading-relaxed">
            Statement men&apos;s 2-piece co-ords in sizes L–3XL. Retail (
            {formatGHS(settings.defaultRetailPrice)}) &amp; Wholesale (
            {formatGHS(settings.defaultWholesalePrice)} from{" "}
            {settings.wholesaleMinSets}+ sets). Based in{" "}
            <strong className="text-white/90">{settings.city}</strong> — we
            deliver nationwide across Ghana.
          </p>
        </div>

        {/* Shop Links */}
        <div>
          <h4 className="text-[10px] tracking-[0.2em] uppercase text-[#B8E639] font-semibold mb-3">
            Shop
          </h4>
          <ul className="space-y-2 text-xs text-white/75">
            <li>
              <Link href="/#showroom" className="hover:text-white">
                Interactive Showroom
              </Link>
            </li>
            <li>
              <Link href="/shop" className="hover:text-white">
                All 13 Co-ord Sets
              </Link>
            </li>
            <li>
              <Link href="/wholesale" className="hover:text-white">
                Wholesale ({formatGHS(settings.defaultWholesalePrice)})
              </Link>
            </li>
            <li>
              <Link href="/track" className="hover:text-white">
                Track Your Order
              </Link>
            </li>
          </ul>
        </div>

        {/* Customer Care */}
        <div>
          <h4 className="text-[10px] tracking-[0.2em] uppercase text-[#B8E639] font-semibold mb-3">
            Customer Care
          </h4>
          <ul className="space-y-2 text-xs text-white/75">
            <li>{settings.city} · Nationwide Delivery</li>
            <li>Sizes Stocked: L, XL, 2XL, 3XL</li>
            <li>
              <a
                href={buildWhatsAppLink(
                  settings.whatsappNumber,
                  `Hello ${settings.storeName}, I have a question about sizing / wholesale.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#25D366] hover:underline"
              >
                WhatsApp Concierge
              </a>
            </li>
            <li>
              <Link href="/admin" className="text-white/50 hover:text-white">
                Admin Dashboard
              </Link>
            </li>
          </ul>
        </div>

        {/* Ghana Payments */}
        <div className="col-span-2 md:col-span-1">
          <h4 className="text-[10px] tracking-[0.2em] uppercase text-[#B8E639] font-semibold mb-3">
            Ghana Payments Accepted
          </h4>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="h-7 px-1.5 rounded bg-white flex items-center">
              <Image
                src="/images/payments/mtn-momo.jpg"
                alt="MTN MoMo"
                width={38}
                height={22}
                className="object-contain h-5 w-auto rounded"
              />
            </div>
            <div className="h-7 px-1.5 rounded bg-white flex items-center">
              <Image
                src="/images/payments/telecel-cash.jpg"
                alt="Telecel Cash"
                width={42}
                height={22}
                className="object-contain h-5 w-auto"
              />
            </div>
            <div className="h-7 px-1.5 rounded bg-white flex items-center">
              <Image
                src="/images/payments/airteltigo-money.webp"
                alt="AT Money"
                width={22}
                height={22}
                className="object-contain h-5 w-5"
              />
            </div>
            <Image
              src="/images/payments/visa.svg"
              alt="Visa"
              width={48}
              height={24}
              className="h-6 w-auto"
            />
            <Image
              src="/images/payments/mastercard.svg"
              alt="Mastercard"
              width={48}
              height={24}
              className="h-6 w-auto"
            />
          </div>
          <div className="mt-2.5 inline-flex items-center gap-2 bg-white/95 px-2 py-1 rounded">
            <Image
              src="/images/payments/paystack.svg"
              alt="Secured by Paystack"
              width={80}
              height={22}
              className="h-5 w-auto"
            />
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 py-4 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 text-[11px] text-white/45">
          <span>
            © {new Date().getFullYear()} {settings.storeName} · {settings.city}. All
            rights reserved.
          </span>
          <BuiltByRbtechs
            siteName={settings.storeName || "Derby's Collection"}
            siteDomain="derbyscollection.vercel.app"
          />
        </div>
      </div>
    </footer>
  );
}
