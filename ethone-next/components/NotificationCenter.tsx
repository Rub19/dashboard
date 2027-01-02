"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Search } from "@/components/icons/ph";
import NotificationItem from "@/components/NotificationItem";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/motion/Popover";
import { usePresence } from "@/components/PresenceProvider";
import { useSettings } from "@/components/SettingsProvider";
import { ASSISTANT_NAME } from "@/lib/brain/assistant";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { useNotifications, type Notification, type NotificationListItem } from "@/lib/hooks/useNotifications";
import { notifyCopy } from "@/lib/notify-copy";

type Filter = "all" | "fresh" | "brain" | "services" | "system";
const KINDS: Partial<Record<Filter, string[]>> = {
  brain: ["brain"],
  services: ["integration", "mail", "messages"],
  system: ["system", "security"],
};
const SEARCH_FROM = 8;
const GLIDE = { type: "spring", bounce: 0.16, duration: 0.5 } as const;

const members = (item: NotificationListItem): Notification[] => ("isGroup" in item ? item.items : [item]);

function Stack({ items, source, render, more, fold }: { items: Notification[]; source: string; render: (n: Notification) => React.ReactNode; more: string; fold: string }) {
  const [open, setOpen] = useState(false);
  return (
    <motion.li layout="position" className="bell-stack" data-open={open}>
      <ul>
        <AnimatePresence initial={false}>{(open ? items : items.slice(0, 1)).map(render)}</AnimatePresence>
      </ul>
      <button type="button" className="bell-stack__more" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        {open ? fold : `${more}, ${source}`}
      </button>
    </motion.li>
  );
}

