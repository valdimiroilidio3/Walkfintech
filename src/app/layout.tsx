import type { Metadata, Viewport } from "next";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "./globals.css";
import { MotionProvider } from "@/components/providers/MotionProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { THEME_STORAGE_KEY } from "@/lib/theme";

function resolveMetadataBase(): URL {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.WALK_APP_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : undefined);

  if (configured) {
    try {
      return new URL(configured);
    } catch {
      // Fallback below
    }
  }
  return new URL("https://walkfintech.vercel.app");
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: "WALK — Fintech Multimoeda",
    template: "%s · WALK",
  },
  description:
    "Plataforma fintech moderna para gerir contas multimoeda, câmbio transparente, transferências e cartões num só lugar.",
  applicationName: "WALK Fintech",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "WALK",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180" },
    ],
  },
  openGraph: {
    siteName: "WALK Fintech",
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "WALK Fintech",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "WALK — Fintech Multimoeda",
    description:
      "Plataforma fintech moderna para gerir contas multimoeda, câmbio transparente, transferências e cartões num só lugar.",
    images: ["/icon-512.png"],
  },
  keywords: [
    "WALK",
    "fintech",
    "multimoeda",
    "EUR",
    "USD",
    "GBP",
    "MZN",
    "cartão WALK",
    "transferências internacionais",
  ],
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F6F5" },
    { media: "(prefers-color-scheme: dark)", color: "#050706" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const THEME_INIT_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var v=localStorage.getItem(k);var d=v==='dark'||(v==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');document.documentElement.dataset.theme='dark';document.documentElement.style.colorScheme='dark';}else{document.documentElement.classList.remove('dark');document.documentElement.dataset.theme='light';document.documentElement.style.colorScheme='light';}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-walk-canvas text-walk-ink antialiased selection:bg-walk-forest selection:text-walk-white">
        <ThemeProvider>
          <MotionProvider>{children}</MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
