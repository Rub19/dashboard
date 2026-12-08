"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { ArrowLeft, Search, Home, BookOpen, ExternalLink, Sun, Moon, LogOut } from "@/components/icons/ph";
import { House } from "lucide-react";
import ClientImage from "@/components/ClientImage";
import ServerSwitcher from "./console/ServerSwitcher";
import OwnerBotSection from "./OwnerBotSection";
import DiscordLanguageDropdown from "./DiscordLanguageDropdown";
import { CATEGORIES, categoryCount, type CategoryId } from "./console/catalog";
import { useCommandPalette } from "@/components/CommandPaletteProvider";
import { useAuth } from "@/components/AuthProvider";
import { useAccountProfile } from "@/lib/profile/account-profile";
import { useUserIdentity } from "@/lib/hooks/useUserIdentity";
import { useBotSessionUser } from "@/lib/hooks/useBotSessionUser";
import { useDayNightToggle } from "@/lib/hooks/useDayNightToggle";
import { getStoredDiscordUser, type DiscordGuild } from "@/lib/hooks/useDiscordOAuth";
import { cn } from "@/lib/utils";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { useI18n } from "@/lib/hooks/useI18n";
import { SPRING_LAYOUT } from "@/lib/ease";
import { consoleSidebar, consoleSidebarItem } from "./consoleMotion";
import { tx } from "@/lib/tx";
import "@/components/botsite/botsite.css";

export type ConsoleView = "settings" | "access" | "logs" | "whitelist" | "blacklist" | "members" | "commands" | "tools" | "protections" | "automod" | "welcome" | "autoroles" | "sanctions" | "warnings" | "presets" | "reports" | "appeals" | "modstats" | "sanctionmessages";
export type HubView = "home" | "category" | "modules" | "module" | "setup" | "scan" | ConsoleView;
export type NavKey = "home" | CategoryId;

interface HubSidebarProps {
  guildName: string;
  guildIconUrl?: string | null;
  guilds?: DiscordGuild[];
  selectedGuildId?: string;
  botGuildIds?: Set<string>;
  onSelectGuild?: (guild: DiscordGuild) => void;
  onChangeGuild?: () => void;
  botInviteUrl?: string;
  status?: Record<string, boolean>;
  active?: NavKey | null;
  onHome?: () => void;
  onOpenCategory?: (id: CategoryId) => void;
  onOpenLogChannels?: () => void;
  open?: boolean;
  onClose?: () => void;
}

const SUPPORT_DISCORD_URL = "https://discord.gg/WvEcyBuP45";
const DOCS_URL = "/docs";

function LifeBuoyIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="4" />
      <line x1="4.93" y1="4.93" x2="9.17" y2="9.17" />
      <line x1="14.83" y1="14.83" x2="19.07" y2="19.07" />
      <line x1="14.83" y1="9.17" x2="19.07" y2="4.93" />
      <line x1="4.93" y1="19.07" x2="9.17" y2="14.83" />
    </svg>
  );
}

