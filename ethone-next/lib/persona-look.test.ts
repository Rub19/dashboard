import { personaLook } from "./persona-look";

describe("ambiance d'un persona", () => {
  it("garde l'ambiance choisie", () => expect(personaLook({ appearance: "night", theme: "obsidian" })).toBe("night"));
  it("convertit un ancien thème", () => expect(personaLook({ theme: "obsidian" })).toBe("dark"));
  it("retombe sur automatique", () => expect(personaLook({ appearance: "rose" })).toBe("auto"));
});
