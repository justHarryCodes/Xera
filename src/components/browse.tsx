import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";

/** Shared page frame for marketplace browsing: title, sticky search bar, results. */
/** Plain page title with an optional link to the sibling list. */
export function BrowseTitle({ title, cross }: { title: string; cross?: { href: string; label: string } }) {
  return (
    <div className="flex items-end justify-between gap-3 pt-5 sm:pt-8">
      <h1 className="font-display text-xl font-bold sm:text-2xl">{title}</h1>
      {cross && (
        <Link href={cross.href} className="group inline-flex items-center gap-1 text-sm font-semibold text-stone-600 hover:text-ink">
          {cross.label} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export function BrowseLayout({
  title,
  cross,
  header,
  bar,
  children,
}: {
  title: string;
  cross?: { href: string; label: string };
  /** Replaces the plain title (e.g. a trade's header). */
  header?: ReactNode;
  bar: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="container-page pb-12">
      {header ?? <BrowseTitle title={title} cross={cross} />}
      <div className="sticky top-[4.5rem] z-30 lg:top-20 -mx-4 mt-3 border-b border-transparent bg-white px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {bar}
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export function BarSkeleton() {
  return (
    <div>
      <div className="flex gap-2">
        <div className="h-12 flex-1 animate-pulse rounded-xl bg-white" />
        <div className="h-12 w-12 animate-pulse rounded-xl bg-white sm:w-28" />
      </div>
      <div className="mt-3 h-9 w-48 animate-pulse rounded-full bg-sand-deep" />
    </div>
  );
}

export function ResultCount({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-sm text-stone-500">{children}</p>;
}
