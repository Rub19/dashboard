export const TODAY_WIDGETS = ["agenda", "tasks", "play", "music", "mail", "notes", "weather", "focus", "bills"] as const;

export type TodayWidgetId = (typeof TODAY_WIDGETS)[number];

export const DEFAULT_TODAY_WIDGETS: TodayWidgetId[] = ["agenda", "tasks", "play", "music"];

export function cleanWidgets(value: unknown): TodayWidgetId[] {
  if (!Array.isArray(value)) return DEFAULT_TODAY_WIDGETS;
  return [...new Set(value)].filter((id): id is TodayWidgetId => TODAY_WIDGETS.includes(id as TodayWidgetId));
}

export function sameDay(value: string | undefined, now: Date): boolean {
  if (!value) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toDateString() === now.toDateString();
}

export function greetingKey(hour: number): "deckMorning" | "deckAfternoon" | "deckEvening" {
  if (hour >= 5 && hour < 12) return "deckMorning";
  if (hour >= 12 && hour < 18) return "deckAfternoon";
  return "deckEvening";
}

export function matchOutcome(result: unknown): "win" | "loss" | "other" {
  const text = String(result ?? "").toLowerCase();
  if (/^(win|won|victory|victoire|true)/.test(text)) return "win";
  if (/^(loss|lose|lost|defeat|défaite|false)/.test(text)) return "loss";
  return "other";
}
