"use client";

import { useEffect, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { ChevronRight, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { useI18n } from "@/lib/hooks/useI18n";
import { EASE_SNAP, SPRING_PRESS } from "@/lib/ease";
import { useRaidMode } from "@/lib/hooks/useRaidMode";
import { cleanLogText, failingChecks, fetchLastScan, scoreColor, sinceLabel, type ScanCheck, type ScanResult } from "@/lib/discord/security-scan";
import { protectionCount } from "./console/ConsoleProtections";
import { CATEGORIES, categoryCount, type CategoryId } from "./console/catalog";
import type { ConsoleView } from "./HubSidebar";
import type { DiscordGuild } from "@/lib/hooks/useDiscordOAuth";
import { tx } from "@/lib/tx";

const BOT_API_URL = process.env.NEXT_PUBLIC_DISCORD_BOT_API || "";

interface GuildOverviewScreenProps {
  guild: DiscordGuild;
  moduleStatus?: Record<string, boolean>;
  onOpenSetup?: () => void;
  onOpenScan?: () => void;
  onOpenLogs?: () => void;
  onOpenView?: (view: ConsoleView, opts?: { logsTab?: "incidents" | "journal" | "channels" }) => void;
  onOpenCategory?: (id: CategoryId) => void;
}

const stage = { animate: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } } };
const rise = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0, transition: { duration: 0.42, ease: EASE_SNAP } } };

function CountUp({ value }: { value: number }) {
  const { reduced } = useMotionPref();
  const mv = useMotionValue(reduced ? value : 0);
  const shown = useTransform(mv, (v) => Math.round(v).toString());
  useEffect(() => {
    if (reduced) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration: 0.9, ease: EASE_SNAP });
    return () => controls.stop();
  }, [value, reduced, mv]);
  return <motion.span>{shown}</motion.span>;
}

