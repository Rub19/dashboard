import {
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ButtonInteraction,
  type Guild,
  type GuildMember,
  type TextChannel,
} from 'discord.js';
import type { Command, CommandContext } from '../../types/command.js';
import { buttonRow, footer, text } from '../../utils/components.js';
import { BRAND_ACCENT } from '../../utils/v2.js';
import { trg } from '../../utils/tr.js';
import { isSensitiveRole } from '../../utils/roleSafety.js';
import { checkHierarchy } from '../moderation/permissions/hierarchy.js';
import { confessionModal, fourView, handsView, morpionView, note, panel, preferView, tasksOf, todoView } from './community.js';
import { recall } from './events.js';
import { pickPreference } from './games.js';
import { dropPersonal, lostRoles, manageable, mayOwnRole, personal, quarantineList, quarantineMember, releaseMember, restoreRole } from './server.js';
import { extrasStore } from './store.js';

const AMBER = 0xffc53d;
const GREEN = 0x4cc38a;
type Out = ReturnType<typeof panel>;

const send = async (ctx: CommandContext, body: Out): Promise<void> => {
  if (ctx.interaction.deferred) await ctx.interaction.editReply({ components: body.components, flags: 32768, allowedMentions: body.allowedMentions });
  else await ctx.interaction.reply(body);
};
const inGuild = (run: (ctx: CommandContext, guild: Guild, member: GuildMember, t: (s: string, v?: Record<string, unknown>) => string) => Promise<void>) => async (ctx: CommandContext): Promise<void> => {
  if (!ctx.interaction.inCachedGuild()) return void (await ctx.reply({ content: trg(null, 'Cette commande s’utilise sur un serveur.'), ephemeral: true }));
  await run(ctx, ctx.interaction.guild, ctx.interaction.member, (s, v) => trg(ctx.interaction.guild, s, v));
};

export const quarantineCommand: Command = {
  name: 'quarantaine',
  description: 'Isole un membre et garde ses rôles, ou le libère',
  category: 'Modération',
  userPermissions: [PermissionFlagsBits.ModerateMembers],
  botPermissions: [PermissionFlagsBits.ManageRoles],
  slashData: new SlashCommandBuilder()
    .setName('quarantaine')
    .setDescription('Isole un membre et garde ses rôles, ou le libère')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addSubcommand((s) => s.setName('isoler').setDescription('Isole un membre').addUserOption((o) => o.setName('membre').setDescription('Membre à isoler').setRequired(true)).addStringOption((o) => o.setName('raison').setDescription('Raison').setMaxLength(400)))
    .addSubcommand((s) => s.setName('liberer').setDescription('Rend ses rôles à un membre isolé').addUserOption((o) => o.setName('membre').setDescription('Membre à libérer').setRequired(true)))
    .addSubcommand((s) => s.setName('liste').setDescription('Membres isolés en ce moment')),
  execute: inGuild(async (ctx, guild, me, t) => {
    const sub = ctx.options.getSubcommand();
    if (sub === 'liste') {
      const list = Object.entries(quarantineList(guild.id));
      const lines = list.slice(0, 25).map(([id, e]) => `<@${id}> · <t:${Math.floor(e.at / 1000)}:R>\n-# ${e.reason}`);
      return send(ctx, panel([text(`### ${t('Quarantaine')}`), text(lines.join('\n').slice(0, 3500) || t('Personne n’est isolé.'))], BRAND_ACCENT, true));
    }
    const user = ctx.options.getUser('membre', true);
    await ctx.deferReply(true);
    if (sub === 'liberer') {
      const problem = await releaseMember(guild, user.id, me.user.tag);
      return send(ctx, note(problem ?? t('{user} a retrouvé ses rôles.', { user: `<@${user.id}>` }), problem ? AMBER : GREEN));
    }
    const target = await guild.members.fetch(user.id).catch(() => null);
    if (!target) return send(ctx, note(t('Ce membre n’est pas sur le serveur.'), AMBER));
    const check = checkHierarchy(me, target, guild.members.me!);
    if (!check.allowed) return send(ctx, note(check.reason ?? t('Ce membre est protégé.'), AMBER));
    const problem = await quarantineMember(target, { id: me.id, tag: me.user.tag }, ctx.options.getString('raison') ?? t('Aucune raison donnée'));
    return send(ctx, note(problem ?? t('{user} est en quarantaine. Ses rôles lui seront rendus à sa sortie.', { user: `<@${user.id}>` }), problem ? AMBER : GREEN));
  }),
};

