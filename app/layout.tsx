import type { Metadata, Viewport } from "next";
import { GameProvider } from "@/components/GameProvider";
import { SocialProvider } from "@/components/social/SocialProvider";
import { PwaSetup } from "@/components/ui/InstallApp";
import "./globals.css";

export const metadata: Metadata = {
  title: "Main Quest",
  description: "Your main character era starts here. Ten pixel worlds to race, battle, hunt and build in, while you level up real-life wellbeing skills. Not a diagnostic tool or treatment.",
  manifest: "/manifest.webmanifest",
  // installed on an iPhone or iPad: full screen, with the game's own icon and name
  appleWebApp: { capable: true, title: "Main Quest", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2b2436",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Fonts load in the browser; if unavailable, the CSS fallbacks are used. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Pixelify+Sans:wght@400..700&display=swap"
        />
      </head>
      <body className="min-h-screen">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 pixel-btn">
          Skip to content
        </a>
        <PwaSetup />
        <GameProvider>
          <SocialProvider>{children}</SocialProvider>
        </GameProvider>
      </body>
    </html>
  );
}
