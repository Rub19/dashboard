import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Collection, PermissionFlagsBits } from 'discord.js';

process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), 'ethone-v23-test-')));
const { EXTRA_BY_ID } = await import('../src/modules/extras/catalog.js');
const { patchSchema } = await import('../src/modules/extras/fields.js');
const { extrasStore } = await import('../src/modules/extras/store.js');
const { fieldModal, saveExtra, settingsView } = await import('../src/modules/extras/panel.js');
const { archivePins, linkOf, messageDue, nightClose, reactionRole, scheduledMessages } = await import('../src/modules/extras/automation.js');
const { giveawayRule, rewardWinners } = await import('../src/modules/extras/giveaways.js');
const { parseIds } = await import('../src/modules/antiRaid/commands/antiraidCommand.js');
const { inviteRepository } = await import('../src/modules/invites/storage/inviteRepository.js');
const { economyService } = await import('../src/modules/economy/services/economyService.js');
const { economyStorage } = await import('../src/modules/economy/storage/economyStorage.js');
const { setModuleEnabled, MODULES } = await import('../src/services/moduleRegistry.js');

const locale = (l: string) => JSON.parse(fs.readFileSync(new URL(`../src/locales/${l}.json`, import.meta.url), 'utf8'));
let passed = 0;
const check = async (name: string, fn: () => unknown) => {
  await fn();
  passed++;
  console.log(`  ✅ PASS: ${name}`);
};
const G = '900000000000000001';
const ID = (n: number) => String(100000000000000000n + BigInt(n));
const sensitive = { has: () => true, any: () => true };
const plain = { has: () => false, any: () => false };
const role = (n: number, permissions = plain): any => ({ id: ID(n), name: `r${n}`, position: 1, managed: false, editable: true, permissions });
const sent: any[] = [];
const deleted: string[] = [];
const over = new Map<string, any>();
const pins = [{ pinnedAt: new Date(), message: { id: ID(50), content: 'important', url: 'https://discord.com', author: { id: ID(9) }, createdTimestamp: 1, attachments: new Collection<string, any>(), unpin: async () => {} } }];
const channel = (n: number): any => ({
  id: ID(n), guildId: G, isSendable: () => true, isTextBased: () => true, isDMBased: () => false,
  send: async (m: any) => (sent.push(m), { id: ID(1000 + sent.length) }),
  messages: { delete: async (id: string) => void deleted.push(id), fetchPins: async () => ({ items: pins }), fetch: async () => null },
  permissionOverwrites: { cache: over, edit: async (_: string, o: any) => (over.set(G, { deny: { has: (p: bigint) => p === PermissionFlagsBits.SendMessages && o.SendMessages === false }, allow: { has: () => o.SendMessages === true } }), true) },
});
const members = new Map<string, any>();
const roles = new Collection<string, any>([[ID(1), role(1)], [ID(2), role(2, sensitive)]]);
const guild: any = { id: G, name: 'Serveur', ownerId: ID(99), memberCount: 42, roles: { cache: roles, everyone: { id: G } }, channels: { cache: new Collection<string, any>([3, 4].map((n) => [ID(n), channel(n)])) }, members: { me: { permissions: sensitive, roles: { highest: { position: 9 } } }, fetch: async (id: string) => members.get(id) } };
for (const r of roles.values()) r.guild = guild;
for (const c of guild.channels.cache.values()) c.guild = guild;
const member = (n: number): any => {
  const cache = new Collection<string, any>();
  const m = { id: ID(n), guild, user: { username: `m${n}`, tag: `m${n}`, displayAvatarURL: () => '' }, roles: { cache, add: async (r: any) => void cache.set(r.id, r), remove: async (r: any) => void cache.delete(r.id) } };
  members.set(m.id, m);
  return m;
};
const def = (id: string) => EXTRA_BY_ID.get(id)!;
const save = (id: string, values: any) => assert.ok(saveExtra(guild, def(id), values, 'DASHBOARD'));
const message = { channel: ID(3), text: 'Bonjour {serveur}', every: 'day', hour: 9 };

