import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://dawatul-islam-bd.vercel.app'),
  title: "New Muslim Support - Bangladesh",
  description: "Complete guide and support for new Muslims in Bangladesh",
  icons: {
    icon: "/images/DIBLogo.ico",
    apple: "/images/DIBLogo.png",
  },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1B4332",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: browser extensions (e.g. "Porda" adds
    // class="porda-no-blur") and LocaleDocumentAttributes change <html>
    // attributes before/after hydration. Only affects this tag's attributes.
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="min-h-screen bg-gray-50">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