export default function HubSidebar({
  guildName,
  guildIconUrl,
  selectedGuildId = "",
  onChangeGuild,
  guilds = [],
  botGuildIds,
  onSelectGuild,
  botInviteUrl,
  status = {},
  active = "home",
  onHome,
  onOpenCategory,
  onOpenLogChannels,
  open = false,
  onClose,
}: HubSidebarProps) {
  const router = useRouter();
  const i18n = useI18n();
  const { setOpen: openCommandPalette } = useCommandPalette();
  const { user, session, signOut } = useAuth();
  const { profile: ethoneProfile } = useAccountProfile();
  const [hasEthoneOs, setHasEthoneOs] = useState(false);
  const { reduced } = useMotionPref();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isEthoneDomain = !window.location.hostname.startsWith("discord.");
    const hasToken = Boolean(
      localStorage.getItem("sb-bvgifyzhpzkbrwdjrqsg-auth-token") ||
        localStorage.getItem("ethone:session") ||
        localStorage.getItem("ethone:active-profile") ||
        localStorage.getItem("ethone:profiles")
    );
    if (user || session || ethoneProfile?.username || hasToken || isEthoneDomain) setHasEthoneOs(true);
  }, [user, session, ethoneProfile]);

  const handleReturnToDashboard = useCallback((e?: React.MouseEvent) => {
    try {
      sessionStorage.removeItem("ethone:discord:picked");
    } catch {}
    if (typeof window !== "undefined" && window.location.hostname.startsWith("discord.")) {
      if (e) e.preventDefault();
      window.location.assign("https://ethone.dev/dashboard");
    }
  }, []);

  const botUser = useBotSessionUser();
  const storedUser = useMemo(() => getStoredDiscordUser(), []);
  const { isDark, toggle: toggleTheme } = useDayNightToggle();

  const [logGap, setLogGap] = useState<string[]>([]);
  useEffect(() => {
    const api = process.env.NEXT_PUBLIC_DISCORD_BOT_API || "";
    if (!api || !selectedGuildId) return;
    let cancelled = false;
    fetch(`${api}/api/guilds/${selectedGuildId}/server/log-coverage`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !cancelled && setLogGap(Array.isArray(d?.withoutChannel) ? d.withoutChannel : []))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedGuildId]);

  const handleLogout = useCallback(async () => {
    try {
      await signOut();
    } catch {}
    router.push("/login");
  }, [signOut, router]);

  const identity = useUserIdentity();
  const currentDisplayName =
    botUser?.globalName ||
    botUser?.username ||
    storedUser?.globalName ||
    storedUser?.displayName ||
    storedUser?.username ||
    (ethoneProfile?.displayName && ethoneProfile.displayName.trim()) ||
    (ethoneProfile?.username && ethoneProfile.username.trim()) ||
    (!identity.isGuest && identity.displayName && identity.displayName !== "Personnel" ? identity.displayName : "") ||
    (!identity.isGuest && identity.username && identity.username !== "utilisateur" ? identity.username : "") ||
    (identity.email ? identity.email.split("@")[0] : "") ||
    (!identity.isGuest ? identity.displayName : "") ||
    i18n("dAccount", "Compte");

  const currentAvatarUrl = botUser?.avatarUrl || storedUser?.avatarUrl || storedUser?.avatarUrlSmall || ethoneProfile?.avatarUrl || identity.avatarUrl || null;
  const currentInitials = useMemo(() => {
    const parts = currentDisplayName.trim().split(/\s+/);
    if (parts.length >= 2 && parts[0] && parts[1]) return (parts[0][0] + parts[1][0]).toUpperCase();
    return currentDisplayName.slice(0, 2).toUpperCase() || "CO";
  }, [currentDisplayName]);

  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c.id, categoryCount(c, status)])), [status]);
  const allOn = Object.values(counts).reduce((n, c) => n + c.on, 0);
  const allTotal = Object.values(counts).reduce((n, c) => n + c.total, 0);

  const main = CATEGORIES.filter((c) => c.id !== "settings");
  const settings = CATEGORIES.find((c) => c.id === "settings")!;

  const navItem = (key: NavKey, label: string, Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>, onClick?: () => void, count?: { on: number; total: number }) => {
    const isActive = active === key;
    return (
      <button
        key={key}
        type="button"
        onClick={onClick}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "group relative flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14.5px] font-medium transition-colors duration-150",
          isActive ? "text-[var(--text-primary)]" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        )}
      >
        {isActive && (
          <motion.span
            layoutId="console-nav-active"
            className="absolute inset-0 rounded-xl bg-[var(--text-primary)]/[0.07] ring-1 ring-inset ring-[var(--text-primary)]/[0.06]"
            transition={reduced ? { duration: 0 } : SPRING_LAYOUT}
          />
        )}
        <Icon
          strokeWidth={1.8}
          className={cn("relative h-[18px] w-[18px] shrink-0 transition-colors duration-150", isActive ? "text-[var(--accent-primary)]" : "group-hover:text-[var(--text-primary)]")}
        />
        <span className="relative flex-1 truncate">{tx(label)}</span>
        {count && count.total > 0 && (
          <span className="relative text-xs tabular-nums text-[var(--text-muted)]/80">
            <span className={count.on ? "text-[var(--success)]" : undefined}>{count.on}</span> / {count.total}
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="hub-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden"
            onClick={onClose}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <motion.aside
        variants={consoleSidebar}
        initial={false}
        animate="animate"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-dvh max-h-dvh w-72 shrink-0 flex-col border-r border-[var(--panel-border)] bg-[var(--bg-main)] p-4 transition-transform duration-300 md:static md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5 [scrollbar-width:none]">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <img src="/branding/etho-mark.png" alt="" width={30} height={30} className="h-[30px] w-[30px] rounded-lg" />
            <span className="botsite-display text-lg font-bold tracking-tight text-[var(--text-primary)]">{tx("Etho")}</span>
          </div>

          <motion.div variants={consoleSidebarItem}>
            <ServerSwitcher
              guildName={guildName}
              guildIconUrl={guildIconUrl ?? undefined}
              selectedGuildId={selectedGuildId}
              guilds={guilds}
              botGuildIds={botGuildIds}
              onSelectGuild={onSelectGuild}
              onAllServers={onChangeGuild}
              botInviteUrl={botInviteUrl}
              roleLabel={i18n("dOwnerEtho", "Owner Etho")}
            />
          </motion.div>

          <motion.button
            variants={consoleSidebarItem}
            type="button"
            onClick={() => openCommandPalette(true)}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--panel-border)] px-3 py-2 text-[13px] text-[var(--text-muted)] transition-colors hover:border-[var(--text-primary)]/20 hover:text-[var(--text-primary)]"
          >
            <span className="flex items-center gap-2.5">
              <Search className="h-4 w-4" />
              {tx("Chercher un réglage")}
            </span>
            <kbd className="rounded-md border border-[var(--panel-border)] px-1.5 py-0.5 font-sans text-[11px] text-[var(--text-muted)]">{tx("Ctrl K")}</kbd>
          </motion.button>

          <nav className="space-y-0.5" aria-label={tx("Navigation de la console")}>
            {navItem("home", "Accueil", House, onHome)}
            {main.map((c) => navItem(c.id, c.title, c.icon, () => onOpenCategory?.(c.id), counts[c.id]))}
            <div className="mx-2 my-2.5 border-t border-[var(--panel-border)]" />
            {navItem(settings.id, settings.title, settings.icon, () => onOpenCategory?.(settings.id))}
          </nav>

          <OwnerBotSection itemClass="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer text-left" />
        </div>

        <div className="shrink-0 space-y-3 border-t border-[var(--panel-border)] pt-3">
          {allTotal > 0 && (
            <div className="space-y-1.5 px-2 text-xs text-[var(--text-muted)]">
              <div className="flex items-center justify-between">
                <span>{tx("Fonctions allumées")}</span>
                <span className="tabular-nums text-[var(--text-primary)]">
                  {allOn} / {allTotal}
                </span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-[var(--panel-border)]">
                <motion.div className="h-full rounded-full bg-[var(--success)]" initial={false} animate={{ width: `${Math.round((allOn / allTotal) * 100)}%` }} transition={SPRING_LAYOUT} />
              </div>
              {logGap.length > 0 && (
                <button type="button" onClick={onOpenLogChannels} title={logGap.join(", ")} className="flex items-center gap-2 pt-0.5 text-[11px] text-[var(--warning)] hover:underline">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--warning)]" />
                  {tx("{count} protection(s) sans salon de log", { count: logGap.length })}
                </button>
              )}
            </div>
          )}

          <div className="space-y-0.5 text-[13px]">
            <button type="button" onClick={onChangeGuild} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 text-left text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]">
              <Home className="h-4 w-4" />
              {i18n("dMyServers", "Mes serveurs")}
            </button>
            {hasEthoneOs && (
              <Link href="/dashboard" onClick={handleReturnToDashboard} className="flex w-full items-center gap-3 rounded-xl px-3 py-1.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]">
                <ArrowLeft className="h-4 w-4" />
                {i18n("dReturnToDashboard", "Retour au dashboard")}
              </Link>
            )}
            <a href={DOCS_URL} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-1.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]">
              <BookOpen className="h-4 w-4" />
              <span className="flex-1">{i18n("dDocumentation", "Documentation")}</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-60" />
            </a>
            <a href={SUPPORT_DISCORD_URL} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-1.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]">
              <LifeBuoyIcon className="h-4 w-4" />
              <span className="flex-1">{i18n("dSupport", "Support")}</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-60" />
            </a>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--panel-border)] px-1 pt-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {currentAvatarUrl ? (
                <ClientImage
                  candidates={[currentAvatarUrl, storedUser?.avatarUrl, storedUser?.avatarUrlSmall, ethoneProfile?.avatarUrl, identity.avatarUrl].filter(Boolean) as string[]}
                  src={currentAvatarUrl}
                  alt={currentDisplayName}
                  width={32}
                  height={32}
                  fallback={<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--panel-border)] text-xs font-bold text-[var(--accent-primary)]">{currentInitials}</div>}
                  className="h-8 w-8 shrink-0 rounded-full border border-[var(--panel-border)] object-cover"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--panel-border)] text-xs font-bold text-[var(--accent-primary)]">{currentInitials}</div>
              )}
              <span className="truncate text-sm font-semibold text-[var(--text-primary)]">{currentDisplayName}</span>
            </div>
            <div className="flex shrink-0 items-center">
              <button
                type="button"
                onClick={toggleTheme}
                className="cursor-pointer rounded-lg p-2 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                title={i18n(isDark ? "dThemeToggleLight" : "dThemeToggleDark", isDark ? "Activer le mode clair" : "Activer le mode sombre")}
                aria-label={i18n(isDark ? "dThemeToggleLight" : "dThemeToggleDark", isDark ? "Activer le mode clair" : "Activer le mode sombre")}
              >
                {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-amber-400" />}
              </button>
              <DiscordLanguageDropdown align="right" />
              <button
                type="button"
                onClick={handleLogout}
                className="cursor-pointer rounded-lg p-2 text-[var(--text-muted)] transition-colors hover:text-rose-400"
                title={i18n("dLogout", "Déconnexion")}
                aria-label={i18n("dLogout", "Déconnexion")}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </motion.aside>
    </>
  );
}
