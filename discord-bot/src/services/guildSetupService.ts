import fs from 'fs';
import path from 'path';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  Guild,
  MessageFlags,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
  type BaseMessageOptions,
} from 'discord.js';
import { CORE_MODULE_IDS, MODULES, MODULE_PRESETS, applyModuleSelection, isModuleEnabled, type ModulePresetId } from './moduleRegistry.js';
import { noticeEmbed } from '../utils/embeds.js';
import { buttonRow, collapsibles, container, footer, text, type Fold } from '../utils/components.js';
import { BRAND_ACCENT, icon } from '../utils/v2.js';
import { logger } from '../utils/logger.js';
import { trg } from '../utils/tr.js';

/**
 * Configuration rapide à l'arrivée du bot.
 *
 * Un serveur qui invite le bot démarre avec tout désactivé SAUF le socle (CORE_MODULE_IDS). Le bot poste alors un panneau
 * dans un salon : menus par famille de modules + préréglages. Chaque choix s'applique tout de suite et se reflète dans le
 * dashboard. Les serveurs déjà présents ne sont jamais touchés : seul un serveur rejoint récemment ET jamais configuré
 * est initialisé (registre data/guild_setup.json).
 */

type SetupStatus = 'pending' | 'done';
interface SetupRecord {
  status: SetupStatus;
  at: string;
}

const FILE = path.resolve(process.cwd(), 'data', 'guild_setup.json');
let records: Record<string, SetupRecord> = {};
try {
  if (fs.existsSync(FILE)) records = JSON.parse(fs.readFileSync(FILE, 'utf-8')) as Record<string, SetupRecord>;
} catch (err) {
  logger.warn('[Setup] Lecture de guild_setup.json impossible, registre vide :', err);
}

function persist(): void {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(records, null, 2));
  } catch (err) {
    logger.error('[Setup] Écriture de guild_setup.json impossible :', err);
  }
}

export const FAMILIES: Array<{ id: string; label: string; emoji: string; modules: string[] }> = [
  { id: 'protect', label: 'Protection', emoji: '🛡️', modules: ['security', 'anti-nuke', 'automod', 'automodsanction', 'honeypot', 'quarantine', 'secureroles', 'backups', 'rolerestore'] },
  { id: 'staff', label: 'Contact et équipe', emoji: '🔨', modules: ['moderation', 'logs', 'reports', 'tickets', 'ticketplus', 'modmail', 'forms', 'snipe'] },
  { id: 'members', label: 'Membres et rôles', emoji: '👥', modules: ['welcome', 'roles', 'rolecommand', 'personalroles', 'stickyroles', 'rolelinks', 'supportrole', 'statroles', 'reactionroles', 'nicklock', 'nickclean', 'invites'] },
  { id: 'messages', label: 'Messages et salons', emoji: '💬', modules: ['commands', 'tags', 'autoreply', 'autoreact', 'eventrules', 'schedules', 'sticky', 'autochannels', 'nightclose', 'pinarchive', 'channeltools', 'voice', 'streamers', 'bump', 'highlights'] },
  { id: 'community', label: 'Animation', emoji: '🎉', modules: ['leveling', 'economy', 'suggestions', 'polls', 'giveaways', 'giveawayplus', 'events', 'starboard', 'birthdays', 'confessions', 'autoboards'] },
  { id: 'games', label: 'Jeux et musique', emoji: '🎮', modules: ['music', 'games', 'partygames', 'counting', 'riot'] },
  { id: 'tools', label: 'Outils et chiffres', emoji: '🧰', modules: ['ai', 'stats', 'serverstats', 'reminders', 'todo', 'afk'] },
];

const CONSOLE_URL = 'https://discord.ethone.dev/bot/connexion';
/** Serveurs rejoints à partir de cette date : initialisés « tout éteint » s'ils n'ont aucun enregistrement. */
const PROVISION_SINCE = Date.parse('2026-09-25T00:00:00Z');

