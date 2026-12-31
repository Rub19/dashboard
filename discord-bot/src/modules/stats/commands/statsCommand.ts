import { AttachmentBuilder, ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { Command, CommandContext } from '../../../types/command.js';
import { statsStorage } from '../storage/statsStorage.js';
import { statsQueries } from '../services/statsQueries.js';
import { renderBarChart, renderMemberCard, formatCompact } from '../images/statsImages.js';
import { emitConfigUpdated } from '../../../services/syncConfigEmitter.js';
import { RankedEntry } from '../types/stats.js';
import { trg } from '../../../utils/tr.js';

const PERIODS = [7, 30, 60, 90, 365];
const MEDALS = ['🥇', '🥈', '🥉'];

const shortDay = (iso: string): string => {
  const [, m, d] = iso.split('-');
  const months = ['jan', 'fév', 'mar', 'avr', 'mai', 'juin', 'juil', 'août', 'sep', 'oct', 'nov', 'déc'];
  return `${Number(d)} ${months[Number(m) - 1]}`;
};

const frDate = (d: Date | null | undefined): string | null =>
  d ? d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : null;

function lines(entries: RankedEntry[], fmt: (e: RankedEntry) => string, unit: (v: number) => string): string {
  if (entries.length === 0) return 'Aucune donnée pour le moment.';
  return entries
    .slice(0, 5)
    .map((e, i) => `${MEDALS[i] ?? `**${i + 1}.**`} ${fmt(e)} — **${unit(e.value)}**`)
    .join('\n');
}

const msgs = (v: number) => `${formatCompact(v)} msg`;
const hrs = (v: number) => `${formatCompact(v)} h`;

/**
 * /stats — statistiques d'activité façon Statbot : server (graphique), member (fiche image), top (classements),
 * channel (graphique d'un salon). Les jours sont en UTC. Le module s'active avec /module stats ou depuis le dashboard.
 */
export const statsCommand: Command = {
  name: 'stats',
  description: 'Statistiques d’activité : messages et vocal par jour, membres, salons, classements',
  category: 'Communauté',
  slashData: new SlashCommandBuilder()
    .setName('stats')
    .setDescription('Statistiques d’activité du serveur : messages, vocal, membres, classements')
    .addSubcommand((s) =>
      s
        .setName('server')
        .setDescription('Graphique et totaux du serveur')
        .addStringOption((o) =>
          o.setName('type').setDescription('Ce qu’on trace').addChoices({ name: 'Messages', value: 'messages' }, { name: 'Vocal (heures)', value: 'voice' }, { name: 'Membres', value: 'members' })
        )
        .addIntegerOption((o) => o.setName('jours').setDescription('Période en jours (défaut : 30)').addChoices(...PERIODS.map((p) => ({ name: `${p} jours`, value: p }))))
    )
    .addSubcommand((s) =>
      s
        .setName('member')
        .setDescription('Fiche d’un membre : rangs, messages, vocal, salons préférés')
        .addUserOption((o) => o.setName('membre').setDescription('Membre (toi par défaut)'))
    )
    .addSubcommand((s) =>
      s
        .setName('top')
        .setDescription('Classement des membres')
        .addStringOption((o) => o.setName('type').setDescription('Classement').addChoices({ name: 'Messages', value: 'messages' }, { name: 'Vocal', value: 'voice' }, { name: 'Duos en vocal', value: 'duos' }, { name: 'Séries de discussion', value: 'streaks' }, { name: 'Ratios', value: 'ratios' }))
        .addIntegerOption((o) => o.setName('jours').setDescription('Période en jours (défaut : 30)').addChoices(...PERIODS.map((p) => ({ name: `${p} jours`, value: p }))))
    )
    .addSubcommand((s) =>
      s
        .setName('channel')
        .setDescription('Activité d’un salon')
        .addChannelOption((o) => o.setName('salon').setDescription('Salon (celui-ci par défaut)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildAnnouncement, ChannelType.GuildStageVoice))
        .addIntegerOption((o) => o.setName('jours').setDescription('Période en jours (défaut : 30)').addChoices(...PERIODS.map((p) => ({ name: `${p} jours`, value: p }))))
    )
    .addSubcommand((s) =>
      s
        .setName('croissance')
        .setDescription('Arrivées, départs, boosts et prochain palier')
        .addIntegerOption((o) => o.setName('jours').setDescription('Période en jours (défaut : 30)').addChoices(...PERIODS.map((p) => ({ name: `${p} jours`, value: p }))))
    )
    .addSubcommand((s) =>
      s
        .setName('confidentialite')
        .setDescription('Choisis si Etho compte ton activité, sur tous les serveurs')
        .addStringOption((o) =>
          o
            .setName('choix')
            .setDescription('Ce que tu veux faire')
            .setRequired(true)
            .addChoices({ name: 'Ne plus me compter', value: 'off' }, { name: 'Ne plus me compter et effacer mes données', value: 'erase' }, { name: 'Me compter à nouveau', value: 'on' })
        )
    )
    .addSubcommand((s) => s.setName('reset').setDescription('Efface toutes les statistiques de ce serveur (Gérer le serveur)')),

  async execute(ctx: CommandContext): Promise<void> {
    const guild = ctx.guild;
    if (!guild) {
      await ctx.reply({ embeds: [ctx.createEmbed('error').setDescription(trg(ctx, '❌ Utilise la commande slash **/stats** sur un serveur.'))], ephemeral: true });
      return;
    }
    const i = ctx.interaction;
    const sub = i.options.getSubcommand();
    const guildId = guild.id;
    const config = statsStorage.getConfig(guildId);

    if (sub === 'reset') {
      if (!ctx.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        await ctx.reply({ embeds: [ctx.createEmbed('error').setDescription(trg(guildId, '⛔ Réservé aux membres qui ont la permission **Gérer le serveur**.'))], ephemeral: true });
        return;
      }
      statsStorage.clearGuild(guildId);
      emitConfigUpdated('stats', guildId, statsStorage.getConfig(guildId), 'DISCORD_COMMAND', ctx.author.id);
      await ctx.reply({ embeds: [ctx.createEmbed('success').setDescription(trg(guildId, '🧹 Toutes les statistiques de ce serveur ont été effacées.'))], ephemeral: true });
      return;
    }

    if (sub === 'confidentialite') {
      const choice = i.options.getString('choix', true);
      statsStorage.setPrivate(i.user.id, choice !== 'on');
      if (choice === 'erase') statsStorage.forgetMember(i.user.id);
      const said =
        choice === 'on'
          ? 'Etho compte à nouveau tes messages et ton temps en vocal.'
          : choice === 'erase'
            ? 'Tes données sont effacées et Etho ne te compte plus, sur aucun serveur. Les rôles, tirages et classements qui demandent de l’activité te voient à zéro.'
            : 'Etho ne te compte plus, sur aucun serveur. Les rôles, tirages et classements qui demandent de l’activité te voient à zéro.';
      await ctx.reply({ embeds: [ctx.createEmbed('success').setDescription(trg(guildId, said))], ephemeral: true });
      return;
    }

    if (!config.enabled) {
      await ctx.reply({
        embeds: [ctx.createEmbed('warning').setDescription(trg(guildId, '📊 Le module **Statistiques** n’est pas actif sur ce serveur. Un membre avec « Gérer le serveur » peut l’activer avec `/module nom:stats activer:True` ou depuis le dashboard : les données se collectent à partir de l’activation.'))],
        ephemeral: true,
      });
      return;
    }

    await i.deferReply();
    const days = i.options.getInteger('jours') ?? 30;
    const since = config.startedAt ? `Données depuis le ${frDate(new Date(config.startedAt))}` : undefined;

    if (sub === 'croissance') {
      const g = statsQueries.growth(guildId, days, guild.memberCount, guild.premiumSubscriptionCount ?? 0);
      const embed = ctx
        .createEmbed('info')
        .setTitle(trg(guildId, 'Croissance sur {days} jours', { days }))
        .addFields(
          { name: trg(guildId, 'Membres'), value: formatCompact(g.members), inline: true },
          { name: trg(guildId, 'Arrivées / départs'), value: `+${g.joins} / −${g.leaves}`, inline: true },
          { name: trg(guildId, 'Boosts'), value: String(g.boosts), inline: true },
          {
            name: trg(guildId, 'Prochain palier : {n} membres', { n: g.milestone }),
            value: g.daysLeft === null ? trg(guildId, 'Encore {n} membres.', { n: g.missing }) : trg(guildId, 'Encore {n} membres, environ {d} jours à ce rythme.', { n: g.missing, d: g.daysLeft }),
          }
        );
      if (since) embed.setFooter({ text: since });
      await i.editReply({ embeds: [embed] });
      return;
    }

    if (sub === 'server') {
      const type = i.options.getString('type') ?? 'messages';
      const summary = statsQueries.summary(guildId, days);
      const points = summary.series.map((p) => ({
        label: shortDay(p.day),
        value: type === 'voice' ? p.voiceHours : type === 'members' ? (p.members ?? 0) : p.messages,
      }));
      const title = type === 'voice' ? 'Activité vocale du serveur' : type === 'members' ? 'Membres du serveur' : 'Messages du serveur';
      const png = await renderBarChart({
        title,
        subtitle: `${guild.name} — ${days} derniers jours (UTC)`,
        data: points,
        kind: type === 'members' ? 'line' : 'bars',
        color: type === 'voice' ? '#f0559a' : type === 'members' ? '#3fd28a' : '#5aa9f6',
        unit: type === 'voice' ? 'h' : type === 'members' ? '' : 'messages',
      });
      const embed = ctx
        .createEmbed('info')
        .setTitle(`📊 ${guild.name}`)
        .setImage('attachment://stats.png')
        .addFields(
          { name: trg(guildId, 'Messages'), value: formatCompact(summary.totals.messages), inline: true },
          { name: trg(guildId, 'Vocal'), value: `${formatCompact(summary.totals.voiceHours)} h`, inline: true },
          { name: trg(guildId, 'Membres actifs'), value: formatCompact(summary.totals.activeUsers), inline: true },
          { name: trg(guildId, 'Arrivées / départs'), value: `+${summary.totals.joins} / −${summary.totals.leaves}`, inline: true },
          { name: trg(guildId, 'Top membres'), value: lines(summary.topMembersMessages, (e) => `<@${e.id}>`, msgs), inline: true },
          { name: trg(guildId, 'Top salons'), value: lines(summary.topChannelsMessages, (e) => `<#${e.id}>`, msgs), inline: true }
        );
      if (since) embed.setFooter({ text: since });
      await i.editReply({ embeds: [embed], files: [new AttachmentBuilder(png, { name: 'stats.png' })] });
      return;
    }

    if (sub === 'member') {
      const user = i.options.getUser('membre') ?? i.user;
      const member = await guild.members.fetch(user.id).catch(() => null);
      const stats = statsQueries.member(guildId, user.id);
      const nameOf = (id: string) => guild.channels.cache.get(id)?.name ?? 'salon supprimé';
      const topChannels = [
        ...stats.topChannels.slice(0, 2).map((e) => ({ label: `# ${nameOf(e.id)}`, value: `${formatCompact(e.value)} messages` })),
        ...stats.topVoiceChannels.slice(0, 2).map((e) => ({ label: `Vocal · ${nameOf(e.id)}`, value: `${formatCompact(e.value)} h` })),
      ];
      const png = await renderMemberCard({
        name: member?.displayName ?? user.username,
        avatarUrl: user.displayAvatarURL({ extension: 'png', size: 256 }),
        createdOn: frDate(user.createdAt),
        joinedOn: frDate(member?.joinedAt),
        rankMessages: stats.rank.messages,
        rankVoice: stats.rank.voice,
        windows: stats.windows,
        topChannels,
        series: stats.series,
      });
      await i.editReply({ files: [new AttachmentBuilder(png, { name: trg(guildId, 'stats-{id}.png', { id: user.id }) })], content: since ?? '' });
      return;
    }

    if (sub === 'top') {
      const type = i.options.getString('type') ?? 'messages';
      if (type === 'duos' || type === 'streaks' || type === 'ratios') {
        const [title, list, unit] = {
          duos: [trg(guildId, 'Duos en vocal sur {days} jours', { days }), statsQueries.duos(guildId, days), hrs] as const,
          streaks: [trg(guildId, 'Séries de discussion'), statsQueries.streaks(guildId), (v: number) => trg(guildId, '{n} jours de suite', { n: v })] as const,
          ratios: [trg(guildId, 'Ratios réussis sur {days} jours', { days }), statsQueries.ratios(guildId, days), String] as const,
        }[type];
        const rows = list.map((e, idx) => `${MEDALS[idx] ?? `**${idx + 1}.**`} ${e.id.split('|').map((id) => `<@${id}>`).join(' & ')} — **${unit(e.value)}**`);
        const embed = ctx.createEmbed('info').setTitle(title).setDescription(rows.join('\n') || trg(guildId, 'Aucune donnée sur cette période.'));
        if (type === 'streaks') embed.setFooter({ text: trg(guildId, 'Une série compte les jours où deux membres se répondent ou se mentionnent l’un l’autre.') });
        await i.editReply({ embeds: [embed], allowedMentions: { parse: [] } });
        return;
      }
      const summary = statsQueries.summary(guildId, days, 10);
      const entries = type === 'voice' ? summary.topMembersVoice : summary.topMembersMessages;
      const body = entries.length
        ? entries.map((e, idx) => `${MEDALS[idx] ?? `**${idx + 1}.**`} <@${e.id}> — **${type === 'voice' ? hrs(e.value) : msgs(e.value)}**`).join('\n')
        : 'Aucune donnée sur cette période.';
      const embed = ctx.createEmbed('info').setTitle(trg(guildId, '🏆 Top {v0} — {days} jours', { v0: type === 'voice' ? 'vocal' : 'messages', days })).setDescription(body);
      if (since) embed.setFooter({ text: since });
      await i.editReply({ embeds: [embed], allowedMentions: { parse: [] } });
      return;
    }

    if (sub === 'channel') {
      const channel = i.options.getChannel('salon') ?? i.channel;
      if (!channel || !('id' in channel)) {
        await i.editReply({ embeds: [ctx.createEmbed('error').setDescription(trg(guildId, '❌ Salon introuvable.'))] });
        return;
      }
      const stats = statsQueries.channel(guildId, channel.id, days);
      const isVoice = 'type' in channel && (channel.type === ChannelType.GuildVoice || channel.type === ChannelType.GuildStageVoice);
      const png = await renderBarChart({
        title: `Activité de #${'name' in channel && channel.name ? channel.name : channel.id}`,
        subtitle: `${guild.name} — ${days} derniers jours (UTC)`,
        data: stats.series.map((p) => ({ label: shortDay(p.day), value: isVoice ? p.voiceHours : p.messages })),
        color: isVoice ? '#f0559a' : '#5aa9f6',
        unit: isVoice ? 'h' : 'messages',
      });
      const top = isVoice ? stats.topMembersVoice : stats.topMembersMessages;
      const embed = ctx
        .createEmbed('info')
        .setTitle(`📈 #${'name' in channel && channel.name ? channel.name : channel.id}`)
        .setImage('attachment://channel.png')
        .setDescription(isVoice ? trg(guildId, '**{v0}** de vocal sur {days} jours', { v0: hrs(stats.totals.voiceHours), days }) : trg(guildId, '**{v0}** messages sur {days} jours', { v0: formatCompact(stats.totals.messages), days }))
        .addFields({ name: trg(guildId, 'Membres les plus actifs'), value: lines(top, (e) => `<@${e.id}>`, isVoice ? hrs : msgs) });
      if (since) embed.setFooter({ text: since });
      await i.editReply({ embeds: [embed], files: [new AttachmentBuilder(png, { name: 'channel.png' })], allowedMentions: { parse: [] } });
    }
  },
};

