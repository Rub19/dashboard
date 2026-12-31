import {
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  StringSelectMenuBuilder,
  ActionRowBuilder,
  TextInputBuilder,
  TextInputStyle,
  ThreadAutoArchiveDuration,
  type AnySelectMenuInteraction,
  type ButtonInteraction,
  type Client,
  type Guild,
  type Message,
  type ModalSubmitInteraction,
  type SendableChannels,
  type TextChannel,
  type ThreadChannel,
} from 'discord.js';
import { buttonRow, container, footer, separator, text, V2_EPHEMERAL_FLAGS, V2_FLAGS, type ContainerPart } from '../../utils/components.js';
import { BRAND_ACCENT, icon } from '../../utils/v2.js';
import { logger } from '../../utils/logger.js';
import { trg } from '../../utils/tr.js';
import { statsQueries } from '../stats/services/statsQueries.js';
import { COLS, PREFERENCES, ROWS, duel, full, playFour, playMorpion, turnOf, wonFour, wonMorpion, type Hand } from './games.js';
import { automations } from './automation.js';
import { boardDue, periodDays } from './schedule.js';
import { isStaff, manageable, on } from './server.js';
import { extrasStore } from './store.js';

const AMBER = 0xffc53d;
const warn = (what: string) => (err: unknown) => {
  logger.warn(`[Extras] ${what} : ${err instanceof Error ? err.message : String(err)}`);
  return null;
};

export const panel = (parts: ContainerPart[], accent = BRAND_ACCENT, ephemeral = false) => ({
  components: [container(accent, parts)],
  flags: (ephemeral ? V2_EPHEMERAL_FLAGS : V2_FLAGS) as number,
  allowedMentions: { parse: [] as never[] },
});
export const note = (content: string, accent = BRAND_ACCENT) => panel([text(content)], accent, true);