export default function NotificationCenter({ mobile = false }: { mobile?: boolean } = {}) {
  const router = useRouter();
  const { settings } = useSettings();
  const t = useMemo(() => notifyCopy(settings.language), [settings.language]);
  const { reduced } = useMotionPref();
  const { setNotification } = usePresence();
  const { activeItems, groupedItems, focusDigest, clearFocusDigest, unreadCount, importantCount, markRead, markAllRead, clear } = useNotifications();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sure, setSure] = useState(false);

  useEffect(() => {
    const here = () => window.matchMedia("(max-width: 767px)").matches === mobile;
    const toggle = () => here() && setOpen((value) => !value);
    const show = () => here() && setOpen(true);
    const readAll = () => here() && markAllRead();
    const media = window.matchMedia("(max-width: 767px)");
    const resize = () => !here() && setOpen(false);
    window.addEventListener("v8:open-notifications", toggle);
    window.addEventListener("ethone:open-notifications", show);
    window.addEventListener("v8:mark-all-notifications-read", readAll);
    media.addEventListener?.("change", resize);
    return () => {
      window.removeEventListener("v8:open-notifications", toggle);
      window.removeEventListener("ethone:open-notifications", show);
      window.removeEventListener("v8:mark-all-notifications-read", readAll);
      media.removeEventListener?.("change", resize);
    };
  }, [mobile, markAllRead]);

  useEffect(() => {
    if (unreadCount > 0) setNotification("important", 5000);
    else if (importantCount > 0) setNotification("important");
    else setNotification("idle");
  }, [unreadCount, importantCount, setNotification]);

  useEffect(() => {
    if (!open) setSure(false);
  }, [open]);

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return groupedItems
      .map((item) => ({
        key: "isGroup" in item ? item.groupKey : item.id,
        source: item.source || "Ethone",
        items: members(item).filter(
          (n) =>
            (filter !== "fresh" || !n.read) &&
            (!KINDS[filter] || KINDS[filter]?.includes(n.category)) &&
            (!words || `${n.title} ${n.message} ${n.source ?? ""}`.toLowerCase().includes(words))
        ),
      }))
      .filter((stack) => stack.items.length > 0);
  }, [groupedItems, filter, query]);

  function openItem(n: Notification) {
    markRead(n.id);
    const { url, route } = (n.data ?? {}) as { url?: unknown; route?: unknown };
    const target = typeof route === "string" && route ? (route === "home" ? "/" : `/${route.replace(/^\/+|\/+$/g, "")}/`) : typeof url === "string" ? url : "";
    if (/^\/(?!\/)/.test(target)) {
      setOpen(false);
      router.push(target);
    } else if (/^https?:\/\//i.test(target)) window.open(target, "_blank", "noopener,noreferrer");
  }

  const filters: [Filter, string][] = [
    ["all", t("all")],
    ["fresh", t("fresh")],
    ["brain", ASSISTANT_NAME],
    ["services", t("services")],
    ["system", t("system")],
  ];
  const line = (n: Notification) => <NotificationItem key={n.id} n={n} t={t} onOpen={openItem} />;

  return (
    <Popover open={open} onOpenChange={setOpen} side="bottom" align="end" sideOffset={12}>
      <PopoverTrigger>
        <button type="button" className="skin-round bell" data-testid="notification-trigger" title={t("bell")} aria-label={unreadCount ? `${t("bell")}, ${unreadCount === 1 ? t("unreadOne") : t("unread", { n: unreadCount })}` : t("bell")}>
          <motion.span key={unreadCount} initial={reduced || !unreadCount ? false : { rotate: 0 }} animate={reduced || !unreadCount ? undefined : { rotate: [0, -16, 13, -8, 4, 0] }} transition={{ duration: 0.7 }} className="bell__icon">
            <Bell />
          </motion.span>
          {unreadCount > 0 && <span className="bell__count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent className="bells">
        <header className="bells__head">
          <h2>{t("title")}</h2>
          <p>{unreadCount === 0 ? t("clean") : unreadCount === 1 ? t("unreadOne") : t("unread", { n: unreadCount })}</p>
          {unreadCount > 0 && (
            <button type="button" onClick={markAllRead}>
              {t("readAll")}
            </button>
          )}
        </header>
        {focusDigest.length > 0 && (
          <div className="bells__held">
            <span>{t("held", { n: focusDigest.length })}</span>
            <button type="button" onClick={clearFocusDigest}>
              {t("heldOk")}
            </button>
          </div>
        )}
        {activeItems.length > 0 && (
          <div className="bells__filters" role="group" aria-label={t("title")}>
            {filters.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {filter === id && <motion.span layoutId={`bells-thumb-${mobile}`} transition={reduced ? { duration: 0 } : GLIDE} />}
                <b>{label}</b>
              </button>
            ))}
          </div>
        )}
        {activeItems.length > SEARCH_FROM && (
          <label className="bells__search">
            <Search />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("search")} aria-label={t("search")} />
          </label>
        )}
        {shown.length === 0 ? (
          <div className="bells__empty">
            <svg viewBox="0 0 220 96" aria-hidden="true">
              <circle cx="110" cy="62" r="26" />
              <path d="M0 74C38 50 70 58 110 66S182 58 220 70V96H0Z" />
            </svg>
            {activeItems.length === 0 ? (
              <>
                <strong>{t("empty")}</strong>
                <p>{t("emptyText")}</p>
              </>
            ) : (
              <p>{t("noMatch")}</p>
            )}
          </div>
        ) : (
          <ul className="bells__list">
            <AnimatePresence initial={false} mode="popLayout">
              {shown.map((stack) =>
                stack.items.length === 1 ? (
                  line(stack.items[0])
                ) : (
                  <Stack
                    key={`stack-${stack.key}`}
                    items={stack.items}
                    source={stack.source}
                    render={line}
                    more={stack.items.length === 2 ? t("otherOne") : t("others", { n: stack.items.length - 1 })}
                    fold={t("fold")}
                  />
                )
              )}
            </AnimatePresence>
          </ul>
        )}
        {activeItems.length > 0 && (
          <footer className="bells__foot">
            <button
              type="button"
              data-sure={sure}
              onClick={() => {
                if (sure) clear();
                setSure(!sure);
              }}
            >
              {t(sure ? "clearSure" : "clearAll")}
            </button>
          </footer>
        )}
      </PopoverContent>
    </Popover>
  );
}
