import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { NavLinks } from "@/components/NavLinks";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "AltShot",
    template: "%s · AltShot",
  },
  description:
    "Walden Wednesday Warriors — Club Walden’s indoor alternate-shot league in Aurora, OH. Public board, no login.",
  applicationName: "AltShot",
};

export const viewport: Viewport = {
  themeColor: "#34382C",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${outfit.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <div className="h-1 bg-gold" />
        <header className="sticky top-0 z-30 border-b border-gold/30 bg-olive/95 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="mx-auto w-full max-w-3xl px-4 pt-3">
            <Link href="/" className="flex items-center gap-3">
              <Image
                src="/logo.png"
                alt="Wednesday Night Golf League: a winking golf ball, a whiskey, and a vape."
                width={256}
                height={256}
                priority
                className="h-12 w-12 rounded-md"
              />
              <span className="min-w-0">
                <span className="block font-display text-[1.7rem] leading-none text-gold">AltShot</span>
                <span className="mt-1 block truncate text-xs text-muted">
                  Walden Wednesday · Aurora, OH
                </span>
              </span>
            </Link>
            <div className="mt-3 pb-3">
              <Suspense fallback={<NavLinks pathname={null} />}>
                <Nav />
              </Suspense>
            </div>
          </div>
        </header>
        <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">{children}</div>
        <footer className="border-t border-line">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 text-sm leading-6 text-muted">
            <p className="font-display text-xl text-cream">AltShot</p>
            <p>Walden Wednesday Warriors · Club Walden, Aurora, OH.</p>
            <p>A 10:04 Labs board for the league. The golf shop runs the show. This page just reads the card.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