const button = (id: string, label: string, style: ButtonStyle = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId(id).setLabel(label.slice(0, 80)).setStyle(style);

function sendable(guild: Guild, id: unknown): SendableChannels | null {
  const channel = guild.channels.cache.get(String(id)) ?? null;
  return channel?.isSendable() ? channel : null;
}

interface ConfessionState {
  next: number;
  pending: Record<string, { text: string; at: number }>;
}
const confessionState = (guildId: string): ConfessionState => extrasStore.state<ConfessionState>(guildId, 'confessions', { next: 1, pending: {} });
const lastConfession = new Map<string, number>();

export function confessionModal(guildId: string): ModalBuilder {
  const t = (s: string) => trg(guildId, s);
  const reveal = extrasStore.values(guildId, 'confessions').reveal === true;
  return new ModalBuilder()
    .setCustomId('x:confessions:send')
    .setTitle(t('Ta confession'))
    .addLabelComponents(
      new LabelBuilder()
        .setLabel(t('Ton message'))
        .setDescription(t(reveal ? 'Ton nom n’est pas publié, mais l’équipe du serveur le voit.' : 'Ton nom n’est ni publié, ni montré à l’équipe.').slice(0, 100))
        .setTextInputComponent(new TextInputBuilder().setCustomId('v').setStyle(TextInputStyle.Paragraph).setMinLength(3).setMaxLength(1500))
    );
}

async function publishConfession(guild: Guild, content: string): Promise<boolean> {
  const channel = sendable(guild, extrasStore.values(guild.id, 'confessions').channel);
  if (!channel) return false;
  const state = confessionState(guild.id);
  const n = state.next;
  const sent = await channel.send(panel([
    text(`### ${trg(guild, 'Confession n° {n}', { n })}`),
    text(content),
    buttonRow(button('x:confessions:open', trg(guild, 'Écrire une confession'))),
  ])).catch(warn('confession'));
  if (!sent) return false;
  state.next = n + 1;
  extrasStore.save();
  return true;
}

async function confession(i: ButtonInteraction | ModalSubmitInteraction, action: string, ref: string): Promise<void> {
  const guild = i.guild!;
  const t = (s: string, v?: Record<string, unknown>) => trg(guild, s, v);
  const v = extrasStore.values(guild.id, 'confessions');
  if (action === 'open' && i.isButton()) return i.showModal(confessionModal(guild.id));
  if (action === 'send' && i.isModalSubmit()) {
    const key = `${guild.id}:${i.user.id}`;
    const wait = (lastConfession.get(key) ?? 0) + Number(v.cooldown) * 60_000 - Date.now();
    if (wait > 0) return void (await i.reply(note(t('Tu pourras envoyer une autre confession <t:{at}:R>.', { at: Math.ceil((Date.now() + wait) / 1000) }), AMBER)));
    const content = i.fields.getTextInputValue('v').trim();
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    if (!v.review) {
      const ok = await publishConfession(guild, content);
      if (ok) lastConfession.set(key, Date.now());
      return void (await i.editReply(note(t(ok ? 'Ta confession est publiée.' : 'Etho ne peut pas écrire dans le salon des confessions.'), ok ? BRAND_ACCENT : AMBER)));
    }
    const review = sendable(guild, v.review);
    if (!review) return void (await i.editReply(note(t('Etho ne peut pas écrire dans le salon de validation.'), AMBER)));
    const id = i.id;
    const state = confessionState(guild.id);
    state.pending[id] = { text: content, at: Date.now() };
    const sent = await review.send(panel([
      text(`### ${t('Confession à valider')}`),
      text(content),
      v.reveal ? footer(t('Envoyée par {user}', { user: `<@${i.user.id}>` })) : null,
      buttonRow(button(`x:confessions:ok:${id}`, t('Publier'), ButtonStyle.Success), button(`x:confessions:no:${id}`, t('Refuser'), ButtonStyle.Danger)),
    ])).catch(warn('validation'));
    if (!sent) delete state.pending[id];
    else lastConfession.set(key, Date.now());
    extrasStore.save();
    return void (await i.editReply(note(t(sent ? 'Ta confession attend l’accord de l’équipe.' : 'Etho ne peut pas écrire dans le salon de validation.'))));
  }
  if ((action === 'ok' || action === 'no') && i.isButton()) {
    if (!isStaff(i.inCachedGuild() ? i.member : null)) return void (await i.reply(note(t('Réservé à l’équipe.'), AMBER)));
    const state = confessionState(guild.id);
    const waiting = state.pending[ref];
    if (!waiting) return void (await i.reply(note(t('Cette confession a déjà été traitée.'))));
    await i.deferUpdate();
    if (action === 'ok' && !(await publishConfession(guild, waiting.text))) return void (await i.followUp(note(t('Etho ne peut pas écrire dans le salon des confessions.'), AMBER)));
    delete state.pending[ref];
    extrasStore.save();
    await i.editReply(panel([text(waiting.text), footer(t(action === 'ok' ? 'Publiée par {user}' : 'Refusée par {user}', { user: `<@${i.user.id}>` }))]));
  }
}

interface ModmailState {
  threads: Record<string, string>;
  users: Record<string, string>;
}
const modmailState = (guildId: string): ModmailState => extrasStore.state<ModmailState>(guildId, 'modmail', { threads: {}, users: {} });
const drafts = new Map<string, { content: string; files: string[]; at: number }>();

const openMail = (client: Client, userId: string): Guild | undefined => client.guilds.cache.find((g) => on(g.id, 'modmail') && Boolean(modmailState(g.id).threads[userId]));

async function deliver(guild: Guild, user: { id: string; tag: string; displayAvatarURL(): string }, content: string, files: string[]): Promise<boolean> {
  const v = extrasStore.values(guild.id, 'modmail');
  const state = modmailState(guild.id);
  let thread = state.threads[user.id] ? ((await guild.channels.fetch(state.threads[user.id]).catch(() => null)) as ThreadChannel | null) : null;
  if (!thread) {
    const base = guild.channels.cache.get(String(v.channel)) as TextChannel | undefined;
    if (!base || base.type !== ChannelType.GuildText) return false;
    const head = await base.send({
      ...panel([
        text(`### ${trg(guild, 'Message de {user}', { user: user.tag })}`),
        text(`<@${user.id}>${v.ping ? ` · <@&${v.ping}>` : ''}`),
        footer(trg(guild, 'Réponds dans le fil. Un message qui commence par // reste entre vous.')),
        buttonRow(button(`x:modmail:close:${user.id}`, trg(guild, 'Fermer la conversation'), ButtonStyle.Danger)),
      ]),
      allowedMentions: { roles: v.ping ? [String(v.ping)] : [] },
    }).catch(warn('messages à l’équipe'));
    thread = (await head?.startThread({ name: user.tag.slice(0, 90), autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek }).catch(warn('fil de l’équipe'))) ?? null;
    if (!thread) return false;
    if (state.threads[user.id]) delete state.users[state.threads[user.id]];
    state.threads[user.id] = thread.id;
    state.users[thread.id] = user.id;
    extrasStore.save();
  }
  if (thread.archived) await thread.setArchived(false).catch(warn('fil de l’équipe'));
  return Boolean(await thread.send({ content: `**${user.tag}**\n${content}`.slice(0, 2000), files: files.slice(0, 10), allowedMentions: { parse: [] } }).catch(warn('fil de l’équipe')));
}

export async function onDirectMessage(message: Message): Promise<void> {
  const { client, author } = message;
  const files = [...message.attachments.values()].map((a) => a.url);
  if (author.bot || (!message.content && !files.length)) return;
  const open = openMail(client, author.id);
  if (open) {
    const ok = await deliver(open, author, message.content, files);
    await message.react(ok ? '✅' : '❌').catch(() => null);
    return;
  }
  const guilds: Guild[] = [];
  for (const g of client.guilds.cache.values()) {
    if (!on(g.id, 'modmail') || !extrasStore.values(g.id, 'modmail').channel) continue;
    if (g.members.cache.has(author.id) || (await g.members.fetch(author.id).catch(() => null))) guilds.push(g);
  }
  if (!guilds.length) return;
  const known = drafts.get(author.id);
  const fresh = known && Date.now() - known.at < 10 * 60_000;
  drafts.set(author.id, { content: fresh ? `${known.content}\n${message.content}` : message.content, files: fresh ? [...known.files, ...files] : files, at: Date.now() });
  if (fresh) return;
  if (drafts.size > 500) drafts.delete(drafts.keys().next().value!);
  const g = guilds[0];
  const select = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder().setCustomId('x:modmail:pick').setPlaceholder(trg(g, 'Choisis un serveur')).addOptions(guilds.slice(0, 25).map((s) => ({ label: s.name.slice(0, 100), value: s.id })))
  );
  await message.reply(panel([text(`### ${trg(g, 'À quelle équipe veux-tu écrire ?')}`), text(trg(g, 'Ton message part quand tu choisis un serveur. L’équipe verra ton nom.')), select])).catch(warn('message privé'));
}

