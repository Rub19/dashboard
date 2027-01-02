"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import EntryForm, { type BillForm, type Entry } from "@/components/calendar/EntryForm";
import { useSettings } from "@/components/SettingsProvider";
import { useToast } from "@/components/ToastProvider";
import { detectBrandMeta } from "@/lib/bills-brands";
import { addBill, billDates, editBill, formatCurrency, isPaidOn, listBills, removeBill, restoreBill, setPaidOn, type Bill } from "@/lib/bills-manager";
import { dayOf, eventsByDay, monthDays, shiftDay, shiftMonth, writeEvent, type DayEvent, type EventForm } from "@/lib/calendar";
import { calendarCopy } from "@/lib/calendar-copy";
import { hapticRigidImpact, hapticSuccessPattern } from "@/lib/haptics";
import { useItems, type Item } from "@/lib/hooks/useItems";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { Icon } from "@/lib/icons";
import { dayKey } from "@/lib/task-groups";

type Due = { bill: Bill; day: string; paid: boolean };
const BILLS_KEY = "ethone-bills-v1";

function totals(list: Due[], language: string): string {
  const sums = new Map<string, number>();
  for (const { bill } of list) sums.set(bill.currency, (sums.get(bill.currency) ?? 0) + bill.amount);
  return [...sums].map(([currency, amount]) => formatCurrency(amount, currency, language)).join(" + ");
}