await check('messages programmés : fréquences à l’heure de Paris', () => {
  const at = (iso: string) => new Date(iso);
  assert.equal(messageDue('day', 9, undefined, at('2026-12-31T08:00:00Z')), '2026-12-31');
  assert.equal(messageDue('day', 9, '2026-12-31', at('2026-12-31T08:01:00Z')), null);
  assert.equal(messageDue('day', 9, undefined, at('2026-12-31T08:30:00Z')), null);
  assert.equal(messageDue('thu', 9, undefined, at('2026-12-31T08:00:00Z')), '2026-12-31');
  assert.equal(messageDue('fri', 9, undefined, at('2026-12-31T08:00:00Z')), null);
  assert.equal(messageDue('month', 9, undefined, at('2027-01-01T08:00:00Z')), '2027-01-01');
  assert.equal(messageDue('h6', 9, undefined, at('2026-12-31T11:00:00Z')), '2026-12-31-12');
  assert.equal(messageDue('h6', 9, undefined, at('2026-12-31T12:00:00Z')), null);
});

await check('messages programmés : validation, un seul envoi, ancien message effacé', async () => {
  assert.ok(!patchSchema(def('schedules')).safeParse({ messages: [{ ...message, channel: null }] }).success);
  assert.ok(!patchSchema(def('schedules')).safeParse({ messages: [{ ...message, hour: 24 }] }).success);
  assert.ok(!patchSchema(def('schedules')).safeParse({ messages: [{ ...message, extra: 1 }] }).success);
  assert.equal(saveExtra(guild, def('schedules'), { messages: [{ ...message, channel: ID(77) }] }, 'DASHBOARD'), null);
  save('schedules', { messages: [message], replace: true });
  await scheduledMessages(guild, new Date('2026-12-31T08:00:00Z'));
  await scheduledMessages(guild, new Date('2026-12-31T08:01:00Z'));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].content, 'Bonjour Serveur');
  assert.ok(!sent[0].allowedMentions.parse.includes('everyone'));
  await scheduledMessages(guild, new Date('2027-01-01T08:00:00Z'));
  assert.deepEqual(deleted, [ID(1001)]);
});

await check('salons fermés la nuit : ferme, rouvre et respecte un salon déjà fermé', async () => {
  const denied = () => over.get(G)?.deny.has(PermissionFlagsBits.SendMessages) ?? false;
  save('nightclose', { channels: [ID(3)], notice: false });
  setModuleEnabled(G, 'nightclose', true, 'DASHBOARD');
  await nightClose(guild, new Date('2026-12-31T13:00:00Z'));
  assert.ok(!denied());
  await nightClose(guild, new Date('2026-12-31T23:30:00Z'));
  assert.ok(denied());
  setModuleEnabled(G, 'nightclose', false, 'DASHBOARD');
  await nightClose(guild, new Date('2026-12-31T23:31:00Z'));
  assert.ok(!denied());
  setModuleEnabled(G, 'nightclose', true, 'DASHBOARD');
  over.set(G, { deny: { has: () => true }, allow: { has: () => false } });
  await nightClose(guild, new Date('2026-12-31T23:32:00Z'));
  await nightClose(guild, new Date('2027-01-01T13:00:00Z'));
  assert.ok(denied());
});

