import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { AccountButton, AccountButtonFallback } from "@/components/account-button";
import { FindMenu, FindTrigger } from "@/components/find-menu";
import { CompareTray } from "@/components/compare-tray";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { RightRail } from "@/components/right-rail";
import { MobileTabBarFallback } from "@/components/site-nav";
import { Sidebar, SidebarFallback } from "@/components/sidebar";
import { getAllCategories, getAllTrades, getStates, treeOptions } from "@/server/lookups";
import { Logo } from "@/components/ui";
import { NavAutoHide } from "@/components/nav-autohide";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Xera: artisans, contractors & building materials", template: "%s · Xera" },
  description:
    "Find verified artisans, contractors and building material vendors near you, anywhere in Nigeria.",
  // Phones must not turn numbers, emails or addresses in member-written text into tappable links.
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-NG"
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">
        {/* Reads the URL, so it streams in after prerendering. */}
        <Suspense fallback={null}><NavAutoHide /></Suspense>
        <header data-autohide="top" className="sticky top-0 z-40 border-b border-line bg-white">
          <div className="container-page grid h-[4.5rem] grid-cols-[1fr_auto_1fr] items-center gap-3 lg:h-20 lg:max-w-none lg:px-6">
            <div className="justify-self-start">
              <Suspense fallback={<FindTrigger />}>
                <HeaderFind />
              </Suspense>
            </div>
            <Link href="/" aria-label="Xera home" className="shrink-0">
              <Logo />
            </Link>
            <div className="justify-self-end">
              <Suspense fallback={<AccountButtonFallback />}>
                <AccountButton />
              </Suspense>
            </div>
          </div>
        </header>

        <div className="flex flex-1">
          {/* Desktop only: phones and tablets use the bottom tab bar. */}
          <aside className="hidden w-64 shrink-0 border-r border-line bg-white lg:block">
            <div className="no-scrollbar sticky top-20 h-[calc(100dvh-5rem)] overflow-y-auto">
              <Suspense fallback={<SidebarFallback />}>
                <Sidebar />
              </Suspense>
            </div>
          </aside>
          <main className="min-w-0 flex-1">{children}</main>
            <Suspense fallback={null}>
              <RightRail />
            </Suspense>
        </div>

        <SiteFooter />
        <Suspense fallback={null}>
          <CompareTray />
        </Suspense>
        <Suspense fallback={<MobileTabBarFallback />}>
          <MobileTabBar />
        </Suspense>
      </body>
    </html>
  );
}

/** The Find menu needs the area, trade and category lists (all cached). */
async function HeaderFind() {
  const [states, trades, categories] = await Promise.all([getStates(), getAllTrades(), getAllCategories()]);
  return <FindMenu states={states} trades={treeOptions(trades)} categories={treeOptions(categories)} />;
}

function SiteFooter() {
  const cols = [
    { title: "Find", links: [["Artisans near you", "/artisans"], ["Contractors", "/contractors"], ["Building materials", "/search"]] },
    { title: "Grow with us", links: [["Join as an artisan", "/login"], ["Join as a contractor", "/login"], ["List your store", "/login"]] },
  ] as const;
  return (
    <footer className="relative overflow-hidden bg-ink pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-stone-400 lg:pb-0">
      <div className="container-page relative grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo dark />
          <p className="mt-4 max-w-sm text-sm">Artisans, contractors and building materials across Nigeria.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="text-xs font-semibold tracking-[0.16em] text-stone-200 uppercase">{c.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {c.links.map(([label, href]) => (
                <li key={label}>
                  <Link href={href} className="transition hover:text-white">{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="relative border-t border-white/10">
        <div className="container-page flex flex-wrap items-center justify-between gap-2 py-5 text-xs">
          <span>© Xera. Made in Nigeria, for Nigeria.</span>
          <span>Phone numbers are shared only with signed-in members.</span>
        </div>
      </div>
    </footer>
  );
}