export const confessionCommand: Command = {
  name: 'confession',
  description: 'Publie un message sans montrer ton nom',
  category: 'Communauté',
  slashData: new SlashCommandBuilder().setName('confession').setDescription('Publie un message sans montrer ton nom'),
  execute: inGuild(async (ctx, guild) => {
    await ctx.interaction.showModal(confessionModal(guild.id));
  }),
};

const HEX = /^#?([0-9a-f]{6})$/i;

export const personalRoleCommand: Command = {
  name: 'role-perso',
  description: 'Crée ton rôle personnel et partage-le',
  category: 'Communauté',
  botPermissions: [PermissionFlagsBits.ManageRoles],
  slashData: new SlashCommandBuilder()
    .setName('role-perso')
    .setDescription('Crée ton rôle personnel et partage-le')
    .addSubcommand((s) => s.setName('modifier').setDescription('Crée ou modifie ton rôle').addStringOption((o) => o.setName('nom').setDescription('Nom du rôle').setMaxLength(60)).addStringOption((o) => o.setName('couleur').setDescription('Couleur, par exemple #FFC53D').setMaxLength(7)))
    .addSubcommand((s) => s.setName('partager').setDescription('Partage ton rôle ou retire le partage').addUserOption((o) => o.setName('membre').setDescription('Membre').setRequired(true)))
    .addSubcommand((s) => s.setName('supprimer').setDescription('Supprime ton rôle')),
  execute: inGuild(async (ctx, guild, me, t) => {
    const sub = ctx.options.getSubcommand();
    await ctx.deferReply(true);
    if (sub === 'supprimer') return send(ctx, note(t((await dropPersonal(guild, me.id)) ? 'Ton rôle est supprimé.' : 'Tu n’as pas de rôle personnel.')));
    if (!mayOwnRole(me)) return send(ctx, note(t('Tu ne peux pas créer de rôle sur ce serveur.'), AMBER));
    const v = extrasStore.values(guild.id, 'personalroles');
    const state = personal(guild.id);
    const mine = state.roles[me.id];
    let role = mine ? guild.roles.cache.get(mine.roleId) : undefined;
    if (sub === 'partager') {
      if (!role) return send(ctx, note(t('Crée d’abord ton rôle avec `/role-perso modifier`.'), AMBER));
      const target = await guild.members.fetch(ctx.options.getUser('membre', true).id).catch(() => null);
      if (!target || target.user.bot || target.id === me.id) return send(ctx, note(t('Choisis un autre membre du serveur.'), AMBER));
      const had = mine.shared.includes(target.id);
      if (!had && mine.shared.length >= Number(v.shares)) return send(ctx, note(t('Tu as atteint la limite de {n} partages.', { n: v.shares }), AMBER));
      const ok = await (had ? target.roles.remove(role) : target.roles.add(role)).then(() => true).catch(() => false);
      if (!ok) return send(ctx, note(t('Permission manquante pour Etho.'), AMBER));
      mine.shared = had ? mine.shared.filter((x) => x !== target.id) : [...mine.shared, target.id];
      extrasStore.save();
      return send(ctx, note(t(had ? '{user} n’a plus ton rôle.' : '{user} porte maintenant ton rôle.', { user: `<@${target.id}>` }), GREEN));
    }
    const color = ctx.options.getString('couleur');
    const hex = color ? HEX.exec(color.trim())?.[1] : undefined;
    if (color && !hex) return send(ctx, note(t('Écris la couleur comme `#FFC53D`.'), AMBER));
    const name = ctx.options.getString('nom')?.trim();
    try {
      if (role) {
        await role.edit({ ...(name ? { name } : {}), ...(hex ? { colors: { primaryColor: parseInt(hex, 16) } } : {}) });
      } else {
        role = await guild.roles.create({ name: name || me.displayName, colors: { primaryColor: hex ? parseInt(hex, 16) : 0 }, permissions: [], reason: `Rôle personnel de ${me.user.tag}` });
        state.roles[me.id] = { roleId: role.id, shared: [] };
        extrasStore.save();
        const anchor = guild.roles.cache.get(String(v.anchor));
        if (anchor) await role.setPosition(Math.max(1, Math.min(anchor.position - 1, guild.members.me!.roles.highest.position - 1))).catch(() => null);
      }
      await me.roles.add(role);
    } catch {
      return send(ctx, note(t('Permission manquante pour Etho.'), AMBER));
    }
    return send(ctx, note(t('Ton rôle est prêt : {role}', { role: `<@&${role.id}>` }), GREEN));
  }),
};

