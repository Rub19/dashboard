import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import { clearJwksCache, clearSessionRevocationCache } from "../src/middleware/auth.js";
import { clearLocalRateLimits } from "../src/middleware/rate-limit.js";
import { clearCache } from "../src/utils/cache.js";
import { isBlockedHost, rssRoute } from "../src/routes/rss.js";
import { teamInviteRoute } from "../src/routes/team-invite.js";
import { isReservedAlias, updateAlias } from "../src/services/mail-client.js";
import { accessToken, invoke, json, payload, testEnv, USER_ID } from "./helpers.mjs";

beforeEach(() => {
  clearCache();
  clearJwksCache();
  clearLocalRateLimits();
  clearSessionRevocationCache();
});

const post = (body) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("a session with no device row is still asked for its second factor", async () => {
  const fetchImpl = async (input) => {
    const url = new URL(String(input));
    if (url.pathname === "/rest/v1/ethone_user_data") return json([{ id: "t", user_id: USER_ID, kind: "totp", data: { verified: true } }]);
    return json([]);
  };
  const response = await invoke("/api/auth/devices", { env: testEnv({ __TEST_FETCH__: fetchImpl }), token: await accessToken({ session_id: "ghost" }) });
  assert.equal(response.status, 401);
  assert.equal((await payload(response)).error.code, "MFA_REQUIRED");
});

test("removing a device keeps its session revoked and hides it from the list", async () => {
  const current = { id: "11111111-1111-4111-8111-111111111111", user_id: USER_ID, session_id: "s-current", revoked_at: null };
  const other = { id: "22222222-2222-4222-8222-222222222222", user_id: USER_ID, session_id: "s-other", revoked_at: "2026-01-01T00:00:00Z" };
  const rows = [current, other];
  const fetchImpl = async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname !== "/rest/v1/ethone_devices") return json([]);
    const id = url.searchParams.get("id")?.slice(3);
    const session = url.searchParams.get("session_id")?.slice(3);
    const found = rows.filter((row) => (!id || row.id === id) && (!session || row.session_id === session));
    assert.notEqual(init?.method, "DELETE");
    if (init?.method === "PATCH") found.forEach((row) => Object.assign(row, JSON.parse(init.body)));
    return json(found);
  };
  const env = testEnv({ __TEST_FETCH__: fetchImpl });
  const token = await accessToken({ session_id: "s-current" });
  const removed = await invoke("/api/auth/device/remove", { env, token, ...post({ deviceId: other.id }) });
  assert.equal(removed.status, 200);
  const denied = await invoke("/api/auth/devices", { env, token: await accessToken({ session_id: "s-other" }) });
  assert.equal((await payload(denied)).error.code, "SESSION_REVOKED");
  const list = await payload(await invoke("/api/auth/devices", { env, token }));
  assert.equal(JSON.stringify(list).includes(other.id), false);
});

test("a signed-in answer on a public route is never stored by a shared cache", async () => {
  const env = testEnv({ __TEST_FETCH__: async () => json([]) });
  const response = await invoke("/api/connections", { env, token: await accessToken({ session_id: "s" }) });
  assert.match(response.headers.get("cache-control"), /private, no-store/);
});

test("ids sent by a client cannot add filters to a database query", async () => {
  let query = "";
  const env = testEnv({ __TEST_FETCH__: async (input) => { query = new URL(String(input)).search; return json([]); } });
  await updateAlias(env, USER_ID, "x&user_id=neq.0", { display_name: "a" });
  assert.equal(query.includes("&user_id=neq.0"), false);
});

test("addresses that look official are reserved", () => {
  for (const alias of ["security@ethone.dev", "Admin@ethone.dev", "no-reply@ethone.dev", "sup.port@ethone.dev", "support+x@ethone.dev"]) assert.equal(isReservedAlias(alias), true, alias);
  assert.equal(isReservedAlias("rub19@ethone.dev"), false);
});

test("a team invitation only ever links to ethone.dev and escapes the name", async () => {
  let mail;
  const env = testEnv({ RESEND_API_KEY: "k", RESEND_FROM: "a@ethone.dev", __TEST_FETCH__: async (input, init) => { mail = JSON.parse(init.body); return json({ id: "1" }); } });
  const request = new Request("https://worker.test/api/team/invite", post({ email: "a@b.fr", token: "abc\"><b>", invite_url: "https://evil.example", display_name: "<img src=x>" }));
  await teamInviteRoute({ request, env, auth: { userId: USER_ID } });
  assert.equal(mail.html.includes("evil.example"), false);
  assert.equal(mail.html.includes("<img"), false);
  assert.equal(mail.html.includes("<b>"), false);
});

test("feeds cannot point at an internal address, even through a redirect", async () => {
  for (const host of ["localhost", "127.0.0.1", "10.0.0.1", "[::1]", "intranet", "db.internal"]) assert.equal(isBlockedHost(host), true, host);
  assert.equal(isBlockedHost("www.lemonde.fr"), false);
  const env = { __TEST_FETCH__: async () => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }) };
  const request = new Request("https://worker.test/api/rss?url=https%3A%2F%2Fnews.example%2Ffeed");
  await assert.rejects(rssRoute({ request, env, auth: { userId: USER_ID } }), { code: "INVALID_PARAMETER" });
});

test("RSS titles in CDATA and Atom links are read", async () => {
  const read = async (xml) => {
    const request = new Request("https://worker.test/api/rss?url=https%3A%2F%2Fnews.example%2Ffeed");
    return (await rssRoute({ request, env: { __TEST_FETCH__: async () => new Response(xml) }, auth: { userId: USER_ID } })).data;
  };
  const rss = await read("<rss><channel><title>Fil</title><item><title><![CDATA[Un <b>titre</b> &amp; plus]]></title><link>https://a.fr/1</link></item></channel></rss>");
  assert.equal(rss.title, "Fil");
  assert.deepEqual([rss.items[0].title, rss.items[0].link], ["Un titre & plus", "https://a.fr/1"]);
  const atom = await read('<feed><title>Atom</title><entry><title>T</title><link rel="self" href="https://a.fr/self"/><link rel="alternate" href="https://a.fr/2"/></entry></feed>');
  assert.equal(atom.items[0].link, "https://a.fr/2");
});
