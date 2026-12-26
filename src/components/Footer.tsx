"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppLink, formatGHS } from "@/lib/ghana";

export function Footer() {
  const pathname = usePathname();
  const { settings } = useStore();

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <footer className="bg-[#111612] text-white mt-24 border-t border-[#B8E639]/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 md:grid-cols-4 gap-10">
        {/* Brand */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="relative w-11 h-11 overflow-hidden border border-[#B8E639]/50">
              <Image
                src="/images/brand/derbys-monogram.svg"
                alt="Derby's Collection Monogram"
                fill
                sizes="44px"
                className="object-cover"
              />
            </div>
            <div>
              <p className="font-display text-xl tracking-[0.22em] font-semibold">
                DERBY&apos;S
              </p>
              <p className="text-[9px] tracking-[0.38em] text-[#B8E639] uppercase font-semibold">
                COLLECTION
              </p>
            </div>
          </div>
          <p className="text-xs text-white/65 leading-relaxed">
            Curated statement men&apos;s two-piece co-ords in sizes L to 3XL.
            Retail ({formatGHS(settings.defaultRetailPrice)}) &amp; Wholesale (
            {formatGHS(settings.defaultWholesalePrice)} from{" "}
            {settings.wholesaleMinSets}+ sets) with fast delivery across all 16
            regions of Ghana.
          </p>
        </div>

        {/* Shop Links */}
        <div>
          <h4 className="text-[11px] tracking-[0.2em] uppercase text-[#B8E639] font-semibold mb-4">
            Shop
          </h4>
          <ul className="space-y-2.5 text-xs text-white/75">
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
                Wholesale &amp; Bulk Orders ({formatGHS(settings.defaultWholesalePrice)})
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
          <h4 className="text-[11px] tracking-[0.2em] uppercase text-[#B8E639] font-semibold mb-4">
            Customer Care
          </h4>
          <ul className="space-y-2.5 text-xs text-white/75">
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
                Owner Phone Dashboard
              </Link>
            </li>
          </ul>
        </div>

        {/* Ghana Payments */}
        <div>
          <h4 className="text-[11px] tracking-[0.2em] uppercase text-[#B8E639] font-semibold mb-4">
            Ghana Payments Accepted
          </h4>
          <div className="flex flex-wrap items-center gap-2">
            <div className="h-8 px-1.5 rounded-lg bg-white flex items-center">
              <Image
                src="/images/payments/mtn-momo.jpg"
                alt="MTN MoMo"
                width={42}
                height={26}
                className="object-contain h-6 w-auto rounded"
              />
            </div>
            <div className="h-8 px-1.5 rounded-lg bg-white flex items-center">
              <Image
                src="/images/payments/telecel-cash.jpg"
                alt="Telecel Cash"
                width={46}
                height={26}
                className="object-contain h-6 w-auto"
              />
            </div>
            <div className="h-8 px-1.5 rounded-lg bg-white flex items-center">
              <Image
                src="/images/payments/airteltigo-money.webp"
                alt="AT Money"
                width={26}
                height={26}
                className="object-contain h-6 w-6"
              />
            </div>
            <Image
              src="/images/payments/visa.svg"
              alt="Visa"
              width={56}
              height={28}
              className="h-7 w-auto"
            />
            <Image
              src="/images/payments/mastercard.svg"
              alt="Mastercard"
              width={56}
              height={28}
              className="h-7 w-auto"
            />
          </div>
          <div className="mt-3 inline-flex items-center gap-2 bg-white/95 px-2.5 py-1 rounded-lg">
            <Image
              src="/images/payments/paystack.svg"
              alt="Secured by Paystack"
              width={86}
              height={26}
              className="h-6 w-auto"
            />
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 px-4 text-center text-[11px] text-white/45">
        © {new Date().getFullYear()} {settings.storeName}. All rights reserved.
        Built for Ghana Retail &amp; Wholesale Fashion.
      </div>
    </footer>
  );
}
