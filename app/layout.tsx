import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { getLocale } from "@/lib/locale-server";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "TTDev · Chulalongkorn University",
    template: "%s · TTDev",
  },
  description: "Find and book meeting rooms at Chulalongkorn University.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={GeistSans.variable + " " + GeistMono.variable + " h-full antialiased"}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
