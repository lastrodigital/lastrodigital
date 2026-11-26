import type { Metadata, Viewport } from "next";
import { Sansation } from "next/font/google";
import { siteConfig } from "@/config/site";
import "./globals.css";

const sansation = Sansation({
  variable: "--font-sansation",
  weight: ["400", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  // O Next não possui métricas de fallback para a Sansation.
  adjustFontFallback: false,
  fallback: ["system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  openGraph: {
    siteName: siteConfig.name,
    locale: siteConfig.locale,
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${sansation.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