export default function CalendarPage() {
  const { settings } = useSettings();
  const language = settings.language;
  const t = useMemo(() => calendarCopy(language), [language]);
  const { reduced } = useMotionPref();
  const { success, error } = useToast();
  const { items, loading, isOffline, create, update, remove } = useItems("events");
  const [today, setToday] = useState(() => dayKey(new Date()));
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [way, setWay] = useState(1);
  const [view, setView] = useState<"agenda" | "bills">("agenda");
  const [bills, setBills] = useState<Bill[]>([]);
  const [entry, setEntry] = useState<Entry | null>(null);
  const reload = () => setBills(listBills());

  useEffect(() => {
    reload();
    const onStorage = (event: StorageEvent) => event.key === BILLS_KEY && reload();
    const clock = window.setInterval(() => setToday(dayKey(new Date())), 60000);
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearInterval(clock);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const days = useMemo(() => monthDays(month), [month]);
  const events = useMemo(() => eventsByDay(items, days), [items, days]);
  const dues = useMemo(() => {
    const list = bills.flatMap((bill) => billDates(bill, dayOf(days[0]), dayOf(days[days.length - 1])).map((date): Due => ({ bill, day: date, paid: isPaidOn(bill, date) })));
    return list.sort((a, b) => a.day.localeCompare(b.day) || a.bill.label.localeCompare(b.bill.label));
  }, [bills, days]);
  const ofMonth = dues.filter((due) => due.day.startsWith(month));
  const open = ofMonth.filter((due) => !due.paid);
  const ofDay = events.get(day) ?? [];
  const dueToday = dues.filter((due) => due.day === day);
  const monthName = dayOf(`${month}-01`).toLocaleDateString(language, { month: "long" });
  const hour = (date: Date) => date.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });

  function move(next: string) {
    const target = next.slice(0, 7);
    if (target !== month) {
      setWay(target > month ? 1 : -1);
      setMonth(target);
    }
    setDay(next);
  }

  function turn(count: number) {
    const next = shiftMonth(month, count);
    move(today.startsWith(next) ? today : `${next}-01`);
  }

  function onKeys(event: KeyboardEvent<HTMLElement>) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = shiftDay(day, step);
    const grid = event.currentTarget;
    move(next);
    requestAnimationFrame(() => requestAnimationFrame(() => (grid.parentElement ?? grid).querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus()));
  }

  async function attempt(work: () => Promise<unknown>) {
    try {
      await work();
      return true;
    } catch {
      error(t("failed"));
      return false;
    }
  }

  async function saveEvent(form: EventForm) {
    const item = entry?.kind === "event" ? entry.item : undefined;
    const value = writeEvent(form, item?.data);
    const done = await attempt(() => (item ? update(item.id, value) : create(value)));
    if (done) {
      hapticSuccessPattern();
      move(form.day);
      setView("agenda");
    }
    return done;
  }

  function saveBill(form: BillForm) {
    const current = entry?.kind === "bill" ? entry.bill : undefined;
    const value = { label: form.label.trim(), amount: Number(form.amount), currency: form.currency, dueDate: form.dueDate, recurrence: form.recurrence };
    if (current) editBill(current.id, value);
    else addBill({ ...value, paid: false, category: detectBrandMeta(value.label).category ?? "other" });
    hapticSuccessPattern();
    reload();
    move(form.dueDate);
    return true;
  }

  async function erase() {
    if (!entry) return;
    hapticRigidImpact();
    setEntry(null);
    if (entry.kind === "bill" && entry.bill) {
      const bill = entry.bill;
      removeBill(bill.id);
      reload();
      success(t("removed"), bill.label, {
        label: t("undo"),
        onClick: () => {
          restoreBill(bill);
          reload();
        },
      });
    }
    if (entry.kind === "event" && entry.item) {
      const { title, body, startAt, endAt, data } = entry.item;
      if (!(await attempt(() => remove((entry.item as Item).id)))) return;
      success(t("removed"), title, { label: t("undo"), onClick: () => void attempt(() => create({ title, body, startAt, endAt, data })) });
    }
  }

  const billRow = (due: Due, dated = false) => (
    <li key={`${due.bill.id}-${due.day}`} className="cal-bill" data-paid={due.paid}>
      <button type="button" className="cal-bill__open" onClick={() => setEntry({ kind: "bill", day: due.day, bill: due.bill })}>
        <strong>{due.bill.label}</strong>
        <span>
          {dated ? dayOf(due.day).toLocaleDateString(language, { weekday: "short", day: "numeric" }) : t(due.paid ? "paid" : "due")}
        </span>
      </button>
      <b>{formatCurrency(due.bill.amount, due.bill.currency, language)}</b>
      <button
        type="button"
        role="checkbox"
        aria-checked={due.paid}
        className="task-check"
        aria-label={`${t(due.paid ? "markDue" : "markPaid")} : ${due.bill.label}`}
        onClick={() => {
          if (!due.paid) hapticSuccessPattern();
          setPaidOn(due.bill, due.day, !due.paid);
          reload();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6.5 12.5 3.7 3.7 7.3-8" pathLength="1" />
        </svg>
      </button>
    </li>
  );

  const eventRow = ({ item, allDay, start, end, day: on }: DayEvent) => (
    <li key={`${item.id}-${on}`}>
      <button type="button" className="cal-event" onClick={() => setEntry({ kind: "event", day: on, item })}>
        <time>{allDay ? t("allDay") : hour(start)}</time>
        <span>
          <strong>{item.title}</strong>
          {(!allDay && end) || item.data?.location ? <small>{[!allDay && end ? `${hour(start)} – ${hour(end)}` : "", typeof item.data?.location === "string" ? item.data.location : ""].filter(Boolean).join(", ")}</small> : null}
          {item.body && <small>{item.body}</small>}
        </span>
      </button>
    </li>
  );

  return (
    <div className="cal">
      <section className="cal-month" aria-label={t("title")}>
        <header>
          <h1>
            <span>{monthName}</span> <small>{month.slice(0, 4)}</small>
          </h1>
          <div>
            {!today.startsWith(month) || day !== today ? (
              <button type="button" className="cal-today" onClick={() => move(today)}>
                {t("today")}
              </button>
            ) : null}
            <button type="button" className="cal-turn" onClick={() => turn(-1)} aria-label={t("previous")}>
              <Icon name="chevron-left" />
            </button>
            <button type="button" className="cal-turn" onClick={() => turn(1)} aria-label={t("next")}>
              <Icon name="chevron-right" />
            </button>
          </div>
        </header>
        <div className="cal-week" aria-hidden="true">
          {days.slice(0, 7).map((value) => (
            <span key={value}>{dayOf(value).toLocaleDateString(language, { weekday: "short" }).replace(".", "")}</span>
          ))}
        </div>
        <div className="cal-stage">
          <AnimatePresence initial={false} custom={way}>
            <motion.div
              key={month}
              className="cal-grid"
              style={{ gridTemplateRows: `repeat(${days.length / 7}, minmax(0, 1fr))` }}
              onKeyDown={onKeys}
              custom={way}
              variants={{ enter: (side: number) => ({ x: reduced ? 0 : `${side * 100}%`, opacity: reduced ? 0 : 1 }), rest: { x: 0, opacity: 1 }, leave: (side: number) => ({ x: reduced ? 0 : `${side * -100}%`, opacity: reduced ? 0 : 1 }) }}
              initial="enter"
              animate="rest"
              exit="leave"
              transition={reduced ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.5 }}
            >
              {days.map((value) => {
                const list = events.get(value) ?? [];
                const owed = dues.filter((due) => due.day === value);
                const marks = [...list.map(({ item, allDay, start }) => ({ key: item.id, label: item.title, time: allDay ? "" : hour(start), kind: "event" })), ...owed.map((due) => ({ key: due.bill.id, label: due.bill.label, time: "", kind: due.paid ? "paid" : "due" }))];
                const room = marks.length > 3 ? 2 : 3;
                const date = dayOf(value);
                return (
                  <button
                    key={value}
                    type="button"
                    data-day={value}
                    className="cal-day"
                    data-out={!value.startsWith(month)}
                    data-today={value === today}
                    aria-pressed={value === day}
                    aria-current={value === today ? "date" : undefined}
                    tabIndex={value === day ? 0 : -1}
                    aria-label={[date.toLocaleDateString(language, { weekday: "long", day: "numeric", month: "long" }), ...marks.map((mark) => mark.label)].join(", ")}
                    onClick={() => move(value)}
                    onDoubleClick={() => setEntry({ kind: "event", day: value })}
                  >
                    <b>{date.getDate()}</b>
                    {marks.slice(0, room).map((mark) => (
                      <span key={mark.key} className="cal-mark" data-kind={mark.kind}>
                        {mark.time && <i>{mark.time}</i>}
                        {mark.label}
                      </span>
                    ))}
                    {marks.length > room && <em>{t("more", { n: marks.length - room })}</em>}
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>
      <section className="cal-side" aria-live="polite">
        <div className="cal-views" role="group" aria-label={t("title")}>
          {(["agenda", "bills"] as const).map((value) => (
            <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>
              {view === value && <motion.span layoutId="cal-view" transition={reduced ? { duration: 0 } : { type: "spring", bounce: 0.16, duration: 0.5 }} />}
              <em>{t(value)}</em>
            </button>
          ))}
        </div>
        <div className="cal-side__scroll">
          {isOffline && <p className="cal-note">{t("offline")}</p>}
          {view === "agenda" ? (
            <>
              <h2>{dayOf(day).toLocaleDateString(language, { weekday: "long", day: "numeric", month: "long" })}</h2>
              {ofDay.length > 0 && <ul>{ofDay.map(eventRow)}</ul>}
              {dueToday.length > 0 && <ul>{dueToday.map((due) => billRow(due))}</ul>}
              {!ofDay.length && !dueToday.length && !loading && (
                <div className="cal-free">
                  <strong>{t("free")}</strong>
                  <p>{t("freeHint")}</p>
                </div>
              )}
            </>
          ) : ofMonth.length ? (
            <>
              <h2>{t(open.length ? "left" : "settled", { month: monthName })}</h2>
              {open.length > 0 && <p className="cal-sum">{totals(open, language)}</p>}
              <ul>{ofMonth.map((due) => billRow(due, true))}</ul>
            </>
          ) : (
            <div className="cal-free">
              <strong>{t("noBills")}</strong>
              <p>{t("noBillsHint")}</p>
            </div>
          )}
        </div>
        <button type="button" className="cal-add" onClick={() => setEntry({ kind: view === "bills" ? "bill" : "event", day })}>
          <Icon name="plus" />
          {t("add")}
        </button>
      </section>
      {entry && <EntryForm entry={entry} t={t} onClose={() => setEntry(null)} onEvent={saveEvent} onBill={saveBill} onRemove={() => void erase()} />}
    </div>
  );
}
