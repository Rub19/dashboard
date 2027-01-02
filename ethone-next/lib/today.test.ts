import { cleanWidgets, DEFAULT_TODAY_WIDGETS, greetingKey, matchOutcome, sameDay } from "./today";
import { DECK_GROUPS, deckPosition } from "./deck";
import { NAVIGATION_ITEMS } from "./navigation";

describe("accueil", () => {
  it("nettoie la liste de widgets enregistrée", () => {
    expect(cleanWidgets(undefined)).toEqual(DEFAULT_TODAY_WIDGETS);
    expect(cleanWidgets(["mail", "inconnu", "mail", "tasks"])).toEqual(["mail", "tasks"]);
    expect(cleanWidgets([])).toEqual([]);
  });

  it("choisit le bon salut", () => {
    expect([8, 14, 21, 2].map(greetingKey)).toEqual(["deckMorning", "deckAfternoon", "deckEvening", "deckEvening"]);
  });

  it("reconnaît le jour et le résultat", () => {
    const now = new Date(2027, 0, 2, 20);
    expect(sameDay(new Date(2027, 0, 2, 1).toISOString(), now)).toBe(true);
    expect(sameDay("pas une date", now)).toBe(false);
    expect(["Win", "Defeat", undefined].map(matchOutcome)).toEqual(["win", "loss", "other"]);
  });
});

describe("menu", () => {
  it("garde toutes les pages accessibles", () => {
    const ids = DECK_GROUPS.flatMap((group) => group.pages.map((page) => page.id));
    expect(NAVIGATION_ITEMS.filter((item) => !ids.includes(item.id))).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("trouve le groupe de la page ouverte", () => {
    expect(deckPosition("/").page?.id).toBe("home");
    expect(deckPosition("/dashboard/").page?.id).toBe("home");
    expect(DECK_GROUPS[deckPosition("/calendar/").group].id).toBe("today");
    expect(DECK_GROUPS[deckPosition("/settings/appearance/").group].id).toBe("setup");
    expect(deckPosition("/rss/").group).toBe(-1);
  });
});
