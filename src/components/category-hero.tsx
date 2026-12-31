import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { CategoryIcon } from "./category-icons";
import { cx } from "./ui";

export type HeroFact = { icon: LucideIcon | null; text: string; star?: boolean };
export type HeroChip = { href: string; name: string; label: string; count?: number; active: boolean };

/**
 * Header shared by trade and material category pages: breadcrumb, round icon,
 * title, description, real numbers, an action on the right, and a row of
 * neighbouring categories.
 */
export function CategoryHero({
  crumbs, icon, eyebrow, title, blurb, facts, aside, chips,
}: {
  crumbs: { href?: string; label: string }[];
  icon: string;
  eyebrow: string;
  title: string;
  blurb: string;
  facts: HeroFact[];
  aside?: React.ReactNode;
  chips: HeroChip[];
}) {
  return (
    <div className="pt-4 sm:pt-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-stone-500">
        {crumbs.map((c, i) => (
          <span key={`${c.label}-${i}`} className="inline-flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3 w-3" />}
            {c.href ? (
              <Link href={c.href} className="hover:text-ink">{c.label}</Link>
            ) : (
              <span aria-current="page" className="font-medium text-ink">{c.label}</span>
            )}
          </span>
        ))}
      </nav>

      <div className="mt-3 flex flex-col gap-4 border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-4">
          <span className="shrink-0 rounded-full border-2 border-brand-500 p-[3px]">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-700 sm:h-16 sm:w-16">
              <CategoryIcon name={icon} className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={1.75} />
            </span>
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wide text-brand-700 uppercase">{eyebrow}</p>
            <h1 className="font-display text-xl leading-tight font-bold sm:text-2xl">{title}</h1>
            <p className="mt-1 text-[13px] text-stone-600 sm:text-sm">{blurb}</p>
            {facts.length > 0 && (
              <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
                {facts.map((f) => (
                  <li key={f.text} className="inline-flex items-center gap-1.5">
                    {f.icon && <f.icon className={cx("h-3.5 w-3.5", f.star ? "fill-amber-400 text-amber-400" : "text-stone-400")} />}
                    {f.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {aside && <div className="shrink-0 self-start sm:self-center">{aside}</div>}
      </div>

      {chips.length > 1 && (
        <ul className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0">
          {chips.map((t) => (
            <li key={t.href} className="shrink-0">
              <Link
                href={t.href}
                aria-current={t.active ? "page" : undefined}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition",
                  t.active ? "border-ink bg-ink text-white" : "border-line bg-white text-stone-700 hover:border-brand-300 hover:text-ink",
                )}
              >
                <CategoryIcon name={t.name} className={cx("h-3.5 w-3.5", t.active ? "text-white" : "text-brand-600")} />
                {t.label}
                {t.count != null && <span className={t.active ? "text-white/60" : "text-stone-400"}>{t.count}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Numbered tip cards under a heading ("Before you hire", "Before you buy"). */
export function TipCards({ title, tips }: { title: string; tips: { title: string; text: string }[] }) {
  return (
    <section>
      <h2 className="font-display text-lg font-bold sm:text-xl">{title}</h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {tips.map((t, i) => (
          <li key={t.title} className="border border-line bg-white p-4">
            <span className="font-display text-sm font-bold text-brand-600">{String(i + 1).padStart(2, "0")}</span>
            <p className="mt-1 text-sm font-semibold">{t.title}</p>
            <p className="mt-0.5 text-[13px] text-stone-600">{t.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Eyebrow + heading + "see all" link above a shelf. */
export function ShelfHead({ eyebrow, title, link }: { eyebrow: string; title: string; link?: { href: string; label: string } }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-brand-700 uppercase">{eyebrow}</p>
        <h2 className="font-display text-lg font-bold sm:text-xl">{title}</h2>
      </div>
      {link && (
        <Link href={link.href} className="group inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-stone-600 hover:text-ink">
          {link.label} <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}
