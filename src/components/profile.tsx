import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ImageOff } from "lucide-react";

export type Stat = { icon: React.ComponentType<{ className?: string }>; label: string; value: ReactNode };

/** Shared layout for public profiles: cover, identity, sticky contact card, sections. */
export function ProfileShell({
  back,
  avatar,
  square = false,
  title,
  badges,
  subtitle,
  notice,
  stats,
  contact,
  children,
}: {
  back: { href: string; label: string };
  avatar: ReactNode;
  square?: boolean;
  title: string;
  badges?: ReactNode;
  subtitle?: ReactNode;
  notice?: ReactNode;
  stats: Stat[];
  contact: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="container-page py-5 sm:py-8">
      <Link href={back.href} className="group inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" /> {back.label}
      </Link>

      <div className="relative mt-4 h-28 overflow-hidden rounded-[1.75rem] bg-ink sm:h-40">
        <div className="absolute -top-16 -right-10 h-56 w-56 rounded-full bg-brand-600/50 blur-3xl" />
        <div className="absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-amber-400/20 blur-3xl" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:gap-8">
        <header className="-mt-12 px-1 sm:-mt-14 sm:px-6 lg:col-start-1">
          <div className={`inline-block bg-sand p-1.5 ${square ? "rounded-[1.4rem]" : "rounded-full"}`}>{avatar}</div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-bold sm:text-4xl">{title}</h1>
            {badges}
          </div>
          {subtitle && <div className="mt-1.5">{subtitle}</div>}
          {notice && <div className="mt-4">{notice}</div>}
        </header>

        <aside className="lg:sticky lg:top-28 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-6 lg:self-start">
          <div className="card overflow-hidden">
            <dl className="grid grid-cols-2 divide-x divide-y divide-line border-b border-line">
              {stats.map((s) => (
                <div key={s.label} className="p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
                    <s.icon className="h-3.5 w-3.5" /> {s.label}
                  </dt>
                  <dd className="mt-1 text-[15px] leading-snug font-semibold">{s.value}</dd>
                </div>
              ))}
            </dl>
            <div className="p-5">{contact}</div>
          </div>
        </aside>

        <div className="space-y-4 lg:col-start-1">{children}</div>
      </div>
    </div>
  );
}

export function PortfolioGrid({
  items,
  emptyText,
  imageUrl,
}: {
  items: { id: string; title: string; imageKeys: string[]; locationText: string | null }[];
  emptyText: string;
  imageUrl: (key: string) => string;
}) {
  if (!items.length) {
    return (
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-line bg-sand/60 p-5 text-sm text-stone-500">
        <ImageOff className="h-5 w-5 text-stone-400" /> {emptyText}
      </div>
    );
  }
  return (
    <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((p) => (
        <li key={p.id} className="group">
          <div className="aspect-[4/3] overflow-hidden rounded-xl bg-sand-deep">
            {p.imageKeys[0] && (
              // eslint-disable-next-line @next/next/no-img-element -- R2 CDN
              <img
                src={imageUrl(p.imageKeys[0])}
                alt={p.title}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            )}
          </div>
          <div className="mt-2 truncate text-sm font-semibold">{p.title}</div>
          {p.locationText && <div className="truncate text-xs text-stone-500">{p.locationText}</div>}
        </li>
      ))}
    </ul>
  );
}