export const restoreRoleCommand: Command = {
  name: 'restaurer-role',
  description: 'Recrée un rôle supprimé avec ses membres et ses salons',
  category: 'Sécurité',
  userPermissions: [PermissionFlagsBits.ManageRoles],
  botPermissions: [PermissionFlagsBits.ManageRoles],
  slashData: new SlashCommandBuilder()
    .setName('restaurer-role')
    .setDescription('Recrée un rôle supprimé avec ses membres et ses salons')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addStringOption((o) => o.setName('role').setDescription('Rôle supprimé').setRequired(true).setAutocomplete(true)),
  async autocomplete(i) {
    const q = i.options.getFocused().toLowerCase();
    const list = i.guildId ? lostRoles(i.guildId).list : [];
    await i.respond(list.filter((r) => r.name.toLowerCase().includes(q)).slice(0, 25).map((r) => ({ name: `${r.name} · ${r.members.length} ${trg(i.guildId, 'membres')}`.slice(0, 100), value: r.id })));
  },
  execute: inGuild(async (ctx, guild, me, t) => {
    await ctx.deferReply(true);
    const r = await restoreRole(guild, ctx.options.getString('role', true), me);
    if (typeof r === 'string') return send(ctx, note(r, AMBER));
    return send(ctx, note([t('{role} est de retour, rendu à {n} membres.', { role: `<@&${r.role.id}>`, n: r.members }), r.missed > 0 && t('{n} membres ne l’ont pas récupéré.', { n: r.missed })].filter(Boolean).join('\n'), GREEN));
  }),
};

export const channelCommand: Command = {
  name: 'salon',
  description: 'Recrée un salon vide ou copie ses permissions',
  category: 'Modération',
  userPermissions: [PermissionFlagsBits.ManageChannels],
  botPermissions: [PermissionFlagsBits.ManageChannels],
  slashData: new SlashCommandBuilder()
    .setName('salon')
    .setDescription('Recrée un salon vide ou copie ses permissions')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addSubcommand((s) => s.setName('renew').setDescription('Remplace ce salon par une copie vide').addChannelOption((o) => o.setName('salon').setDescription('Salon, celui-ci par défaut').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
    .addSubcommand((s) =>
      s
        .setName('copierperms')
        .setDescription('Copie les permissions d’un salon vers un autre')
        .addChannelOption((o) => o.setName('depuis').setDescription('Salon à copier').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice, ChannelType.GuildForum, ChannelType.GuildCategory))
        .addChannelOption((o) => o.setName('vers').setDescription('Salon à modifier').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice, ChannelType.GuildForum, ChannelType.GuildCategory))
    ),
  execute: inGuild(async (ctx, guild, _me, t) => {
    const renew = ctx.options.getSubcommand() === 'renew';
    const from = renew ? (ctx.options.getChannel('salon')?.id ?? ctx.channelId!) : ctx.options.getChannel('depuis', true).id;
    const to = renew ? from : ctx.options.getChannel('vers', true).id;
    const channel = guild.channels.cache.get(from);
    if (!channel || channel.isThread() || (!renew && from === to)) return send(ctx, note(t(renew ? 'Ce salon ne peut pas être recréé.' : 'Choisis deux salons différents.'), AMBER));
    const body = renew
      ? t('Etho crée une copie vide de {channel}, puis supprime l’original et tous ses messages. Cette action est définitive.', { channel: `<#${from}>` })
      : t('Les permissions de {to} seront remplacées par celles de {from}.', { to: `<#${to}>`, from: `<#${from}>` });
    return send(
      ctx,
      panel(
        [
          text(`### ${t(renew ? 'Recréer le salon ?' : 'Copier les permissions ?')}`),
          text(body),
          buttonRow(new ButtonBuilder().setCustomId(`x:channeltools:${renew ? 'renew' : 'copy'}:${from}:${to}`).setLabel(t(renew ? 'Recréer' : 'Copier')).setStyle(renew ? ButtonStyle.Danger : ButtonStyle.Primary)),
        ],
        AMBER,
        true
      )
    );
  }),
};

