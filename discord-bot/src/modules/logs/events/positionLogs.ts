import type { Guild } from 'discord.js';
import { channelName } from '../../../utils/hiddenChannels.js';
import { logService } from '../services/logService.js';

const CHANNEL_POSITION_UPDATE = 16;
const ROLE_POSITION_UPDATE = 33;

export interface PositionEntry {
  action: number;
  targetId: string | null;
  executorId: string | null;
  executor: { tag: string; displayAvatarURL(): string } | null;
  reason: string | null;
  changes?: Array<{ key: string; old?: unknown; new?: unknown }>;
}

export function positionEvent(guild: Pick<Guild, 'id' | 'channels' | 'roles'>, entry: PositionEntry) {
  if (entry.action !== CHANNEL_POSITION_UPDATE && entry.action !== ROLE_POSITION_UPDATE) return null;
  const roles = entry.action === ROLE_POSITION_UPDATE;
  const id = entry.targetId ?? '';
  const name = roles ? guild.roles.cache.get(id)?.name ?? '' : channelName(guild.channels.cache.get(id), '', 'salon masqué');
  return {
    guildId: guild.id,
    module: roles ? ('ROLES' as const) : ('CHANNELS' as const),
    type: roles ? 'ROLE_POSITION_UPDATE' : 'CHANNEL_POSITION_UPDATE',
    actor: { id: entry.executorId ?? 'unknown', tag: entry.executor?.tag ?? 'Inconnu', avatar: entry.executor?.displayAvatarURL() },
    target: { id: id || guild.id, type: roles ? ('ROLE' as const) : ('CHANNEL' as const), name: name || (roles ? 'Rôles' : 'Salons') },
    reason: entry.reason ?? (roles ? 'Ordre des rôles modifié' : 'Ordre des salons modifié'),
    diff: (entry.changes ?? []).map((c) => ({ field: c.key, before: c.old ?? null, after: c.new ?? null })),
  };
}

export function handlePositionEntry(guild: Guild, entry: PositionEntry): void {
  const event = positionEvent(guild, entry);
  if (event) logService.emit(event);
}
