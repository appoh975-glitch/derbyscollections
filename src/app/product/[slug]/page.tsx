import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStoreDb } from "@/lib/storage";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const db = await getStoreDb();
  const product = db.products.find((p) => p.slug === slug);
  if (!product) {
    return { title: "Outfit Not Found" };
  }

  return {
    title: `${product.name} — GH₵ ${product.retailPrice} (Wholesale GH₵ ${product.wholesalePrice})`,
    description: `${product.description} Available in sizes L–3XL across Ghana. Pay via Paystack MoMo or WhatsApp.`,
    openGraph: {
      title: `${product.name} | Derby's Collection`,
      description: `Retail GH₵ ${product.retailPrice} · Wholesale GH₵ ${product.wholesalePrice} (3+ sets) · Sizes L–3XL`,
      images: [
        {
          url: product.rackImage,
          width: 800,
          height: 1067,
          alt: product.name,
        },
      ],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await getStoreDb();
  const product = db.products.find((p) => p.slug === slug);
  if (!product) {
    notFound();
  }

  const siblings = db.products.filter(
    (p) => p.isActive && p.collection === product.collection
  );
  const related = db.products
    .filter((p) => p.isActive && p.id !== product.id && p.collection !== product.collection)
    .slice(0, 4);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: [`${siteUrl}${product.rackImage}`, `${siteUrl}${product.modelImage}`],
    description: product.description,
    brand: { "@type": "Brand", name: db.settings.storeName },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "GHS",
      lowPrice: product.wholesalePrice,
      highPrice: product.retailPrice,
      offerCount: 2,
      availability: "https://schema.org/InStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailClient
        product={product}
        siblings={siblings}
        related={related}
      />
    </>
  );
}
