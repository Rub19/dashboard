import {
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { Command, CommandContext } from '../../../types/command.js';
import { raidDetectionService } from '../services/raidDetectionService.js';
import { raidConfigService } from '../services/raidConfigService.js';
import { raidModeService } from '../services/raidModeService.js';
import { raidActionService } from '../services/raidActionService.js';
import { formatString, getTranslation } from '../../../utils/i18n.js';
import { BRAND_COLORS, baseEmbed } from '../../../utils/embeds.js';
import { emitConfigUpdated } from '../../../services/syncConfigEmitter.js';
import { securityStorage } from '../../security/storage/securityStorage.js';
import { trg } from '../../../utils/tr.js';
import { isStaff } from '../../extras/server.js';
import { ownerImmunityService } from '../../../services/ownerImmunityService.js';

export const parseIds = (raw: string): string[] => [...new Set(raw.match(/\d{17,20}/g) ?? [])].slice(0, 200);

export const antiraidCommand: Command = {
  name: 'antiraid',
  description: 'Anti-Raid : statut, activation, détecteurs',
  category: 'Sécurité',
  userPermissions: [PermissionFlagsBits.Administrator],
  slashData: new SlashCommandBuilder()
    .setName('antiraid')
    .setDescription('Centre Anti-Raid')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((sub) =>
      sub.setName('status').setDescription('Affiche le statut actuel et le Risk Score du serveur')
    )
    .addSubcommand((sub) =>
      sub
        .setName('toggle')
        .setDescription("Active ou désactive complètement l'Anti-Raid sur ce serveur")
        .addBooleanOption((opt) =>
          opt.setName('actif').setDescription('Activer (True) ou tout désactiver (False)').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('trustbot')
        .setDescription('Ajoute (ou retire) un bot de la liste des bots autorisés')
        .addUserOption((opt) => opt.setName('bot').setDescription('Le bot à autoriser').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('raidmode')
        .setDescription('Active ou désactive le mode Raid d’urgence')
        .addBooleanOption((opt) =>
          opt
            .setName('activer')
            .setDescription('Activer (True) ou Désactiver (False)')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('lockdown')
        .setDescription('Verrouille ou déverrouille les salons textuels')
        .addBooleanOption((opt) =>
          opt
            .setName('activer')
            .setDescription('Verrouiller (True) ou Déverrouiller (False)')
            .setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('bannir')
        .setDescription('Bannit une liste de comptes d’un coup, 200 au plus')
        .addStringOption((opt) => opt.setName('comptes').setDescription('Identifiants séparés par un espace').setRequired(true).setMaxLength(6000))
        .addStringOption((opt) => opt.setName('raison').setDescription('Raison').setMaxLength(300))
        .addBooleanOption((opt) => opt.setName('effacer').setDescription('Effacer aussi leurs messages des dernières 24 heures'))
    ),

  async execute(ctx: CommandContext): Promise<void> {
    const t = getTranslation(ctx.guildConfig.language);

    if (!ctx.guild) {
      await ctx.reply({ embeds: [ctx.createEmbed('error').setDescription(t.guild_only_command)], ephemeral: true });
      return;
    }

    const guildId = ctx.guild.id;
    let sub = 'status';

    const interaction = ctx.interaction as ChatInputCommandInteraction;
    sub = interaction.options.getSubcommand();

    if (sub === 'bannir') {
      const { guild } = ctx;
      const tt = (s: string, v?: Record<string, unknown>) => trg(guild, s, v);
      const say = (tone: 'success' | 'warning', message: string) => ctx.reply({ embeds: [baseEmbed(tone).setDescription(message)], ephemeral: true });
      const ids = parseIds(interaction.options.getString('comptes', true));
      if (!ids.length) return void (await say('warning', tt('Aucun identifiant valide. Colle des identifiants Discord séparés par un espace.')));
      if (!guild.members.me?.permissions.has([PermissionFlagsBits.BanMembers, PermissionFlagsBits.ManageGuild])) return void (await say('warning', tt('Etho a besoin des permissions « Bannir des membres » et « Gérer le serveur ».')));
      await ctx.deferReply(true);
      const present = await guild.members.fetch({ user: ids }).catch(() => null);
      if (!present) return void (await say('warning', tt('Discord n’a pas envoyé la liste des membres. Réessaie dans une minute.')));
      const safe = ids.filter((id) => {
        const m = present.get(id);
        return id !== guild.ownerId && id !== ctx.author.id && id !== guild.client.user.id && !ownerImmunityService.isOwnerImmune(id) && !(m && (isStaff(m) || !m.bannable));
      });
      const reason = `${interaction.options.getString('raison') ?? tt('Nettoyage après un raid')} · ${ctx.author.tag}`.slice(0, 500);
      const result = safe.length ? await guild.bans.bulkCreate(safe, { reason, deleteMessageSeconds: interaction.options.getBoolean('effacer') ? 86_400 : 0 }).catch(() => null) : null;
      const done = result?.bannedUsers.length ?? 0;
      return void (await say(done ? 'success' : 'warning', tt('{n} comptes bannis sur {total}. L’équipe et les comptes protégés sont toujours ignorés.', { n: done, total: ids.length })));
    }

    if (sub === 'status') {
      const metrics = raidDetectionService.getLiveMetrics(guildId);
      // Échelle de menace à 5 paliers : les extrêmes (SAFE/DANGEROUS) et le palier
      // intermédiaire (SUSPICIOUS) reprennent les tons de marque success/warning/error.
      // ELEVATED et CRITICAL n'ont pas d'équivalent dans la palette à 5 tons — ce sont
      // des nuances d'escalade dédiées (orange puis rouge foncé) entre warning et error.
      const levelColors: Record<string, number> = {
        SAFE: BRAND_COLORS.success,
        SUSPICIOUS: BRAND_COLORS.warning,
        ELEVATED: 0xffc53d, // Orange — palier d'escalade entre warning et error
        DANGEROUS: BRAND_COLORS.error,
        CRITICAL: 0x991b1b, // Rouge foncé — palier au-delà de error (menace confirmée)
      };

      const raidCfg = raidConfigService.getConfig(guildId);

      // --- Anti-Raid désactivé : embed court et sans ambiguïté ---
      if (!raidCfg.enabled) {
        await ctx.reply({
          embeds: [
            baseEmbed('neutral')
              .setAuthor({ name: trg(guildId, 'Anti-Raid — {name}', { name: ctx.guild.name }), iconURL: ctx.guild.iconURL({ size: 128 }) ?? undefined })
              .setDescription(
                trg(guildId, '## ⚪ Désactivé\nAucune détection ni sanction automatique sur ce serveur. Les réglages sont conservés.\n\n**Réactiver :** `/antiraid toggle actif:True`')
              ),
          ],
        });
        return;
      }

      // --- Anti-Raid actif : tableau de bord ---
      const threatLine =
        metrics.threatLevel === 'SAFE'
          ? '🟢 Aucune menace'
          : metrics.threatLevel === 'SUSPICIOUS'
          ? '🟡 Activité suspecte'
          : metrics.threatLevel === 'ELEVATED'
          ? '🟠 Menace élevée'
          : '🔴 RAID EN COURS';

      const detectors: string[] = [];
      const d = (on: boolean, label: string) => `${on ? '🟢' : '⚫'} ${label}`;
      detectors.push(d(raidCfg.joinRaid.enabled, trg(ctx, 'Vague d\'arrivées')));
      // Spam, mentions, bots, comptes récents et destructions : voir /protection liste.
      detectors.push(trg(ctx, 'Spam, mentions, bots, comptes récents : `/protection liste`'));

      const embed = baseEmbed('default', { color: levelColors[metrics.threatLevel] || BRAND_COLORS.success })
        .setAuthor({ name: trg(guildId, 'Anti-Raid — {name}', { name: ctx.guild.name }), iconURL: ctx.guild.iconURL({ size: 128 }) ?? undefined })
        .setDescription(trg(guildId, '**{threatLine}** · Risk Score **{currentRiskScore}/100**', { threatLine, currentRiskScore: metrics.currentRiskScore }))
        .addFields(
          {
            name: trg(guildId, 'Mode d\'urgence'),
            value: metrics.raidModeActive ? trg(guildId, '🔴 **RAID MODE ACTIF**') : trg(guildId, 'Aucun'),
            inline: true,
          },
          {
            name: trg(guildId, 'Verrouillage'),
            value: metrics.lockdownActive
              ? trg(guildId, '🔴 {lockedChannelsCount} salon{v1} verrouillé{v2}', { lockedChannelsCount: metrics.lockedChannelsCount, v1: metrics.lockedChannelsCount > 1 ? 's' : '', v2: metrics.lockedChannelsCount > 1 ? 's' : '' })
              : trg(guildId, 'Aucun'),
            inline: true,
          },
          {
            name: trg(guildId, 'Activité (60 s)'),
            value: trg(guildId, '{joinsPerMinute} arrivées · {messagesPerMinute} msg · {mentionsPerMinute} mentions', { joinsPerMinute: metrics.joinsPerMinute, messagesPerMinute: metrics.messagesPerMinute, mentionsPerMinute: metrics.mentionsPerMinute }),
            inline: false,
          },
          {
            name: trg(guildId, 'Détecteurs'),
            value: detectors.join('\n'),
            inline: false,
          }
        )
        .setFooter({ text: trg(guildId, '/antiraid toggle · trustbot · raidmode · lockdown · /protection') });

      await ctx.reply({ embeds: [embed] });
      return;
    }

    if (sub === 'toggle') {
      const active = (ctx.interaction as ChatInputCommandInteraction).options.getBoolean('actif', true);
      const toggledRaidConfig = raidConfigService.updateConfig(guildId, { enabled: active });
      emitConfigUpdated('antiRaid', guildId, toggledRaidConfig, 'DISCORD_COMMAND', ctx.author.id);
      await ctx.reply({
        embeds: [
          ctx
            .createEmbed(active ? 'success' : 'neutral')
            .setDescription(
              active
                ? trg(guildId, '🛡️ Anti-Raid **activé** sur ce serveur.')
                : trg(guildId, '⚪ Anti-Raid **entièrement désactivé** sur ce serveur (plus aucune détection ni expulsion automatique).')
            ),
        ],
        ephemeral: true,
      });
      return;
    }

    if (sub === 'trustbot') {
      const bot = (ctx.interaction as ChatInputCommandInteraction).options.getUser('bot', true);
      const current = raidConfigService.getConfig(guildId);
      const set = new Set(current.whitelist.trustedBotIds);
      const added = !set.has(bot.id);
      if (added) set.add(bot.id);
      else set.delete(bot.id);
      raidConfigService.updateWhitelist(guildId, { trustedBotIds: Array.from(set) });
      // Même liste pour les protections (whitelist globale) : un bot autorisé n'est ni expulsé ni compté.
      const sec = securityStorage.getConfig(guildId);
      securityStorage.updateConfig(guildId, { whitelist: { ...sec.whitelist, trustedBotIds: Array.from(set) } });
      await ctx.reply({
        embeds: [
          ctx
            .createEmbed('success')
            .setDescription(
              added
                ? trg(guildId, '✅ **{tag}** est maintenant un bot autorisé (ne sera plus expulsé).', { tag: bot.tag })
                : trg(guildId, '✅ **{tag}** a été retiré des bots autorisés.', { tag: bot.tag })
            ),
        ],
        ephemeral: true,
      });
      return;
    }

    if (sub === 'raidmode') {
      let activate = false;
      const interaction = ctx.interaction as ChatInputCommandInteraction;
      activate = interaction.options.getBoolean('activer') || false;

      // Différer immédiatement : l'activation/désactivation du Raid Mode peut itérer sur les
      // salons du serveur et dépasser la fenêtre de 3s de Discord ("Unknown interaction" / 10062).
      await ctx.deferReply();

      if (activate) {
        await raidModeService.activateRaidMode(
          ctx.guild,
          formatString(t.antiraid_raidmode_reason, { tag: ctx.author.tag }),
          ctx.author.tag
        );
        await ctx.reply({
          embeds: [ctx.createEmbed('error').setDescription(t.antiraid_raidmode_on_success)],
        });
      } else {
        await raidModeService.deactivateRaidMode(ctx.guild, ctx.author.tag);
        await ctx.reply({
          embeds: [ctx.createEmbed('success').setDescription(t.antiraid_raidmode_off_success)],
        });
      }
      return;
    }

    if (sub === 'lockdown') {
      let activate = false;
      const interaction = ctx.interaction as ChatInputCommandInteraction;
      activate = interaction.options.getBoolean('activer') || false;

      // Différer immédiatement : le (dé)verrouillage itère sur tous les salons textuels du
      // serveur et peut dépasser la fenêtre de 3s de Discord ("Unknown interaction" / 10062).
      await ctx.deferReply();

      if (activate) {
        const count = await raidActionService.executeLockdown(
          ctx.guild,
          formatString(t.antiraid_lockdown_reason, { tag: ctx.author.tag })
        );
        await ctx.reply({
          embeds: [ctx.createEmbed('error').setDescription(formatString(t.antiraid_lockdown_on_success, { count }))],
        });
      } else {
        const count = await raidActionService.releaseLockdown(ctx.guild);
        await ctx.reply({
          embeds: [ctx.createEmbed('success').setDescription(formatString(t.antiraid_lockdown_off_success, { count }))],
        });
      }
      return;
    }

    await ctx.reply({
      embeds: [ctx.createEmbed('info').setDescription(t.antiraid_usage_fallback)],
      ephemeral: true,
    });
  },
};
