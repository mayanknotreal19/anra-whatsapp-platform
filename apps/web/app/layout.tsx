import type { Metadata } from "next";
import localFont from "next/font/local";
import { AppFrame } from "./components/app-frame";
import "./globals.css";
import "./workspace.css";
import "./tables.css";
import "./forms.css";
import "./metrics.css";
import "./motion.css";
import "./living-global.css";
import "./typography.css";
import "./status.css";

const manrope = localFont({ src: "../../../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2", variable: "--font-anra-sans", display: "swap", weight: "200 800" });
const newsreader = localFont({ src: "../../../node_modules/@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2", variable: "--font-anra-serif", display: "swap", weight: "200 800" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_WEB_ORIGIN ?? "https://anraweb-production.up.railway.app"),
  title: "Anra | WhatsApp marketing and AI replies",
  description:
    "Run WhatsApp campaigns, answer customers and track leads in one workspace built for Indian businesses.",
  openGraph: { title: "Anra | WhatsApp marketing and AI replies", description: "Campaigns, customer conversations and leads in one workspace.", type: "website" },
  manifest: "/manifest.webmanifest",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className={`${manrope.variable} ${newsreader.variable}`}>
        <AppFrame>{children}</AppFrame>
      </body>
    </html>
  );
}
