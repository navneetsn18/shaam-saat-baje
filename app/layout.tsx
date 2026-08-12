import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Baloo_2, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SITE } from "@/lib/site";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-sans", subsets: ["latin"], display: "swap" });
const baloo = Baloo_2({ variable: "--font-display", subsets: ["latin", "devanagari"], display: "swap" });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: SITE.tabTitle,
    template: `%s | ${SITE.tabTitle}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [
    "bollywood music online",
    "hindi songs non stop",
    "bollywood radio online free",
    "hindi music channel",
    "bollywood party songs",
    "listen to hindi songs online",
    "desi music station",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "music.radio_station",
    siteName: SITE.name,
    title: `${SITE.name} - Bollywood ${SITE.years}, on shuffle`,
    description: SITE.description,
    url: SITE.url,
    locale: SITE.locale,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE.name} - Bollywood ${SITE.years}, on shuffle`,
    description: SITE.description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  category: "music",
};

export const viewport: Viewport = {
  themeColor: "#0b0b0d",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${jakarta.variable} ${baloo.variable} ${mono.variable} h-full`}>
      <head>
        {/* The audio comes from YouTube; warming the connection shortens time to first note. */}
        <link rel="preconnect" href="https://www.youtube.com" />
        <link rel="preconnect" href="https://i.ytimg.com" />
        <link rel="preconnect" href="https://is1-ssl.mzstatic.com" />
      </head>
      <body className="min-h-full">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
