import type { Metadata } from "next";
import "@fontsource-variable/anek-latin/standard.css";
import "@fontsource-variable/anek-devanagari/standard.css";
import "./globals.css";
import { Tilt } from "@/components/Tilt";
import { getLang } from "@/lib/i18n";

export const metadata: Metadata = {
  title: { default: "Mangalmurti Network", template: "%s | Mangalmurti Network" },
  description: "Fashion, groceries, electronics, beauty, kitchen, gifts, sports, baby care and cleaning from Mangalmurti Network.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={await getLang()}>
      <body>{children}<Tilt /></body>
    </html>
  );
}
