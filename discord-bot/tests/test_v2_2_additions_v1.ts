import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Collection } from 'discord.js';

process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), 'ethone-v22-test-')));
const { EXTRA_BY_ID } = await import('../src/modules/extras/catalog.js');
const { patchSchema } = await import('../src/modules/extras/fields.js');
const { extrasStore } = await import('../src/modules/extras/store.js');
const { fieldModal, saveExtra, settingsView } = await import('../src/modules/extras/panel.js');
const { matches, onAutoModBlock, onHappening, recall, remember } = await import('../src/modules/extras/events.js');
const { roleCommand, snipeCommand } = await import('../src/modules/extras/commands.js');
const { countdown, renderTemplate } = await import('../src/modules/serverStats/services/counterTemplate.js');
const { countingService } = await import('../src/modules/counting/services/countingService.js');
const { countingStorage } = await import('../src/modules/counting/storage/countingStorage.js');
const { statsStorage, dayKey } = await import('../src/modules/stats/storage/statsStorage.js');
const { statsCollector } = await import('../src/modules/stats/services/statsCollector.js');
const { statsQueries } = await import('../src/modules/stats/services/statsQueries.js');
const { randomVoiceChannel } = await import('../src/modules/voice/services/randomVoice.js');
const { moderationRepository } = await import('../src/modules/moderation/storage/moderationRepository.js');
const { setModuleEnabled } = await import('../src/services/moduleRegistry.js');

let passed = 0;
const check = async (name: string, fn: () => unknown) => {
  await fn();
  passed++;
  console.log(`  ✅ PASS: ${name}`);
};
const G = '900000000000000001';
const ID = (n: number) => String(100000000000000000n + BigInt(n));
const role = (n: number, extra = {}) => ({ id: ID(n), name: `r${n}`, position: 1, managed: false, editable: true, permissions: { has: () => false, any: () => false }, ...extra });
const sent: { content: string; allowedMentions: unknown }[] = [];
const roles = new Collection<string, any>([[ID(1), role(1)], [ID(2), role(2, { permissions: { has: () => true, any: () => true } })]]);
const channels = new Collection<string, any>([[ID(3), { id: ID(3), isSendable: () => true, send: async (m: any) => void sent.push(m) }]]);
const guild: any = { id: G, name: 'Serveur', ownerId: ID(99), memberCount: 42, roles: { cache: roles, everyone: { id: G } }, channels: { cache: channels }, members: { me: {} }, autoModerationRules: { cache: new Collection() }, client: { user: { id: ID(98), tag: 'Etho' } } };
for (const r of roles.values()) r.guild = guild;
const member = (n: number): any => {
  const cache = new Collection<string, any>();
  return { id: ID(n), displayName: `m${n}`, partial: false, guild, user: { id: ID(n), tag: `m${n}`, bot: false, username: `m${n}` }, permissions: { has: () => false, any: () => false }, roles: { cache, highest: { position: 0 }, add: async (r: any) => void cache.set(r.id, r), remove: async (r: any) => void cache.delete(r.id) } };
};
const rule = (over = {}) => ({ on: 'join', match: '', do: 'message', channel: ID(3), role: null, text: 'Salut {membre}', ...over }) as any;
const rules = EXTRA_BY_ID.get('eventrules')!;

await check('actions sur événement : règles incomplètes refusées', () => {
  const okRule = (r: object) => patchSchema(rules).safeParse({ rules: [rule(r)] }).success;
  assert.ok(okRule({}));
  assert.ok(!okRule({ channel: null }));
  assert.ok(!okRule({ on: 'leave', do: 'add', role: ID(1) }));
  assert.ok(!okRule({ on: 'reaction' }));
  assert.ok(!okRule({ on: 'level', match: 'dix' }));
  assert.ok(okRule({ on: 'level', match: '10', do: 'add', role: ID(1), channel: null, text: '' }));
  assert.equal(saveExtra(guild, rules, { rules: [rule({ channel: ID(77) })] }, 'DASHBOARD'), null);
});

