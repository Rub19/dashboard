import type { FilterOptions } from 'shoukaku';
import type { MusicFilterState } from '../types/music.js';

const bands = (gains: number[]) => gains.map((gain, band) => ({ band, gain }));

interface Preset {
  label: string;
  group: 'vitesse' | 'espace' | 'son';
  filters: FilterOptions;
}

export const FILTER_PRESETS: Record<string, Preset> = {
  nightcore: { label: 'Nightcore', group: 'vitesse', filters: { timescale: { speed: 1.2, pitch: 1.2, rate: 1 } } },
  slowed: { label: 'Slowed', group: 'vitesse', filters: { timescale: { speed: 0.85, pitch: 0.9, rate: 1 } } },
  vaporwave: { label: 'Vaporwave', group: 'vitesse', filters: { timescale: { speed: 0.8, pitch: 0.8, rate: 1 }, tremolo: { depth: 0.3, frequency: 14 } } },
  chipmunk: { label: 'Chipmunk', group: 'vitesse', filters: { timescale: { speed: 1.05, pitch: 1.35, rate: 1.25 } } },
  '8d': { label: '8D', group: 'espace', filters: { rotation: { rotationHz: 0.2 } } },
  muffled: { label: 'Étouffé', group: 'espace', filters: { lowPass: { smoothing: 20 } } },
  mono: { label: 'Mono', group: 'espace', filters: { channelMix: { leftToLeft: 0.5, leftToRight: 0.5, rightToLeft: 0.5, rightToRight: 0.5 } } },
  karaoke: { label: 'Karaoké', group: 'son', filters: { karaoke: { level: 1, monoLevel: 1, filterBand: 220, filterWidth: 100 } } },
  soft: { label: 'Doux', group: 'son', filters: { equalizer: bands([0, 0, 0, 0, 0, 0, 0, -0.05, -0.1, -0.15, -0.2, -0.25, -0.25, -0.25, -0.25]) } },
  metal: { label: 'Metal', group: 'son', filters: { equalizer: bands([0, 0.1, 0.1, 0.15, 0.13, 0.1, 0, 0.125, 0.175, 0.175, 0.125, 0.125, 0.1, 0.075, 0]) } },
  piano: { label: 'Piano', group: 'son', filters: { equalizer: bands([-0.25, -0.25, -0.125, 0, 0.25, 0.25, 0, -0.1, -0.1, 0, 0.1, 0.2, 0.1, 0.05, 0]) } },
  boost: { label: 'Boost', group: 'son', filters: { equalizer: bands([0.2, 0.2, 0.15, 0.1, 0.05, 0, 0, 0, 0, 0.05, 0.1, 0.15, 0.15, 0.1, 0.1]) } },
  vibrato: { label: 'Vibrato', group: 'son', filters: { vibrato: { depth: 0.4, frequency: 8 } } },
};

export const NO_FILTER: MusicFilterState = { preset: null, bass: 0, treble: 0 };

const clampTone = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(-6, Math.min(6, Math.round(n))) : 0;
};

export function normalizeFilter(input: Partial<MusicFilterState> | null | undefined): MusicFilterState {
  const preset = typeof input?.preset === 'string' && Object.hasOwn(FILTER_PRESETS, input.preset) ? input.preset : null;
  return { preset, bass: clampTone(input?.bass), treble: clampTone(input?.treble) };
}

export function buildFilters(state: MusicFilterState): FilterOptions {
  const base = state.preset ? FILTER_PRESETS[state.preset].filters : {};
  if (!state.bass && !state.treble) return { ...base };
  const gains = new Array<number>(15).fill(0);
  for (const b of base.equalizer ?? []) gains[b.band] = b.gain;
  for (let i = 0; i < 15; i++) {
    const db = i < 4 ? state.bass : i > 9 ? state.treble : 0;
    gains[i] = Math.max(-0.25, Math.min(1, gains[i] + db / 24));
  }
  return { ...base, equalizer: bands(gains) };
}

export function filterSpeed(state: MusicFilterState): number {
  const ts = state.preset ? FILTER_PRESETS[state.preset].filters.timescale : null;
  return ts ? (ts.speed ?? 1) * (ts.rate ?? 1) : 1;
}
