/** Configuration rapide : socle actif / reste désactivé, préréglages, panneau valide pour Discord, droits. Dossier temporaire. */
import fs from 'fs';
import os from 'os';
import path from 'path';

process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), 'ethone-setup-test-')));
const reg = await import('../src/services/moduleRegistry.js');
const { guildSetupService } = await import('../src/services/guildSetupService.js');

let fail = 0;
const ok = (c: boolean, n: string) => {
  console.log(`  ${c ? '✅' : '❌'} ${n}`);
  if (!c) fail++;
};
const G = 'g-setup-test';
const enabledIds = () => reg.MODULES.filter((m) => reg.isModuleEnabled(G, m.id)).map((m) => m.id).sort();

console.log('\nNouveau serveur');
reg.applyModuleSelection(G, reg.CORE_MODULE_IDS);
ok(JSON.stringify(enabledIds()) === JSON.stringify([...reg.CORE_MODULE_IDS].sort()), `seul le socle est actif (${enabledIds().join(', ')})`);
ok(!reg.isModuleEnabled(G, 'economy') && !reg.isModuleEnabled(G, 'ai') && !reg.isModuleEnabled(G, 'security'), 'économie, IA et Anti-Raid démarrent désactivés');
ok(reg.isModuleEnabled('serveur-existant', 'economy'), 'un serveur jamais initialisé garde le comportement actuel (rien n’est coupé)');

console.log('\nPréréglages');
for (const id of ['minimal', 'community', 'security', 'all'] as const) {
  reg.applyModuleSelection(G, reg.MODULE_PRESETS[id].ids());
  const on = enabledIds();
  ok(reg.CORE_MODULE_IDS.every((c) => on.includes(c)), `« ${id} » garde le socle (${on.length} modules actifs)`);
}
ok(enabledIds().length === reg.MODULES.length, `« tout activer » active tous les modules (${reg.MODULES.length})`);

console.log('\nPanneau Discord');
reg.applyModuleSelection(G, reg.CORE_MODULE_IDS);
const panel = guildSetupService.buildPanel(G, 'protect') as any;
const card = panel.components[0].toJSON();
const count = (c: any): number => 1 + [...(c.components ?? []), ...(c.items ?? []).flatMap((i: any) => i.components)].reduce((n: number, x: any) => n + count(x), 0);
ok(count(card) <= 40, `au plus 40 composants (${count(card)})`);
ok(Buffer.byteLength(JSON.stringify(card)) < 14_000, `au plus 14 Ko envoyés à Discord (${Buffer.byteLength(JSON.stringify(card))})`);
const folds = card.components.find((c: any) => c.type === 24).items;
ok(folds.length <= 10 && folds.filter((f: any) => f.expanded).length === 1 && folds[0].expanded, 'une famille par bloc, seule la famille modifiée reste ouverte');
const selects = folds.flatMap((f: any) => f.components).flatMap((c: any) => c.components ?? []).filter((c: any) => c.type === 3);
const options = selects.flatMap((s: any) => s.options);
ok(selects.every((s: any) => s.options.length <= 25), 'au plus 25 choix par menu');
ok(options.length === reg.MODULES.length && new Set(options.map((o: any) => o.value)).size === reg.MODULES.length, `chaque module est proposé une seule fois (${options.length})`);
ok(JSON.stringify(options.filter((o: any) => o.default).map((o: any) => o.value).sort()) === JSON.stringify([...reg.CORE_MODULE_IDS].sort()), 'les modules allumés sont cochés');
const texts = (c: any): string => (c.content ?? '') + [...(c.components ?? []), ...(c.items ?? []).flatMap((i: any) => i.components)].map(texts).join('');
ok(texts(card).length <= 4000, `au plus 4000 caractères (${texts(card).length})`);
ok(new Set(reg.MODULES.map((m) => m.emoji)).size === reg.MODULES.length, 'chaque module a son propre émoji');

console.log('\nDroits');
let replied: any = null;
await guildSetupService.handle({
  guildId: G,
  customId: 'qsetup:preset:all',
  memberPermissions: { has: () => false },
  isStringSelectMenu: () => false,
  isButton: () => true,
  reply: async (o: any) => { replied = o; },
} as any);
ok(replied !== null && enabledIds().length === reg.CORE_MODULE_IDS.length, 'un membre sans « Gérer le serveur » est refusé et rien ne change');

console.log('\nArrivée du bot : initialisation silencieuse');
{
  const sent: unknown[] = [];
  const fakeChannel = { type: 0, isTextBased: () => true, send: async (o: unknown) => { sent.push(o); }, permissionsFor: () => ({ has: () => true }) };
  const mkGuild = (id: string, joinedTimestamp: number) =>
    ({ id, name: `Serveur ${id}`, joinedTimestamp, systemChannel: fakeChannel, channels: { cache: { find: () => fakeChannel } }, members: { me: {} } }) as any;

  const fresh = mkGuild('g-neuf', Date.now());
  await guildSetupService.provision(fresh);
  const freshOn = reg.MODULES.filter((m) => reg.isModuleEnabled('g-neuf', m.id)).map((m) => m.id).sort();
  ok(JSON.stringify(freshOn) === JSON.stringify([...reg.CORE_MODULE_IDS].sort()), 'un serveur neuf démarre avec le seul socle actif');
  ok(sent.length === 0, 'aucun message n’est posté dans le serveur à l’arrivée du bot');

  await guildSetupService.provision(mkGuild('g-ajoute-hors-ligne', Date.now() - 3 * 86_400_000));
  ok(!reg.isModuleEnabled('g-ajoute-hors-ligne', 'security') && !reg.isModuleEnabled('g-ajoute-hors-ligne', 'ai'), 'ajouté il y a quelques jours (bot hors ligne) : initialisé aussi');

  await guildSetupService.provision(mkGuild('g-ancien', Date.parse('2026-01-01T00:00:00Z')));
  ok(reg.isModuleEnabled('g-ancien', 'economy') && !guildSetupService.isKnown('g-ancien'), 'un serveur ancien (déjà couvert par la migration) n’est pas touché');
  ok(sent.length === 0, 'toujours aucun message envoyé');
}

console.log(fail ? `\n${fail} échec(s)` : '\nTout est bon');
process.exit(fail ? 1 : 0);
