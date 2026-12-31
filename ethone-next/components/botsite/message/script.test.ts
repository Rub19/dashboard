/** @jest-environment node */
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "@jest/globals";
import { decodeScript, encodeScript, findIssues, measure, moveAt, readScript, removeAt, setAt, toEmoji, type Script } from "./script";

const sample: Script = { v2: true, components: [{ type: 17, accent_color: 1, components: [{ type: 10, content: "a" }, { type: 14, divider: true, spacing: 1 }, { type: 1, components: [{ type: 2, style: 5, label: "x", url: "https://e.test" }] }] }] };

describe("script", () => {
  it("fait l'aller-retour et reste lisible par le bot", async () => {
    const code = await encodeScript(sample);
    expect(await decodeScript(`https://x.dev/#${code}`)).toEqual(sample);
    expect(JSON.parse(inflateRawSync(Buffer.from(code.slice(6), "base64url")).toString())).toEqual(sample);
  });
  it("refuse le contenu piégé", async () => {
    const pack = (v: string) => `etho1.${deflateRawSync(Buffer.from(v)).toString("base64url")}`;
    expect(await decodeScript(pack("a".repeat(500_000)))).toBeNull();
    expect(await decodeScript("etho1.%%")).toBeNull();
    expect(await decodeScript(pack("[]"))).toBeNull();
    expect(readScript({ v2: true, components: [{ type: 17, components: [{ type: 17, components: [] }, { type: 9 }, null, 4] }] })).toEqual({ v2: true, components: [{ type: 17, components: [] }] });
  });
  it("compte, vérifie et modifie", () => {
    expect(measure(sample)).toEqual({ nodes: 5, chars: 1 });
    expect(findIssues(sample)).toEqual([]);
    const bad = setAt(sample, ["components", 0, "components", 2, "components", 0, "url"], "javascript:x");
    expect(findIssues(bad)[0].reason).toBe("url");
    expect(sample.components[0]).toMatchObject({ accent_color: 1 });
    const moved = moveAt(sample, ["components", 0, "components", 0], 1) as typeof sample;
    expect((moved.components[0] as { components: { type: number }[] }).components[0].type).toBe(14);
    expect(findIssues(removeAt(sample, ["components", 0]))[0].reason).toBe("empty");
    expect(toEmoji("<a:x:123456789012345678>")).toEqual({ id: "123456789012345678", name: "x", animated: true });
  });
});
