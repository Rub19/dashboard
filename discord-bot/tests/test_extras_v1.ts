import assert from 'node:assert/strict';
import { MODULES, isModuleEnabled, setModuleEnabled } from '../src/services/moduleRegistry.js';
import { disabledComponentEmbed } from '../src/services/moduleGate.js';
import { commandRegistry } from '../src/handlers/commandHandler.js';
import { EXTRAS, EXTRA_BY_ID } from '../src/modules/extras/catalog.js';
import { defaults, missingFields, patchSchema } from '../src/modules/extras/fields.js';
import { extrasStore } from '../src/modules/extras/store.js';
import { fieldModal, saveExtra, settingsView } from '../src/modules/extras/panel.js';
import { fourView, morpionView, preferView } from '../src/modules/extras/community.js';
import { duel, playFour, playMorpion, wonFour, wonMorpion, PREFERENCES } from '../src/modules/extras/games.js';
import { boardDue, isOpenAt, periodDays } from '../src/modules/extras/schedule.js';
import { cleanName, isMedia, linkedChanges, supports } from '../src/modules/extras/server.js';
import { drawPool, giveawayRule } from '../src/modules/extras/giveaways.js';

const G = `9${Date.now()}`.padEnd(18, '0').slice(0, 18);
const ID = (n: number) => String(100000000000000000n + BigInt(n));
let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  ✅ PASS: ${name}`);
};

const roles = new Map([[ID(1), { id: ID(1), name: 'A' }], [ID(2), { id: ID(2), name: 'B' }]]);
const channels = new Map([[ID(3), { id: ID(3), name: 'salon' }]]);
const guild = { id: G, roles: { cache: roles }, channels: { cache: channels }, members: { cache: new Map() } } as never;

check('tous les nouveaux modules sont enregistrés et éteints par défaut', () => {
  for (const e of EXTRAS) {
    assert.ok(MODULES.some((m) => m.id === e.id), e.id);
    assert.equal(isModuleEnabled(G, e.id), false, e.id);
  }
});

check('pseudos nettoyés sans abîmer les accents', () => {
  assert.equal(cleanName('!!! 𝓗𝓮𝓵𝓵𝓸'), 'Hello');
  assert.equal(cleanName('Zoé d’Été'), 'Zoé d’Été');
  assert.equal(cleanName('名前'), '名前');
  assert.equal(cleanName('!!!'), '');
});

check('rôle de soutien : hors ligne ne retire rien', () => {
  assert.equal(supports({ tag: true, status: '' }, { tag: true, status: null }), true);
  assert.equal(supports({ tag: true, status: '' }, { tag: false, status: null }), false);
  assert.equal(supports({ tag: false, status: '.gg/etho' }, { tag: false, status: null }), null);
  assert.equal(supports({ tag: false, status: '.gg/etho' }, { tag: false, status: 'viens sur .GG/etho' }), true);
  assert.equal(supports({ tag: false, status: '.gg/etho' }, { tag: false, status: '' }), false);
  assert.equal(supports({ tag: false, status: '' }, { tag: false, status: 'x' }), null);
});

check('allumer puis éteindre un module', () => {
  setModuleEnabled(G, 'bump', true, 'DASHBOARD', undefined, false);
  assert.equal(isModuleEnabled(G, 'bump'), true);
  assert.equal(disabledComponentEmbed(G, 'x:bump:a'), null);
  setModuleEnabled(G, 'bump', false, 'DASHBOARD', undefined, false);
  assert.equal(isModuleEnabled(G, 'bump'), false);
  assert.ok(disabledComponentEmbed(G, 'x:bump:a'));
});

check('valeurs par défaut valides, valeurs étrangères refusées', () => {
  for (const e of EXTRAS) assert.ok(patchSchema(e).safeParse(defaults(e)).success, e.id);
  const honeypot = EXTRA_BY_ID.get('honeypot')!;
  const schema = patchSchema(honeypot);
  assert.equal(schema.safeParse({ punish: 'NOPE' }).success, false);
  assert.equal(schema.safeParse({ inconnu: 1 }).success, false);
  assert.equal(schema.safeParse({ channel: 'abc' }).success, false);
  assert.deepEqual(missingFields(honeypot, defaults(honeypot)).map((f) => f.key), ['channel']);
});

check('un salon ou un rôle d’un autre serveur est refusé', () => {
  const def = EXTRA_BY_ID.get('honeypot')!;
  assert.equal(saveExtra(guild, def, { channel: ID(99) }, 'DASHBOARD'), null);
  assert.equal(saveExtra(guild, def, { channel: ID(3) }, 'DASHBOARD')?.channel, ID(3));
  assert.equal(extrasStore.values(G, 'honeypot').channel, ID(3));
  const links = EXTRA_BY_ID.get('rolelinks')!;
  assert.equal(saveExtra(guild, links, { links: [{ when: ID(1), then: ID(1), mode: 'add' }] }, 'DASHBOARD'), null);
  assert.ok(saveExtra(guild, links, { links: [{ when: ID(1), then: ID(2), mode: 'add' }] }, 'DASHBOARD'));
});

check('panneaux et formulaires de réglage valides pour Discord', () => {
  for (const e of EXTRAS) {
    settingsView(guild, e).components.forEach((c) => c.toJSON());
    for (const f of e.fields) assert.ok(fieldModal(guild, e, f).toJSON().components.length <= 5, `${e.id}.${f.key}`);
  }
});

check('100 commandes au plus, sans doublon', () => {
  const names = commandRegistry.getAllCommands().map((c) => c.name);
  assert.ok(names.length <= 100, String(names.length));
  for (const e of EXTRAS) for (const c of e.commands) assert.ok(names.includes(c), c);
  for (const c of commandRegistry.getAllCommands()) c.slashData.toJSON();
});

check('morpion', () => {
  let b: string | null = '000000000';
  for (const c of [0, 3, 1, 4, 2]) b = playMorpion(b!, c);
  assert.ok(wonMorpion(b!));
  assert.equal(playMorpion(b!, 0), null);
});

check('puissance 4 : colonne, ligne, diagonale, sans débordement de bord', () => {
  const play = (cols: number[]) => cols.reduce<string>((b, c) => playFour(b, c)!, '0'.repeat(42));
  assert.ok(wonFour(play([0, 1, 0, 1, 0, 1, 0])));
  assert.ok(wonFour(play([0, 0, 1, 1, 2, 2, 3])));
  assert.ok(wonFour(play([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3])));
  const wrap = [...'0'.repeat(42)];
  for (const i of [33, 34, 35, 36]) wrap[i] = '1';
  assert.equal(wonFour(wrap.join('')), false);
  assert.equal(playFour(play([0, 0, 0, 0, 0, 0]), 0), null);
});

check('identifiants de boutons sous 100 caractères', () => {
  const big = '1399999999999999999';
  const ids = (v: unknown): string[] => [...JSON.stringify(v).matchAll(/"custom_id":"([^"]+)"/g)].map((m) => m[1]);
  for (const v of [morpionView(G, big, big), fourView(G, big, big), ...PREFERENCES.map((_, n) => preferView(G, n, big))]) {
    const all = ids(v.components.map((c) => c.toJSON()));
    assert.ok(all.length > 1);
    assert.equal(new Set(all).size, all.length);
    for (const id of all) assert.ok(id.length <= 100, id);
  }
});

check('pierre-feuille-ciseaux', () => {
  assert.equal(duel('pierre', 'ciseaux'), 1);
  assert.equal(duel('pierre', 'feuille'), 2);
  assert.equal(duel('feuille', 'feuille'), 0);
});

check('horaires, y compris la nuit', () => {
  const at = (h: string) => new Date(`2026-12-31T${h}:30:00+01:00`);
  assert.equal(isOpenAt(9, 18, at('10')), true);
  assert.equal(isOpenAt(9, 18, at('18')), false);
  assert.equal(isOpenAt(22, 6, at('23')), true);
  assert.equal(isOpenAt(22, 6, at('12')), false);
  assert.equal(isOpenAt(0, 0, at('03')), true);
});

check('classement publié une seule fois, au bon moment', () => {
  const monday = new Date('2026-12-28T09:10:00+01:00');
  assert.equal(boardDue('week', 9, undefined, monday), '2026-12-28');
  assert.equal(boardDue('week', 9, '2026-12-28', monday), null);
  assert.equal(boardDue('week', 9, undefined, new Date('2026-12-29T09:10:00+01:00')), null);
  assert.equal(boardDue('month', 9, undefined, new Date('2027-01-01T09:10:00+01:00')), '2027-01-01');
  assert.equal(periodDays('month', new Date('2027-01-01T09:10:00+01:00')), 31);
});

check('liaisons de rôles', () => {
  const links = [{ when: 'a', then: 'b', mode: 'add' as const }, { when: 'a', then: 'c', mode: 'remove' as const }];
  assert.deepEqual(linkedChanges(links, ['a'], [], ['a', 'c']), { add: ['b'], remove: ['c'] });
  assert.deepEqual(linkedChanges(links, [], ['a'], ['b']), { add: [], remove: ['b'] });
  assert.deepEqual(linkedChanges(links, ['a'], [], ['a', 'b']), { add: [], remove: [] });
});

check('images et liens reconnus', () => {
  assert.equal(isMedia({ attachments: { size: 0 }, content: 'bonjour' }), false);
  assert.equal(isMedia({ attachments: { size: 1 }, content: '' }), true);
  assert.equal(isMedia({ attachments: { size: 0 }, content: 'https://exemple.fr/a.png' }), true);
});

check('giveaways : rôles exclus, dispensés et chances en plus', () => {
  const member = (role: string) => ({ id: role, guild, roles: { cache: new Map([[role, true]]) } }) as never;
  assert.equal(giveawayRule(member(ID(1))), null);
  assert.deepEqual(drawPool(guild, ['x']), ['x']);
  setModuleEnabled(G, 'giveawayplus', true, 'DASHBOARD', undefined, false);
  extrasStore.update(G, 'giveawayplus', { blocked: [ID(1)], bypass: [ID(2)], bonus: [ID(2)], entries: 2 });
  assert.equal(typeof giveawayRule(member(ID(1))), 'string');
  assert.equal(giveawayRule(member(ID(2))), true);
  (guild as { members: { cache: Map<string, unknown> } }).members.cache.set('x', member(ID(2)));
  assert.deepEqual(drawPool(guild, ['x', 'y']), ['x', 'x', 'x', 'y']);
  setModuleEnabled(G, 'giveawayplus', false, 'DASHBOARD', undefined, false);
});

console.log(`${passed} vérifications passées`);
process.exit(0);
