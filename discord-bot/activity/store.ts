import { call, HubError, send, type State } from './api.js';
import { t } from './i18n.js';

export interface Ctx {
  state: State;
  at: number;
  setState: (s: State) => void;
  setToast: (m: Toast | null) => void;
}

export interface Toast { text: string; bad?: boolean; undo?: () => void }

const known: Record<string, string> = {
  too_big: 'Fichier trop lourd : 12 Mo maximum.',
  offline: 'Connexion perdue, nouvelle tentative…',
};

export function explain(err: unknown): string {
  const m = err instanceof HubError ? err.message : '';
  if (/^Trop de requ/.test(m)) return t('Doucement, trop de demandes d’un coup.');
  return known[m] ? t(known[m]) : !m || ['server', 'invalid', 'session', 'guild', 'disabled'].includes(m) ? t('Action impossible pour le moment.') : m;
}

let timer = 0;
export function toast(ctx: Ctx, text: string, bad = false, undo?: () => void): void {
  clearTimeout(timer);
  ctx.setToast({ text, bad, undo });
  timer = window.setTimeout(() => ctx.setToast(null), bad || undo ? 4500 : 1800);
}

export async function run(ctx: Ctx, action: Record<string, unknown>): Promise<boolean> {
  try {
    ctx.setState((await send(action)).state);
    return true;
  } catch (err) {
    toast(ctx, explain(err), true);
    return false;
  }
}

export async function load<T>(ctx: Ctx, path: string): Promise<T | null> {
  try {
    return await call<T>(path);
  } catch (err) {
    toast(ctx, explain(err), true);
    return null;
  }
}

export const position = (ctx: Ctx): number => {
  const p = ctx.state.player;
  const v = p.status === 'PLAYING' ? p.pos + ((performance.now() - ctx.at) / 1000) * p.speed : p.pos;
  return p.dur ? Math.min(v, p.dur) : v;
};
