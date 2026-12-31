import { DiscordSDK } from '@discord/embedded-app-sdk';

declare const __CLIENT_ID__: string;
declare const __PREVIEW__: boolean;

export interface Card { k: string; title: string; artist: string; dur: number; img: string | null; src: string; url: string | null; by: { id: string; tag: string; img: string | null } | null }
export interface Person { id: string; name: string; img: string | null }
export interface PickView { userId: string; start: number; track: Card }
export type Side = 'holder' | 'challenger';
export interface Battle {
  phase: 'lobby' | 'pick' | 'duel' | 'verdict' | 'results';
  hostId: string; round: number; theme: string; deadline: number; now: number;
  seats: Array<{ id: string; name: string; avatar: string | null; crowns: number }>;
  locked: string[]; mine: PickView | null;
  duel: { stage: 'holder' | 'challenger' | 'vote'; streak: number; holder: PickView; challenger: PickView | null; challengerId: string; votes: Record<Side, string[]>; winner: Side | null } | null;
  roundWinner: string | null; standings: Array<{ id: string; crowns: number }>;
  longestHold: { userId: string; count: number } | null; upset: { userId: string; count: number } | null;
  closest: { winnerId: string; loserId: string; votes: [number, number] } | null; setlist: PickView[];
}
export interface Filter { preset: string | null; bass: number; treble: number }
export interface State {
  guild: { id: string; name: string; icon: string | null };
  me: { id: string; name: string; img: string | null; voice: boolean; same: boolean; admin: boolean };
  channel: string | null; listeners: Person[];
  player: { status: 'PLAYING' | 'PAUSED' | 'IDLE' | 'BUFFERING'; track: Card | null; fav: boolean; pos: number; dur: number; volume: number; muted: boolean; repeat: 'OFF' | 'SONG' | 'QUEUE'; canSeek: boolean; filter: Filter | null; speed: number };
  rev: string; queue: Card[]; settings: { stay: boolean; autoplay: boolean; voiceStatus: boolean; maxBitrate: boolean; autoShuffle: boolean; volume: number; dj: string | null }; battle: Battle | null;
}
export interface Mix { id: string; kind: string; title: string; sub: string; cover: string | null }
export interface Home { mine: Card[]; last: Card[]; everyone: Card[]; mixes: Mix[]; releases: Mix[] }
export interface Library {
  favorites: number;
  playlists: Array<{ id: string; name: string; by: string; count: number; covers: Array<string | null>; at: number; editable: boolean }>;
  spotify: { linked: true; lists: Array<{ id: string; name: string; count: number | null; cover: string | null }> } | { linked: false; login: string };
}

export class HubError extends Error {}

let sdk: DiscordSDK | null = null;
let token = '';
let guildId = '';

export async function connect(): Promise<string> {
  if (__PREVIEW__) {
    const p = new URLSearchParams(location.hash.slice(1));
    token = p.get('t') ?? '';
    guildId = p.get('g') ?? '';
    return p.get('l') ?? 'fr';
  }
  if (!new URLSearchParams(location.search).has('frame_id')) throw new HubError('outside');
  sdk = new DiscordSDK(__CLIENT_ID__);
  await sdk.ready();
  if (!sdk.guildId) throw new HubError('dm');
  guildId = sdk.guildId;
  await login();
  const { locale } = await sdk.commands.userSettingsGetLocale().catch(() => ({ locale: navigator.language }));
  return locale;
}

async function login(): Promise<void> {
  const { code } = await sdk!.commands.authorize({ client_id: __CLIENT_ID__, response_type: 'code', state: '', prompt: 'none', scope: ['identify'] });
  const res = await fetch('./api/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
  if (!res.ok) throw new HubError('session');
  token = ((await res.json()) as { token: string }).token;
}

export async function call<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const res = await fetch(`./api/${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}`, 'X-Guild': guildId } }).catch(() => {
    throw new HubError('offline');
  });
  if (res.status === 401 && sdk && retry) {
    await login();
    return call<T>(path, init, false);
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new HubError(body.error ?? 'server');
  return body as T;
}

export const send = (action: Record<string, unknown>) => call<{ state: State }>('do', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) });

export const upload = (file: File) => call<{ tracks: Card[] }>('upload', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Name': encodeURIComponent(file.name.slice(0, 120)) }, body: file });

export function openLink(url: string): void {
  if (sdk) void sdk.commands.openExternalLink({ url });
  else window.open(url, '_blank', 'noopener');
}
