import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  LabelBuilder,
  ModalBuilder,
  PermissionFlagsBits,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  type AnySelectMenuInteraction,
  type ButtonInteraction,
  type Guild,
  type ModalSubmitInteraction,
} from 'discord.js';
import { getModule, isModuleEnabled, setModuleEnabled } from '../../services/moduleRegistry.js';
import { emitConfigUpdated } from '../../services/syncConfigEmitter.js';
import { buttonRow, footer, separator, text } from '../../utils/components.js';
import { BRAND_ACCENT } from '../../utils/v2.js';
import { trg } from '../../utils/tr.js';
import { EXTRA_BY_ID } from './catalog.js';
import { note, panel, publishPanel } from './community.js';
import { empty, missingFields, patchSchema, type AutoReply, type EventRule, type ExtraDef, type Field, type FieldValue, type Item, type RolePair, type Values } from './fields.js';
import { placeReactions } from './automation.js';
import { hideChannels } from './server.js';
import { extrasStore } from './store.js';

const AMBER = 0xffc53d;
const EVENT_LABEL: Record<EventRule['on'], string> = { join: 'Un membre arrive', leave: 'Un membre part', boost: 'Un membre booste', level: 'Un membre monte de niveau', voice: 'Un membre rejoint un vocal', reaction: 'Une réaction est ajoutée', unreaction: 'Une réaction est retirée' };
const DESTINATIONS = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

const ruleName = (t: (s: string) => string, r: EventRule): string => `${t(EVENT_LABEL[r.on])}${r.match ? ` (${r.match})` : ''}`;