await check('actions sur événement : éteintes, puis message et rôle', async () => {
  const m = member(10);
  assert.ok(saveExtra(guild, rules, { rules: [rule(), rule({ do: 'add', role: ID(1), channel: null, text: '' }), rule({ do: 'add', role: ID(2), channel: null, text: '' })] }, 'DASHBOARD'));
  await onHappening(m, { on: 'join' });
  assert.equal(sent.length, 0);
  setModuleEnabled(G, 'eventrules', true, 'DASHBOARD');
  await onHappening(m, { on: 'join' });
  assert.equal(sent[0].content, `Salut <@${m.id}>`);
  assert.deepEqual(sent[0].allowedMentions, { users: [m.id] });
  assert.deepEqual([...m.roles.cache.keys()], [ID(1)], 'un rôle sensible n’est jamais donné');
  assert.ok(settingsView(guild, rules));
  assert.ok(fieldModal(guild, rules, rules.fields[0]).toJSON());
});

await check('niveau : un saut par-dessus le palier compte, émoji exact', () => {
  assert.ok(matches(rule({ on: 'level', match: '10' }), { on: 'level', level: [9, 11] }));
  assert.ok(!matches(rule({ on: 'level', match: '10' }), { on: 'level', level: [10, 11] }));
  assert.ok(matches(rule({ on: 'reaction', match: '❤️' }), { on: 'reaction', emoji: ['❤'] }));
  assert.ok(!matches(rule({ on: 'reaction', match: '👍' }), { on: 'reaction', emoji: ['❤'] }));
});

await check('snipe : éteint par défaut, dix messages, durée limitée', () => {
  const msg = (content: string): any => ({ partial: false, guildId: G, channelId: 'c', author: { id: ID(10), bot: false }, system: false, content, attachments: new Collection() });
  remember(msg('perdu'));
  assert.equal(recall(G, 'c').length, 0);
  setModuleEnabled(G, 'snipe', true, 'DASHBOARD');
  for (let n = 0; n < 12; n++) remember(msg(`m${n}`));
  assert.equal(recall(G, 'c').length, 10);
  assert.equal(recall(G, 'c')[0].content, 'm11');
  assert.equal(recall(G, 'c', Date.now() + 61 * 60_000).length, 0);
});

await check('AutoMod : une sanction par rafale, jamais le propriétaire', async () => {
  const people = new Map([[ID(11), member(11)], [ID(99), member(99)]]);
  guild.members = { me: { permissions: { has: () => true } }, fetch: async (id: any) => people.get(id) ?? null, cache: new Collection() };
  guild.client.guilds = { cache: new Collection([[G, guild]]), fetch: async () => guild };
  guild.client.users = { fetch: async (id: string) => ({ id, tag: 'membre', username: 'membre' }) };
  const hit = (userId: string): any => ({ guild, userId, ruleId: 'r', action: { type: 1 } });
  extrasStore.update(G, 'automodsanction', { punish: 'WARN' });
  await onAutoModBlock(hit(ID(11)));
  assert.equal(moderationRepository.getUserCases(G, ID(11)).length, 0);
  setModuleEnabled(G, 'automodsanction', true, 'DASHBOARD');
  await onAutoModBlock(hit(ID(11)));
  await onAutoModBlock(hit(ID(11)));
  await onAutoModBlock(hit(ID(99)));
  assert.equal(moderationRepository.getUserCases(G, ID(11)).length, 1);
  assert.equal(moderationRepository.getUserCases(G, ID(99)).length, 0);
});

