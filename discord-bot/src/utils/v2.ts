import { ContainerBuilder } from 'discord.js';
import { getAppEmoji } from '../services/appEmojis.js';
import { container, text, separator, type ContainerPart } from './components.js';

export { V2_FLAGS } from './components.js';

export const BRAND_ACCENT = 0xf4f4f6;

/** Émoji d'application `etho_<name>` si synchronisé, sinon le repli Unicode. */
export function icon(name: string, fallback: string): string {
  return getAppEmoji(`etho_${name}`) ?? fallback;
}

export function v2Container(title: string, sections: ContainerPart[], accent: number = BRAND_ACCENT): ContainerBuilder {
  return container(accent, [text(`## ${title}`), separator(), ...sections]);
}
