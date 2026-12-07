import {
  ChatInputCommandInteraction,
  Client,
  EmbedBuilder,
  Guild,
  GuildMember,
  InteractionEditReplyOptions,
  InteractionReplyOptions,
  MessageFlags,
  MessagePayload,
  PermissionsBitField,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
  TextBasedChannel,
  User,
} from 'discord.js';
import { guildConfigService } from '../services/guildConfigService.js';
import { GuildConfig } from './guildConfig.js';
import { baseEmbed, BRAND_COLORS, EmbedTone } from '../utils/embeds.js';

export type UnifiedReplyOptions =
  | string
  | MessagePayload
  | (Omit<InteractionReplyOptions, 'flags'> &
      Omit<InteractionEditReplyOptions, 'flags'> & {
        ephemeral?: boolean;
        componentsV2?: boolean;
      });

function buildFlags(raw: any, isEphemeral: boolean): number {
  let flags = Number(raw.flags || 0);
  if (isEphemeral) flags |= MessageFlags.Ephemeral;
  if (raw.componentsV2) flags |= MessageFlags.IsComponentsV2;
  return flags;
}

export class CommandContext {
  public readonly client: Client;
  public readonly author: User;
  public readonly member: GuildMember | null;
  public readonly guild: Guild | null;
  public readonly channel: TextBasedChannel | null;
  public readonly guildConfig: GuildConfig;
  public readonly interaction: ChatInputCommandInteraction;

  constructor(options: { interaction: ChatInputCommandInteraction; guildConfig?: GuildConfig }) {
    const interaction = options.interaction;
    this.guildConfig = options.guildConfig ?? guildConfigService.getConfig(interaction.guildId);
    this.interaction = interaction;
    this.client = interaction.client;
    this.author = interaction.user;
    this.member = interaction.member as GuildMember | null;
    this.guild = interaction.guild;
    this.channel = interaction.channel;
  }

  public get user(): User {
    return this.author;
  }

  public get guildId(): string | null {
    return this.guild?.id ?? this.interaction.guildId ?? null;
  }

  public get channelId(): string | null {
    return this.channel?.id ?? this.interaction.channelId ?? null;
  }

  public get options() {
    return this.interaction.options;
  }

  public createEmbed(
    type: 'default' | 'secondary' | 'success' | 'error' | 'info' | 'warning' | 'neutral' = 'default'
  ): EmbedBuilder {
    let hexColor: string | number;
    let tone: EmbedTone;
    switch (type) {
      case 'secondary':
        hexColor = this.guildConfig.secondaryColor;
        tone = 'secondary';
        break;
      case 'success':
        hexColor = this.guildConfig.successColor;
        tone = 'success';
        break;
      case 'error':
        hexColor = this.guildConfig.errorColor;
        tone = 'error';
        break;
      case 'info':
        hexColor = this.guildConfig.infoColor;
        tone = 'info';
        break;
      case 'warning':
        hexColor = BRAND_COLORS.warning;
        tone = 'warning';
        break;
      case 'neutral':
        hexColor = BRAND_COLORS.neutral;
        tone = 'neutral';
        break;
      case 'default':
      default:
        hexColor = this.guildConfig.primaryColor;
        tone = 'primary';
        break;
    }

    return baseEmbed(tone, {
      color: hexColor,
      footerText: `${this.guildConfig.botName} • Demandé par ${this.author.username}`,
      footerIconURL: this.author.displayAvatarURL(),
    });
  }

  public async deferReply(options?: boolean | { ephemeral?: boolean }): Promise<void> {
    if (this.interaction.deferred || this.interaction.replied) return;
    const defaultEphemeral = this.guildConfig?.responseVisibility === 'EPHEMERAL';
    const isEphemeral = typeof options === 'boolean' ? options : (options?.ephemeral ?? defaultEphemeral);
    if (isEphemeral) await this.interaction.deferReply({ flags: MessageFlags.Ephemeral });
    else await this.interaction.deferReply();
  }

  private normalizePayload(content: Exclude<UnifiedReplyOptions, string | MessagePayload>, forEdit: boolean): any {
    const raw = { ...content } as any;
    const defaultEphemeral = this.guildConfig?.responseVisibility === 'EPHEMERAL';
    const isEphemeral = !forEdit && (raw.ephemeral !== undefined ? Boolean(raw.ephemeral) : defaultEphemeral);
    const flags = buildFlags(raw, isEphemeral);
    delete raw.ephemeral;
    delete raw.componentsV2;
    if (flags) raw.flags = flags;
    else delete raw.flags;
    return raw;
  }

  public async reply(content: UnifiedReplyOptions): Promise<void> {
    if (this.interaction.deferred || this.interaction.replied) {
      await this.editReply(content);
      return;
    }
    const defaultEphemeral = this.guildConfig?.responseVisibility === 'EPHEMERAL';
    let payload: any;
    if (typeof content === 'string') {
      payload = { content, ...(defaultEphemeral ? { flags: MessageFlags.Ephemeral } : {}) };
    } else if (content instanceof MessagePayload) {
      payload = content;
    } else {
      payload = this.normalizePayload(content, false);
    }
    await this.interaction.reply(payload as InteractionReplyOptions);
  }

  public async editReply(content: UnifiedReplyOptions): Promise<void> {
    const payload = typeof content === 'string' || content instanceof MessagePayload
      ? content
      : this.normalizePayload(content, true);
    await this.interaction.editReply(payload as string | MessagePayload | InteractionEditReplyOptions);
  }

  public getString(name: string): string | null {
    return this.interaction.options.getString(name);
  }

  public getRemainingString(name = 'text'): string | null {
    return this.interaction.options.getString(name) ?? null;
  }
}

export interface Command {
  name: string;
  description: string;
  category?: string;
  userPermissions?: bigint[];
  botPermissions?: bigint[];
  slashData:
    | SlashCommandBuilder
    | SlashCommandOptionsOnlyBuilder
    | SlashCommandSubcommandsOnlyBuilder
    | Omit<SlashCommandBuilder, 'addSubcommand' | 'addSubcommandGroup'>;
  execute: (ctx: CommandContext) => Promise<void>;
  autocomplete?: (interaction: import('discord.js').AutocompleteInteraction) => Promise<void>;
}
