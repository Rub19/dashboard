"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { tx } from "@/lib/tx";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { EASE_SNAP, SPRING_PRESS } from "@/lib/ease";
import { categoryCount, type Category, type Feature } from "./catalog";

const list = { animate: { transition: { staggerChildren: 0.035, delayChildren: 0.06 } } };
const row = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE_SNAP } },
};

export function ToggleSwitch({ on, pending, label, onChange }: { on: boolean; pending?: boolean; label: string; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={pending}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!on);
      }}
      className={cn(
        "relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
        pending ? "cursor-wait opacity-60" : "cursor-pointer",
        on ? "bg-[var(--success)]" : "bg-[var(--text-primary)]/15"
      )}
    >
      <motion.span className="absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow-sm" initial={false} animate={{ x: on ? 16 : 0 }} transition={SPRING_PRESS} />
    </button>
  );
}

export function StateLabel({ on }: { on: boolean }) {
  return (
    <span className="relative inline-flex h-5 w-14 items-center justify-end overflow-hidden text-[12.5px]">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={on ? "on" : "off"}
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -12, opacity: 0 }}
          transition={{ duration: 0.22, ease: EASE_SNAP }}
          className={on ? "font-medium text-[var(--success)]" : "text-[var(--text-muted)]"}
        >
          {on ? tx("Allumé") : tx("Éteint")}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function FeatureBar({ backLabel, onBack, title, on, pending, onToggle, extra }: { backLabel: string; onBack: () => void; title: string; on?: boolean; pending?: boolean; onToggle?: (next: boolean) => void; extra?: ReactNode }) {
  const { reduced } = useMotionPref();
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_SNAP }}
      className="mb-6 flex flex-wrap items-center justify-between gap-3"
    >
      <button
        type="button"
        onClick={onBack}
        className="group inline-flex h-9 items-center gap-1.5 rounded-xl pl-1.5 pr-3 text-[13px] font-semibold text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--text-primary)]/[0.05] hover:text-[var(--text-primary)]"
      >
        <ChevronLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
        {backLabel}
      </button>
      <span className="flex items-center gap-4">
        {extra}
        {typeof on === "boolean" && onToggle && (
          <span className="flex items-center gap-3 rounded-2xl border border-[var(--panel-border)] py-1.5 pl-3 pr-2">
            <StateLabel on={on} />
            <ToggleSwitch on={on} pending={pending} label={tx(on ? "Éteindre {name}" : "Allumer {name}", { name: title })} onChange={onToggle} />
          </span>
        )}
      </span>
    </motion.div>
  );
}

interface CategoryScreenProps {
  category: Category;
  status: Record<string, boolean>;
  pendingIds: Set<string>;
  onToggle: (moduleId: string, enabled: boolean) => void;
  onOpen: (feature: Feature) => void;
}

export default function CategoryScreen({ category, status, pendingIds, onToggle, onOpen }: CategoryScreenProps) {
  const { reduced } = useMotionPref();
  const count = categoryCount(category, status);

  return (
    <div className="mx-auto w-full max-w-4xl">
      <motion.header initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE_SNAP }}>
        <h1 className="botsite-display text-4xl font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--text-primary)] sm:text-[44px]">{tx(category.title)}</h1>
        <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-[var(--text-muted)] sm:text-base">
          {tx(category.lead)}
          {count.total > 0 && <> {tx("{on} sur {total} allumées.", { on: count.on, total: count.total })}</>}
        </p>
      </motion.header>

      <motion.ul variants={list} initial={reduced ? false : "initial"} animate="animate" className="mt-8 border-b border-[var(--panel-border)]">
        {category.features.map((feature) => {
          const known = feature.toggle ? status[feature.toggle] : undefined;
          const on = known === true;
          const Icon = feature.icon;
          return (
            <motion.li key={feature.id} variants={row} className="border-t border-[var(--panel-border)]">
              <div
                role="button"
                tabIndex={0}
                onClick={() => onOpen(feature)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpen(feature);
                  }
                }}
                className="group -mx-3 grid cursor-pointer grid-cols-[40px_1fr_auto] items-center gap-4 rounded-2xl px-3 py-4 outline-none transition-colors duration-150 hover:bg-[var(--text-primary)]/[0.035] focus-visible:bg-[var(--text-primary)]/[0.05] sm:grid-cols-[40px_1fr_auto_auto]"
              >
                <span
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-200",
                    on ? "bg-[var(--success)]/12 text-[var(--success)]" : "bg-[var(--text-primary)]/[0.06] text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                  )}
                >
                  <Icon className="h-[19px] w-[19px]" strokeWidth={1.8} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-[var(--text-primary)]">{tx(feature.title)}</span>
                  <span className="mt-0.5 block text-[13.5px] leading-snug text-[var(--text-muted)]">{tx(feature.desc)}</span>
                </span>
                {typeof known === "boolean" ? (
                  <span className="flex items-center gap-3">
                    <span className="hidden sm:inline-flex">
                      <StateLabel on={on} />
                    </span>
                    <ToggleSwitch on={on} pending={pendingIds.has(feature.toggle!)} label={tx(on ? "Éteindre {name}" : "Allumer {name}", { name: tx(feature.title) })} onChange={(next) => onToggle(feature.toggle!, next)} />
                  </span>
                ) : (
                  <span className="hidden sm:block" />
                )}
                <span className="col-span-3 flex justify-end sm:col-span-1">
                  <span className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--panel-border)] px-3.5 text-[13px] font-semibold text-[var(--text-primary)] transition-colors duration-150 group-hover:border-[var(--text-primary)]/25">
                    {tx("Régler")}
                    <ChevronRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </span>
              </div>
            </motion.li>
          );
        })}
      </motion.ul>
    </div>
  );
}