export async function onThreadReply(message: Message<true>): Promise<void> {
  if (message.author.bot || !message.channel.isThread() || !on(message.guildId, 'modmail')) return;
  const userId = modmailState(message.guildId).users[message.channelId];
  if (!userId || message.content.startsWith('//')) return;
  const files = [...message.attachments.values()].map((a) => a.url);
  if (!message.content && !files.length) return;
  const user = await message.client.users.fetch(userId).catch(() => null);
  const sent = await user?.send({ content: `**${message.guild.name}**\n${message.content}`.slice(0, 2000), files: files.slice(0, 10), allowedMentions: { parse: [] } }).catch(() => null);
  await message.react(sent ? '✅' : '❌').catch(() => null);
}

async function modmail(i: ButtonInteraction | AnySelectMenuInteraction, action: string, ref: string): Promise<void> {
  if (action === 'pick' && i.isStringSelectMenu()) {
    const guild = i.client.guilds.cache.get(i.values[0]);
    const draft = drafts.get(i.user.id);
    if (!guild || !on(guild.id, 'modmail') || !(await guild.members.fetch(i.user.id).catch(() => null))) return void (await i.reply(note(trg(guild, 'Ce serveur ne reçoit pas de message.'), AMBER)));
    if (!draft) return void (await i.reply(note(trg(guild, 'Ce message a expiré. Écris-le à nouveau.'), AMBER)));
    await i.deferUpdate();
    const ok = await deliver(guild, i.user, draft.content, draft.files);
    if (ok) drafts.delete(i.user.id);
    await i.editReply(panel([text(ok ? `### ${guild.name}` : trg(guild, 'Etho ne peut pas joindre l’équipe pour le moment.')), ok && text(trg(guild, String(extrasStore.values(guild.id, 'modmail').greeting)) || '✅')], ok ? BRAND_ACCENT : AMBER));
    return;
  }
  if (action === 'close' && i.isButton() && i.inCachedGuild()) {
    if (!isStaff(i.member)) return void (await i.reply(note(trg(i.guild, 'Réservé à l’équipe.'), AMBER)));
    const state = modmailState(i.guildId);
    const threadId = state.threads[ref];
    if (!threadId) return void (await i.reply(note(trg(i.guild, 'Cette conversation est déjà fermée.'))));
    delete state.threads[ref];
    delete state.users[threadId];
    extrasStore.save();
    await i.reply(note(trg(i.guild, 'Conversation fermée. Le membre pourra en ouvrir une autre.')));
    const user = await i.client.users.fetch(ref).catch(() => null);
    await user?.send(panel([text(trg(i.guild, 'L’équipe de {server} a fermé la conversation.', { server: i.guild.name }))])).catch(() => null);
    const thread = i.guild.channels.cache.get(threadId);
    if (thread?.isThread()) await thread.setArchived(true).catch(warn('fil fermé'));
  }
}

