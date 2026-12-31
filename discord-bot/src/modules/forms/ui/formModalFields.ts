import {
  ChannelSelectMenuBuilder,
  CheckboxGroupBuilder,
  LabelBuilder,
  RadioGroupBuilder,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
  type APILabelComponent,
  type ModalSubmitInteraction,
} from 'discord.js';
import { trg } from '../../../utils/tr.js';
import type { FormField } from '../types/index.js';

const COLOR_PICKER = 28;
const TEXT = new Set(['SHORT_TEXT', 'LONG_TEXT', 'NUMBER', 'EMAIL', 'URL']);
const PICKERS = new Set(['YES_NO', 'COLOR', 'DISCORD_USER', 'DISCORD_ROLE', 'DISCORD_CHANNEL']);
const LISTS: Record<string, [number, number]> = { SELECT: [1, 25], MULTI_SELECT: [1, 25], RADIO: [2, 10], CHECKBOX: [1, 10] };

export function isModalField(f: FormField): boolean {
  if (TEXT.has(f.type) || PICKERS.has(f.type)) return true;
  const range = LISTS[f.type];
  if (!range) return false;
  const count = f.options.length;
  return count >= range[0] && count <= range[1] && new Set(f.options.map((o) => o.value)).size === count && f.options.every((o) => o.label && o.value);
}

const hexColor = (value: unknown): number | undefined => (/^#[0-9a-f]{6}$/i.test(String(value)) ? parseInt(String(value).slice(1), 16) : undefined);

export function modalField(guildId: string, f: FormField): APILabelComponent {
  const id = `field_${f.id}`;
  const label = new LabelBuilder().setLabel(f.label.slice(0, 45));
  if (f.description) label.setDescription(f.description.slice(0, 100));
  const options = f.options.map((o) => ({ label: o.label.slice(0, 100), value: o.value.slice(0, 100), ...(o.description ? { description: o.description.slice(0, 100) } : {}) }));
  const least = f.required ? 1 : 0;
  switch (f.type) {
    case 'COLOR': {
      const start = hexColor(f.defaultValue);
      const component = { type: COLOR_PICKER, custom_id: id, required: f.required, ...(start === undefined ? {} : { default: start }) };
      return { type: 18, label: f.label.slice(0, 45), ...(f.description ? { description: f.description.slice(0, 100) } : {}), component } as unknown as APILabelComponent;
    }
    case 'YES_NO':
      label.setRadioGroupComponent(new RadioGroupBuilder().setCustomId(id).setRequired(f.required).addOptions({ label: trg(guildId, 'Oui'), value: 'yes' }, { label: trg(guildId, 'Non'), value: 'no' }));
      break;
    case 'RADIO':
      label.setRadioGroupComponent(new RadioGroupBuilder().setCustomId(id).setRequired(f.required).addOptions(options));
      break;
    case 'CHECKBOX':
      label.setCheckboxGroupComponent(new CheckboxGroupBuilder().setCustomId(id).setRequired(f.required).setMinValues(least).setMaxValues(options.length).addOptions(options));
      break;
    case 'SELECT':
    case 'MULTI_SELECT':
      label.setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId(id).setRequired(f.required).setMinValues(least).setMaxValues(f.type === 'SELECT' ? 1 : options.length).addOptions(options));
      break;
    case 'DISCORD_USER':
      label.setUserSelectMenuComponent(new UserSelectMenuBuilder().setCustomId(id).setRequired(f.required).setMinValues(least));
      break;
    case 'DISCORD_ROLE':
      label.setRoleSelectMenuComponent(new RoleSelectMenuBuilder().setCustomId(id).setRequired(f.required).setMinValues(least));
      break;
    case 'DISCORD_CHANNEL':
      label.setChannelSelectMenuComponent(new ChannelSelectMenuBuilder().setCustomId(id).setRequired(f.required).setMinValues(least));
      break;
    default: {
      const input = new TextInputBuilder().setCustomId(id).setStyle(f.type === 'LONG_TEXT' ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(f.required);
      if (f.placeholder) input.setPlaceholder(f.placeholder.slice(0, 100));
      if (f.minLength) input.setMinLength(f.minLength);
      if (f.maxLength) input.setMaxLength(f.maxLength);
      label.setTextInputComponent(input);
    }
  }
  return label.toJSON();
}

export function readModalField(i: Pick<ModalSubmitInteraction, 'fields'>, f: FormField): string | string[] {
  const data = i.fields.fields.get(`field_${f.id}`) as { value?: unknown; values?: readonly string[] } | undefined;
  if (f.type === 'COLOR') return typeof data?.value === 'number' ? `#${data.value.toString(16).padStart(6, '0')}` : '';
  if (f.type === 'CHECKBOX' || f.type === 'MULTI_SELECT') return [...(data?.values ?? [])];
  if (data?.values) return data.values[0] ?? '';
  return data?.value == null ? '' : String(data.value);
}
