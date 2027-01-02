import type { Item } from "@/lib/hooks/useItems";
import { dayKey } from "@/lib/task-groups";

export type Repeat = "none" | "week" | "month" | "year";
export type DayEvent = { item: Item; day: string; allDay: boolean; start: Date; end: Date | null };

export const dayOf = (key: string) => new Date(`${key}T00:00`);
export const shiftDay = (key: string, days: number) => {
  const date = dayOf(key);
  return dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
};
export const shiftMonth = (month: string, count: number) => {
  const [year, index] = month.split("-").map(Number);
  return dayKey(new Date(year, index - 1 + count, 1)).slice(0, 7);
};

export function monthDays(month: string): string[] {
  const first = `${month}-01`;
  const lead = (dayOf(first).getDay() + 6) % 7;
  const [year, index] = month.split("-").map(Number);
  const length = new Date(year, index, 0).getDate();
  return Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, cell) => shiftDay(first, cell - lead));
}

export const isAllDay = (item: Item) => item.data?.allDay === true || (/T00:00:00(\.000)?(Z|\+00:00)$/.test(item.startAt ?? "") && /T23:59:59/.test(item.endAt ?? ""));
export const repeatOf = (item: Item): Repeat => (["week", "month", "year"].includes(String(item.data?.repeat)) ? (item.data?.repeat as Repeat) : "none");

function repeatsOn(first: string, day: string, repeat: Repeat): boolean {
  if (day < first) return false;
  const a = dayOf(first);
  const b = dayOf(day);
  if (repeat === "week") return a.getDay() === b.getDay();
  const last = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
  const sameDate = b.getDate() === Math.min(a.getDate(), last);
  return repeat === "month" ? sameDate : sameDate && a.getMonth() === b.getMonth();
}

export function eventsByDay(items: Item[], days: string[]): Map<string, DayEvent[]> {
  const map = new Map<string, DayEvent[]>(days.map((day) => [day, []]));
  for (const item of items) {
    const start = new Date(item.startAt ?? "");
    if (Number.isNaN(start.getTime())) continue;
    const end = item.endAt && !Number.isNaN(Date.parse(item.endAt)) ? new Date(item.endAt) : null;
    const allDay = isAllDay(item);
    const first = allDay ? (item.startAt as string).slice(0, 10) : dayKey(start);
    const last = !end ? first : allDay ? (item.endAt as string).slice(0, 10) : dayKey(end > start ? new Date(end.getTime() - 1) : start);
    const repeat = repeatOf(item);
    for (const day of days) {
      if (repeat === "none" ? day >= first && day <= last : repeatsOn(first, day, repeat)) map.get(day)?.push({ item, day, allDay: allDay || (repeat === "none" && day > first && day < last), start, end });
    }
  }
  for (const list of map.values()) list.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.getHours() * 60 + a.start.getMinutes() - b.start.getHours() * 60 - b.start.getMinutes());
  return map;
}

export type EventForm = { title: string; day: string; until: string; allDay: boolean; from: string; to: string; repeat: Repeat; place: string; notes: string };

const time = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

export function emptyEvent(day: string, now: Date): EventForm {
  const hour = day === dayKey(now) ? Math.min(22, now.getHours() + 1) : 9;
  return { title: "", day, until: day, allDay: false, from: `${String(hour).padStart(2, "0")}:00`, to: `${String(hour + 1).padStart(2, "0")}:00`, repeat: "none", place: "", notes: "" };
}

export function readEvent(item: Item): EventForm {
  const allDay = isAllDay(item);
  const start = new Date(item.startAt ?? "");
  const end = item.endAt ? new Date(item.endAt) : new Date(start.getTime() + 3600000);
  const day = allDay ? (item.startAt as string).slice(0, 10) : dayKey(start);
  return {
    title: item.title,
    day,
    until: allDay ? (item.endAt ?? item.startAt ?? day).slice(0, 10) : dayKey(end),
    allDay,
    from: allDay ? "09:00" : time(start),
    to: allDay ? "10:00" : time(end),
    repeat: repeatOf(item),
    place: typeof item.data?.location === "string" ? item.data.location : "",
    notes: item.body ?? "",
  };
}

export function writeEvent(form: EventForm, data: Record<string, unknown> = {}): { title: string; body: string; startAt: string; endAt: string; data: Record<string, unknown> } {
  const until = form.until < form.day ? form.day : form.until;
  const start = new Date(`${form.day}T${form.from}`);
  let end = new Date(`${until}T${form.to}`);
  if (end <= start) end = new Date(start.getTime() + 3600000);
  return {
    title: form.title.trim(),
    body: form.notes.trim(),
    startAt: form.allDay ? `${form.day}T00:00:00.000Z` : start.toISOString(),
    endAt: form.allDay ? `${until}T23:59:59.999Z` : end.toISOString(),
    data: { ...data, allDay: form.allDay, location: form.place.trim(), repeat: form.repeat },
  };
}
