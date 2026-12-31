import { PermissionFlagsBits, SlashCommandBuilder, type VoiceBasedChannel } from 'discord.js';
import { Command, CommandContext } from '../../types/command.js';
import { musicService } from '../../modules/music/services/musicService.js';
import { DiscordMusicPanel } from '../../modules/music/ui/discordMusicPanel.js';
import { formatString, getTranslation } from '../../utils/i18n.js';
import { errorEmbed } from '../../utils/embeds.js';

const replyError = (ctx: CommandContext, msg: string) =>
  ctx.reply({ embeds: [ctx.createEmbed('error').setDescription(msg)], ephemeral: true });

function checkVoice(ctx: CommandContext): boolean {
  if (!ctx.guild || !ctx.member) return false;
  const t = getTranslation(ctx.guildConfig.language);
  const userVoice = ctx.member.voice?.channel;
  if (!userVoice) {
    replyError(ctx, t.voice_required);
    return false;
  }
  const botVoice = ctx.guild.members.me?.voice?.channel;
  if (botVoice && botVoice.id !== userVoice.id) {
    replyError(
      ctx,
      formatString(t.voice_different, { channel: `<#${botVoice.id}>` })
    );
    return false;
  }
  return true;
}

// Vérifie que le bot a bien Connexion + Parler dans le salon vocal de l'utilisateur
// AVANT de tenter de rejoindre. Sans ce garde-fou, le bot rejoint silencieusement
// un salon où il ne peut pas parler : /play répond "en cours de lecture" (le flux
// audio se crée bien côté code) mais aucun son n'est jamais audible côté Discord,
// et rien ne le signale — exactement la classe de bug "aucune erreur, aucun son"
// qu'on cherchait. On échoue maintenant vite et clairement, avec un DM de secours
// au cas où le message dans le salon passerait inaperçu.
async function checkVoicePermissions(ctx: CommandContext, channel: VoiceBasedChannel): Promise<boolean> {
  const t = getTranslation(ctx.guildConfig.language);
  const botMember = ctx.guild!.members.me;
  if (!botMember) return true;

  const perms = channel.permissionsFor(botMember);
  const missing: string[] = [];
  if (!perms?.has(PermissionFlagsBits.Connect)) missing.push(t.vc_perm_connect);
  if (!perms?.has(PermissionFlagsBits.Speak)) missing.push(t.vc_perm_speak);

  if (missing.length === 0) return true;

  const permissionList = missing.join(', ');

  await replyError(
    ctx,
    formatString(t.voice_missing_permission, { channel: `<#${channel.id}>`, permissions: permissionList })
  );

  try {
    const dmEmbed = errorEmbed()
      .setTitle(t.voice_missing_permission_dm_title)
      .setDescription(
        formatString(t.voice_missing_permission_dm_desc, {
          guild: ctx.guild!.name,
          channel: channel.name,
          permissions: permissionList,
        })
      );
    await ctx.author.send({ embeds: [dmEmbed] });
  } catch {
    // MPs fermés : on a déjà prévenu dans le salon, pas grave si le DM échoue.
  }

  return false;
}

export const playCommand: Command = {
  name: 'play',
  description: 'Joue une musique ou l\'ajoute à la file d\'attente (YouTube, Spotify, SoundCloud)',
  category: 'Musique',
  slashData: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Joue une musique ou l\'ajoute à la file d\'attente')
    .addStringOption((opt) =>
      opt
        .setName('recherche')
        .setDescription('Titre de musique ou lien YouTube / Spotify / SoundCloud')
        .setRequired(true)
        .setAutocomplete(true)
    )
    .addBooleanOption((opt) =>
      opt.setName('melanger').setDescription('Playlist / album : mélanger les titres avant de les ajouter (mode aléatoire)')
    )
    .addBooleanOption((opt) =>
      opt.setName('suivant').setDescription('Jouer ce titre juste après celui en cours (passe devant la file)')
    ),
  execute: async (ctx: CommandContext) => {
    if (!checkVoice(ctx)) return;

    const voiceChannel = ctx.member!.voice.channel!;
    // Seul le salon vocal de l'utilisateur importe ici : si le bot est déjà connecté
    // ailleurs, checkVoice() a déjà bloqué la commande plus haut (salons différents).
    if (!(await checkVoicePermissions(ctx, voiceChannel))) return;

    const t = getTranslation(ctx.guildConfig.language);
    const query =
      ((ctx.interaction as any).options?.getString('recherche')) || '';

    if (!query.trim()) {
      await replyError(ctx, t.music_no_query);
      return;
    }

    // Différer immédiatement : la recherche/résolution du morceau (providers YouTube/Spotify/
    // SoundCloud) peut dépasser la fenêtre de 3s de Discord et invalider le token d'interaction
    // ("Unknown interaction" / 10062) si on ne le fait pas.
    await ctx.deferReply();

    const opts = (ctx.interaction as any).options;
    const res = await musicService.play(ctx.guild!, ctx.member!, query, {
      textChannelId: ctx.channelId,
      shuffle: Boolean(opts?.getBoolean?.('melanger')),
      playNext: Boolean(opts?.getBoolean?.('suivant')),
    });
    if (!res.success || !res.track) {
      await replyError(ctx, res.error || t.music_play_failed);
      return;
    }

    const track = res.track;
    if (res.playlistCount && res.playlistCount > 1) {
      await ctx.reply({ ...DiscordMusicPanel.buildQueuedCard(track, res.queuePosition ?? 0, ctx.guild!.id, res.playlistCount), componentsV2: true });
    } else if (res.queuePosition === 0) {
      // Carte "Lecture en cours" complète avec les contrôles (cf. /music panel).
      await new Promise((r) => setTimeout(r, 400));
      await ctx.reply({ ...DiscordMusicPanel.buildPanelMessage(musicService.getState(ctx.guild!.id)), componentsV2: true });
    } else {
      await ctx.reply({ ...DiscordMusicPanel.buildQueuedCard(track, res.queuePosition ?? 0, ctx.guild!.id), componentsV2: true });
    }
  },
};
