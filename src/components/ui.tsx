import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { BadgeCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { initials } from "@/lib/format";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/** The Xera logo: an X stacked from building blocks (yellow keystone) joined to a hand-drawn "era".
 *  Source drawing: docs/brand/logo-concepts/xera-blocks.svg. Drawn inline so it stays sharp and needs no font. */
const X_BLOCKS: [number, number][] = [[0, 0], [4, 0], [1, 1], [3, 1], [2, 2], [1, 3], [3, 3], [0, 4], [4, 4]];
const ERA_PATH =
  "M94,70 H138 A22,22 0 1 0 132.9,84.1 M162,100 V70 A22,22 0 0 1 184,48 H190 M250,70 A22,22 0 1 0 206,70 A22,22 0 1 0 250,70 M250,40 V100";

export function Logo({ dark = false, className }: { dark?: boolean; className?: string }) {
  return (
    <svg viewBox="-4 14 266 92" className={cx("h-7 w-auto shrink-0 sm:h-8 lg:h-9", className)} aria-hidden>
      {X_BLOCKS.map(([c, r]) => (
        <rect key={`${c}-${r}`} x={c * 16 + 1} y={20 + r * 16 + 1} width="14" height="14" rx="2.5"
          className={c === 2 && r === 2 ? "fill-accent-500" : dark ? "fill-white" : "fill-ink"} />
      ))}
      <path d={ERA_PATH} fill="none" strokeWidth="16" strokeLinecap="butt" strokeLinejoin="round"
        className={dark ? "stroke-white" : "stroke-ink"} />
    </svg>
  );
}

/** Placeholder background for a card or avatar with no photo: plain black, no gradients. */
export const tone = () => "bg-ink";

/** Photo if we have one, else white initials on black. */
export function Avatar({
  name,
  src,
  size = "md",
  square = false,
}: {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  square?: boolean;
}) {
  const dims = {
    sm: "h-9 w-9 text-sm",
    md: "h-14 w-14 text-base sm:h-16 sm:w-16 sm:text-lg",
    lg: "h-20 w-20 text-2xl",
    xl: "h-24 w-24 text-3xl sm:h-28 sm:w-28",
  }[size];
  return (
    <div
      className={cx(
        "relative flex shrink-0 items-center justify-center overflow-hidden font-display font-bold text-white",
        "shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] ring-1 ring-black/5",
        square ? "rounded-2xl" : "rounded-full",
        tone(),
        dims,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- R2 CDN
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        initials(name)
      )}
    </div>
  );
}

export function VerifiedBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span className="badge-verified" title="Identity and documents checked by Xera">
      <BadgeCheck className="h-3.5 w-3.5" strokeWidth={2.4} />
      {!compact && "Verified"}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center sm:py-16">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
        {icon}
      </div>
      <p className="font-display mt-4 text-xl font-bold">{title}</p>
      {children && <p className="mt-1.5 max-w-md text-stone-600">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-8 flex items-center justify-between gap-3" aria-label="Pages">
      {page > 1 ? (
        <Link className="btn-outline btn-sm" href={href(page - 1)}>
          <ChevronLeft className="h-4 w-4" /> Previous
        </Link>
      ) : <span />}
      <span className="text-sm text-stone-500">
        Page <span className="font-semibold text-ink">{page}</span> of {pages}
      </span>
      {page < pages ? (
        <Link className="btn-outline btn-sm" href={href(page + 1)}>
          Next <ChevronRight className="h-4 w-4" />
        </Link>
      ) : <span />}
    </nav>
  );
}

/** Small "icon + text" fact used on cards and profiles. */
export function Fact({ icon: Icon, children, className }: { icon: React.ComponentType<{ className?: string }>; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5", className)}>
      <Icon className="h-4 w-4 shrink-0 text-stone-400" />
      <span>{children}</span>
    </span>
  );
}

/** Rounded white panel with an optional heading. */
export function Panel({ title, children, className, ...rest }: { title?: ReactNode } & ComponentProps<"section">) {
  return (
    <section className={cx("card p-5 sm:p-6", className)} {...rest}>
      {title && <h2 className="font-display text-lg font-bold">{title}</h2>}
      {children}
    </section>
  );
}
