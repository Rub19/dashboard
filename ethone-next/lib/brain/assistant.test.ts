import { findByTitle, fitTurns, noteHtml, readReply, relevant, rules, TURN_LIMIT } from "./assistant";

describe("readReply", () => {
  it("sépare le texte et les actions", () => {
    const reply = readReply('Voilà. ¶- un ¶- deux @@{"do":"task","title":"Appeler Karim","due":"2027-01-05","priority":"high"} @@{"do":"focus","preset":"pomodoro"}');
    expect(reply.text).toBe("Voilà.\n- un\n- deux");
    expect(reply.actions).toHaveLength(2);
    const task = reply.actions[0];
    if (task.do !== "task") throw new Error("tâche attendue");
    expect(new Date(task.due as string).getDate()).toBe(5);
    expect(task.priority).toBe("high");
  });

  it("garde les accolades et retours à la ligne dans une note", () => {
    const reply = readReply('@@{"do":"note","title":"Code","text":"a { b } ¶- c\nfin"}');
    expect(reply.actions[0]).toEqual({ do: "note", title: "Code", text: "a { b }\n- c\nfin" });
    expect(reply.text).toBe("");
  });

  it("refuse ce qui n'est pas prévu", () => {
    const reply = readReply('ok @@{"do":"delete","title":"tout"} @@{"do":"open","page":"https://x.test"} @@{"do":"event","title":"x","date":"2027-02-31"} @@{cassé}');
    expect(reply.actions).toEqual([]);
    expect(reply.text).toBe("ok");
  });

  it("n'affiche pas une action coupée", () => {
    expect(readReply('Bien. @@{"do":"note","title":"x').text).toBe("Bien.");
    expect(readReply("un e-mail @@ bizarre").text).toBe("un e-mail @@ bizarre");
  });

  it("donne une heure de fin après le début", () => {
    const action = readReply('@@{"do":"event","title":"Dîner","date":"2027-01-05","time":"20:30","end":"19:00"}').actions[0];
    if (action.do !== "event") throw new Error("événement attendu");
    expect(new Date(action.end).getTime() - new Date(action.start).getTime()).toBe(3600000);
  });
});

describe("rules", () => {
  const base = { name: "Hélio", style: "Sois direct.", length: "brief" as const, language: "fr", now: new Date(2027, 0, 2, 9, 5) };
  it("tient dans la limite et respecte les accès", () => {
    const all = rules({ ...base, access: { notes: true, tasks: true, calendar: true, settings: true, memory: true } });
    expect(all.length).toBeLessThan(TURN_LIMIT);
    expect(all).toContain("2027-01-02");
    expect(all).toContain("Tu ne peux rien supprimer");
    const none = rules({ ...base, access: { notes: false, tasks: false, calendar: false, settings: false, memory: false } });
    expect(none).not.toContain('"do":"task"');
    expect(none).not.toContain('"do":"remember"');
  });
});

describe("fitTurns", () => {
  it("garde toujours les consignes et la dernière question", () => {
    const history = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? ("assistant" as const) : ("user" as const), content: `${i} ${"x".repeat(900)}` }));
    const turns = fitTurns("consignes", ["données"], history);
    expect(turns[0]).toEqual({ role: "system", content: "consignes" });
    expect(turns[1].content).toBe("données");
    expect(turns.at(-1)?.content.startsWith("29 ")).toBe(true);
    expect(turns.length).toBeLessThanOrEqual(12);
    expect(turns.reduce((sum, turn) => sum + turn.content.length, 0)).toBeLessThanOrEqual(12000);
  });
});

describe("recherche", () => {
  const notes = [{ title: "Recette crêpes", body: "farine, lait" }, { title: "Voyage", body: "billets pour Lisbonne" }];
  it("trouve la note utile sans tenir compte des accents", () => {
    expect(relevant("c'est quoi ma recette de crepes ?", notes)).toEqual([notes[0]]);
    expect(relevant("bonjour ça va ?", notes)).toEqual([]);
  });
  it("ne devine pas entre deux tâches proches", () => {
    const tasks = [{ title: "Appeler Karim" }, { title: "Appeler Paul" }];
    expect(findByTitle("appeler", tasks)).toBeNull();
    expect(findByTitle("appeler karim", tasks)).toBe(tasks[0]);
  });
});

it("noteHtml met en forme sans laisser passer de balise", () => {
  expect(noteHtml("# Courses\n- lait\n- **pain**\n<img src=x>")).toBe("<h1>Courses</h1><ul><li>lait</li><li><strong>pain</strong></li></ul><p>&lt;img src=x&gt;</p>");
});