const DISBOARD = '302050872383242240';
const BUMP_WAIT = 2 * 3_600_000;
interface BumpState {
  due?: number;
  channel?: string;
}
const bumpState = (guildId: string): BumpState => extrasStore.state<BumpState>(guildId, 'bump', {});

export function onBump(message: Message<true>): void {
  if (message.author.id !== DISBOARD || !on(message.guildId, 'bump')) return;
  const command = (message.interactionMetadata as { name?: string } | null)?.name ?? (message as { interaction?: { commandName?: string } | null }).interaction?.commandName;
  if ((command && command !== 'bump') || !message.embeds[0]?.image) return;
  Object.assign(bumpState(message.guildId), { due: message.createdTimestamp + BUMP_WAIT, channel: message.channelId });
  extrasStore.save();
}

async function bumpReminder(guild: Guild): Promise<void> {
  const state = bumpState(guild.id);
  if (!state.due || state.due > Date.now()) return;
  const v = extrasStore.values(guild.id, 'bump');
  const channel = sendable(guild, v.channel ?? state.channel);
  const late = Date.now() - state.due > 6 * 3_600_000;
  delete state.due;
  extrasStore.save();
  if (!channel || late) return;
  await channel.send({
    ...panel([text(`### ${trg(guild, 'C’est l’heure du bump')}`), text(`${v.ping ? `<@&${v.ping}> ` : ''}${trg(guild, String(v.message))}`), footer(trg(guild, 'Utilise la commande /bump de Disboard.'))]),
    allowedMentions: { roles: v.ping ? [String(v.ping)] : [] },
  }).catch(warn('rappel de bump'));
}

const boardState = (guildId: string): { last?: string; winner?: string } => extrasStore.state(guildId, 'autoboards', {} as { last?: string; winner?: string });

