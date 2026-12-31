"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { COMPARE_MAX, toggleCompare, useCompare, type CompareKind } from "./compare-store";
import { cx } from "./ui";

/** Small "Compare" tick that sits over a listing card's photo (outside the card's link). */
export function CompareToggle({ kind, id, className }: { kind: CompareKind; id: string; className?: string }) {
  const on = useCompare()[kind].includes(id);
  const [full, setFull] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "Remove from compare" : "Add to compare"}
      onClick={() => {
        if (toggleCompare(kind, id) === "full") {
          setFull(true);
          setTimeout(() => setFull(false), 2200);
        }
      }}
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold shadow-sm ring-1 transition",
        on ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-ink ring-black/5 hover:ring-brand-400",
        className,
      )}
    >
      {on ? <Check className="h-3.5 w-3.5" strokeWidth={2.6} /> : <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />}
      {full ? `Max ${COMPARE_MAX}` : on ? "Comparing" : "Compare"}
    </button>
  );
}
