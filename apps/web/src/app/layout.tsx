import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { BRAND } from "@physio/shared";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_TITLE, SITE_URL } from "@/lib/site";
import "./globals.css";

const figtree = Figtree({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700"],
    variable: "--font-sans",
    display: "swap",
});

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: { default: SITE_TITLE, template: `%s | ${BRAND.name}` },
    description: SITE_DESCRIPTION,
    applicationName: BRAND.name,
    keywords: SITE_KEYWORDS,
    category: "health",
    manifest: "/manifest.webmanifest",
    icons: {
        icon: [{ url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" }, { url: "/brand/app-icon-192.png", sizes: "192x192", type: "image/png" }],
        apple: [{ url: "/brand/app-icon-192.png", sizes: "192x192" }],
    },
    openGraph: {
        siteName: BRAND.name,
        type: "website",
        locale: "en_NG",
        title: SITE_TITLE,
        description: SITE_DESCRIPTION,
    },
    twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    formatDetection: { telephone: false },
    // Paste the codes from Google Search Console / Bing Webmaster Tools into these env vars.
    verification: {
        ...(process.env.GOOGLE_SITE_VERIFICATION && { google: process.env.GOOGLE_SITE_VERIFICATION }),
        ...(process.env.BING_SITE_VERIFICATION && { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } }),
    },
};

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    themeColor: "#1b7d0e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en-NG" className={figtree.variable}>
            <body>{children}</body>
        </html>
    );
}