function show(guild: Guild, f: Field, value: FieldValue): string {
  const t = (s: string) => trg(guild, s);
  if (value === null || value === '' || (Array.isArray(value) && !value.length)) return `*${t(f.required ? 'À choisir' : 'Aucun')}*`;
  if (f.type === 'channel') return `<#${value}>`;
  if (f.type === 'role') return `<@&${value}>`;
  if (f.type === 'channels') return (value as string[]).map((x) => `<#${x}>`).join(' ');
  if (f.type === 'roles') return (value as string[]).map((x) => `<@&${x}>`).join(' ');
  if (f.type === 'switch') return t(value ? 'Oui' : 'Non');
  if (f.type === 'choice') return t(f.options!.find(([v]) => v === value)?.[1] ?? String(value));
  if (f.type === 'pairs') return (value as RolePair[]).map((p) => `<@&${p.when}> → ${t(p.mode === 'add' ? 'donne' : 'retire')} <@&${p.then}>`).join('\n');
  if (f.type === 'replies') return (value as AutoReply[]).map((r) => `\`${r.word.replaceAll('`', '')}\``).join(' ');
  if (f.type === 'items') return `\n${(value as Item[]).map((row) => `> ${f.item!.map((sub) => show(guild, sub, row[sub.key] ?? null).slice(0, 80)).join(' · ')}`).join('\n')}`.slice(0, 2500);
  if (f.type === 'rules') return (value as EventRule[]).map((r) => `${ruleName(t, r)} → ${r.do === 'message' ? `<#${r.channel}>` : `${t(r.do === 'add' ? 'donne' : 'retire')} <@&${r.role}>`}`).join('\n').slice(0, 2500);
  return f.unit ? `${value} ${t(f.unit)}` : String(value).slice(0, 150);
}

type SettingsDef = Pick<ExtraDef, 'id' | 'label' | 'emoji' | 'description' | 'commands' | 'fields' | 'actions'>;

export function settingsDef(id: string): SettingsDef | undefined {
  const core = getModule(id);
  return EXTRA_BY_ID.get(id) ?? (core && { ...core, fields: [] });
}

export function settingsView(guild: Guild, def: SettingsDef) {
  const t = (s: string, v?: Record<string, unknown>) => trg(guild, s, v);
  const enabled = isModuleEnabled(guild.id, def.id);
  const values = extrasStore.values(guild.id, def.id);
  const missing = missingFields(def as ExtraDef, values);
  const buttons = [
    new ButtonBuilder().setCustomId(`xs:toggle:${def.id}`).setLabel(t(enabled ? 'Éteindre' : 'Allumer')).setStyle(enabled ? ButtonStyle.Secondary : ButtonStyle.Success),
    ...(def.actions ?? []).map((a) => new ButtonBuilder().setCustomId(`xs:act:${def.id}:${a.id}`).setLabel(t(a.label)).setStyle(ButtonStyle.Secondary).setDisabled(!enabled || missing.length > 0)),
  ];
  return panel(
    [
      text(`## ${def.emoji} ${t(def.label)}`),
      text(t(def.description)),
      !EXTRA_BY_ID.has(def.id) && text(t('Les réglages de ce module sont dans la console.')),
      enabled && missing.length > 0 && text(`⚠️ ${t('À régler pour que ce module fonctionne : {fields}', { fields: missing.map((f) => t(f.label)).join(', ') })}`),
      def.fields.length > 0 && separator(),
      def.fields.length > 0 && text(def.fields.map((f) => `**${t(f.label)}** · ${show(guild, f, values[f.key])}`).join('\n').slice(0, 3000)),
      def.fields.length > 0 &&
        new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(`xs:field:${def.id}`)
            .setPlaceholder(t('Modifier un réglage'))
            .addOptions(def.fields.map((f) => ({ label: t(f.label).slice(0, 100), value: f.key, ...(f.hint ? { description: t(f.hint).slice(0, 100) } : {}) })))
        ),
      buttonRow(...buttons),
      def.commands.length > 0 && footer(def.commands.map((c) => `/${c}`).join('  ·  ')),
    ],
    enabled ? (missing.length ? AMBER : 0x4cc38a) : BRAND_ACCENT,
    true
  );
}

export function fieldModal(guild: Guild, def: ExtraDef, f: Field): ModalBuilder {
  const t = (s: string) => trg(guild, s);
  const value = extrasStore.values(guild.id, def.id)[f.key];
  const modal = new ModalBuilder().setCustomId(`xs:save:${def.id}:${f.key}`).setTitle(t(def.label).slice(0, 45));
  const label = (name = f.label, hint = f.hint) => {
    const l = new LabelBuilder().setLabel(t(name).slice(0, 45));
    return hint ? l.setDescription(t(hint).slice(0, 100)) : l;
  };
  const known = (ids: string[], where: { has(id: string): boolean }) => ids.filter((x) => where.has(x)).slice(0, 25);
  const many = f.type === 'channels' || f.type === 'roles';
  const ids = value === null ? [] : Array.isArray(value) ? (value as string[]) : [String(value)];
  if (f.type === 'channel' || f.type === 'channels') {
    const menu = new ChannelSelectMenuBuilder().setCustomId('v').setChannelTypes(...DESTINATIONS).setMinValues(0).setMaxValues(many ? 25 : 1).setRequired(false);
    const set = known(ids, guild.channels.cache);
    if (set.length) menu.setDefaultChannels(...set);
    return modal.addLabelComponents(label().setChannelSelectMenuComponent(menu));
  }
  if (f.type === 'role' || f.type === 'roles') {
    const menu = new RoleSelectMenuBuilder().setCustomId('v').setMinValues(0).setMaxValues(many ? 25 : 1).setRequired(false);
    const set = known(ids, guild.roles.cache);
    if (set.length) menu.setDefaultRoles(...set);
    return modal.addLabelComponents(label().setRoleSelectMenuComponent(menu));
  }
  if (f.type === 'choice' || f.type === 'switch') {
    const options = f.type === 'switch' ? [['1', 'Oui'], ['0', 'Non']] : f.options!;
    const current = f.type === 'switch' ? (value ? '1' : '0') : value;
    return modal.addLabelComponents(label().setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId('v').addOptions(options.map(([v, l]) => ({ value: v, label: t(l).slice(0, 100), default: v === current })))));
  }
  if (f.type === 'pairs') {
    const links = value as RolePair[];
    const name = (x: string) => guild.roles.cache.get(x)?.name ?? '?';
    modal.addLabelComponents(
      label('Quand un membre reçoit', '').setRoleSelectMenuComponent(new RoleSelectMenuBuilder().setCustomId('when').setMinValues(0).setMaxValues(1).setRequired(false)),
      label('Alors', '').setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId('mode').addOptions({ value: 'add', label: t('Donner ce rôle'), default: true }, { value: 'remove', label: t('Retirer ce rôle') })),
      label('Rôle concerné', '').setRoleSelectMenuComponent(new RoleSelectMenuBuilder().setCustomId('then').setMinValues(0).setMaxValues(1).setRequired(false))
    );
    if (links.length) {
      modal.addLabelComponents(
        label('Liaisons à supprimer', '').setStringSelectMenuComponent(
          new StringSelectMenuBuilder().setCustomId('drop').setMinValues(0).setMaxValues(links.length).setRequired(false).addOptions(links.map((p, n) => ({ value: String(n), label: `${name(p.when)} → ${t(p.mode === 'add' ? 'donne' : 'retire')} ${name(p.then)}`.slice(0, 100) })))
        )
      );
    }
    return modal;
  }
  if (f.type === 'replies') {
    const list = value as AutoReply[];
    const input = (key: string, max: number, style: TextInputStyle) => new TextInputBuilder().setCustomId(key).setRequired(false).setMaxLength(max).setStyle(style);
    modal.addLabelComponents(
      label('Mot qui déclenche', '').setTextInputComponent(input('word', 80, TextInputStyle.Short)),
      label('Réponse d’Etho', '{membre} est remplacé par le pseudo du membre.').setTextInputComponent(input('text', 1500, TextInputStyle.Paragraph))
    );
    if (list.length) {
      modal.addLabelComponents(
        label('Réponses à supprimer', '').setStringSelectMenuComponent(
          new StringSelectMenuBuilder().setCustomId('drop').setMinValues(0).setMaxValues(list.length).setRequired(false).addOptions(list.map((r, n) => ({ value: String(n), label: r.word.slice(0, 100), description: r.text.slice(0, 100) })))
        )
      );
    }
    return modal;
  }
  if (f.type === 'items') {
    const list = value as Item[];
    for (const sub of f.item!) {
      const l = label(sub.label, sub.hint ?? '');
      if (sub.type === 'channel') l.setChannelSelectMenuComponent(new ChannelSelectMenuBuilder().setCustomId(sub.key).setChannelTypes(...DESTINATIONS).setMinValues(0).setMaxValues(1).setRequired(false));
      else if (sub.type === 'role') l.setRoleSelectMenuComponent(new RoleSelectMenuBuilder().setCustomId(sub.key).setMinValues(0).setMaxValues(1).setRequired(false));
      else if (sub.type === 'choice') l.setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId(sub.key).addOptions(sub.options!.map(([v, name], n) => ({ value: v, label: t(name).slice(0, 100), default: n === 0 }))));
      else l.setTextInputComponent(new TextInputBuilder().setCustomId(sub.key).setRequired(false).setMaxLength(sub.type === 'number' ? 6 : sub.max ?? 1000).setStyle((sub.max ?? 0) > 200 && sub.type === 'text' ? TextInputStyle.Paragraph : TextInputStyle.Short).setValue(String(sub.fallback ?? '')));
      modal.addLabelComponents(l);
    }
    if (list.length) {
      modal.addLabelComponents(
        label('À supprimer', '').setStringSelectMenuComponent(
          new StringSelectMenuBuilder().setCustomId('drop').setMinValues(0).setMaxValues(list.length).setRequired(false).addOptions(list.map((row, n) => ({ value: String(n), label: `${n + 1}. ${f.item!.filter((sub) => ['text', 'choice'].includes(sub.type)).map((sub) => show(guild, sub, row[sub.key])).join(' · ')}`.replace(/\s+/g, ' ').slice(0, 100) })))
        )
      );
    }
    return modal;
  }
  if (f.type === 'rules') {
    const list = value as EventRule[];
    modal.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('Les actions s’ajoutent depuis la console : https://discord.ethone.dev/bot/connexion')));
    if (list.length) {
      modal.addLabelComponents(
        label('Actions à supprimer', '').setStringSelectMenuComponent(
          new StringSelectMenuBuilder().setCustomId('drop').setMinValues(0).setMaxValues(list.length).setRequired(false).addOptions(list.map((r, n) => ({ value: String(n), label: ruleName(t, r).slice(0, 100), ...(r.text ? { description: r.text.slice(0, 100) } : {}) })))
        )
      );
    }
    return modal;
  }
  const input = new TextInputBuilder().setCustomId('v').setRequired(f.type === 'number').setMaxLength(f.type === 'number' ? 6 : f.max ?? 1000).setStyle((f.max ?? 0) > 200 && f.type === 'text' ? TextInputStyle.Paragraph : TextInputStyle.Short);
  if (value !== '' && value !== null) input.setValue(String(value));
  const range = f.type === 'number' ? `${f.min} – ${f.max}${f.unit ? ` ${t(f.unit)}` : ''}` : '';
  return modal.addLabelComponents(new LabelBuilder().setLabel(t(f.label).slice(0, 45)).setDescription([range, f.hint && t(f.hint)].filter(Boolean).join(' · ').slice(0, 100) || t(f.label)).setTextInputComponent(input));
}