await check('/role : rôle au-dessus et rôle sensible refusés', async () => {
  setModuleEnabled(G, 'rolecommand', true, 'DASHBOARD');
  const target = member(12);
  guild.members.fetch = async () => target;
  const run = async (roleId: string, position: number) => {
    const out: string[] = [];
    const push = async (p: unknown) => void out.push(JSON.stringify(p));
    const me = { ...member(13), roles: { highest: { position } } };
    const options = { getSubcommand: () => 'donner', getRole: () => ({ id: roleId }), getUser: () => ({ id: target.id }), getString: () => null };
    await roleCommand.execute({ guild, member: me, user: me.user, options, interaction: { inCachedGuild: () => true, guild, member: me, options, reply: push, editReply: push, followUp: push }, reply: push, editReply: push, deferReply: async () => {}, isSlash: true } as any);
    return out.join();
  };
  assert.match(await run(ID(1), 1), /au-dessus du tien/);
  assert.equal(target.roles.cache.size, 0);
  assert.match(await run(ID(2), 9), /permissions de gestion/);
  assert.equal(target.roles.cache.size, 0);
  await run(ID(1), 9);
  assert.ok(target.roles.cache.has(ID(1)));
  assert.ok(roleCommand.userPermissions?.length && snipeCommand.userPermissions?.length);
});

await check('compte à rebours : jours, heures, annuel, heure de Paris', () => {
  const now = new Date('2026-12-19T17:30:00Z');
  assert.equal(countdown('2026-12-31', now), 'J-12');
  assert.equal(countdown('12-31', now), 'J-12');
  assert.equal(countdown('12-01', now), 'J-347');
  assert.equal(countdown('2026-12-19 20:00', now), '1 h 30');
  assert.equal(countdown('2026-12-19 18:00', now), 'Jour J');
  assert.equal(countdown('2026-12-17', now), 'J+2');
  assert.equal(countdown('2026-02-31', now), null);
  assert.equal(countdown('demain', now), null);
  const start = new Date('2026-12-21T19:00:00Z');
  const g = { ...guild, scheduledEvents: { cache: new Collection([['e', { name: 'Tournoi', scheduledStartTimestamp: start.getTime(), scheduledStartAt: start }]]) } };
  assert.equal(renderTemplate(g, '{event} {event_countdown}', now).text, 'Tournoi J-2');
});

await check('comptage : nombres seulement', () => {
  countingStorage.updateConfig(G, { enabled: true, channelId: 'n' });
  assert.equal(countingService.evaluate(G, 'n', 'a', 'salut').kind, 'ignored');
  countingStorage.updateConfig(G, { numbersOnly: true });
  assert.equal(countingService.evaluate(G, 'n', 'a', 'salut').kind, 'stray');
  assert.equal(countingService.evaluate(G, 'n', 'a', '1').kind, 'ok');
});

await check('statistiques : duos, séries et confidentialité', () => {
  statsStorage.updateConfig(G, { enabled: true });
  statsCollector.recordDuos(G, ['b', 'a'], 3600);
  assert.deepEqual(statsQueries.duos(G, 7).map((d) => [d.id, d.value]), [['a|b', 1]]);
  for (let n = 0; n < 3; n++) Object.assign(statsStorage.day(G, dayKey(new Date(Date.now() - n * 86_400_000))).talks, { 'a|b': 1, 'b|a': 1 });
  assert.equal(statsQueries.streakOf(G, 'b', 'a'), 3);
  assert.equal(statsQueries.streaks(G)[0].value, 3);
  statsStorage.setPrivate('c', true);
  statsCollector.recordDuos(G, ['a', 'c'], 3600);
  assert.equal(statsQueries.duos(G, 7).length, 1);
});

await check('vocal au hasard : ni salon vide, ni plein, ni privé', () => {
  const voice = (id: string, people: number, limit: number, open: boolean) => [id, { id, type: 2, userLimit: limit, members: new Collection(Array.from({ length: people }, (_, n) => [String(n), { user: { bot: false } }])), permissionsFor: () => ({ has: () => open }) }] as [string, any];
  const g = { afkChannelId: null, roles: { everyone: {} }, channels: { cache: new Collection([voice('vide', 0, 0, true), voice('plein', 2, 2, true), voice('prive', 2, 0, false), voice('bon', 2, 0, true)]) } };
  assert.equal(randomVoiceChannel({ guild: g, voice: { channelId: null } } as any)?.id, 'bon');
  assert.equal(randomVoiceChannel({ guild: g, voice: { channelId: 'bon' } } as any), null);
});

console.log(`${passed} tests réussis`);
process.exit(0);