async function leaderboard(guild: Guild): Promise<void> {
  const v = extrasStore.values(guild.id, 'autoboards');
  const state = boardState(guild.id);
  const day = boardDue(String(v.period), Number(v.hour), state.last);
  const channel = sendable(guild, v.channel);
  if (!day || !channel || !on(guild.id, 'stats')) return;
  state.last = day;
  extrasStore.save();
  const voice = v.kind === 'voice';
  const rows = statsQueries
    .leaderboard(guild.id, periodDays(String(v.period)), voice ? 'voice' : 'messages', new Date(Date.now() - 86_400_000))
    .rows.filter((r) => (voice ? r.voiceHours : r.messages) > 0 && guild.members.cache.has(r.id) && !guild.members.cache.get(r.id)!.user.bot)
    .slice(0, Number(v.size));
  if (!rows.length) return;
  const title = { day: 'Les plus actifs hier', week: 'Les plus actifs de la semaine', month: 'Les plus actifs du mois' }[String(v.period)]!;
  await channel.send(panel([
    text(`## ${trg(guild, title)}`),
    separator(),
    text(rows.map((r, n) => `**${n + 1}.** <@${r.id}> · ${voice ? trg(guild, '{n} h en vocal', { n: r.voiceHours }) : trg(guild, '{n} messages', { n: r.messages })}`).join('\n')),
  ])).catch(warn('classement'));
  const role = guild.roles.cache.get(String(v.winner));
  if (!manageable(role)) return;
  if (state.winner && state.winner !== rows[0].id) await guild.members.cache.get(state.winner)?.roles.remove(role, 'Nouveau classement').catch(warn('rôle du premier'));
  await guild.members.cache.get(rows[0].id)?.roles.add(role, 'Premier du classement').catch(warn('rôle du premier'));
  state.winner = rows[0].id;
  extrasStore.save();
}

export async function everyMinute(client: Client): Promise<void> {
  await automations(client);
  for (const guild of client.guilds.cache.values()) {
    if (on(guild.id, 'bump')) await bumpReminder(guild);
    if (on(guild.id, 'autoboards')) await leaderboard(guild);
  }
}

const pack = (id: string): string => BigInt(id).toString(36);
const unpack = (s: string): string => [...s].reduce((n, c) => n * 36n + BigInt(parseInt(c, 36)), 0n).toString();
const MARK = { '0': '⬛', '1': '🟡', '2': '⚪' } as const;

function gameTitle(guildId: string, a: string, b: string, board: string, won: boolean): string {
  const turn = turnOf(board);
  const last = turn === '1' ? b : a;
  if (won) return trg(guildId, '{user} gagne la partie.', { user: `<@${last}>` });
  if (full(board)) return trg(guildId, 'Égalité, personne ne gagne.');
  return trg(guildId, 'À {user} de jouer.', { user: `<@${turn === '1' ? a : b}>` });
}

export function morpionView(guildId: string, a: string, b: string, board = '000000000') {
  const won = wonMorpion(board);
  const over = won || full(board);
  const rows = [0, 3, 6].map((r) => buttonRow(...[0, 1, 2].map((c) => {
    const v = board[r + c] as '0' | '1' | '2';
    const made = button(`x:partygames:3:${pack(a)}:${pack(b)}:${board}:${r + c}`, v === '0' ? '\u200b' : v === '1' ? '✕' : '◯', v === '1' ? ButtonStyle.Primary : v === '2' ? ButtonStyle.Success : ButtonStyle.Secondary);
    return made.setDisabled(over || v !== '0');
  })));
  return panel([text(`### ${trg(guildId, 'Morpion')}`), text(gameTitle(guildId, a, b, board, won)), ...rows, footer(`✕ <@${a}> · ◯ <@${b}>`)]);
}

export function fourView(guildId: string, a: string, b: string, board = '0'.repeat(COLS * ROWS)) {
  const won = wonFour(board);
  const over = won || full(board);
  const grid = Array.from({ length: ROWS }, (_, r) => [...board.slice(r * COLS, r * COLS + COLS)].map((c) => MARK[c as '0']).join('')).join('\n');
  const cols = Array.from({ length: COLS }, (_, c) => button(`x:partygames:4:${pack(a)}:${pack(b)}:${board}:${c}`, String(c + 1)).setDisabled(over || board[c] !== '0'));
  return panel([
    text(`### ${trg(guildId, 'Puissance 4')}`),
    text(gameTitle(guildId, a, b, board, won)),
    text(grid),
    ...(over ? [] : [buttonRow(...cols.slice(0, 4)), buttonRow(...cols.slice(4))]),
    footer(`🟡 <@${a}> · ⚪ <@${b}>`),
  ]);
}