function readModal(i: ModalSubmitInteraction, f: Field, before: FieldValue): FieldValue {
  const fields = i.fields;
  const picked = (key: string, kind: 'roles' | 'channels'): string[] => [...((kind === 'roles' ? fields.getSelectedRoles(key) : fields.getSelectedChannels(key))?.keys() ?? [])];
  if (f.type === 'channel') return picked('v', 'channels')[0] ?? null;
  if (f.type === 'channels') return picked('v', 'channels');
  if (f.type === 'role') return picked('v', 'roles')[0] ?? null;
  if (f.type === 'roles') return picked('v', 'roles');
  if (f.type === 'choice') return fields.getStringSelectValues('v')[0];
  if (f.type === 'switch') return fields.getStringSelectValues('v')[0] === '1';
  if (f.type === 'number') return Number(fields.getTextInputValue('v').trim().replace(',', '.'));
  if (f.type === 'pairs') {
    const links = before as RolePair[];
    const drop = new Set(links.length ? fields.getStringSelectValues('drop') : []);
    const kept = links.filter((_, n) => !drop.has(String(n)));
    const [when, then] = [picked('when', 'roles')[0], picked('then', 'roles')[0]];
    const mode = fields.getStringSelectValues('mode')[0] as RolePair['mode'];
    return when && then ? [...kept.filter((p) => p.when !== when || p.then !== then), { when, then, mode }] : kept;
  }
  if (f.type === 'replies') {
    const list = before as AutoReply[];
    const drop = new Set(list.length ? fields.getStringSelectValues('drop') : []);
    const kept = list.filter((_, n) => !drop.has(String(n)));
    const [word, text] = [fields.getTextInputValue('word').trim(), fields.getTextInputValue('text').trim()];
    return word && text ? [...kept.filter((r) => r.word.toLowerCase() !== word.toLowerCase()), { word, text }] : kept;
  }
  if (f.type === 'items') {
    const list = before as Item[];
    const drop = new Set(list.length ? fields.getStringSelectValues('drop') : []);
    const kept = list.filter((_, n) => !drop.has(String(n)));
    const row: Item = Object.fromEntries(f.item!.map((sub) => {
      if (sub.type === 'channel') return [sub.key, picked(sub.key, 'channels')[0] ?? null];
      if (sub.type === 'role') return [sub.key, picked(sub.key, 'roles')[0] ?? null];
      if (sub.type === 'choice') return [sub.key, fields.getStringSelectValues(sub.key)[0]];
      const typed = fields.getTextInputValue(sub.key).trim();
      return [sub.key, sub.type === 'number' ? Number(typed) : typed];
    }));
    const touched = f.item!.some((sub) => sub.required && !empty(row[sub.key]));
    return touched ? [...kept, row] : kept;
  }
  if (f.type === 'rules') {
    const list = before as EventRule[];
    const drop = new Set(list.length ? fields.getStringSelectValues('drop') : []);
    return list.filter((_, n) => !drop.has(String(n)));
  }
  return fields.getTextInputValue('v').trim();
}