export async function handleChannelTools(i: ButtonInteraction): Promise<void> {
  if (!i.inCachedGuild()) return;
  const { guild } = i;
  const t = (s: string, v?: Record<string, unknown>) => trg(guild, s, v);
  const [, , what, from, to] = i.customId.split(':');
  const source = guild.channels.cache.get(from);
  const target = guild.channels.cache.get(to);
  const allowed = (c: typeof source) => Boolean(c && !c.isThread() && c.permissionsFor(i.member).has([PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ViewChannel]));
  if (!source || !target || source.isThread() || target.isThread() || !allowed(source) || !allowed(target)) return void (await i.reply(note(t('Tu ne peux pas modifier ce salon.'), AMBER)));
  await i.deferUpdate();
  if (what === 'copy') {
    if (!i.member.permissions.has(PermissionFlagsBits.ManageRoles)) return void (await i.editReply(note(t('Il faut aussi la permission « Gérer les rôles ».'), AMBER)));
    const ok = await target.permissionOverwrites.set([...source.permissionOverwrites.cache.values()], `Copie par ${i.user.tag}`).then(() => true).catch(() => false);
    return void (await i.editReply(note(t(ok ? 'Permissions copiées.' : 'Permission manquante pour Etho.'), ok ? GREEN : AMBER)));
  }
  if ([guild.rulesChannelId, guild.publicUpdatesChannelId].includes(source.id)) return void (await i.editReply(note(t('Discord interdit de supprimer ce salon : il sert aux règles ou aux annonces de la communauté.'), AMBER)));
  const copy = await (source as TextChannel).clone({ reason: `Salon recréé par ${i.user.tag}` }).catch(() => null);
  if (!copy) return void (await i.editReply(note(t('Permission manquante pour Etho.'), AMBER)));
  await copy.setPosition((source as TextChannel).rawPosition).catch(() => null);
  const gone = await source.delete(`Salon recréé par ${i.user.tag}`).then(() => true).catch(() => false);
  if (!gone) {
    await copy.delete().catch(() => null);
    return void (await i.editReply(note(t('Etho n’a pas pu supprimer l’ancien salon. Rien n’a changé.'), AMBER)));
  }
  await copy.send(panel([text(t('Salon recréé par {user}.', { user: `<@${i.user.id}>` })), footer(t('Pense à le choisir à nouveau dans les réglages qui l’utilisaient.'))])).catch(() => null);
}

export const gameCommand: Command = {
  name: 'jeu',
  description: 'Joue avec un autre membre',
  category: 'Communauté',
  slashData: new SlashCommandBuilder()
    .setName('jeu')
    .setDescription('Joue avec un autre membre')
    .addSubcommand((s) => s.setName('morpion').setDescription('Aligne trois symboles').addUserOption((o) => o.setName('adversaire').setDescription('Adversaire').setRequired(true)))
    .addSubcommand((s) => s.setName('puissance4').setDescription('Aligne quatre jetons').addUserOption((o) => o.setName('adversaire').setDescription('Adversaire').setRequired(true)))
    .addSubcommand((s) => s.setName('chifoumi').setDescription('Pierre, feuille, ciseaux').addUserOption((o) => o.setName('adversaire').setDescription('Adversaire').setRequired(true)))
    .addSubcommand((s) => s.setName('tu-preferes').setDescription('Un choix difficile, tout le salon vote')),
  execute: inGuild(async (ctx, guild, me, t) => {
    const sub = ctx.options.getSubcommand();
    if (sub === 'tu-preferes') return send(ctx, preferView(guild.id, pickPreference(), ctx.interaction.id));
    const other = ctx.options.getUser('adversaire', true);
    if (other.bot || other.id === me.id) return send(ctx, note(t('Choisis un autre membre du serveur.'), AMBER));
    const body = sub === 'morpion' ? morpionView(guild.id, me.id, other.id) : sub === 'puissance4' ? fourView(guild.id, me.id, other.id) : handsView(guild.id, me.id, other.id, ctx.interaction.id);
    return send(ctx, { ...body, allowedMentions: { users: [other.id] } as never });
  }),
};

