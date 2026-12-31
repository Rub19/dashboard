import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ButtonInteraction,
  ModalSubmitInteraction,
  Client,
  ChatInputCommandInteraction,
  MessageFlags,
  type APIModalInteractionResponseCallbackData,
} from 'discord.js';
import { DiscordForm, FormAnswer } from '../types/index.js';
import { isModalField, modalField, readModalField } from './formModalFields.js';
import { formRepository } from '../storage/formRepository.js';
import { formService } from '../services/formService.js';
import { logger } from '../../../utils/logger.js';
import { baseEmbed } from '../../../utils/embeds.js';
import { guildConfigService } from '../../../services/guildConfigService.js';
import { formatString, getTranslation } from '../../../utils/i18n.js';

export class DiscordFormPanel {
  private client: Client | null = null;

  public initialize(client: Client): void {
    this.client = client;
  }

  /**
   * Build the Discord Embed for a Form Panel.
   */
  public buildPanelEmbed(form: DiscordForm): EmbedBuilder {
    const t = getTranslation(guildConfigService.getConfig(form.guildId).language);
    const config = form.panelConfig;
    const embed = new EmbedBuilder()
      .setTitle(config.embedTitle || form.title)
      .setDescription(
        config.embedDescription ||
          (form.description ? `${form.description}\n\n` : '') +
            formatString(t.form_panel_default_desc, { category: form.category })
      )
      .setColor((config.embedColor as any) || '#F4F4F6')
      .setFooter({
        text: config.footerText || 'ETHONE Application Center',
        iconURL: 'https://ethone.dev/icons/ethone-icon-512.png?v=r2',
      })
      .setTimestamp();

    if (config.thumbnailUrl) {
      embed.setThumbnail(config.thumbnailUrl);
    }
    if (config.imageUrl) {
      embed.setImage(config.imageUrl);
    }

    return embed;
  }

  /**
   * Build Action Row button for the panel.
   */
  public buildPanelActionRow(form: DiscordForm): ActionRowBuilder<ButtonBuilder> {
    const t = getTranslation(guildConfigService.getConfig(form.guildId).language);
    const config = form.panelConfig;
    let style = ButtonStyle.Primary;
    if (config.buttonStyle === 'SECONDARY') style = ButtonStyle.Secondary;
    if (config.buttonStyle === 'SUCCESS') style = ButtonStyle.Success;
    if (config.buttonStyle === 'DANGER') style = ButtonStyle.Danger;

    const button = new ButtonBuilder()
      .setCustomId(`form_open:${form.id}`)
      .setLabel(config.buttonText || t.form_btn_apply_now)
      .setStyle(style);

    if (config.buttonEmoji) {
      button.setEmoji(config.buttonEmoji);
    }

    return new ActionRowBuilder<ButtonBuilder>().addComponents(button);
  }

  public canUseDiscordModal(form: DiscordForm): boolean {
    return form.fields.length <= 5 && form.fields.every((f) => isModalField(f));
  }

  public buildDiscordModal(form: DiscordForm): APIModalInteractionResponseCallbackData {
    return {
      custom_id: `form_modal_submit:${form.id}`,
      title: form.title.substring(0, 45),
      components: form.fields.slice(0, 5).map((f) => modalField(form.guildId, f)),
    };
  }

  /**
   * Handle Button interaction (when user clicks form button).
   */
  public async handleButton(interaction: ButtonInteraction): Promise<void> {
    const [action, formId] = interaction.customId.split(':');
    if (action !== 'form_open' || !formId || !interaction.guildId) return;

    const t = getTranslation(guildConfigService.getConfig(interaction.guildId).language);

    const form = formRepository.getFormById(interaction.guildId, formId);
    if (!form) {
      await interaction.reply({
        embeds: [baseEmbed('error').setDescription(t.form_deleted)],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (form.status !== 'PUBLISHED') {
      await interaction.reply({
        embeds: [baseEmbed('warning').setDescription(t.form_closed)],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const mode = form.panelConfig.submissionMode || 'HYBRID';

    if (mode !== 'WEB' && this.canUseDiscordModal(form)) {
      const modal = this.buildDiscordModal(form);
      await interaction.showModal(modal);
      return;
    }

    // Pas de lien vers le dashboard : il est réservé au staff, un membre ne pourrait pas y répondre.
    await interaction.reply({
      embeds: [baseEmbed('warning').setTitle(`📝 ${form.title}`).setDescription(t.form_web_required_desc)],
      flags: MessageFlags.Ephemeral,
    });
  }

  /**
   * Handle Modal submit interaction.
   */
  public async handleModalSubmit(interaction: ModalSubmitInteraction): Promise<void> {
    const [action, formId] = interaction.customId.split(':');
    if (action !== 'form_modal_submit' || !formId || !interaction.guildId) return;

    const t = getTranslation(guildConfigService.getConfig(interaction.guildId).language);

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const form = formRepository.getFormById(interaction.guildId, formId);
    if (!form) {
      await interaction.editReply({ embeds: [baseEmbed('error').setDescription(t.form_generic_not_found)] });
      return;
    }

    const answers: FormAnswer[] = [];
    for (const field of form.fields.slice(0, 5)) {
      const val = readModalField(interaction, field);
      answers.push({
        fieldId: field.id,
        fieldLabel: field.label,
        fieldType: field.type,
        value: val,
      });
    }

    const member = interaction.member;
    const roles = !member ? [] : Array.isArray(member.roles) ? member.roles : [...member.roles.cache.keys()];

    const result = await formService.submitResponse({
      guildId: form.guildId,
      formId: form.id,
      userId: interaction.user.id,
      userTag: interaction.user.tag,
      userAvatar: interaction.user.displayAvatarURL(),
      answers,
      metadata: {
        accountAgeDays: Math.floor((Date.now() - interaction.user.createdTimestamp) / 86400000),
        guildMemberDays: interaction.member && 'joinedTimestamp' in interaction.member && interaction.member.joinedTimestamp
          ? Math.floor((Date.now() - Number(interaction.member.joinedTimestamp)) / 86400000)
          : 0,
        userRoleIds: roles,
      },
    });

    if (!result.success) {
      await interaction.editReply({ embeds: [baseEmbed('error').setDescription(formatString(t.form_submit_error, { error: result.error || '' }))] });
      return;
    }

    const embed = baseEmbed('success', { footerText: 'ETHONE Formulaires' })
      .setTitle(t.form_submitted_title)
      .setDescription(
        formatString(t.form_submitted_desc, { title: form.title, id: result.response?.id || '' })
      );

    await interaction.editReply({ embeds: [embed] });
  }
}

export const discordFormPanel = new DiscordFormPanel();
