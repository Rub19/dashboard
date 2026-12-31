import { container, collapsible, menuRow, text } from '../src/utils/components.js';

let fail = 0;
const ok = (c: boolean, n: string) => {
  console.log(`  ${c ? '✅' : '❌'} ${n}`);
  if (!c) fail++;
};

const items = [
  { value: 'edit', label: 'Modifier', emoji: '✏️' },
  { value: 'delete', label: 'Supprimer' },
];

process.env.EXPERIMENTAL_COMPONENTS = '0';
const off = container(0, [...collapsible('Détails', [text('a'), null, text('b')], { description: 'desc' }), ...menuRow('cc_menu', 'Actions', items)]).toJSON() as any;
ok(off.components.length === 4, 'repli : titre + 2 textes + rangée');
ok(off.components[0].type === 10 && off.components[0].content === '### Détails\n-# desc', 'repli : titre de section en texte');
ok(off.components[3].type === 1 && off.components[3].components[0].type === 3, 'repli : menu ⋯ devient un select');
ok(off.components[3].components[0].options.length === 2, 'repli : options du select');

process.env.EXPERIMENTAL_COMPONENTS = '1';
const on = container(0, [...collapsible('Détails', [text('a')], { expanded: true }), ...menuRow('cc_menu', 'Actions', items)]).toJSON() as any;
const section = on.components[0];
ok(section.type === 24 && section.items[0].expanded === true && section.items[0].components[0].content === 'a', 'activé : section repliable type 24');
const menu = on.components[1].components[0];
ok(menu.type === 25, 'activé : menu ⋯ type 25');
ok(menu.groups[0].components[1].type === 26 && menu.groups[0].components[1].custom_id === 'cc_menu:delete', 'activé : éléments type 26');

console.log(fail === 0 ? '\nTout est bon' : `\n${fail} échec(s)`);
process.exit(fail ? 1 : 0);
