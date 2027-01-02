"use client";

import { motion } from "framer-motion";
import { Archive, AtSign, Inbox, Pencil, Send, ShieldAlert, SquarePen, Star, Tag, Trash } from "@/components/icons/ph";
import type { MailLabel } from "@/lib/hooks/useMail";
import type { MailKey, MailText } from "@/lib/mail/copy";

export const FOLDERS = [
  ["inbox", Inbox],
  ["starred", Star],
  ["sent", Send],
  ["drafts", Pencil],
  ["archive", Archive],
  ["trash", Trash],
  ["spam", ShieldAlert],
] as const;
export type MailFolder = (typeof FOLDERS)[number][0];

type RailProps = {
  t: MailText;
  folder: string;
  label?: string;
  labels: MailLabel[];
  unread: number;
  address?: string;
  reduced: boolean;
  onFolder: (folder: MailFolder) => void;
  onLabel: (label: string) => void;
  onWrite: () => void;
  onAccount: () => void;
};

export default function MailRail({ t, folder, label, labels, unread, address, reduced, onFolder, onLabel, onWrite, onAccount }: RailProps) {
  const row = (key: string, active: boolean, text: string, icon: React.ReactNode, onClick: () => void, count = 0) => (
    <button key={key} type="button" className="mail-rail__row" aria-current={active ? "true" : undefined} onClick={onClick}>
      {active && <motion.span layoutId="mail-rail" className="mail-rail__thumb" transition={reduced ? { duration: 0 } : { type: "spring", bounce: 0.14, duration: 0.45 }} />}
      {icon}
      <span>{text}</span>
      {count > 0 && <b>{count}</b>}
    </button>
  );
  return (
    <nav className="mail-rail" aria-label={t("folders")}>
      <button type="button" className="mail-write" onClick={onWrite}>
        <SquarePen />
        {t("write")}
      </button>
      <div className="mail-rail__rows">
        {FOLDERS.map(([id, Symbol]) => row(id, !label && folder === id, t(id as MailKey), <Symbol />, () => onFolder(id), id === "inbox" ? unread : 0))}
        {labels.length > 0 && <h2>{t("labels")}</h2>}
        {labels.map((item) => row(item.id, label === item.name, item.name, <Tag style={item.color ? { color: item.color } : undefined} />, () => onLabel(item.name)))}
      </div>
      <button type="button" className="mail-rail__me" onClick={onAccount} title={t("account")}>
        <AtSign />
        <span>{address || t("account")}</span>
      </button>
    </nav>
  );
}
