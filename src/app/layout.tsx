import type { Metadata, Viewport } from "next";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "./globals.css";
import { MotionProvider } from "@/components/providers/MotionProvider";

export const metadata: Metadata = {
  title: {
    default: "WALK — Money without borders.",
    template: "%s · WALK",
  },
  description:
    "Plataforma fintech global multimoeda (EUR, USD, GBP, MZN) para gerir contas, câmbio transparente, transferências e cartões com segurança.",
};

export const viewport: Viewport = {
  themeColor: "#003328",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT">
      <body className="min-h-screen bg-walk-white text-walk-ink antialiased">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
