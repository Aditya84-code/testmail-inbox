import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { InlineScript } from "@/components/theme/inline-script";
import { THEME_SCRIPT } from "@/components/theme/theme-script";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: "Testmail Inbox",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The inline script sets data-theme on <html> before paint, so React must accept
    // an attribute it didn't render. color-scheme comes from globals.css per theme.
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <head>
        <InlineScript html={THEME_SCRIPT} />
      </head>
      <body className="bg-canvas text-ink min-h-dvh antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