export const todoCommand: Command = {
  name: 'todo',
  description: 'Ta liste de tâches, visible par toi seul',
  category: 'Général',
  slashData: new SlashCommandBuilder()
    .setName('todo')
    .setDescription('Ta liste de tâches, visible par toi seul')
    .addSubcommand((s) => s.setName('ajouter').setDescription('Ajoute une tâche').addStringOption((o) => o.setName('tache').setDescription('Tâche').setRequired(true).setMaxLength(100)))
    .addSubcommand((s) => s.setName('voir').setDescription('Affiche ta liste')),
  execute: inGuild(async (ctx, guild, me, t) => {
    if (ctx.options.getSubcommand() === 'ajouter') {
      const list = tasksOf(guild.id, me.id);
      if (list.length >= 25) return send(ctx, note(t('Ta liste est pleine. Retire des tâches terminées.'), AMBER));
      list.push({ text: ctx.options.getString('tache', true).trim().slice(0, 100) || '…', done: false });
      extrasStore.save();
    }
    return send(ctx, todoView(guild.id, me.id));
  }),
};

const bulk = new Set<string>();

export const roleCommand: Command = {
  name: 'role',
  description: 'Donne ou retire un rôle à un membre ou à tout le serveur',
  category: 'Modération',
  userPermissions: [PermissionFlagsBits.ManageRoles],
  botPermissions: [PermissionFlagsBits.ManageRoles],
  slashData: new SlashCommandBuilder()
    .setName('role')
    .setDescription('Donne ou retire un rôle à un membre ou à tout le serveur')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((s) => s.setName('donner').setDescription('Donne un rôle à un membre').addUserOption((o) => o.setName('membre').setDescription('Membre').setRequired(true)).addRoleOption((o) => o.setName('role').setDescription('Rôle').setRequired(true)))
    .addSubcommand((s) => s.setName('retirer').setDescription('Retire un rôle à un membre').addUserOption((o) => o.setName('membre').setDescription('Membre').setRequired(true)).addRoleOption((o) => o.setName('role').setDescription('Rôle').setRequired(true)))
    .addSubcommand((s) =>
      s
        .setName('tous')
        .setDescription('Donne ou retire un rôle à tout le serveur')
        .addStringOption((o) => o.setName('action').setDescription('Donner ou retirer').setRequired(true).addChoices({ name: 'Donner', value: 'add' }, { name: 'Retirer', value: 'remove' }))
        .addRoleOption((o) => o.setName('role').setDescription('Rôle').setRequired(true))
        .addStringOption((o) => o.setName('cible').setDescription('Membres concernés, tous les humains par défaut').addChoices({ name: 'Humains', value: 'humans' }, { name: 'Bots', value: 'bots' }, { name: 'Tout le monde', value: 'all' }))
        .addRoleOption((o) => o.setName('parmi').setDescription('Seulement les membres qui ont déjà ce rôle'))
    ),
  execute: inGuild(async (ctx, guild, me, t) => {
    const sub = ctx.options.getSubcommand();
    const role = guild.roles.cache.get(ctx.options.getRole('role', true).id);
    const add = sub === 'donner' || (sub === 'tous' && ctx.options.getString('action') === 'add');
    if (!manageable(role)) return send(ctx, note(t('Etho ne peut pas gérer ce rôle : place-le sous le sien.'), AMBER));
    if (me.id !== guild.ownerId && role.position >= me.roles.highest.position) return send(ctx, note(t('Ce rôle est au-dessus du tien.'), AMBER));
    if (add && isSensitiveRole(role)) return send(ctx, note(t('Ce rôle a des permissions de gestion. Donne-le depuis Discord.'), AMBER));
    const reason = `${me.user.tag} · /role ${sub}`;
    const change = (m: GuildMember) => (add ? m.roles.add(role, reason) : m.roles.remove(role, reason)).then(() => true, () => false);
    if (sub !== 'tous') {
      const user = ctx.options.getUser('membre', true);
      await ctx.deferReply(true);
      const target = await guild.members.fetch(user.id).catch(() => null);
      if (!target) return send(ctx, note(t('Ce membre n’est pas sur le serveur.'), AMBER));
      if (target.roles.cache.has(role.id) === add) return send(ctx, note(t(add ? 'Ce membre a déjà ce rôle.' : 'Ce membre n’a pas ce rôle.'), AMBER));
      const ok = await change(target);
      return send(ctx, note(ok ? t(add ? '{user} a reçu {role}.' : '{user} n’a plus {role}.', { user: `<@${user.id}>`, role: `<@&${role.id}>` }) : t('Permission manquante pour Etho.'), ok ? GREEN : AMBER));
    }
    if (bulk.has(guild.id)) return send(ctx, note(t('Un changement de rôle est déjà en cours sur ce serveur.'), AMBER));
    bulk.add(guild.id);
    try {
      await ctx.deferReply(true);
      const target = ctx.options.getString('cible') ?? 'humans';
      const among = ctx.options.getRole('parmi')?.id;
      const everyone = await guild.members.fetch().catch(() => null);
      if (!everyone) return await send(ctx, note(t('Discord n’a pas envoyé la liste des membres. Réessaie dans une minute.'), AMBER));
      const list = [...everyone.filter((m) => m.roles.cache.has(role.id) !== add && (target === 'all' || m.user.bot === (target === 'bots')) && (!among || m.roles.cache.has(among))).values()];
      let done = 0;
      let shown = Date.now();
      for (const [n, m] of list.entries()) {
        if (await change(m)) done++;
        if (n >= 9 && done === 0) break;
        if (Date.now() - shown > 10_000) {
          shown = Date.now();
          await send(ctx, note(t('En cours : {n} sur {total}.', { n: n + 1, total: list.length }))).catch(() => null);
        }
      }
      const said = !list.length ? t('Aucun membre à changer.') : t(add ? '{role} donné à {n} membres sur {total}.' : '{role} retiré à {n} membres sur {total}.', { role: `<@&${role.id}>`, n: done, total: list.length });
      await send(ctx, note(said, done === list.length ? GREEN : AMBER)).catch(() => null);
    } finally {
      bulk.delete(guild.id);
    }
  }),
};