export function saveExtra(guild: Guild, def: ExtraDef, body: unknown, source: 'DASHBOARD' | 'DISCORD_COMMAND', actor?: string): Values | null {
  const parsed = patchSchema(def).safeParse(body);
  if (!parsed.success) return null;
  const patch = parsed.data as Values;
  for (const f of def.fields) {
    if (!(f.key in patch)) continue;
    const v = patch[f.key];
    if (f.type === 'rules' && (v as EventRule[]).some((r) => (r.channel && !guild.channels.cache.has(r.channel)) || (r.role && (r.role === guild.id || !guild.roles.cache.has(r.role))))) return null;
    if (f.type === 'items' && (v as Item[]).some((row) => f.item!.some((sub) => row[sub.key] && ((sub.type === 'channel' && !guild.channels.cache.has(String(row[sub.key]))) || (sub.type === 'role' && (row[sub.key] === guild.id || !guild.roles.cache.has(String(row[sub.key])))))))) return null;
    const where = f.type === 'channel' || f.type === 'channels' ? guild.channels.cache : guild.roles.cache;
    const ids = f.type === 'pairs' ? (v as RolePair[]).flatMap((p) => [p.when, p.then]) : ['channel', 'channels', 'role', 'roles'].includes(f.type) ? (Array.isArray(v) ? (v as string[]) : v ? [String(v)] : []) : [];
    if (ids.some((x) => !where.has(x) || (where === guild.roles.cache && x === guild.id))) return null;
  }
  const values = extrasStore.update(guild.id, def.id, patch);
  if (def.id === 'reactionroles') void placeReactions(guild);
  emitConfigUpdated('extras', guild.id, { id: def.id, values }, source, actor);
  return values;
}

