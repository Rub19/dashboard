import { billDates, getNextDueDate, isPaidOn, mergeBills, setPaidOn, listBills, type Bill } from "./bills-manager";
import { eventsByDay, isAllDay, monthDays, readEvent, writeEvent, emptyEvent } from "./calendar";

const bill = (patch: Partial<Bill>): Bill => ({ id: "b", label: "Loyer", amount: 10, currency: "€", dueDate: "2024-01-31", paid: false, category: "housing", recurrence: "monthly", createdAt: "", ...patch });
const event = (startAt: string, endAt: string, data = {}) => ({ id: startAt, title: "x", body: "", startAt, endAt, data });

describe("calendrier", () => {
  it("commence la grille un lundi et couvre tout le mois", () => {
    const days = monthDays("2027-01");
    expect(days[0]).toBe("2026-12-28");
    expect(days.at(-1)).toBe("2027-01-31");
    expect(days.length % 7).toBe(0);
  });

  it("garde le format des anciennes journées entières", () => {
    const old = event("2027-01-05T00:00:00.000Z", "2027-01-05T23:59:59.999Z");
    expect(isAllDay(old)).toBe(true);
    const days = eventsByDay([old], ["2027-01-04", "2027-01-05", "2027-01-06"]);
    expect([...days].map(([, list]) => list.length)).toEqual([0, 1, 0]);
  });

  it("étale un événement sur plusieurs jours et répète chaque semaine", () => {
    const trip = event(new Date(2027, 0, 5, 20).toISOString(), new Date(2027, 0, 7, 8).toISOString());
    const class_ = event(new Date(2027, 0, 5, 18).toISOString(), new Date(2027, 0, 5, 19).toISOString(), { repeat: "week" });
    const days = eventsByDay([trip, class_], ["2027-01-05", "2027-01-06", "2027-01-07", "2027-01-12"]);
    expect([...days].map(([, list]) => list.length)).toEqual([2, 1, 1, 1]);
    expect(days.get("2027-01-05")?.[0].item).toBe(class_);
  });

  it("relit ce qu'il écrit", () => {
    const form = { ...emptyEvent("2027-01-05", new Date(2027, 0, 1)), title: "Dentiste", place: "Lilas", repeat: "month" as const };
    expect(readEvent({ id: "1", ...writeEvent(form) })).toEqual(form);
  });
});

describe("factures", () => {
  it("reste en fin de mois et ne se perd pas après des années", () => {
    expect(getNextDueDate(bill({}), new Date(2027, 1, 1))).toBe("2027-02-28");
    expect(getNextDueDate(bill({}), new Date(2027, 2, 1))).toBe("2027-03-31");
    expect(getNextDueDate(bill({ recurrence: "weekly", dueDate: "2020-01-06" }), new Date(2027, 0, 5))).toBe("2027-01-11");
    expect(getNextDueDate(bill({ recurrence: "yearly", dueDate: "2024-02-29" }), new Date(2026, 5, 1))).toBe("2027-02-28");
    expect(billDates(bill({ recurrence: "weekly", dueDate: "2027-01-04" }), new Date(2027, 0, 1), new Date(2027, 0, 31)).length).toBe(4);
  });

  it("marque payée une seule échéance", () => {
    localStorage.setItem("ethone-bills-v1", JSON.stringify([bill({})]));
    const paid = setPaidOn(listBills()[0], "2027-01-31", true);
    expect([isPaidOn(paid, "2027-01-31"), isPaidOn(paid, "2027-02-28")]).toEqual([true, false]);
  });

  it("réunit les factures de deux appareils sans doublon", () => {
    const merged = JSON.parse(mergeBills(JSON.stringify([bill({ id: "a" })]), JSON.stringify([bill({ id: "a" }), bill({ id: "c" })])));
    expect(merged.map((item: Bill) => item.id)).toEqual(["a", "c"]);
  });
});
