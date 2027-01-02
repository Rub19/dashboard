"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import type { CalendarText } from "@/lib/calendar-copy";
import { emptyEvent, readEvent, type EventForm, type Repeat } from "@/lib/calendar";
import type { Item } from "@/lib/hooks/useItems";
import type { Bill, Recurrence } from "@/lib/bills-manager";

export type BillForm = { label: string; amount: string; currency: string; dueDate: string; recurrence: Recurrence };
export type Entry = { kind: "event"; day: string; item?: Item } | { kind: "bill"; day: string; bill?: Bill };

const CURRENCIES = ["€", "$", "£", "CHF"];
const RHYTHM: [Recurrence, Repeat][] = [["none", "none"], ["weekly", "week"], ["monthly", "month"], ["yearly", "year"]];

export default function EntryForm({ entry, t, onClose, onEvent, onBill, onRemove }: { entry: Entry; t: CalendarText; onClose: () => void; onEvent: (form: EventForm) => Promise<boolean>; onBill: (form: BillForm) => boolean; onRemove: () => void }) {
  const editing = entry.kind === "event" ? Boolean(entry.item) : Boolean(entry.bill);
  const [kind, setKind] = useState(entry.kind);
  const [event, setEvent] = useState<EventForm>(() => (entry.kind === "event" && entry.item ? readEvent(entry.item) : emptyEvent(entry.day, new Date())));
  const [bill, setBill] = useState<BillForm>(() =>
    entry.kind === "bill" && entry.bill
      ? { label: entry.bill.label, amount: String(entry.bill.amount), currency: entry.bill.currency, dueDate: entry.bill.dueDate, recurrence: entry.bill.recurrence }
      : { label: "", amount: "", currency: "€", dueDate: entry.day, recurrence: "monthly" }
  );
  const [busy, setBusy] = useState(false);
  const edit = (patch: Partial<EventForm>) => setEvent((now) => ({ ...now, ...patch }));
  const amount = Number(bill.amount.replace(",", "."));
  const ready = kind === "event" ? Boolean(event.title.trim() && event.day) : Boolean(bill.label.trim() && bill.dueDate && bill.amount && Number.isFinite(amount) && amount >= 0);
  const word = (repeat: Repeat) => t(repeat === "none" ? "never" : repeat);

  async function submit() {
    if (!ready || busy) return;
    setBusy(true);
    const done = kind === "event" ? await onEvent(event) : onBill({ ...bill, amount: String(amount) });
    setBusy(false);
    if (done) onClose();
  }

  return (
    <Modal isOpen onClose={onClose} title={t(kind === "event" ? (editing ? "editEvent" : "newEvent") : editing ? "editBill" : "newBill")} cancelLabel={t("close")} hideFooter contentClassName="entry">
      <form
        onSubmit={(submitted) => {
          submitted.preventDefault();
          void submit();
        }}
      >
        {!editing && (
          <div className="entry__kind" role="group">
            {(["event", "bill"] as const).map((value) => (
              <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}>
                {t(value)}
              </button>
            ))}
          </div>
        )}
        {kind === "event" ? (
          <>
            <label>
              <span>{t("name")}</span>
              <input autoFocus type="text" maxLength={160} value={event.title} onChange={(change) => edit({ title: change.target.value })} />
            </label>
            <label className="entry__check">
              <span>{t("allDay")}</span>
              <input type="checkbox" role="switch" checked={event.allDay} onChange={(change) => edit({ allDay: change.target.checked })} />
            </label>
            <div className="entry__pair">
              <label>
                <span>{t("day")}</span>
                <input type="date" required value={event.day} onChange={(change) => edit({ day: change.target.value, until: event.until < change.target.value || event.until === event.day ? change.target.value : event.until })} />
              </label>
              <label>
                <span>{t("until")}</span>
                <input type="date" min={event.day} value={event.until} onChange={(change) => edit({ until: change.target.value || event.day })} />
              </label>
            </div>
            {!event.allDay && (
              <div className="entry__pair">
                <label>
                  <span>{t("from")}</span>
                  <input type="time" required value={event.from} onChange={(change) => edit({ from: change.target.value })} />
                </label>
                <label>
                  <span>{t("to")}</span>
                  <input type="time" required value={event.to} onChange={(change) => edit({ to: change.target.value })} />
                </label>
              </div>
            )}
            <label>
              <span>{t("repeat")}</span>
              <select value={event.repeat} onChange={(change) => edit({ repeat: change.target.value as Repeat })}>
                {RHYTHM.map(([, value]) => (
                  <option key={value} value={value}>
                    {word(value)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t("place")}</span>
              <input type="text" maxLength={200} value={event.place} onChange={(change) => edit({ place: change.target.value })} />
            </label>
            <label>
              <span>{t("notes")}</span>
              <textarea rows={2} value={event.notes} onChange={(change) => edit({ notes: change.target.value })} />
            </label>
          </>
        ) : (
          <>
            <label>
              <span>{t("name")}</span>
              <input autoFocus type="text" maxLength={100} value={bill.label} onChange={(change) => setBill({ ...bill, label: change.target.value })} />
            </label>
            <div className="entry__pair">
              <label>
                <span>{t("amount")}</span>
                <input type="text" inputMode="decimal" value={bill.amount} onChange={(change) => setBill({ ...bill, amount: change.target.value })} />
              </label>
              <label>
                <span>{t("currency")}</span>
                <select value={bill.currency} onChange={(change) => setBill({ ...bill, currency: change.target.value })}>
                  {[...new Set([...CURRENCIES, bill.currency])].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="entry__pair">
              <label>
                <span>{t("day")}</span>
                <input type="date" required value={bill.dueDate} onChange={(change) => setBill({ ...bill, dueDate: change.target.value })} />
              </label>
              <label>
                <span>{t("repeat")}</span>
                <select value={bill.recurrence} onChange={(change) => setBill({ ...bill, recurrence: change.target.value as Recurrence })}>
                  {RHYTHM.map(([value, repeat]) => (
                    <option key={value} value={value}>
                      {word(repeat)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
        <footer>
          {editing && (
            <button type="button" className="entry__remove" onClick={onRemove}>
              {t("remove")}
            </button>
          )}
          <button type="submit" className="entry__save" disabled={!ready || busy}>
            {t("save")}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
