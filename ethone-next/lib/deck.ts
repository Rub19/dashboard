import { NAVIGATION_ITEMS, isActiveRoute } from "@/lib/navigation";

export type DeckPage = { id: string; label: string; href: string; adminOnly?: boolean };
export type DeckGroup = { id: string; label: string; icon: string; pages: DeckPage[] };

function pages(...ids: string[]): DeckPage[] {
  return ids.flatMap((id) => {
    const item = NAVIGATION_ITEMS.find((entry) => entry.id === id);
    return item ? [{ id, label: item.label, href: item.href, adminOnly: id === "admin" }] : [];
  });
}

const extra = (id: string, label = id): DeckPage => ({ id, label, href: `/${id}/` });

export const DECK_GROUPS: DeckGroup[] = [
  { id: "today", label: "deckToday", icon: "home", pages: pages("home", "calendar", "weather", "activity") },
  { id: "todo", label: "deckTodo", icon: "tasks", pages: pages("tasks", "habits", "focus", "flows") },
  { id: "notes", label: "notes", icon: "notes", pages: [...pages("notes", "files", "brain"), extra("scratchpad", "deckScratchpad"), extra("drop")] },
  { id: "mail", label: "mail", icon: "mail", pages: pages("mail", "team", "spaces", "interactions") },
  { id: "play", label: "games", icon: "gamepad-2", pages: [...pages("games", "matches"), extra("soundscape"), ...pages("discord")] },
  {
    id: "setup",
    label: "settings",
    icon: "settings",
    pages: [...pages("settings", "connections", "plugins", "analytics"), extra("macros"), extra("personas"), extra("system"), ...pages("admin")],
  },
];

export function deckPosition(pathname: string): { group: number; page: DeckPage | null } {
  let best: { group: number; page: DeckPage | null } = { group: -1, page: null };
  DECK_GROUPS.forEach((group, index) => {
    for (const page of group.pages) {
      if (!isActiveRoute(pathname, page.href)) continue;
      if (!best.page || page.href.length > best.page.href.length) best = { group: index, page };
    }
  });
  if (best.group < 0 && pathname.startsWith("/dashboard")) return { group: 0, page: DECK_GROUPS[0].pages[0] };
  return best;
}
