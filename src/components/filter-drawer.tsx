"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MapPin, SlidersHorizontal, X } from "lucide-react";
import { cx } from "./ui";

const noopSubscribe = () => () => {};

/** Side panel that slides in (right by default) with all filters. Changes apply on "Show results". */
export function FilterDrawer({
  open,
  onClose,
  onApply,
  onClear,
  children,
  side = "right",
  title = "Filters",
  applyLabel = "Show results",
  header,
}: {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onClear: () => void;
  children: ReactNode;
  side?: "left" | "right";
  title?: string;
  applyLabel?: string;
  /** Pinned under the title, above the scrolling sections. */
  header?: ReactNode;
}) {
  const left = side === "left";
  const panel = useRef<HTMLDivElement>(null);
  // Portal to <body>: a parent with backdrop-filter or transform would otherwise trap `position: fixed`.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      before?.focus();
    };
  }, [open, onClose]);

  if (!mounted) return null;
  return createPortal(
    <div className={cx("fixed inset-0 z-50", !open && "pointer-events-none")} aria-hidden={!open} inert={!open}>
      <div
        onClick={onClose}
        className={cx("absolute inset-0 bg-ink/40 backdrop-blur-[2px] transition-opacity duration-300", open ? "opacity-100" : "opacity-0")}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cx(
          "absolute inset-y-0 flex w-full max-w-md flex-col bg-white outline-none",
          left ? "left-0" : "right-0",
          "transition-[transform,visibility] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
          open ? "visible translate-x-0 shadow-2xl" : cx("invisible", left ? "-translate-x-full" : "translate-x-full"),
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="btn-ghost h-10 w-10 px-0" aria-label={`Close ${title.toLowerCase()}`}>
            <X className="h-5 w-5" />
          </button>
        </div>
        {header && <div className="shrink-0 border-b border-line px-5 py-4">{header}</div>}
        <div className="flex-1 divide-y divide-line overflow-y-auto overscroll-contain">{children}</div>
        <div className="pb-safe shrink-0 border-t border-line bg-white">
          <div className="flex gap-3 p-4">
            <button type="button" onClick={onClear} className="btn-outline flex-1">Clear all</button>
            <button type="button" onClick={onApply} className="btn flex-[2]">{applyLabel}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="px-5 py-5">
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export function FilterButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="btn-outline relative h-12 shrink-0 rounded-xl px-4" aria-haspopup="dialog">
      <SlidersHorizontal className="h-[18px] w-[18px]" />
      <span className="hidden sm:inline">Filters</span>
      {count > 0 && (
        <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
          {count}
        </span>
      )}
    </button>
  );
}

/** Pill options that behave like radio buttons. */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Chip key={String(o.value)} active={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        "rounded-full border px-3.5 py-2 text-sm font-medium transition",
        active ? "border-ink bg-ink text-white" : "border-line bg-white text-stone-700 hover:border-stone-300",
      )}
    >
      {children}
    </button>
  );
}

type TreeOption = { id: number; label: string; depth: number };

/** A tree (trades, categories) as grouped chips: "All Finishing", then each child. */
export function TreeChips({
  options,
  value,
  onChange,
  anyLabel,
}: {
  options: TreeOption[];
  value: number | null;
  onChange: (v: number | null) => void;
  anyLabel: string;
}) {
  const groups: { root: TreeOption; children: TreeOption[] }[] = [];
  for (const o of options) {
    if (o.depth === 0) groups.push({ root: o, children: [] });
    else groups.at(-1)?.children.push(o);
  }
  const name = (o: TreeOption) => o.label.split(" › ").at(-1)!;
  return (
    <div className="space-y-4">
      <Chip active={value == null} onClick={() => onChange(null)}>{anyLabel}</Chip>
      {groups.map(({ root, children }) => (
        <div key={root.id}>
          <p className="mb-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">{name(root)}</p>
          <div className="flex flex-wrap gap-2">
            {children.length > 0 && (
              <Chip active={value === root.id} onClick={() => onChange(root.id)}>All {name(root).toLowerCase()}</Chip>
            )}
            {(children.length ? children : [root]).map((c) => (
              <Chip key={c.id} active={value === c.id} onClick={() => onChange(c.id)}>{name(c)}</Chip>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** An applied filter shown above results; × removes it. */
export function ActiveChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex h-9 items-center gap-1 rounded-full border border-line bg-white pr-1 pl-3.5 text-sm font-medium">
      {label}
      <button type="button" onClick={onRemove} className="flex h-7 w-7 items-center justify-center rounded-full text-stone-400 hover:bg-sand hover:text-ink" aria-label={`Remove ${label}`}>
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

/** Location pill: shows where results are for; opens the drawer to change it. */
export function LocationChip({ label, onClick }: { label: string | null; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "inline-flex h-9 max-w-full items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition",
        label ? "bg-ink text-white hover:bg-ink-soft" : "bg-brand-600 text-white hover:bg-brand-700",
      )}
    >
      <MapPin className="h-4 w-4 shrink-0" />
      <span className="truncate">{label ?? "Set your location"}</span>
    </button>
  );
}

/** A switch row inside the drawer. */
export function SwitchRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-sm text-stone-500">{hint}</span>}
      </span>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative h-6 w-11 shrink-0 rounded-full bg-stone-200 transition peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
    </label>
  );
}
