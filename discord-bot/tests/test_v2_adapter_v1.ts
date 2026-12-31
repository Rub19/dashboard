import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags } from 'discord.js';
import { adapt, classic, embedToContainer, toV2 } from '../src/utils/v2Adapter.js';

let fail = 0;
const ok = (c: boolean, n: string) => {
  console.log(`  ${c ? '✅' : '❌'} ${n}`);
  if (!c) fail++;
};

const embed = new EmbedBuilder()
  .setColor(0x92c8d2)
  .setAuthor({ name: 'Etho' })
  .setTitle('Titre')
  .setDescription('Corps')
  .setThumbnail('https://cdn.example/t.png')
  .addFields({ name: 'Champ', value: 'Valeur', inline: true }, { name: '​', value: 'Seul' })
  .setImage('https://cdn.example/i.png')
  .setFooter({ text: 'Pied' })
  .setTimestamp(1700000000000);

const c = embedToContainer(embed)!;
ok(c.type === 17 && c.accent_color === 0x92c8d2, 'conteneur avec la couleur de l’embed');
ok(c.components[0].type === 9 && c.components[0].accessory.media.url === 'https://cdn.example/t.png', 'miniature en accessoire de section');
ok(c.components[0].components[0].content === '-# Etho\n### Titre\nCorps', 'auteur, titre et description');
ok(c.components[2].content === '**Champ**\nValeur\n\nSeul', 'champs en texte, nom vide ignoré');
ok(c.components[3].type === 12, 'image en galerie');
ok(c.components[4].content === '-# Pied · <t:1700000000:f>', 'pied de page et date');

const row = new ActionRowBuilder<ButtonBuilder>().addComponents(new ButtonBuilder().setCustomId('b').setLabel('B').setStyle(ButtonStyle.Primary));
const out = toV2({ content: 'Salut', embeds: [embed], components: [row], ephemeral: true })!;
ok((out.flags & MessageFlags.IsComponentsV2) !== 0 && (out.flags & MessageFlags.Ephemeral) !== 0, 'drapeaux V2 + éphémère');
ok(out.content === undefined && out.embeds === undefined && out.ephemeral === undefined, 'content, embeds et ephemeral retirés');
ok(out.components[0].content === 'Salut' && out.components[1].type === 17, 'texte puis conteneur');
ok(out.components[1].components.at(-1).type === 1, 'boutons rangés dans le conteneur');

const long = toV2({ embeds: [new EmbedBuilder().setDescription('x'.repeat(4096))], content: 'y'.repeat(900) })!;
const total = long.components.reduce((n: number, p: any) => n + (p.content?.length ?? 0) + (p.components ?? []).reduce((m: number, q: any) => m + (q.content?.length ?? 0), 0), 0);
ok(total <= 4000, `texte tronqué à 4000 (${total})`);

ok(adapt('texte', 'new', undefined).options === 'texte', 'réponse texte seule inchangée');
ok(adapt({ content: 'x' }, 'new', undefined).v2 === undefined, 'nouveau message sans embed : pas de V2');
ok(adapt({ embeds: [embed] }, 'target', false).v2 === false, 'message classique modifié : reste classique');
const tv2 = adapt({ content: 'maj' }, 'target', true);
ok(tv2.v2 === true && (tv2.options as any).components[0].content === 'maj', 'message V2 modifié avec du texte : converti');
const rows = adapt({ components: [row], embeds: [] }, 'target', true).options as any;
ok(rows.embeds === undefined && rows.components.length === 1, 'message V2 : embeds vides retirés');
ok(adapt({ embeds: [embed] }, 'target', undefined).v2 === true, 'editReply après defer : converti');
const already = { flags: MessageFlags.IsComponentsV2, components: [] };
ok(adapt(already, 'new', undefined).options === already, 'déjà V2 : inchangé');

const withFiles = toV2({ embeds: [embed], files: [{ name: 'script.txt', attachment: Buffer.from('x') }, { name: 'carte.png', attachment: Buffer.from('x') }] })!;
ok(withFiles.components.at(-2).file.url === 'attachment://script.txt' && withFiles.components.at(-1).type === 12, 'fichiers joints : affichés dans le message V2');
const linked = toV2({ embeds: [new EmbedBuilder().setImage('attachment://a.png')], files: [{ name: 'a.png', attachment: Buffer.from('x') }] })!;
ok(linked.components.length === 1, 'image déjà utilisée : pas de doublon');
const kept = classic({ embeds: [embed] });
ok(adapt(kept, 'new', undefined).options === kept && adapt({ ...kept }, 'new', undefined).v2 === undefined, 'embed choisi par l’utilisateur : gardé');

console.log(fail === 0 ? '\nTout est bon' : `\n${fail} échec(s)`);
process.exit(fail ? 1 : 0);
