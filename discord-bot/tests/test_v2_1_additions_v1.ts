import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), 'etho-')));

const { isModalField, modalField, readModalField } = await import('../src/modules/forms/ui/formModalFields.js');
const { FormFieldSchema } = await import('../src/modules/forms/types/index.js');
const { channelName, isHiddenChannel, visibleChannels } = await import('../src/utils/hiddenChannels.js');
const { positionEvent } = await import('../src/modules/logs/events/positionLogs.js');
const { findReply, takeTurn } = await import('../src/modules/extras/replies.js');
const { patchSchema } = await import('../src/modules/extras/fields.js');
const { EXTRA_BY_ID } = await import('../src/modules/extras/catalog.js');
const { pickJam } = await import('../src/modules/music/services/jam.js');
const { sanctionConfig } = await import('../src/modules/moderation/sanctionConfig.js');
const { moderationRepository } = await import('../src/modules/moderation/storage/moderationRepository.js');
const { appealService } = await import('../src/modules/moderation/services/appealService.js');
const { appealBody } = await import('../src/server/routes/appealRoutes.js');

let passed = 0;
const check = async (name: string, fn: () => void | Promise<void>) => {
  await fn();
  passed++;
  console.log(`  ✅ PASS: ${name}`);
};
const G = '123456789012345678';
const field = (type: string, values: string[] = [], extra = {}) =>
  FormFieldSchema.parse({ id: 'q', type, label: 'Question', required: true, options: values.map((v) => ({ id: v, label: v, value: v })), ...extra });
const submitted = (data: unknown) => ({ fields: { fields: new Map([['field_q', data]]) } }) as never;

await check('formulaires : chaque type donne le bon composant Discord', () => {
  const type = (f: ReturnType<typeof field>) => (modalField(G, f) as { component: { type: number } }).component.type;
  assert.equal(type(field('SHORT_TEXT')), 4);
  assert.equal(type(field('SELECT', ['a'])), 3);
  assert.equal(type(field('RADIO', ['a', 'b'])), 21);
  assert.equal(type(field('YES_NO')), 21);
  assert.equal(type(field('CHECKBOX', ['a'])), 22);
  assert.equal(type(field('COLOR')), 28);
});

await check('formulaires : limites de choix de Discord', () => {
  assert.equal(isModalField(field('RADIO', ['a'])), false);
  assert.equal(isModalField(field('RADIO', ['a', 'b'])), true);
  assert.equal(isModalField(field('CHECKBOX', Array.from({ length: 11 }, (_, i) => `c${i}`))), false);
  assert.equal(isModalField(field('SELECT', ['a', 'a'])), false);
  assert.equal(isModalField(field('FILE_UPLOAD')), false);
});

await check('formulaires : réponses relues', () => {
  assert.equal(readModalField(submitted({ value: 0x00ff0a }), field('COLOR')), '#00ff0a');
  assert.equal(readModalField(submitted({ value: null }), field('COLOR')), '');
  assert.deepEqual(readModalField(submitted({ values: ['a', 'b'] }), field('CHECKBOX', ['a', 'b'])), ['a', 'b']);
  assert.equal(readModalField(submitted({ values: ['a'] }), field('SELECT', ['a'])), 'a');
  assert.equal(readModalField(submitted({ value: 'yes' }), field('YES_NO')), 'yes');
});

await check('salons masqués : jamais listés ni nommés', () => {
  const hidden = { name: 'xx', flags: { bitfield: 1 << 17 } };
  const shown = { name: 'général', flags: { bitfield: 0 } };
  const cache = { filter: (f: (c: unknown) => boolean) => [hidden, shown].filter(f) };
  assert.equal(isHiddenChannel(hidden), true);
  assert.deepEqual(visibleChannels({ channels: { cache } } as never), [shown]);
  assert.equal(channelName(hidden, 'parti', 'masqué'), 'masqué');
  assert.equal(channelName(undefined, 'parti', 'masqué'), 'parti');
});