const rounds = new Map<string, { a: string; b: string; hands: Record<string, Hand> }>();
const votes = new Map<string, Map<string, 0 | 1>>();
const HANDS: Array<[Hand, string, string]> = [['pierre', 'Pierre', '🪨'], ['feuille', 'Feuille', '📄'], ['ciseaux', 'Ciseaux', '✂️']];
const remember = <T>(map: Map<string, T>, key: string, value: T): void => {
  if (map.size > 300) map.delete(map.keys().next().value!);
  map.set(key, value);
};

export function handsView(guildId: string, a: string, b: string, key: string) {
  remember(rounds, key, { a, b, hands: {} });
  return panel([
    text(`### ${trg(guildId, 'Pierre, feuille, ciseaux')}`),
    text(trg(guildId, '{a} contre {b}. Choisis en même temps, rien ne se voit avant la fin.', { a: `<@${a}>`, b: `<@${b}>` })),
    buttonRow(...HANDS.map(([id, label, emoji]) => button(`x:partygames:h:${key}:${id}`, trg(guildId, label)).setEmoji(emoji))),
  ]);
}

export function preferView(guildId: string, index: number, key: string) {
  const given = votes.get(key) ?? new Map<string, 0 | 1>();
  if (!votes.has(key)) remember(votes, key, given);
  const count = [0, 1].map((x) => [...given.values()].filter((v) => v === x).length);
  const total = count[0] + count[1];
  return panel([
    text(`### ${trg(guildId, 'Tu préfères…')}`),
    ...PREFERENCES[index].map((p, n) => text(`**${trg(guildId, p)}**${total ? `\n-# ${Math.round((count[n] / total) * 100)} % · ${count[n]}` : ''}`)),
    buttonRow(...PREFERENCES[index].map((p, n) => button(`x:partygames:p:${key}:${index}:${n}`, trg(guildId, p)))),
  ]);
}

async function party(i: ButtonInteraction, kind: string, args: string[]): Promise<void> {
  const guildId = i.guildId!;
  const t = (s: string, v?: Record<string, unknown>) => trg(guildId, s, v);
  if (kind === '3' || kind === '4') {
    const [a, b, board, cell] = [unpack(args[0]), unpack(args[1]), args[2], Number(args[3])];
    if (i.user.id !== a && i.user.id !== b) return void (await i.reply(note(t('Tu ne joues pas dans cette partie.'))));
    if (i.user.id !== (turnOf(board) === '1' ? a : b)) return void (await i.reply(note(t('Ce n’est pas ton tour.'))));
    const next = kind === '3' ? playMorpion(board, cell) : playFour(board, cell);
    if (!next) return void (await i.deferUpdate());
    return void (await i.update((kind === '3' ? morpionView : fourView)(guildId, a, b, next)));
  }
  if (kind === 'h') {
    const [key, hand] = args as [string, Hand];
    const round = rounds.get(key);
    if (!round) return void (await i.reply(note(t('Cette partie est terminée.'))));
    if (i.user.id !== round.a && i.user.id !== round.b) return void (await i.reply(note(t('Tu ne joues pas dans cette partie.'))));
    if (round.hands[i.user.id]) return void (await i.reply(note(t('Tu as déjà choisi.'))));
    round.hands[i.user.id] = hand;
    const [x, y] = [round.hands[round.a], round.hands[round.b]];
    if (!x || !y) return void (await i.reply(note(t('Choix enregistré. On attend l’autre joueur.'))));
    rounds.delete(key);
    const result = duel(x, y);
    const show = (h: Hand) => HANDS.find(([id]) => id === h)![2];
    return void (await i.update(panel([
      text(`### ${t('Pierre, feuille, ciseaux')}`),
      text(`<@${round.a}> ${show(x)}  ${show(y)} <@${round.b}>`),
      text(result ? t('{user} gagne la partie.', { user: `<@${result === 1 ? round.a : round.b}>` }) : t('Égalité, personne ne gagne.')),
    ])));
  }
  if (kind === 'p') {
    const [key, index, choice] = [args[0], Number(args[1]), Number(args[2]) as 0 | 1];
    if (!PREFERENCES[index]) return;
    const given = votes.get(key);
    if (!given) return void (await i.reply(note(t('Ce vote est terminé.'))));
    given.set(i.user.id, choice);
    await i.update(preferView(guildId, index, key));
  }
}

export interface Task {
  text: string;
  done: boolean;
}
export const tasksOf = (guildId: string, userId: string): Task[] => (extrasStore.state<Record<string, Task[]>>(guildId, 'todo', {})[userId] ??= []);

export function todoView(guildId: string, userId: string) {
  const list = tasksOf(guildId, userId);
  const t = (s: string, v?: Record<string, unknown>) => trg(guildId, s, v);
  if (!list.length) return panel([text(`### ${t('Tes tâches')}`), text(t('Ta liste est vide. Ajoute une tâche avec `/todo ajouter`.'))], BRAND_ACCENT, true);
  return panel([
    text(`### ${t('Tes tâches')}`),
    text(list.map((x) => (x.done ? `${icon('p_check', '✅')} ~~${x.text}~~` : `▫️ ${x.text}`)).join('\n').slice(0, 3500)),
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('x:todo:done')
        .setPlaceholder(t('Cocher ou décocher'))
        .setMinValues(0)
        .setMaxValues(list.length)
        .addOptions(list.map((x, n) => ({ label: x.text.slice(0, 100), value: String(n), default: x.done })))
    ),
    buttonRow(button('x:todo:clear', t('Retirer les tâches cochées')).setDisabled(!list.some((x) => x.done))),
  ], BRAND_ACCENT, true);
}

async function todo(i: ButtonInteraction | AnySelectMenuInteraction, action: string): Promise<void> {
  const list = tasksOf(i.guildId!, i.user.id);
  if (action === 'done' && i.isStringSelectMenu()) list.forEach((x, n) => (x.done = i.values.includes(String(n))));
  if (action === 'clear') list.splice(0, list.length, ...list.filter((x) => !x.done));
  extrasStore.save();
  await i.update(todoView(i.guildId!, i.user.id) as never);
}

export async function handleCommunity(i: ButtonInteraction | AnySelectMenuInteraction | ModalSubmitInteraction): Promise<boolean> {
  const [, module, action, ...rest] = i.customId.split(':');
  if (module === 'modmail' && !i.isModalSubmit()) await modmail(i, action, rest[0]);
  else if (!i.guildId) return false;
  else if (module === 'confessions' && !i.isAnySelectMenu()) await confession(i, action, rest[0]);
  else if (module === 'partygames' && i.isButton()) await party(i, action, rest);
  else if (module === 'todo' && !i.isModalSubmit()) await todo(i, action);
  else return false;
  return true;
}

export async function publishPanel(guild: Guild, id: string): Promise<string | null> {
  const t = (s: string) => trg(guild, s);
  const channel = sendable(guild, extrasStore.values(guild.id, id).channel);
  if (!channel) return t('Choisis d’abord un salon où Etho peut écrire.');
  const body = id === 'honeypot'
    ? panel([text(`## ${t('N’écris pas ici')}`), text(t('Ce salon sert à repérer les comptes robots. Tout message y est supprimé et son auteur est sanctionné automatiquement.'))], AMBER)
    : panel([text(`## ${t('Confessions')}`), text(t('Écris un message, il est publié ici sans ton nom.')), buttonRow(button('x:confessions:open', t('Écrire une confession'), ButtonStyle.Primary))]);
  return (await channel.send(body).then(() => null).catch(() => t('Etho n’a pas pu écrire dans ce salon.')));
}
