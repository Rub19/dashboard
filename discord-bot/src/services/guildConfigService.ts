import fs from 'node:fs';
import path from 'node:path';
import {
  defaultGuildConfig,
  GuildConfig,
  GuildConfigInput,
  GuildConfigSchema,
} from '../types/guildConfig.js';
import { logger } from '../utils/logger.js';
import { emitConfigUpdated } from './syncConfigEmitter.js';
import { SyncSource } from './syncEngine.js';

const OLD_PALETTE = { primaryColor: '#5865F2', secondaryColor: '#4752C4', successColor: '#57F287', errorColor: '#ED4245', infoColor: '#5865F2' };

export function renewPalette<T extends object>(raw: T): T {
  const old = Object.entries(OLD_PALETTE).every(([k, v]) => String((raw as Record<string, unknown>)[k] ?? v).toUpperCase() === v);
  if (!old) return raw;
  const kept = { ...raw } as Record<string, unknown>;
  for (const k of Object.keys(OLD_PALETTE)) delete kept[k];
  return kept as T;
}

class GuildConfigService {
  private cache = new Map<string, GuildConfig>();
  private filePath: string;
  private isLoaded = false;

  constructor() {
    const dataDir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.filePath = path.join(dataDir, 'guild_configs.json');
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Record<string, unknown>;

        for (const [guildId, rawData] of Object.entries(parsed)) {
          const validated = GuildConfigSchema.safeParse({
            ...defaultGuildConfig,
            ...(typeof rawData === 'object' && rawData !== null ? renewPalette(rawData) : {}),
            guildId,
          });

          if (validated.success) {
            this.cache.set(guildId, validated.data);
          } else {
            logger.warn(`Configuration corrompue pour le serveur ${guildId}, réinitialisation.`);
            this.cache.set(guildId, {
              ...defaultGuildConfig,
              guildId,
            });
          }
        }
        logger.info(`Configurations de serveurs chargées : ${this.cache.size} serveur(s).`);
      }
      this.isLoaded = true;
    } catch (err) {
      logger.error('Erreur lors du chargement des configurations de serveurs :', err);
    }
  }

  private saveToDisk(): void {
    try {
      const obj: Record<string, GuildConfig> = {};
      for (const [guildId, conf] of this.cache.entries()) {
        obj[guildId] = conf;
      }
      fs.writeFileSync(this.filePath, JSON.stringify(obj, null, 2), 'utf-8');
    } catch (err) {
      logger.error('Erreur lors de la sauvegarde des configurations sur le disque :', err);
    }
  }
  public getConfig(guildId?: string | null): GuildConfig {
    if (!guildId) {
      return {
        ...defaultGuildConfig,
        guildId: 'dm-fallback',
      };
    }

    const cached = this.cache.get(guildId);
    if (cached) return cached;
    const newConfig: GuildConfig = {
      ...defaultGuildConfig,
      guildId,
    };
    this.cache.set(guildId, newConfig);
    this.saveToDisk();
    return newConfig;
  }
  public updateConfig(
    guildId: string,
    input: GuildConfigInput,
    origin?: { source?: SyncSource; actorId?: string }
  ): GuildConfig {
    const current = this.getConfig(guildId);
    const merged = {
      ...current,
      ...input,
      guildId,
      emojis: {
        ...current.emojis,
        ...(input.emojis ?? {}),
      },
      modules: {
        ...current.modules,
        ...(input.modules ?? {}),
      },
    };

    const validated = GuildConfigSchema.parse(merged);
    this.cache.set(guildId, validated);
    this.saveToDisk();
    logger.info(`Configuration mise à jour pour le serveur : ${guildId}`);
    emitConfigUpdated('settings', guildId, validated, origin?.source ?? 'DISCORD_COMMAND', origin?.actorId);
    return validated;
  }
  public resetConfig(guildId: string): GuildConfig {
    const resetConf: GuildConfig = {
      ...defaultGuildConfig,
      guildId,
    };
    this.cache.set(guildId, resetConf);
    this.saveToDisk();
    logger.info(`Configuration réinitialisée pour le serveur : ${guildId}`);
    return resetConf;
  }
}

export const guildConfigService = new GuildConfigService();
