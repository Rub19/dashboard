import { getNextDueDate, isPaidOn, parseISODate, type Bill } from "@/lib/bills-manager";
import type { BrainMemory } from "@/lib/brain/memory";
import type { Item } from "@/lib/hooks/useItems";

const DAY = 86400000;
const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

export function daysFromToday(iso: string | undefined, now: Date): number | null {
  const time = iso ? new Date(iso).getTime() : NaN;
  return Number.isNaN(time) ? null : Math.round((midnight(new Date(time)) - midnight(now)) / DAY);
}

const dayName = (date: Date) => date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const clock = (date: Date) => date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

export function taskFacts(tasks: Item[], now: Date): string {
  const open = tasks.filter((task) => !task.done);
  if (!open.length) return "TÂCHES : aucune en cours.";
  const due = (task: Item) => daysFromToday(task.data?.dueDate as string | undefined, now);
  const lines = [...open]
    .sort((a, b) => (due(a) ?? 9999) - (due(b) ?? 9999))
    .slice(0, 20)
    .map((task) => {
      const days = due(task);
      const when = days === null ? "sans date" : days < 0 ? `en retard de ${-days} j` : days === 0 ? "aujourd'hui" : days === 1 ? "demain" : `dans ${days} j`;
      return `- ${task.title.slice(0, 90)} (${when}${task.data?.priority === "high" ? ", importante" : ""})`;
    });
  return `TÂCHES EN COURS (${open.length}) :\n${lines.join("\n")}`;
}

export function eventFacts(events: Item[], now: Date): string {
  const next = events
    .filter((event) => {
      const days = daysFromToday(event.startAt, now);
      return days !== null && days >= 0 && days <= 14;
    })
    .sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)))
    .slice(0, 12)
    .map((event) => {
      const start = new Date(event.startAt as string);
      return `- ${dayName(start)} à ${clock(start)} : ${event.title.slice(0, 90)}`;
    });
  return next.length ? `AGENDA DES 14 PROCHAINS JOURS :\n${next.join("\n")}` : "AGENDA : rien dans les 14 prochains jours.";
}

export function billFacts(question: string, bills: Bill[], now: Date): string {
  if (!/factur|abonnement|dépens|depens|budget|argent|payer|coût|cout|bill|subscription|spend/i.test(question)) return "";
  if (!bills.length) return "FACTURES : aucune enregistrée.";
  const lines = bills.slice(0, 20).map((bill) => {
    const next = getNextDueDate(bill, now);
    const rhythm = { none: "une fois", weekly: "chaque semaine", monthly: "chaque mois", yearly: "chaque année" }[bill.recurrence];
    return `- ${bill.label.slice(0, 60)} : ${bill.amount} ${bill.currency}, ${rhythm}${next ? `, le ${dayName(parseISODate(next))}` : ""}${(next ? isPaidOn(bill, next) : bill.paid) ? ", payée" : ""}`;
  });
  return `FACTURES ET ABONNEMENTS :\n${lines.join("\n")}`;
}

const MEMORY_SETTING: Record<string, string> = { "task-types": "taskTypes" };

export function usableMemories(memories: BrainMemory[], allowed: Record<string, boolean>, now: Date): BrainMemory[] {
  return memories.filter((memory) => allowed[MEMORY_SETTING[memory.category] ?? memory.category] !== false && !(memory.expires_at && new Date(memory.expires_at) < now));
}
