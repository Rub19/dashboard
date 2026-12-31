import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import type { Command } from '../../../types/command.js';
import { footer, text } from '../../../utils/components.js';
import { BRAND_ACCENT } from '../../../utils/v2.js';
import { trg } from '../../../utils/tr.js';
import { note, panel } from '../../extras/community.js';
import { inviteRepository } from '../storage/inviteRepository.js';

const AMBER = 0xffc53d;

export const invitesCommand: Command = {
  name: 'invitations',
  description: 'Qui a invité qui, classement et lien d’invitation',
  category: 'Communauté',
  slashData: new SlashCommandBuilder()
    .setName('invitations')
    .setDescription('Qui a invité qui, classement et lien d’invitation')
    .addSubcommand((s) => s.setName('voir').setDescription('Invitations d’un membre et prochaine récompense').addUserOption((o) => o.setName('membre').setDescription('Membre, toi par défaut')))
    .addSubcommand((s) => s.setName('classement').setDescription('Membres qui ont fait venir le plus de monde'))
    .addSubcommand((s) => s.setName('qui').setDescription('Qui a invité ce membre').addUserOption((o) => o.setName('membre').setDescription('Membre').setRequired(true)))
    .addSubcommand((s) => s.setName('lien').setDescription('Affiche ton lien d’invitation'))
    .addSubcommand((s) => s.setName('bonus').setDescription('Ajoute ou retire des invitations à un membre (équipe)').addUserOption((o) => o.setName('membre').setDescription('Membre').setRequired(true)).addIntegerOption((o) => o.setName('nombre').setDescription('Bonus total du membre, zéro pour l’effacer').setMinValue(-10000).setMaxValue(10000).setRequired(true))),
  execute: async (ctx) => {
    const i = ctx.interaction;
    if (!i.inCachedGuild()) return;
    const { guild } = i;
    const t = (s: string, v?: Record<string, unknown>) => trg(guild, s, v);
    const sub = i.options.getSubcommand();
    if (sub === 'bonus') {
      if (!i.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return void (await i.reply(note(t('Il faut la permission « Gérer le serveur ».'), AMBER)));
      const who = i.options.getUser('membre', true);
      const n = i.options.getInteger('nombre', true);
      inviteRepository.setBonus(guild.id, who.id, n);
      return void (await i.reply(note(n ? t('Bonus de {user} : {n} invitations.', { user: `<@${who.id}>`, n }) : t('Bonus de {user} effacé.', { user: `<@${who.id}>` }), BRAND_ACCENT)));
    }
    if (sub === 'lien') {
      await i.deferReply({ flags: 64 });
      const all = await guild.invites.fetch().catch(() => null);
      if (!all) return void (await i.editReply(note(t('Permission manquante pour Etho.'), AMBER)));
      const mine = all.find((x) => x.inviterId === i.user.id && !x.maxAge && !x.maxUses);
      if (mine) return void (await i.editReply(note(t('Ton lien : {url}', { url: mine.url }), BRAND_ACCENT)));
      return void (await i.editReply(note(t('Tu n’as pas encore de lien permanent. Crée-le avec le bouton « Inviter » de Discord : les arrivées seront comptées pour toi.'), AMBER)));
    }
    if (sub === 'classement') {
      const list = inviteRepository.getLeaderboard(guild.id).filter((e) => /^\d{17,20}$/.test(e.userId) && e.validInvites > 0).slice(0, 10);
      const rows = list.map((e, n) => `\`${n + 1}\` <@${e.userId}> · **${e.validInvites}**`);
      return void (await i.reply(panel([text(`## ${t('Classement des invitations')}`), text(rows.join('\n') || t('Personne n’a encore fait venir de membre.')), footer(t('Les membres partis et les comptes suspects ne comptent pas.'))])));
    }
    const user = i.options.getUser('membre') ?? i.user;
    const from = inviteRepository.getReferralByInvitedUser(guild.id, user.id);
    const origin = !from
      ? t('Arrivée non suivie.')
      : from.source === 'vanity'
        ? t('Venu par le lien personnalisé du serveur.')
        : from.source === 'invite_link'
          ? t('Invité par {user}, le {date}.', { user: `<@${from.inviterId}>`, date: `<t:${Math.floor(Date.parse(from.joinedAt) / 1000)}:D>` })
          : t('Invitation inconnue.');
    if (sub === 'qui') return void (await i.reply(panel([text(`### <@${user.id}>`), text(origin)], BRAND_ACCENT, true)));
    const e = inviteRepository.getLeaderboard(guild.id).find((x) => x.userId === user.id);
    const valid = e?.validInvites ?? 0;
    const next = inviteRepository
      .getRewards(guild.id)
      .filter((r) => r.enabled && r.requiredValidInvites > valid)
      .sort((a, b) => a.requiredValidInvites - b.requiredValidInvites)[0];
    await i.reply(
      panel(
        [
          text(`### ${t('Invitations de {user}', { user: `<@${user.id}>` })}`),
          text(`**${t('{n} membres sur le serveur', { n: valid })}**\n${t('{left} partis · {fake} comptes suspects', { left: e?.leftMembers ?? 0, fake: e?.suspiciousInvites ?? 0 })}`),
          next && text(t('Prochaine récompense dans {n} invitations : {name}', { n: next.requiredValidInvites - valid, name: next.roleId ? `<@&${next.roleId}>` : next.name })),
          footer(origin),
        ],
        BRAND_ACCENT,
        true
      )
    );
  },
};