export async function runAction(guild: Guild, def: ExtraDef, action: string): Promise<{ ok: boolean; message: string }> {
  const t = (s: string, v?: Record<string, unknown>) => trg(guild, s, v);
  if (!def.actions?.some((a) => a.id === action)) return { ok: false, message: t('Action inconnue.') };
  if (!isModuleEnabled(guild.id, def.id)) return { ok: false, message: t('Allume d’abord ce module.') };
  if (action === 'prepare') {
    const r = await hideChannels(guild);
    if (!r) return { ok: false, message: t('Choisis d’abord un rôle de quarantaine.') };
    return { ok: r.failed === 0, message: r.failed ? t('{done} salons cachés, {failed} refusés à Etho.', r) : t('{done} salons cachés.', r) };
  }
  const problem = await publishPanel(guild, def.id);
  return { ok: !problem, message: problem ?? t('Message publié.') };
}

export async function handleSettings(i: ButtonInteraction | AnySelectMenuInteraction | ModalSubmitInteraction): Promise<void> {
  if (!i.inCachedGuild()) return;
  const { guild } = i;
  const t = (s: string) => trg(guild, s);
  const [, what, id, extra] = i.customId.split(':');
  const shown = settingsDef(id);
  if (!shown) return;
  if (!i.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return void (await i.reply(note(t('Il faut la permission « Gérer le serveur ».'), AMBER)));
  if (what === 'toggle' && i.isButton()) {
    setModuleEnabled(guild.id, id, !isModuleEnabled(guild.id, id), 'DISCORD_COMMAND', i.user.id);
    return void (await i.update(settingsView(guild, shown) as never));
  }
  const def = EXTRA_BY_ID.get(id);
  if (!def) return;
  if (what === 'act' && i.isButton()) {
    await i.deferReply({ flags: 64 });
    const r = await runAction(guild, def, extra);
    await i.editReply(note(r.message, r.ok ? 0x4cc38a : AMBER));
  } else if (what === 'field' && i.isStringSelectMenu()) {
    const f = def.fields.find((x) => x.key === i.values[0]);
    if (f) await i.showModal(fieldModal(guild, def, f));
  } else if (what === 'save' && i.isModalSubmit()) {
    const f = def.fields.find((x) => x.key === extra);
    if (!f) return;
    const value = readModal(i, f, extrasStore.values(guild.id, id)[f.key]);
    if (!saveExtra(guild, def, { [f.key]: value }, 'DISCORD_COMMAND', i.user.id)) return void (await i.reply(note(t('Cette valeur n’est pas acceptée.'), AMBER)));
    if (i.isFromMessage()) await i.update(settingsView(guild, def) as never);
    else await i.reply(settingsView(guild, def));
  }
}
