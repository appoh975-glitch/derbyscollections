import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StoreProvider } from "@/context/StoreContext";
import { Navbar } from "@/components/Navbar";
import { BagDrawer } from "@/components/BagDrawer";
import { ClosetDrawer } from "@/components/ClosetDrawer";
import { SearchModal } from "@/components/SearchModal";
import { QuickViewModal } from "@/components/QuickViewModal";
import { SizeGuideModal } from "@/components/SizeGuideModal";
import { Footer } from "@/components/Footer";
import { getStoreDb } from "@/lib/storage";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  themeColor: "#141414",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default:
      "Derby's Collection | Men's 2-Piece Co-ord Sets in Ghana (Retail GH₵ 270 · Wholesale GH₵ 240)",
    template: "%s | Derby's Collection Ghana",
  },
  description:
    "Derby's Collection interactive menswear showroom based in Kumasi, Abuakwa. Men's 2-piece co-ord sets in sizes L–3XL. Retail GH₵ 270, Wholesale GH₵ 240 (3+ sets). Pay with Paystack MoMo or WhatsApp. Nationwide Ghana delivery.",
  keywords: [
    "men's 2-piece sets Ghana",
    "men's co-ords Kumasi",
    "Derby's Collection Kumasi Abuakwa",
    "wholesale men's wear Ghana",
    "Derby's Collection Ghana",
    "luxury casual wear Ghana",
    "plus size men's wear Ghana L to 3XL",
    "Paystack MoMo fashion Ghana",
  ],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/images/brand/derbys-icon.png",
    apple: "/images/brand/derbys-icon.png",
  },
  openGraph: {
    type: "website",
    locale: "en_GH",
    siteName: "Derby's Collection",
    title: "Derby's Collection — Interactive Menswear Showroom (Ghana)",
    description:
      "Statement men's two-piece sets in sizes L–3XL. Retail GH₵ 270 · Wholesale GH₵ 240. Nationwide delivery across Ghana.",
    images: [
      {
        url: "/images/brand/wholesale-atelier.jpg",
        width: 1200,
        height: 675,
        alt: "Derby's Collection Luxury Men's Two-Piece Co-ords",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Derby's Collection — Men's 2-Piece Co-ords (Ghana)",
    description:
      "Retail GH₵ 270 · Wholesale GH₵ 240 · Sizes L–3XL · Paystack MoMo & WhatsApp Checkout.",
    images: ["/images/brand/wholesale-atelier.jpg"],
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const db = await getStoreDb();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: db.settings.storeName,
    description: db.settings.tagline,
    url: SITE_URL,
    image: `${SITE_URL}/images/brand/wholesale-atelier.jpg`,
    logo: `${SITE_URL}/images/brand/derbys-icon.png`,
    priceRange: "GH₵ 240 - GH₵ 270",
    address: {
      "@type": "PostalAddress",
      addressLocality: db.settings.city,
      addressCountry: "GH",
    },
  };

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        {/* Meta Pixel Code (1098613323032406) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init', '1098613323032406');fbq('track', 'PageView');`,
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased overflow-x-clip max-w-full">
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            height="1"
            width="1"
            style={{ display: "none" }}
            src="https://www.facebook.com/tr?id=1098613323032406&ev=PageView&noscript=1"
            alt=""
          />
        </noscript>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <StoreProvider
          initialProducts={db.products}
          initialSettings={db.settings}
        >
          <Navbar />
          <main className="flex-1 w-full max-w-full overflow-x-clip">
            {children}
          </main>
          <Footer />
          <BagDrawer />
          <ClosetDrawer />
          <SearchModal />
          <QuickViewModal />
          <SizeGuideModal />
        </StoreProvider>
      </body>
    </html>
  );
}
