import { PermissionFlagsBits, SlashCommandBuilder, type Attachment } from 'discord.js';
import { applyProfile, NAME_EFFECTS, NAME_FONTS, ProfileSchema, type ProfileInput } from '../../modules/profile/guildProfile.js';
import type { Command } from '../../types/command.js';
import { trg } from '../../utils/tr.js';

export const appearanceCommand: Command = {
  name: 'apparence',
  description: 'Change le pseudo, l\'avatar, la bannière, la bio et le style de nom du bot sur ce serveur',
  category: 'Administration',
  userPermissions: [PermissionFlagsBits.ManageGuild],
  slashData: new SlashCommandBuilder()
    .setName('apparence')
    .setDescription('Personnalise le bot sur ce serveur')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName('nom')
        .setDescription('Police, effet et couleurs du nom du bot')
        .addIntegerOption((o) => o.setName('police').setDescription('Police du nom').setRequired(true).addChoices(...NAME_FONTS.map((f) => ({ name: f.label, value: f.id }))))
        .addIntegerOption((o) => o.setName('effet').setDescription('Effet du nom').setRequired(true).addChoices(...NAME_EFFECTS.map((f) => ({ name: f.label, value: f.id }))))
        .addStringOption((o) => o.setName('couleur').setDescription('Couleur principale, ex. #FFC53D').setRequired(true).setMinLength(7).setMaxLength(7))
        .addStringOption((o) => o.setName('couleur2').setDescription('Seconde couleur (dégradé, glow, prisme, gummy)').setMinLength(7).setMaxLength(7))
    )
    .addSubcommand((s) =>
      s
        .setName('profil')
        .setDescription('Pseudo, avatar, bannière et bio du bot')
        .addStringOption((o) => o.setName('pseudo').setDescription('Pseudo sur ce serveur').setMaxLength(32))
        .addStringOption((o) => o.setName('bio').setDescription('Texte « À propos »').setMaxLength(190))
        .addAttachmentOption((o) => o.setName('avatar').setDescription('Image png, jpg, gif ou webp'))
        .addAttachmentOption((o) => o.setName('banniere').setDescription('Image png, jpg, gif ou webp'))
    )
    .addSubcommand((s) => s.setName('reset').setDescription('Remet l\'apparence d\'origine')),
  execute: async (ctx) => {
    if (!ctx.guild) return;
    await ctx.deferReply({ ephemeral: true });
    const o = ctx.options;
    const sub = o.getSubcommand();
    const url = (a: Attachment | null) => a?.url;
    const raw: ProfileInput =
      sub === 'nom'
        ? { style: { font: o.getInteger('police', true), effect: o.getInteger('effet', true), colors: [o.getString('couleur', true), o.getString('couleur2')].filter((c): c is string => Boolean(c)) } }
        : sub === 'reset'
          ? { nick: null, bio: null, avatarUrl: null, bannerUrl: null, style: null }
          : { nick: o.getString('pseudo') ?? undefined, bio: o.getString('bio') ?? undefined, avatarUrl: url(o.getAttachment('avatar')), bannerUrl: url(o.getAttachment('banniere')) };
    const input = ProfileSchema.safeParse(raw);
    const say = (tone: 'success' | 'error', text: string) => ctx.reply({ embeds: [ctx.createEmbed(tone).setDescription(text)], ephemeral: true });
    if (!input.success) return say('error', trg(ctx.guild, 'Couleur invalide : écris-la comme `#FFC53D`.'));
    if (!Object.values(input.data).some((v) => v !== undefined)) return say('error', trg(ctx.guild, 'Choisis au moins un élément à changer.'));
    const res = await applyProfile(ctx.guild, input.data);
    if (res.ok) return say('success', sub === 'reset' ? trg(ctx.guild, 'Apparence d’origine rétablie sur ce serveur.') : trg(ctx.guild, 'Apparence mise à jour sur ce serveur. Ouvre le profil du bot pour la voir.'));
    return say('error', profileError(ctx.guild, res.reason));
  },
};

export function profileError(guild: Parameters<typeof trg>[0], reason: 'image' | 'rate' | 'ignored' | 'refused'): string {
  return {
    image: trg(guild, 'Image illisible : png, jpg, gif ou webp, 8 Mo maximum.'),
    rate: trg(guild, 'Discord limite ces changements. Réessaie dans quelques minutes.'),
    ignored: trg(guild, 'Discord n’a pas appliqué le style du nom. Le reste est inchangé.'),
    refused: trg(guild, 'Discord a refusé ce changement. Vérifie la permission « Changer de pseudo » du bot.'),
  }[reason];
}
