import {
  ChatInputCommandInteraction,
  Client,
  GuildMember,
  Message,
  PermissionResolvable,
  MessageFlags,
} from 'discord.js';
import { CustomCommand } from '../types/customCommand.js';
import { customCommandStorage } from '../storage/customCommandStorage.js';
import { CommandVariableEngine, VariableContext } from './commandVariableEngine.js';
import { CommandConditionEngine } from './commandConditionEngine.js';
import { CommandActionExecutor } from './commandActionExecutor.js';
import { logger } from '../../../utils/logger.js';
import { baseEmbed } from '../../../utils/embeds.js';
import { trg } from '../../../utils/tr.js';
const cooldownCache = new Map<string, number>();

const PERMISSION_MAP: Record<string, PermissionResolvable> = {
  ManageGuild: 'ManageGuild',
  ManageMessages: 'ManageMessages',
  ManageRoles: 'ManageRoles',
  BanMembers: 'BanMembers',
  KickMembers: 'KickMembers',
  Administrator: 'Administrator',
};

export class CustomCommandService {
  public static async executeSlash(
    cmd: CustomCommand,
    interaction: ChatInputCommandInteraction
  ): Promise<void> {
    if (!interaction.guildId || !interaction.guild || !interaction.member) return;

    const member = interaction.member as GuildMember;
    const permError = this.checkPermissions(cmd, member);
    if (permError) {
      await interaction.reply({ embeds: [baseEmbed('error').setDescription(permError)], flags: MessageFlags.Ephemeral });
      return;
    }
    const cdError = this.checkCooldown(cmd, interaction.user.id);
    if (cdError) {
      await interaction.reply({ embeds: [baseEmbed('warning').setDescription(cdError)], flags: MessageFlags.Ephemeral });
      return;
    }
    const args: Record<string, any> = {};
    for (const arg of cmd.arguments) {
      const optionValue = interaction.options.get(arg.name.toLowerCase())?.value;
      if (optionValue !== undefined) {
        args[arg.name] = optionValue;
      }
    }

    const ctx: VariableContext = {
      guild: interaction.guild,
      member,
      channel: interaction.channel as any,
      args,
    };

    let replied = false;
    const replyFn = async (payload: any) => {
      if (!replied) {
        await interaction.reply({ ...payload}).catch(() => null);
        replied = true;
      } else {
        await interaction.followUp(payload).catch(() => null);
      }
    };

    await this.run(cmd, ctx, member, null, replyFn);

    if (!replied) {
      await interaction
        .reply({ embeds: [baseEmbed('success').setDescription(trg(ctx, '✅ Commande exécutée.'))], flags: MessageFlags.Ephemeral })
        .catch(() => null);
    }

    customCommandStorage.incrementUsage(cmd.id);
  }

  private static async run(
    cmd: CustomCommand,
    ctx: VariableContext,
    member: GuildMember,
    message: Message | null,
    replyFn: (payload: any) => Promise<void>
  ) {
    try {
      for (const block of cmd.conditions) {
        const result = CommandConditionEngine.evaluate(
          block.condition,
          member,
          ctx.channel?.id,
          ctx.args
        );

        if (result) {
          await CommandActionExecutor.executeActions(
            block.thenActions,
            ctx,
            member,
            message,
            replyFn
          );
        } else if (block.elseActions?.length) {
          await CommandActionExecutor.executeActions(
            block.elseActions,
            ctx,
            member,
            message,
            replyFn
          );
        }
      }
      if (cmd.defaultActions.length) {
        await CommandActionExecutor.executeActions(
          cmd.defaultActions,
          ctx,
          member,
          message,
          replyFn
        );
      }
    } catch (err) {
      logger.error(`[CustomCommand] Erreur exécution "${cmd.name}":`, err);
    }
  }

  private static checkPermissions(cmd: CustomCommand, member: GuildMember): string | null {
    if (cmd.requiredRoleIds.length > 0) {
      const hasRole = cmd.requiredRoleIds.some((id) => member.roles.cache.has(id));
      if (!hasRole) {
        return '❌ Vous n\'avez pas le rôle requis pour utiliser cette commande.';
      }
    }

    if (cmd.requiredPermission && PERMISSION_MAP[cmd.requiredPermission]) {
      if (!member.permissions.has(PERMISSION_MAP[cmd.requiredPermission])) {
        return `❌ Permission requise : \`${cmd.requiredPermission}\``;
      }
    }

    return null;
  }

  private static checkCooldown(cmd: CustomCommand, userId: string): string | null {
    if (!cmd.cooldownSeconds) return null;

    const key = `${cmd.id}:${userId}`;
    const now = Date.now();
    const last = cooldownCache.get(key);

    if (last) {
      const remaining = cmd.cooldownSeconds * 1000 - (now - last);
      if (remaining > 0) {
        return `⏱️ Veuillez attendre encore **${Math.ceil(remaining / 1000)} seconde(s)** avant de réutiliser cette commande.`;
      }
    }

    cooldownCache.set(key, now);
    setTimeout(() => cooldownCache.delete(key), cmd.cooldownSeconds * 1000 + 1000).unref();
    return null;
  }
}
