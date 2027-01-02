import { billFacts, daysFromToday, eventFacts, taskFacts, usableMemories } from "./context";

const now = new Date(2027, 0, 2, 23, 30);
const at = (day: number, hour = 12) => new Date(2027, 0, day, hour).toISOString();

it("compte les jours du calendrier, pas des tranches de 24 h", () => {
  expect(daysFromToday(at(3, 0), now)).toBe(1);
  expect(daysFromToday(at(2, 0), now)).toBe(0);
  expect(daysFromToday(undefined, now)).toBeNull();
  expect(daysFromToday("rien", now)).toBeNull();
});

it("décrit les tâches par urgence", () => {
  const facts = taskFacts([
    { id: "1", title: "Sans date", body: "" },
    { id: "2", title: "Vieille", body: "", data: { dueDate: at(1) } },
    { id: "3", title: "Finie", body: "", done: true },
  ], now);
  expect(facts).toContain("(2)");
  expect(facts.indexOf("Vieille")).toBeLessThan(facts.indexOf("Sans date"));
  expect(facts).toContain("en retard de 1 j");
  expect(facts).not.toContain("Finie");
});

it("ne donne que l'agenda à venir", () => {
  const facts = eventFacts([{ id: "1", title: "Passé", body: "", startAt: at(1) }, { id: "2", title: "Dîner", body: "", startAt: at(4, 20) }], now);
  expect(facts).toContain("Dîner");
  expect(facts).not.toContain("Passé");
});

it("ne partage les factures que si on en parle", () => {
  expect(billFacts("bonjour", [], now)).toBe("");
  expect(billFacts("mes abonnements", [], now)).toContain("aucune");
});

it("respecte les catégories coupées et l'expiration", () => {
  const memory = (id: string, category: string, expires: string) => ({ id, category, key: id, value: id, created_at: "", updated_at: "", expires_at: expires }) as never;
  const list = [memory("a", "habits", at(20)), memory("b", "task-types", at(20)), memory("c", "habits", at(1))];
  expect(usableMemories(list, { habits: true, taskTypes: false }, now).map((item) => item.id)).toEqual(["a"]);
});
