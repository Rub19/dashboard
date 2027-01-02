"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Archive, Check, MailOpen, Paperclip, Search, Star, Trash } from "@/components/icons/ph";
import MailAvatar from "@/components/mail/MailAvatar";
import type { MailText } from "@/lib/mail/copy";
import { periodOf, threadKey, type Period, type Thread } from "@/lib/mail/compose";

export type MailSort = "newest" | "oldest" | "sender" | "subject";
export type MailFilter = "all" | "unread" | "starred" | "files";
export type BulkAction = "read" | "star" | "archive" | "trash";

const PERIODS: Period[] = ["today", "yesterday", "week", "older"];
const SORTS: MailSort[] = ["newest", "oldest", "sender", "subject"];
const FILTERS: MailFilter[] = ["all", "unread", "starred", "files"];

type ListProps = {
  t: MailText;
  language: string;
  title: string;
  threads: Thread[];
  total: number;
  outgoing: boolean;
  inbox: boolean;
  activeKey?: string;
  loading: boolean;
  failed: boolean;
  reduced: boolean;
  search: string;
  sort: MailSort;
  filter: MailFilter;
  onSearch: (value: string) => void;
  onSort: (value: MailSort) => void;
  onFilter: (value: MailFilter) => void;
  onOpen: (thread: Thread) => void;
  onRetry: () => void;
  onBulk: (action: BulkAction, threads: Thread[]) => void;
};

export default function MailList({ t, language, title, threads, total, outgoing, inbox, activeKey, loading, failed, reduced, search, sort, filter, onSearch, onSort, onFilter, onOpen, onRetry, onBulk }: ListProps) {
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const active = useRef<HTMLButtonElement>(null);
  const now = new Date();
  const chosen = threads.filter((thread) => picked.has(threadKey(thread)));

  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest" });
  }, [activeKey]);

  const groups = useMemo(() => {
    if (sort !== "newest") return [{ id: "", threads }];
    const today = new Date();
    return PERIODS.map((id) => ({ id: id as string, threads: threads.filter((thread) => periodOf(thread[thread.length - 1].received_at, today) === id) })).filter((group) => group.threads.length);
  }, [threads, sort]);

  function when(iso: string) {
    const date = new Date(iso);
    const period = periodOf(iso, now);
    if (period === "today" || period === "yesterday") return date.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
    if (period === "week") return date.toLocaleDateString(language, { weekday: "short" });
    return date.toLocaleDateString(language, { day: "numeric", month: "short", ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
  }

  function toggle(key: string) {
    setPicked((before) => {
      const next = new Set(before);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  function stop() {
    setPicking(false);
    setPicked(new Set());
  }

  function bulk(action: BulkAction) {
    onBulk(action, chosen);
    stop();
  }

  function row(thread: Thread) {
    const last = thread[thread.length - 1];
    const key = threadKey(thread);
    const unread = thread.some((message) => !message.is_read && message.direction !== "outbound");
    const name = outgoing ? (last.to_addresses ?? []).join(", ") || t("noRecipient") : last.from_name || last.from_address || t("unknown");
    const current = key === activeKey;
    return (
      <motion.li key={key} layout={reduced ? false : "position"} exit={reduced ? { opacity: 0 } : { opacity: 0, x: -40 }} transition={{ duration: 0.22 }}>
        <button
          ref={current ? active : undefined}
          type="button"
          className="mail-row"
          data-testid="mail-thread-item"
          data-unread={unread}
          aria-current={current ? "true" : undefined}
          aria-pressed={picking ? picked.has(key) : undefined}
          onClick={() => (picking ? toggle(key) : onOpen(thread))}
        >
          {current && <motion.span layoutId="mail-row" className="mail-row__thumb" transition={reduced ? { duration: 0 } : { type: "spring", bounce: 0.1, duration: 0.42 }} />}
          {picking ? (
            <span className="mail-row__pick" data-on={picked.has(key)}>
              {picked.has(key) && <Check />}
            </span>
          ) : (
            <MailAvatar name={outgoing ? "" : last.from_name} email={outgoing ? last.to_addresses?.[0] : last.from_address} />
          )}
          <span className="mail-row__text">
            <span className="mail-row__top">
              <strong>
                {name}
                {thread.length > 1 && <i>{thread.length}</i>}
              </strong>
              <time dateTime={last.received_at}>{when(last.received_at)}</time>
            </span>
            <span className="mail-row__subject">{thread[0].subject || t("noSubject")}</span>
            <span className="mail-row__snippet">{last.snippet || last.body_text}</span>
          </span>
          <span className="mail-row__marks">
            {unread && <em />}
            {thread.some((message) => message.is_starred) && <Star />}
            {thread.some((message) => message.attachments?.length) && <Paperclip />}
          </span>
        </button>
      </motion.li>
    );
  }

  return (
    <section className="mail-list" aria-label={title}>
      <header className="mail-list__head">
        <h1>{picking ? t("selected", { n: chosen.length }) : title}</h1>
        {threads.length > 0 && (
          <button type="button" onClick={() => (picking ? stop() : setPicking(true))}>
            {t(picking ? "done" : "select")}
          </button>
        )}
      </header>
      {picking ? (
        <div className="mail-list__bulk">
          <button type="button" onClick={() => setPicked(new Set(threads.map(threadKey)))}>
            {t("selectAll")}
          </button>
          {(
            [
              ["read", MailOpen, "markRead"],
              ["star", Star, "star"],
              ["archive", Archive, "archiveIt"],
              ["trash", Trash, "trashIt"],
            ] as const
          ).map(([action, Symbol, label]) => (
            <button key={action} type="button" className="task-tool" disabled={!chosen.length} onClick={() => bulk(action)} aria-label={t(label)} title={t(label)}>
              <Symbol />
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="mail-list__find">
            <label className="mail-search">
              <Search />
              <input type="search" value={search} onChange={(event) => onSearch(event.target.value)} placeholder={t("search")} aria-label={t("search")} />
            </label>
              <select value={sort} onChange={(event) => onSort(event.target.value as MailSort)} aria-label={t("sort")}>
                {SORTS.map((id) => (
                  <option key={id} value={id}>
                    {t(id)}
                  </option>
                ))}
              </select>
          </div>
          <div className="mail-list__tools">
            {FILTERS.map((id) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => onFilter(id)}>
                {t(id)}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="mail-list__scroll" aria-busy={loading}>
        {failed && threads.length === 0 ? (
          <div className="mail-list__empty">
            <p>{t("loadError")}</p>
            <button type="button" onClick={onRetry}>
              {t("retry")}
            </button>
          </div>
        ) : loading && threads.length === 0 ? (
          <div className="mail-list__wait" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((index) => (
              <span key={index} />
            ))}
          </div>
        ) : threads.length === 0 ? (
          <div className="mail-list__empty">
            {total > 0 || search.trim() ? (
              <p>{t("noResult")}</p>
            ) : (
              <>
                <strong>{t(inbox ? "emptyInbox" : "emptyFolder")}</strong>
                {inbox && <p>{t("emptyInboxText")}</p>}
              </>
            )}
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.id || sort}>
              {group.id && <h2>{t(group.id as Period)}</h2>}
              <ul>
                <AnimatePresence initial={false}>{group.threads.map(row)}</AnimatePresence>
              </ul>
            </section>
          ))
        )}
      </div>
    </section>
  );
}
