import type { Metadata, Viewport } from "next";

export const viewport: Viewport = {
  themeColor: "#111612",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Derby's Admin — Owner Dashboard",
  description:
    "Secure standalone management app for Derby's Collection orders, inventory, customers, and Paystack settings.",
  manifest: "/admin-manifest.webmanifest",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
  appleWebApp: {
    capable: true,
    title: "Derby's Admin",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/admin-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/admin-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/admin-icon-180.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