export const snipeCommand: Command = {
  name: 'snipe',
  description: 'Relit les derniers messages supprimés de ce salon',
  category: 'Modération',
  userPermissions: [PermissionFlagsBits.ManageMessages],
  slashData: new SlashCommandBuilder()
    .setName('snipe')
    .setDescription('Relit les derniers messages supprimés de ce salon')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((o) => o.setName('nombre').setDescription('Messages à relire, 1 par défaut').setMinValue(1).setMaxValue(10)),
  execute: inGuild(async (ctx, guild, _me, t) => {
    const list = recall(guild.id, ctx.channelId!).slice(0, ctx.options.getInteger('nombre') ?? 1);
    const cut = Math.floor(3400 / Math.max(1, list.length)) - 80;
    const lines = list.map((d) => `<@${d.author}> · <t:${Math.floor(d.at / 1000)}:R>\n${d.content.slice(0, cut)}${d.files.length ? `\n-# ${t('Fichiers : {list}', { list: d.files.join(', ').slice(0, 150) })}` : ''}`);
    await send(ctx, panel([text(`### ${t('Messages supprimés')}`), text(lines.join('\n\n') || t('Rien de récent dans ce salon.'))], BRAND_ACCENT, true));
  }),
};

export const EXTRA_COMMANDS: Command[] = [roleCommand, snipeCommand, quarantineCommand, confessionCommand, personalRoleCommand, restoreRoleCommand, channelCommand, gameCommand, todoCommand];
