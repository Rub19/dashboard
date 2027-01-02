import { spokenParts } from "./useVoice";

it("lit le texte sans la mise en forme ni le code", () => {
  expect(spokenParts("## Ta journée\n- **Payer** le [loyer](https://x.test).\n```js\na()\n```\nVoilà !")).toEqual(["Ta journée", "Payer le loyer.", "Voilà !"]);
});

it("coupe les longues phrases sans perdre de mot", () => {
  const long = Array.from({ length: 90 }, (_, i) => `mot${i}`).join(" ");
  const parts = spokenParts(long);
  expect(parts.length).toBeGreaterThan(1);
  expect(parts.join(" ")).toBe(long);
});