await check('rôle par réaction : bon message, bon émoji, rôle sensible refusé', async () => {
  const url = `https://discord.com/channels/${G}/${ID(3)}/${ID(60)}`;
  assert.deepEqual(linkOf(url), { channel: ID(3), message: ID(60) });
  assert.ok(!patchSchema(def('reactionroles')).safeParse({ links: [{ message: 'nimporte', emoji: '🎮', role: ID(1) }] }).success);
  save('reactionroles', { links: [{ message: url, emoji: '🎮', role: ID(1) }, { message: url, emoji: '👑', role: ID(2) }] });
  const m = member(10);
  await reactionRole(m, ID(60), ['🎮'], true);
  assert.equal(m.roles.cache.size, 0);
  setModuleEnabled(G, 'reactionroles', true, 'DASHBOARD');
  await reactionRole(m, ID(61), ['🎮'], true);
  await reactionRole(m, ID(60), ['👑'], true);
  assert.equal(m.roles.cache.size, 0);
  await reactionRole(m, ID(60), ['🎮'], true);
  assert.ok(m.roles.cache.has(ID(1)));
  await reactionRole(m, ID(60), ['🎮'], false);
  assert.equal(m.roles.cache.size, 0);
});

await check('archive des épingles : une seule copie', async () => {
  save('pinarchive', { channel: ID(4) });
  setModuleEnabled(G, 'pinarchive', true, 'DASHBOARD');
  const before = sent.length;
  await archivePins(guild.channels.cache.get(ID(3)));
  await archivePins(guild.channels.cache.get(ID(3)));
  assert.equal(sent.length, before + 1);
});

await check('invitations bonus : comptées, puis effacées', () => {
  inviteRepository.setBonus(G, ID(10), 5);
  assert.equal(inviteRepository.getLeaderboard(G)[0].validInvites, 5);
  inviteRepository.setBonus(G, ID(10), 0);
  assert.equal(inviteRepository.getLeaderboard(G).length, 0);
});

await check('giveaway : invitations demandées et rôle des gagnants', async () => {
  for (const id of ['giveawayplus', 'invites']) setModuleEnabled(G, id, true, 'DASHBOARD');
  save('giveawayplus', { invites: 3, winner: ID(1) });
  const [a, b] = [member(20), member(21)];
  assert.equal(typeof giveawayRule(a), 'string');
  inviteRepository.setBonus(G, a.id, 3);
  assert.equal(giveawayRule(a), null);
  await rewardWinners(guild, [a.id]);
  assert.ok(a.roles.cache.has(ID(1)));
  await rewardWinners(guild, [b.id], [a.id]);
  assert.ok(b.roles.cache.has(ID(1)) && !a.roles.cache.has(ID(1)));
});

await check('boutique : le stock ne passe jamais sous zéro', async () => {
  const item = economyStorage.saveShopItem(G, { roleId: ID(1), label: 'VIP', price: 0, stock: 1 });
  const results = await Promise.all([economyService.purchaseRole(G, member(30), item.id), economyService.purchaseRole(G, member(31), item.id)]);
  assert.deepEqual(results.map((r) => (r.ok ? 'ok' : r.reason)), ['ok', 'sold_out']);
  assert.equal(economyStorage.getShopItems(G)[0].stock, 0);
});

await check('bannissement en masse : identifiants uniques, 200 au plus', () => {
  assert.deepEqual(parseIds(`${ID(1)}, <@${ID(2)}> ${ID(1)} abc 123`), [ID(1), ID(2)]);
  assert.equal(parseIds(Array.from({ length: 300 }, (_, n) => ID(n)).join(' ')).length, 200);
});

await check('panneaux Discord : listes lisibles et formulaires valides', () => {
  for (const id of ['schedules', 'reactionroles', 'autoreact', 'nightclose', 'pinarchive', 'giveawayplus', 'supportrole']) {
    assert.ok(JSON.stringify(settingsView(guild, def(id))).length < 12000);
    for (const f of def(id).fields) assert.ok(fieldModal(guild, def(id), f).toJSON().components.length <= 5, `${id}.${f.key}`);
  }
});

await check('chaque module a un nom et une description traduits', () => {
  for (const l of ['en', 'es', 'de']) {
    const dict = locale(l);
    assert.deepEqual(MODULES.flatMap((m: any) => [m.label, m.description]).filter((s: string) => !(s in dict)), []);
  }
});

console.log(`\n${passed} vérifications réussies`);
process.exit(0);
