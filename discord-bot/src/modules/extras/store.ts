import fs from 'node:fs';
import path from 'node:path';
import { logger } from '../../utils/logger.js';
import { EXTRA_BY_ID } from './catalog.js';
import { defaults, fieldSchema, type Values } from './fields.js';

interface Saved {
  enabled?: boolean;
  values?: Values;
}

function jsonFile<T extends object>(name: string) {
  const file = path.resolve(process.cwd(), 'data', name);
  let data = {} as T;
  try {
    if (fs.existsSync(file)) data = JSON.parse(fs.readFileSync(file, 'utf8')) as T;
  } catch (err) {
    logger.error(`[Extras] ${name} illisible :`, err);
    fs.copyFileSync(file, `${file}.${Date.now()}.bak`);
  }
  return {
    data,
    save(): void {
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(`${file}.tmp`, JSON.stringify(data));
        fs.renameSync(`${file}.tmp`, file);
      } catch (err) {
        logger.error(`[Extras] ${name} non enregistré :`, err);
      }
    },
  };
}

const configs = jsonFile<Record<string, Record<string, Saved>>>('extras_configs.json');
const states = jsonFile<Record<string, Record<string, unknown>>>('extras_state.json');

const slot = (guildId: string, id: string): Saved => ((configs.data[guildId] ??= {})[id] ??= {});

export const extrasStore = {
  enabled: (guildId: string, id: string): boolean => configs.data[guildId]?.[id]?.enabled === true,

  setEnabled(guildId: string, id: string, enabled: boolean): void {
    if (extrasStore.enabled(guildId, id) === enabled) return;
    slot(guildId, id).enabled = enabled;
    configs.save();
  },

  values(guildId: string, id: string): Values {
    const def = EXTRA_BY_ID.get(id);
    if (!def) return {};
    const out = defaults(def);
    const saved = configs.data[guildId]?.[id]?.values ?? {};
    for (const f of def.fields) {
      if (!(f.key in saved)) continue;
      const parsed = fieldSchema(f).safeParse(saved[f.key]);
      if (parsed.success) out[f.key] = parsed.data as Values[string];
    }
    return out;
  },

  update(guildId: string, id: string, patch: Values): Values {
    const s = slot(guildId, id);
    s.values = { ...s.values, ...patch };
    configs.save();
    return extrasStore.values(guildId, id);
  },

  state<T extends object>(guildId: string, id: string, initial: T): T {
    return ((states.data[guildId] ??= {})[id] ??= initial) as T;
  },

  save: (): void => states.save(),
};