export const guildSetupService = {
  isKnown(guildId: string): boolean {
    return Boolean(records[guildId]);
  },

  status(guildId: string): SetupStatus | null {
    return records[guildId]?.status ?? null;
  },

  markDone(guildId: string): void {
    records[guildId] = { status: 'done', at: new Date().toISOString() };
    persist();
  },

  /**
   * Serveur sans enregistrement : socle seulement (modération, musique, rappels, tags), tout le reste désactivé. AUCUN message
   * n'est posté ni envoyé en privé : la configuration se fait sur le dashboard ou avec /setup. Les serveurs rejoints avant
   * `PROVISION_SINCE` ont déjà été mis à zéro par la migration « tout éteint » : on n'y touche pas.
   */
  async provision(guild: Guild): Promise<void> {
    if (records[guild.id]) return;
    if ((guild.joinedTimestamp ?? 0) < PROVISION_SINCE) return;

    records[guild.id] = { status: 'pending', at: new Date().toISOString() };
    persist();
    applyModuleSelection(guild.id, CORE_MODULE_IDS, 'DISCORD_COMMAND');
    logger.success(`[Setup] Serveur « ${guild.name} » initialisé en silence : socle actif, autres modules désactivés.`);
  },

  buildPanel(guildId: string, open?: string): BaseMessageOptions {
    const t = (fr: string, vars?: Record<string, unknown>) => trg(guildId, fr, vars);
    const on = new Set(MODULES.filter((m) => isModuleEnabled(guildId, m.id)).map((m) => m.id));
    const folds: Fold[] = FAMILIES.map((f) => {
      const defs = f.modules.map((id) => MODULES.find((m) => m.id === id)!);
      const off = defs.filter((m) => !on.has(m.id));
      return {
        label: `${f.emoji} ${t(f.label)}`,
        description: t('{on} sur {total} allumés', { on: defs.filter((m) => on.has(m.id)).length, total: defs.length }),
        expanded: open === f.id,
        parts: [
          text(off.length ? `**${t('Éteints')}**\n${off.map((m) => `${m.emoji} ${t(m.label)}`).join('\n')}` : t('Tout est allumé dans cette famille.')),
          new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`qsetup:sel:${f.id}`)
              .setPlaceholder(t('Choisir les modules allumés'))
              .setMinValues(0)
              .setMaxValues(defs.length)
              .addOptions(defs.map((m) => ({ label: t(m.label).slice(0, 100), value: m.id, emoji: m.emoji, default: on.has(m.id) })))
          ),
        ],
      };
    });
    const presets = Object.entries(MODULE_PRESETS);
    folds.push({
      label: `⚡ ${t('Tout régler d’un coup')}`,
      description: t('Un préréglage remplace tes choix actuels'),
      expanded: open === 'preset',
      parts: [
        text(presets.map(([, p]) => `${p.emoji} **${t(p.label)}** · ${t(p.description)}`).join('\n')),
        buttonRow(...presets.map(([id, p]) => new ButtonBuilder().setCustomId(`qsetup:preset:${id}`).setLabel(t(p.label)).setEmoji(p.emoji).setStyle(ButtonStyle.Secondary))),
      ],
    });
    return {
      components: [
        container(BRAND_ACCENT, [
          text(`## ${icon('logo', '🧩')} ${t('Modules')}\n${t('**{on}** allumés sur {total}. Ouvre une famille et coche ce que tu veux : c’est appliqué tout de suite.', { on: on.size, total: MODULES.length })}`),
          ...collapsibles(folds),
          buttonRow(new ButtonBuilder().setLabel(t('Ouvrir la console')).setStyle(ButtonStyle.Link).setURL(CONSOLE_URL)),
          footer(t('Régler un module : `/module` puis son nom')),
        ]),
      ],
      flags: MessageFlags.IsComponentsV2,
    } as BaseMessageOptions;
  },

  /** Boutons et menus du panneau (customId « qsetup:… »). */
  async handle(interaction: ButtonInteraction | StringSelectMenuInteraction): Promise<void> {
    const guildId = interaction.guildId;
    if (!guildId || !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      await interaction.reply({ embeds: [noticeEmbed('denied', trg(guildId, 'Seuls les membres qui ont la permission **Gérer le serveur** peuvent modifier la configuration.'))], flags: MessageFlags.Ephemeral });
      return;
    }
    const [, kind, arg] = interaction.customId.split(':');

    if (interaction.isStringSelectMenu() && kind === 'sel') {
      const group = FAMILIES.find((g) => g.id === arg);
      if (!group) return;
      const chosen = new Set(interaction.values.filter((v) => group.modules.includes(v)));
      // Les modules des AUTRES menus gardent leur état ; ceux de ce menu suivent la sélection.
      const enabled = new Set(MODULES.filter((m) => (group.modules.includes(m.id) ? chosen.has(m.id) : isModuleEnabled(guildId, m.id))).map((m) => m.id));
      applyModuleSelection(guildId, enabled, 'DISCORD_COMMAND', interaction.user.id);
      this.markDone(guildId);
      await interaction.update(this.buildPanel(guildId, arg) as never);
      return;
    }

    if (interaction.isButton() && kind === 'preset') {
      const preset = MODULE_PRESETS[arg as ModulePresetId];
      if (!preset) return;
      applyModuleSelection(guildId, preset.ids(), 'DISCORD_COMMAND', interaction.user.id);
      this.markDone(guildId);
      await interaction.update(this.buildPanel(guildId, 'preset') as never);
      return;
    }
  },
};
