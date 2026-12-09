import fs from 'node:fs';
import path from 'node:path';
import { PermissionFlagsBits } from 'discord.js';
import { commandRegistry } from '../src/handlers/commandHandler.js';
import { HIDDEN_COMMANDS, familyOf } from '../src/services/publicCommandCatalog.js';
import {
  PROTECTIONS,
  PROTECTION_CATEGORIES,
  RECOMMENDED_PROTECTIONS,
  describeProtection,
  type Punish,
} from '../src/modules/protections/catalog.js';
import { tr } from '../src/utils/tr.js';

interface RawOption {
  type: number;
  name: string;
  description: string;
  required?: boolean;
  choices?: Array<{ name: string; value: string | number }>;
  options?: RawOption[];
}

interface RawCommand {
  name: string;
  description: string;
  options?: RawOption[];
  default_member_permissions?: string | null;
}

const PERMISSION_LABELS: Record<string, string> = {
  Administrator: 'Administrateur',
  ManageGuild: 'Gérer le serveur',
  ManageRoles: 'Gérer les rôles',
  ManageChannels: 'Gérer les salons',
  ManageMessages: 'Gérer les messages',
  ManageNicknames: 'Gérer les pseudos',
  ManageWebhooks: 'Gérer les webhooks',
  ManageEvents: 'Gérer les événements',
  ManageGuildExpressions: 'Gérer les expressions',
  ManageThreads: 'Gérer les fils',
  ModerateMembers: 'Exclure temporairement des membres',
  BanMembers: 'Bannir des membres',
  KickMembers: 'Expulser des membres',
  MoveMembers: 'Déplacer des membres',
  MuteMembers: 'Rendre muets des membres',
  DeafenMembers: 'Mettre en sourdine des membres',
  ViewAuditLog: "Voir les logs d'audit",
};

function permissionsOf(bits: string | null | undefined): string[] {
  if (!bits) return [];
  const value = BigInt(bits);
  if (value === 0n) return [];
  return Object.entries(PermissionFlagsBits)
    .filter(([, flag]) => (value & flag) === flag)
    .map(([name]) => PERMISSION_LABELS[name] ?? name);
}

function argument(option: RawOption): string {
  const choices = option.choices ?? [];
  const label = choices.length > 0 && choices.length <= 4 ? choices.map((c) => String(c.value)).join('|') : option.name;
  return option.required ? `<${label}>` : `[${label}]`;
}

function argumentsOf(options: RawOption[] | undefined): string {
  return (options ?? []).filter((o) => o.type !== 1 && o.type !== 2).map(argument).join(' ');
}

function line(parts: string[]): string {
  return parts.filter(Boolean).join(' ');
}

function subcommandsOf(command: RawCommand): Array<{ name: string; syntax: string; description: string }> {
  const out: Array<{ name: string; syntax: string; description: string }> = [];
  for (const option of command.options ?? []) {
    if (option.type === 1) {
      out.push({ name: option.name, syntax: line([`/${command.name}`, option.name, argumentsOf(option.options)]), description: option.description });
    }
    if (option.type === 2) {
      for (const sub of option.options ?? []) {
        if (sub.type !== 1) continue;
        out.push({
          name: `${option.name} ${sub.name}`,
          syntax: line([`/${command.name}`, option.name, sub.name, argumentsOf(sub.options)]),
          description: sub.description,
        });
      }
    }
  }
  return out;
}

const commands = commandRegistry
  .getAllCommands()
  .filter((c) => !HIDDEN_COMMANDS.has(c.name.toLowerCase()))
  .map((c) => {
    const json = c.slashData.toJSON() as RawCommand;
    const subcommands = subcommandsOf(json);
    const syntax = subcommands.length
      ? `/${json.name} <${subcommands.map((s) => s.name.split(' ')[0]).filter((n, i, all) => all.indexOf(n) === i).join('|')}>`
      : line([`/${json.name}`, argumentsOf(json.options)]);
    return {
      name: json.name,
      syntax,
      category: familyOf(c.category),
      description: json.description || c.description,
      permissions: permissionsOf(json.default_member_permissions),
      subcommands,
    };
  })
  .sort((a, b) => a.category.localeCompare(b.category, 'fr') || a.name.localeCompare(b.name, 'fr'));

const protections = PROTECTIONS.map((p) => {
  const defaults = p.defaults as { quotaMax?: number; quotaSeconds?: number; punish?: Punish; timeoutSeconds?: number; minAccountAgeDays?: number; maxPerMessage?: number; toxicityThreshold?: number };
  return {
    key: p.key,
    label: p.label,
    category: p.category,
    description: p.description,
    behaviour: describeProtection(p, { ...defaults, punish: defaults.punish ?? 'none', timeoutSeconds: defaults.timeoutSeconds ?? 600 }),
    aftermath: p.aftermath ?? null,
    recommended: RECOMMENDED_PROTECTIONS.includes(p.key),
    lockdownAdvised: Boolean(p.lockdownAdvised),
  };
});

const output = process.argv[2] ?? path.resolve(process.cwd(), '../ethone-next/data/botDocs.json');
const payload = {
  commands,
  protectionCategories: [...PROTECTION_CATEGORIES],
  protections,
};
fs.writeFileSync(output, JSON.stringify(payload, null, 2) + '\n', 'utf-8');
console.log(`${commands.length} commandes et ${protections.length} protections écrites dans ${output}`);

const commandI18nFile = process.env.COMMAND_I18N ?? path.resolve(process.cwd(), 'data', 'command_i18n.json');
const commandI18n: Record<string, Record<string, string>> = fs.existsSync(commandI18nFile) ? JSON.parse(fs.readFileSync(commandI18nFile, 'utf-8')) : {};
const i18nOutput = output.replace(/\.json$/, '.i18n.json');
const previousI18n: Record<string, Record<string, string>> = fs.existsSync(i18nOutput) ? JSON.parse(fs.readFileSync(i18nOutput, 'utf-8')) : {};
const commandTexts = commands.flatMap((c) => [c.description, ...c.subcommands.map((s) => s.description)]);
const protectionTexts = [
  ...PROTECTION_CATEGORIES,
  ...protections.flatMap((p) => [p.label, p.description, p.behaviour, p.aftermath ?? '']),
];
const permissionTexts = Object.values(PERMISSION_LABELS);
const i18n: Record<string, Record<string, string>> = {};
const untranslated: Record<string, string[]> = {};
for (const lang of ['en', 'es', 'de']) {
  const dict: Record<string, string> = {};
  const add = (fr: string, value: string | undefined) => {
    if (!fr) return;
    if (value && value !== fr) dict[fr] = value;
    else (untranslated[lang] ??= []).push(fr);
  };
  for (const t of new Set(commandTexts)) add(t, commandI18n[lang]?.[t] ?? previousI18n[lang]?.[t]);
  for (const t of new Set([...protectionTexts, ...permissionTexts])) add(t, tr(lang, t));
  i18n[lang] = dict;
}
fs.writeFileSync(i18nOutput, JSON.stringify(i18n, null, 1) + '\n', 'utf-8');
console.log(`Traductions écrites dans ${i18nOutput} (${Object.entries(untranslated).map(([l, list]) => `${l} : ${list.length} sans traduction`).join(', ') || 'complètes'})`);
if (process.env.SHOW_UNTRANSLATED) console.log(JSON.stringify(untranslated, null, 1));
process.exit(0);
