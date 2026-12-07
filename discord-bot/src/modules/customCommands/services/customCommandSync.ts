import { Client, SlashCommandBuilder } from 'discord.js';
import { CustomCommand } from '../types/customCommand.js';
import { customCommandStorage } from '../storage/customCommandStorage.js';
import { logger } from '../../../utils/logger.js';

let client: Client | null = null;
let reservedNames = new Set<string>();
const pending = new Map<string, NodeJS.Timeout>();

export function buildCustomSlash(cmd: CustomCommand) {
  const builder = new SlashCommandBuilder()
    .setName(cmd.name.toLowerCase().slice(0, 32))
    .setDescription((cmd.description || 'Commande personnalisée').slice(0, 100));
  const args = [...cmd.arguments].sort((a, b) => Number(b.required) - Number(a.required)).slice(0, 25);
  for (const arg of args) {
    const name = arg.name.toLowerCase().slice(0, 32);
    const description = (arg.description || arg.name).slice(0, 100);
    const set = <T extends { setName(n: string): T; setDescription(d: string): T; setRequired(r: boolean): T }>(o: T) =>
      o.setName(name).setDescription(description).setRequired(arg.required);
    switch (arg.type) {
      case 'number': builder.addNumberOption(set); break;
      case 'boolean': builder.addBooleanOption(set); break;
      case 'user': builder.addUserOption(set); break;
      case 'role': builder.addRoleOption(set); break;
      case 'channel': builder.addChannelOption(set); break;
      default: builder.addStringOption(set);
    }
  }
  return builder.toJSON();
}

export async function syncGuildCustomCommands(guildId: string): Promise<void> {
  const guild = client?.guilds.cache.get(guildId);
  if (!guild) return;
  const body = customCommandStorage
    .getCommands(guildId)
    .filter((c) => c.enabled && !reservedNames.has(c.name.toLowerCase()))
    .slice(0, 100)
    .map(buildCustomSlash);
  try {
    await guild.commands.set(body);
  } catch (err) {
    logger.warn(`[CustomCommand] Synchronisation slash impossible sur ${guildId} :`, err);
  }
}

export function scheduleCustomCommandSync(guildId: string): void {
  clearTimeout(pending.get(guildId));
  pending.set(guildId, setTimeout(() => {
    pending.delete(guildId);
    void syncGuildCustomCommands(guildId);
  }, 1500));
}

export async function initCustomCommandSync(c: Client, globalNames: string[]): Promise<void> {
  client = c;
  reservedNames = new Set(globalNames.map((n) => n.toLowerCase()));
  for (const guildId of c.guilds.cache.keys()) {
    if (customCommandStorage.getCommands(guildId).length > 0) await syncGuildCustomCommands(guildId);
  }
}