function DoneMark({ done }: { done: boolean }) {
  return (
    <span className={cn("relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors duration-300", done ? "border-[var(--success)] bg-[var(--success)]" : "border-[var(--text-primary)]/20")}>
      {done && (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-[#06281c]" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <motion.path d="M3.5 8.5 6.5 11.5 12.5 4.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.25, ease: EASE_SNAP }} />
        </svg>
      )}
    </span>
  );
}

export default function GuildOverviewScreen({ guild, moduleStatus = {}, onOpenScan, onOpenLogs, onOpenView, onOpenSetup, onOpenCategory }: GuildOverviewScreenProps) {
  const i18n = useI18n();
  const { reduced } = useMotionPref();
  const { active: raidMode, busy: raidBusy, toggle: toggleRaid } = useRaidMode(guild.id);

  const [lastScan, setLastScan] = useState<ScanResult | null>(null);
  const [scanLoaded, setScanLoaded] = useState(false);
  const [logGap, setLogGap] = useState<string[]>([]);
  const [activity, setActivity] = useState<Array<{ id: string; title: string; createdAt: string; color?: string }> | null>(null);
  const [protections, setProtections] = useState<{ active: number; total: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchLastScan(guild.id)
      .then((r) => !cancelled && setLastScan(r))
      .catch(() => {})
      .finally(() => !cancelled && setScanLoaded(true));
    if (!BOT_API_URL) return;
    const get = (path: string) =>
      fetch(`${BOT_API_URL}/api/guilds/${guild.id}${path}`, { credentials: "include" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    get("/server/audit").then((d) => !cancelled && setActivity(Array.isArray(d?.logs) ? d.logs.slice(0, 5) : null));
    get("/server/log-coverage").then((d) => !cancelled && setLogGap(Array.isArray(d?.withoutChannel) ? d.withoutChannel : []));
    get("/protections").then((d) => {
      const c = protectionCount(d);
      if (!cancelled && c) setProtections(c);
    });
    return () => {
      cancelled = true;
    };
  }, [guild.id]);

  const goals = CATEGORIES.filter((c) => c.id !== "settings").map((c) => ({ category: c, count: categoryCount(c, moduleStatus) }));
  const allOn = goals.reduce((n, g) => n + g.count.on, 0);
  const allTotal = goals.reduce((n, g) => n + g.count.total, 0);

  const protectionsOn = (protections?.active ?? 0) > 0;
  const steps: Array<{ id: string; done: boolean; title: string; text: string; action: string; primary?: boolean; onClick?: () => void }> = [
    { id: "protections", done: protectionsOn, title: "Protéger le serveur contre les raids", text: "Bloque les vagues de comptes et annule les suppressions de salons ou de rôles.", action: "Activer les protections", primary: true, onClick: () => onOpenView?.("protections") },
    { id: "logs", done: protectionsOn && logGap.length === 0, title: "Choisir un salon pour les alertes", text: "Etho y note chaque sanction et chaque attaque bloquée.", action: "Choisir un salon", onClick: () => onOpenLogs?.() },
    { id: "welcome", done: moduleStatus.welcome === true, title: "Souhaiter la bienvenue aux nouveaux", text: "Un message avec une carte à leur nom dans le salon de ton choix.", action: "Régler l'accueil", onClick: () => onOpenView?.("welcome") },
    { id: "scan", done: Boolean(lastScan), title: "Faire un scan de sécurité", text: "Une note sur 100 et la liste de ce qu'il faut corriger.", action: "Lancer le scan", onClick: () => onOpenScan?.() },
    ...failingChecks(lastScan)
      .filter((c: ScanCheck) => c.severity === "important" && c.id !== "protections-log-channel")
      .slice(0, 2)
      .map((c: ScanCheck) => ({ id: `scan-${c.id}`, done: false, title: c.title, text: tx("Repéré par le dernier scan."), action: "Voir le détail", onClick: () => onOpenScan?.() })),
  ];
  const firstOpen = steps.findIndex((s) => !s.done);
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <motion.div variants={stage} initial={reduced ? false : "initial"} animate="animate" className="mx-auto w-full max-w-4xl">
      <motion.header variants={rise}>
        <h1 className="botsite-display text-4xl font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--text-primary)] sm:text-5xl">{guild.name}</h1>
        <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-[var(--text-muted)] sm:text-base">
          {tx("Ici tu choisis ce qu'Etho fait sur ton serveur. Tout est éteint au départ : allume seulement ce qui te sert.")}
        </p>
      </motion.header>

      <motion.dl variants={rise} className="mt-8 grid grid-cols-2 gap-x-8 gap-y-6 sm:flex sm:flex-wrap sm:gap-x-12">
        <div>
          <dt className="sr-only">{tx("Fonctions allumées")}</dt>
          <dd className="botsite-display text-[32px] font-bold leading-none tracking-[-0.03em] text-[var(--text-primary)] tabular-nums">
            {allTotal ? <CountUp value={allOn} /> : "—"}
          </dd>
          <dd className="mt-1.5 text-[13px] text-[var(--text-muted)]">{allTotal ? tx("fonctions allumées sur {total}", { total: allTotal }) : tx("fonctions allumées")}</dd>
        </div>
        <button type="button" onClick={onOpenScan} className="cursor-pointer text-left">
          <dt className="sr-only">{tx("Note de sécurité")}</dt>
          <dd className="botsite-display text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums" title={lastScan ? sinceLabel(lastScan.scannedAt) : undefined}>
            {lastScan ? (
              <>
                <span style={{ color: scoreColor(lastScan.score) }}>
                  <CountUp value={lastScan.score} />
                </span>
                <span className="text-[var(--text-muted)]"> / 100</span>
              </>
            ) : (
              <span className="text-[var(--text-muted)]">{scanLoaded ? "?" : "—"}</span>
            )}
          </dd>
          <dd className="mt-1.5 text-[13px] text-[var(--text-muted)]">{lastScan ? tx("note de sécurité") : tx("aucun scan pour l'instant")}</dd>
        </button>
        <button type="button" onClick={() => onOpenView?.("protections")} className="cursor-pointer text-left">
          <dt className="sr-only">{tx("Protections actives")}</dt>
          <dd className="botsite-display text-[32px] font-bold leading-none tracking-[-0.03em] text-[var(--text-primary)] tabular-nums">
            {protections ? (
              <>
                <CountUp value={protections.active} />
                <span className="text-[var(--text-muted)]"> / {protections.total}</span>
              </>
            ) : (
              "—"
            )}
          </dd>
          <dd className="mt-1.5 text-[13px] text-[var(--text-muted)]">{tx("protections actives")}</dd>
        </button>
        <div>
          <dt className="sr-only">{tx("Mode raid")}</dt>
          <dd className="flex h-8 items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={raidMode === true}
              aria-label={tx("Mode raid")}
              disabled={raidBusy || raidMode === null}
              onClick={toggleRaid}
              className={cn("relative h-6 w-10 shrink-0 cursor-pointer rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50", raidMode ? "bg-[var(--danger)]" : "bg-[var(--text-primary)]/15")}
            >
              <motion.span className="absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow-sm" initial={false} animate={{ x: raidMode ? 16 : 0 }} transition={SPRING_PRESS} />
            </button>
            <span className={cn("botsite-display text-xl font-bold tracking-tight", raidMode ? "text-[var(--danger)]" : "text-[var(--text-primary)]")}>{raidMode === null ? "—" : raidMode ? tx("Raid en cours") : tx("Calme")}</span>
          </dd>
          <dd className="mt-1.5 text-[13px] text-[var(--text-muted)]">{tx("mode raid : bloque toutes les arrivées")}</dd>
        </div>
      </motion.dl>

      <motion.section variants={rise} className="mt-12">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="botsite-display text-xl font-bold tracking-[-0.015em] text-[var(--text-primary)]">{tx("Pour bien démarrer")}</h2>
          <span className="text-[13px] tabular-nums text-[var(--text-muted)]">{tx("{done} sur {total} faits", { done: doneCount, total: steps.length })}</span>
        </div>
        <ol className="mt-4 overflow-hidden rounded-2xl border border-[var(--panel-border)]">
          {steps.map((s, i) => (
            <li key={s.id} className={cn("grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 border-t border-[var(--panel-border)] px-5 py-4 first:border-t-0 sm:grid-cols-[auto_1fr_auto]", i === firstOpen && "bg-[var(--text-primary)]/[0.025]")}>
              <DoneMark done={s.done} />
              <span className="min-w-0">
                <span className={cn("block text-[15px]", s.done ? "text-[var(--text-muted)] line-through decoration-[var(--text-muted)]/50" : "font-medium text-[var(--text-primary)]")}>{tx(s.title)}</span>
                {!s.done && <span className="mt-0.5 block text-[13px] text-[var(--text-muted)]">{tx(s.text)}</span>}
              </span>
              {!s.done && (
                <motion.button
                  type="button"
                  onClick={s.onClick}
                  whileTap={reduced ? undefined : { scale: 0.97 }}
                  transition={SPRING_PRESS}
                  className={cn(
                    "col-start-2 h-9 shrink-0 cursor-pointer justify-self-start rounded-xl px-4 text-[13px] font-semibold transition-colors duration-150 sm:col-start-auto",
                    i === firstOpen ? "bg-[var(--accent-primary)] text-white hover:brightness-110" : "border border-[var(--panel-border)] text-[var(--text-primary)] hover:border-[var(--text-primary)]/25"
                  )}
                >
                  {tx(s.action)}
                </motion.button>
              )}
            </li>
          ))}
        </ol>
        {onOpenSetup && (
          <button type="button" onClick={onOpenSetup} className="mt-3 cursor-pointer text-[13px] text-[var(--text-muted)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] hover:underline">
            {tx("Pas le temps ? La configuration assistée règle la sécurité en quelques questions.")}
          </button>
        )}
      </motion.section>

      <motion.section variants={rise} className="mt-12">
        <h2 className="botsite-display text-xl font-bold tracking-[-0.015em] text-[var(--text-primary)]">{tx("Que veux-tu faire ?")}</h2>
        <div className="mt-3 grid gap-x-10 sm:grid-cols-2">
          {goals.map(({ category, count }) => {
            const Icon = category.icon;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onOpenCategory?.(category.id)}
                className="group flex cursor-pointer items-center gap-4 border-t border-[var(--panel-border)] py-4 text-left"
              >
                <Icon className="h-5 w-5 shrink-0 text-[var(--text-muted)] transition-colors duration-150 group-hover:text-[var(--accent-primary)]" strokeWidth={1.8} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium text-[var(--text-primary)]">{tx(category.goal)}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-[var(--text-muted)]">
                    {category.features
                      .slice(0, 3)
                      .map((f) => tx(f.title))
                      .join(", ")}
                  </span>
                </span>
                {count.total > 0 && (
                  <span className="shrink-0 text-[12.5px] tabular-nums text-[var(--text-muted)]">
                    <span className={count.on ? "font-semibold text-[var(--success)]" : undefined}>{count.on}</span> {tx("sur")} {count.total}
                  </span>
                )}
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            );
          })}
        </div>
      </motion.section>

      <motion.section variants={rise} className="mt-12 pb-4">
        <div className="flex items-baseline justify-between">
          <h2 className="botsite-display text-xl font-bold tracking-[-0.015em] text-[var(--text-primary)]">{i18n("dRecentActivity", "Activité récente")}</h2>
          <button type="button" onClick={() => onOpenView?.("logs", { logsTab: "journal" })} className="cursor-pointer text-[13px] font-semibold text-[var(--accent-primary)] hover:underline">
            {tx("Tout voir")}
          </button>
        </div>
        <div className="mt-3 border-y border-[var(--panel-border)]">
          {activity && activity.length > 0 ? (
            <ul>
              {activity.map((log) => (
                <li key={log.id} className="flex items-center gap-3 border-t border-[var(--panel-border)] py-3 text-[13.5px] first:border-t-0">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: log.color || "var(--text-muted)" }} />
                  <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">{cleanLogText(log.title)}</span>
                  <span className="shrink-0 text-xs text-[var(--text-muted)]">{sinceLabel(log.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2.5 py-3.5 text-[13.5px] text-[var(--text-muted)]">
              <CircleCheck className="h-4 w-4 text-[var(--success)]" strokeWidth={2} />
              {activity === null ? tx("L'activité n'est pas disponible pour l'instant.") : tx("Rien à signaler. Etho veille.")}
            </p>
          )}
        </div>
      </motion.section>
    </motion.div>
  );
}
