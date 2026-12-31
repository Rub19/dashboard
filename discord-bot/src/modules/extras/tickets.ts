import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  LabelBuilder,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type Guild,
  type GuildMember,
  type ModalSubmitInteraction,
  type TextChannel,
} from 'discord.js';
import { buttonRow, footer, text } from '../../utils/components.js';
import { trg } from '../../utils/tr.js';
import { ticketRepository } from '../tickets/storage/ticketRepository.js';
import type { Ticket } from '../tickets/types/ticket.js';
import { note, panel } from './community.js';
import { isOpenAt } from './schedule.js';
import { on } from './server.js';
import { extrasStore } from './store.js';

const AMBER = 0xffc53d;
const plus = (guildId: string) => (on(guildId, 'ticketplus') ? extrasStore.values(guildId, 'ticketplus') : null);

export function ticketHours(guildId: string): { block: boolean; text: string } | null {
  const v = plus(guildId);
  if (!v || isOpenAt(Number(v.open), Number(v.close))) return null;
  return { block: v.closed === 'block', text: trg(guildId, String(v.closedText) || 'L’équipe est absente pour le moment.') };
}

export function ticketThreads(guild: Guild): TextChannel | null {
  const channel = guild.channels.cache.get(String(plus(guild.id)?.threads));
  return channel?.type === ChannelType.GuildText ? channel : null;
}

export const ticketRating = (guildId: string): boolean => plus(guildId)?.rating === true;

const button = (id: string, label: string, style = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);

export function ticketRow(guild: Guild, ticketId: string): Array<ActionRowBuilder<ButtonBuilder>> {
  if (!plus(guild.id)) return [];
  return [buttonRow(button(`ticket_askclose:${ticketId}`, trg(guild, 'Proposer de fermer')), button(`ticket_note:${ticketId}`, trg(guild, 'Note interne')))];
}

export function ratingView(ticket: Ticket) {
  const t = (s: string) => trg(ticket.guildId, s);
  return panel([text(`### ${t('Comment s’est passé cet échange ?')}`), text(`<@${ticket.userId}>`), buttonRow(...[1, 2, 3, 4, 5].map((n) => button(`ticket_rate:${ticket.id}:${n}`, `${n} ★`))), footer(t('Seul l’auteur du ticket peut noter.'))], AMBER);
}

export function isTicketStaff(member: GuildMember, ticket: Ticket): boolean {
  if (member.permissions.has(PermissionFlagsBits.ManageChannels)) return true;
  const { guild } = member;
  const category = ticketRepository.getCategories(guild.id).find((c) => c.id === ticket.categoryId);
  const team = ticketRepository.getTeams(guild.id).find((x) => x.id === ticket.assignedTeamId);
  return [...(category?.supportRoleIds ?? []), ...(team?.roleIds ?? [])].some((id) => member.roles.cache.has(id));
}

export async function handleTicketPlus(i: ButtonInteraction): Promise<boolean> {
  const [action, ticketId, extra] = i.customId.split(':');
  if (!['ticket_askclose', 'ticket_note', 'ticket_rate', 'ticket_keep', 'ticket_agree'].includes(action) || !i.inCachedGuild()) return false;
  const { guild } = i;
  const t = (s: string, v?: Record<string, unknown>) => trg(guild, s, v);
  const { ticketService } = await import('../tickets/services/ticketService.js');
  const ticket = ticketRepository.getTicketById(guild.id, ticketId);
  const refuse = async (message: string) => {
    await i.reply(note(t(message), AMBER));
    return true;
  };
  if (!ticket) return refuse('Ticket introuvable.');
  if (action === 'ticket_rate') {
    if (i.user.id !== ticket.userId) return refuse('Seul l’auteur du ticket peut noter.');
    ticketService.submitRating(guild.id, ticketId, Number(extra));
    await i.update(panel([text(t('Merci pour ta note : {n} sur 5.', { n: extra }))]));
    return true;
  }
  if (ticket.status === 'CLOSED') return refuse('Ce ticket est déjà fermé.');
  if (action === 'ticket_agree' || action === 'ticket_keep') {
    if (i.user.id !== ticket.userId) return refuse('Seul l’auteur du ticket peut répondre.');
    await i.update(panel([text(t(action === 'ticket_keep' ? 'Le ticket reste ouvert.' : 'Merci, le ticket se ferme.'))]));
    if (action === 'ticket_agree') await ticketService.closeTicket(guild, ticketId, { id: i.user.id, tag: i.user.tag }, t('Fermeture acceptée par le membre'));
    return true;
  }
  if (!isTicketStaff(i.member, ticket)) return refuse('Réservé à l’équipe.');
  if (action === 'ticket_askclose') {
    await i.reply({
      ...panel([text(`### ${t('Ta demande est-elle réglée ?')}`), text(t('{user}, l’équipe propose de fermer ce ticket.', { user: `<@${ticket.userId}>` })), buttonRow(button(`ticket_agree:${ticketId}`, t('Oui, fermer'), ButtonStyle.Success), button(`ticket_keep:${ticketId}`, t('Non, garder ouvert')))], AMBER),
      allowedMentions: { users: [ticket.userId] },
    });
    return true;
  }
  const seen = ticket.notes.slice(0, 3).map((n) => `**${n.authorTag}** · ${n.content}`).join('\n');
  const modal = new ModalBuilder().setCustomId(`modal_ticket_note:${ticketId}`).setTitle(t('Note interne'));
  if (seen) modal.addTextDisplayComponents(text(seen.slice(0, 1500)));
  await i.showModal(modal.addLabelComponents(new LabelBuilder().setLabel(t('Nouvelle note')).setDescription(t('Seule l’équipe peut la lire.')).setTextInputComponent(new TextInputBuilder().setCustomId('v').setStyle(TextInputStyle.Paragraph).setMaxLength(1000))));
  return true;
}

export async function handleTicketNote(i: ModalSubmitInteraction): Promise<boolean> {
  if (!i.customId.startsWith('modal_ticket_note:') || !i.inCachedGuild()) return false;
  const ticketId = i.customId.split(':')[1];
  const ticket = ticketRepository.getTicketById(i.guildId, ticketId);
  if (!ticket || !isTicketStaff(i.member, ticket)) {
    await i.reply(note(trg(i.guild, 'Réservé à l’équipe.'), AMBER));
    return true;
  }
  const { ticketService } = await import('../tickets/services/ticketService.js');
  await ticketService.addInternalNote(i.guildId, ticketId, i.fields.getTextInputValue('v'), { id: i.user.id, tag: i.user.tag, avatar: i.user.displayAvatarURL() });
  await i.reply(note(trg(i.guild, 'Note enregistrée.'), 0x4cc38a));
  return true;
}
