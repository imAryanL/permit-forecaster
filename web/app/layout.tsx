// This file wraps every page: it sets the fonts, the tab title, and the description.

import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { Barlow, Barlow_Condensed, Courier_Prime, Zilla_Slab } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";

// normal text
const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// headings and big numbers
const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["700"],
});

// the typed answers on the permit
const courierPrime = Courier_Prime({
  variable: "--font-courier-prime",
  subsets: ["latin"],
  weight: ["700"],
});

// the brickpermit logo
const zillaSlab = Zilla_Slab({
  variable: "--font-zilla-slab",
  subsets: ["latin"],
  weight: ["700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  // the home page uses default, and the city pages fill in %s
  title: {
    default: "How long does a building permit take? | brickpermit",
    template: "%s | brickpermit",
  },
  description:
    "Free building permit wait estimates for Miami, Orlando, Chicago, San Francisco and Austin, based on 654,574 real permits.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable} ${courierPrime.variable} ${zillaSlab.variable} antialiased`}>
      <body className="font-sans">
        {children}
        {/* free Vercel Web Analytics: counts visits and pages, no cookies, no personal data */}
        <Analytics />
      </body>
    </html>
  );
}
