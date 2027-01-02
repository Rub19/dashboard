import { findNotes, groupNotes, htmlToMarkdown } from "./notes";

const now = new Date(2027, 0, 10, 12);
const note = (id: string, title: string, body: string, day: number, pinned = false) => ({ id, title, body, updatedAt: new Date(2027, 0, day, 9).toISOString(), data: { pinned } });
const list = [note("a", "Zoo", "<p>lion</p>", 10), note("b", "Avion", "<p>billet pour Lyon</p>", 9), note("c", "Menu", "<p>riz</p>", 6), note("d", "Codes", "<p>porte</p>", 1, true), note("e", "Vieux", "", 1)];

describe("notes", () => {
  it("range par date et garde les épinglées en tête", () => {
    expect(groupNotes(list, "recent", now).map((group) => [group.id, group.notes.map((item) => item.id).join("")])).toEqual([["pinned", "d"], ["today", "a"], ["yesterday", "b"], ["week", "c"], ["older", "e"]]);
  });

  it("trie par titre sans couper par date", () => {
    expect(groupNotes(list, "title", now)[1].notes.map((item) => item.title)).toEqual(["Avion", "Menu", "Vieux", "Zoo"]);
  });

  it("cherche tous les mots dans le titre et le texte, pas dans les balises", () => {
    expect(findNotes(list, "avion LYON").map((item) => item.id)).toEqual(["b"]);
    expect(findNotes(list, "<p>")).toEqual([]);
  });

  it("garde la mise en forme à l'export", () => {
    expect(htmlToMarkdown('<h1>Titre</h1><p>Un <b>mot</b> et <a href="https://ethone.dev">un lien</a></p><ol><li>Un</li><li>Deux</li></ol><blockquote>Oui</blockquote>')).toBe("# Titre\n\nUn **mot** et [un lien](https://ethone.dev)\n\n1. Un\n2. Deux\n\n> Oui");
  });
});