await check('journal : ordre des salons et des rôles', () => {
  const guild = { id: G, channels: { cache: new Map([['1', { name: 'général' }]]) }, roles: { cache: new Map([['2', { name: 'Staff' }]]) } } as never;
  const entry = { targetId: '1', executorId: '9', executor: null, reason: null, changes: [{ key: 'position', old: 1, new: 4 }] };
  const moved = positionEvent(guild, { ...entry, action: 16 });
  assert.equal(moved?.target.name, 'général');
  assert.deepEqual(moved?.diff, [{ field: 'position', before: 1, after: 4 }]);
  assert.equal(positionEvent(guild, { ...entry, action: 33, targetId: '2' })?.module, 'ROLES');
  assert.equal(positionEvent(guild, { ...entry, action: 11 }), null);
});

await check('réponses automatiques : mot entier, message exact et délai', () => {
  const list = [{ word: 'ip', text: 'play' }, { word: 'c++', text: 'oui' }];
  assert.equal(findReply(list, 'Quelle est l’IP ?', false)?.text, 'play');
  assert.equal(findReply(list, 'une équipe', false), undefined);
  assert.equal(findReply(list, 'le C++ est bien', false)?.text, 'oui');
  assert.equal(findReply(list, 'ip ?', true), undefined);
  assert.equal(takeTurn('a', 30, 1000), true);
  assert.equal(takeTurn('a', 30, 20_000), false);
  assert.equal(takeTurn('b', 30, 20_000), true);
  assert.equal(takeTurn('a', 30, 31_000), true);
  const schema = patchSchema(EXTRA_BY_ID.get('autoreply')!);
  assert.equal(schema.safeParse({ replies: list }).success, true);
  assert.equal(schema.safeParse({ replies: [list[0], { word: 'IP', text: 'x' }] }).success, false);
  assert.equal(schema.safeParse({ replies: [{ word: '', text: 'x' }] }).success, false);
});

await check('soirée d’écoute : sans doublon, 20 titres au plus', () => {
  const list = Array.from({ length: 40 }, (_, i) => ({ artist: 'A', name: `T${i % 30}` }));
  const picks = pickJam(list, (t) => t.name);
  assert.equal(picks.length, 20);
  assert.equal(new Set(picks.map((t) => t.name)).size, 20);
});

await check('appel depuis le site : seulement ses sanctions, une seule fois', async () => {
  const sent: unknown[] = [];
  const channel = { isSendable: () => true, send: async (m: unknown) => (sent.push(m), { id: 'm', channelId: 'c' }) };
  const guild = { id: G, name: 'Test', iconURL: () => null, channels: { cache: new Map([['c', channel]]) } };
  const client = { guilds: { cache: new Map([[G, guild]]) } } as never;
  const cfg = sanctionConfig.get(G);
  sanctionConfig.update(G, { appeals: { ...cfg.appeals, enabled: true, channelId: '223456789012345678', actions: ['WARN'] } } as never);
  guild.channels.cache.set('223456789012345678', channel);
  const c = moderationRepository.createCase({ guildId: G, userId: 'u1', userTag: 'u1', moderatorId: 'm', moderatorTag: 'm', action: 'WARN', reason: 'spam', status: 'ACTIVE', source: 'DASHBOARD', createdAt: new Date().toISOString() } as never);
  assert.equal(appealService.mine(client, 'u2').length, 0);
  assert.equal(appealService.mine(client, 'u1')[0].blocked, null);
  assert.equal(typeof (await appealService.submit(client, G, c.caseNumber, { id: 'u2', tag: 'u2' }, 'je conteste cela')), 'string');
  const both = await Promise.all([1, 2].map(() => appealService.submit(client, G, c.caseNumber, { id: 'u1', tag: 'u1' }, 'je conteste cela')));
  assert.equal(both.filter((r) => r === null).length, 1);
  assert.equal(sent.length, 1);
  assert.equal(appealService.mine(client, 'u1')[0].appeal?.status, 'pending');
  assert.equal(appealBody.safeParse({ guildId: G, caseNumber: 1, answer: 'court' }).success, false);
});

process.chdir(root);
console.log(`${passed} vérifications passées`);
process.exit(0);
