"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, Bell, Brain, Calendar, Check, Mail, MoreHorizontal, Plug, Settings, ShieldAlert } from "@/components/icons/ph";
import { useNotifications, type Notification, type SnoozeDuration } from "@/lib/hooks/useNotifications";
import { useTouchCapable } from "@/lib/hooks/use-touch-capable";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import type { NotifyKey, NotifyText } from "@/lib/notify-copy";

const ICONS = { mail: Mail, security: ShieldAlert, brain: Brain, tracker: Activity, integration: Plug, system: Settings, activity: Activity };
const DELAYS: [SnoozeDuration, NotifyKey][] = [
  ["10m", "in10"],
  ["1h", "in1h"],
  ["tonight", "tonight"],
  ["tomorrow", "tomorrow"],
];
const SWIPE = 90;

function age(timestamp: number, t: NotifyText) {
  const minutes = Math.floor((Date.now() - timestamp) / 60000);
  if (minutes < 1) return t("now");
  if (minutes < 60) return t("min", { n: minutes });
  if (minutes < 1440) return t("hour", { n: Math.floor(minutes / 60) });
  return t("day", { n: Math.floor(minutes / 1440) });
}

export default function NotificationItem({ n, t, onOpen }: { n: Notification; t: NotifyText; onOpen: (n: Notification) => void }) {
  const { archive, snooze, markImportant, remove, isMuted, muteCategory, unmuteCategory } = useNotifications();
  const touch = useTouchCapable();
  const { reduced } = useMotionPref();
  const [options, setOptions] = useState(false);
  const Symbol = n.type === "calendar" ? Calendar : ICONS[n.category as keyof typeof ICONS] ?? Bell;
  const muted = isMuted(n.category);

  return (
    <motion.li
      layout={reduced ? false : "position"}
      className="bell-item"
      data-unread={!n.read}
      data-level={n.priority}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: -60 }}
      transition={{ duration: 0.2 }}
      drag={touch && !reduced ? "x" : false}
      dragDirectionLock
      dragSnapToOrigin
      dragConstraints={{ left: -160, right: 0 }}
      dragElastic={0.1}
      onDragEnd={(_, info) => info.offset.x < -SWIPE && archive(n.id)}
    >
      <button type="button" className="bell-item__main" onClick={() => onOpen(n)}>
        <span className="bell-item__tile" data-kind={n.category}>
          <Symbol />
        </span>
        <span className="bell-item__text">
          <strong>{n.title}</strong>
          {n.message && <span>{n.message}</span>}
        </span>
        <time>{age(n.timestamp, t)}</time>
      </button>
      <span className="bell-item__tools">
        <button type="button" onClick={() => setOptions((value) => !value)} aria-expanded={options} aria-label={`${t("more")} : ${n.title}`} title={t("more")}>
          <MoreHorizontal />
        </button>
        <button type="button" onClick={() => archive(n.id)} aria-label={`${t("hide")} : ${n.title}`} title={t("hide")}>
          <Check />
        </button>
      </span>
      {n.action && (
        <button
          type="button"
          className="bell-item__action"
          onClick={() => {
            if (n.action?.onClick) n.action.onClick();
            else onOpen({ ...n, data: { url: n.action?.url, route: n.action?.route } });
          }}
        >
          {n.action.label}
        </button>
      )}
      <AnimatePresence initial={false}>
        {options && (
          <motion.div
            className="bell-item__options"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <div>
              <span>{t("later")}</span>
              {DELAYS.map(([delay, key]) => (
                <button key={delay} type="button" onClick={() => snooze(n.id, delay)}>
                  {t(key)}
                </button>
              ))}
            </div>
            <div>
              {n.priority !== "important" && n.priority !== "critical" && (
                <button type="button" onClick={() => markImportant(n.id)}>
                  {t("important")}
                </button>
              )}
              <button type="button" onClick={() => (muted ? unmuteCategory(n.category) : muteCategory(n.category))}>
                {t(muted ? "unmute" : "mute")}
              </button>
              <button type="button" data-danger="true" onClick={() => remove(n.id)}>
                {t("erase")}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
