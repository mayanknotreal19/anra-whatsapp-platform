import type { Metadata } from "next";
import { AppFrame } from "./components/app-frame";
import "./globals.css";
import "./workspace.css";
import "./tables.css";
import "./forms.css";
import "./metrics.css";
import "./motion.css";
import "./living-global.css";

export const metadata: Metadata = {
  title: "Anra — WhatsApp marketing and AI replies",
  description:
    "Run WhatsApp campaigns, answer customers and track leads in one workspace built for Indian businesses.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <AppFrame>{children}</AppFrame>
      </body>
    </html>
  );
}
