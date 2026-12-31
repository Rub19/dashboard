import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from './i18n.js';
import type { Card, Person } from './api.js';
import { run, toast, type Ctx } from './store.js';

const P: Record<string, string> = {
  play: 'M8 5.2v13.6a.6.6 0 0 0 .92.5l10.6-6.8a.6.6 0 0 0 0-1L8.92 4.7A.6.6 0 0 0 8 5.2Z',
  pause: 'M7 5h3.4v14H7zM13.6 5H17v14h-3.4z',
  next: 'M6 5.6v12.8a.5.5 0 0 0 .78.4L15.5 13v5.5H18v-13h-2.5V11L6.78 5.2A.5.5 0 0 0 6 5.6Z',
  prev: 'M18 5.6v12.8a.5.5 0 0 1-.78.4L8.5 13v5.5H6v-13h2.5V11l8.72-5.8a.5.5 0 0 1 .78.4Z',
  shuffle: 'M16 4h5v5h-2V7.4l-4.2 4.2-1.4-1.4L17.6 6H16zM3 6h4.4l11 11H19v-1.6h2V20h-5v-2h1.2L6.6 8H3zm0 10h3.6l2.8-2.8 1.4 1.4L7.4 18H3z',
  repeat: 'M7 6h9V3.5L20.5 7 16 10.5V8H7v4H5V8a2 2 0 0 1 2-2Zm10 12H8v2.5L3.5 17 8 13.5V16h9v-4h2v4a2 2 0 0 1-2 2Z',
  heart: 'M12 20.3 4.3 12.8A5 5 0 0 1 11.4 5.7l.6.6.6-.6a5 5 0 0 1 7.1 7.1Z',
  volume: 'M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5Zm10.4-1.7a5 5 0 0 1 0 8.4l1 1.7a7 7 0 0 0 0-11.8Z',
  mute: 'M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5Zm11.2-.6L14 10.1l1.9 1.9-1.9 1.9 1.2 1.2 1.9-1.9 1.9 1.9 1.2-1.2-1.9-1.9 1.9-1.9-1.2-1.2-1.9 1.9Z',
  tune: 'M5 4h2v9H5zm0 13h2v3H5zM3 14h6v2H3zM11 4h2v3h-2zm0 7h2v9h-2zM9 8h6v2H9zm8-4h2v7h-2zm0 11h2v5h-2zm-2-3h6v2h-6z',
  search: 'M10.5 4a6.5 6.5 0 1 0 4 11.6l4.4 4.4 1.4-1.4-4.4-4.4A6.5 6.5 0 0 0 10.5 4Zm0 2a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z',
  gear: 'm10.3 3-.5 2.4-1.4.8-2.3-.8-1.7 3 1.8 1.6v1.6l-1.8 1.6 1.7 3 2.3-.8 1.4.8.5 2.8h3.4l.5-2.8 1.4-.8 2.3.8 1.7-3-1.8-1.6V10l1.8-1.6-1.7-3-2.3.8-1.4-.8-.5-2.4ZM12 8.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z',
  close: 'm6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4Z',
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  up: 'm12 7 6 6-1.4 1.4L12 9.8l-4.6 4.6L6 13z',
  down: 'm12 17-6-6 1.4-1.4 4.6 4.6 4.6-4.6L18 11z',
  grip: 'M9 6h2v2H9zm4 0h2v2h-2zM9 11h2v2H9zm4 0h2v2h-2zM9 16h2v2H9zm4 0h2v2h-2z',
  back: 'm14.6 6 1.4 1.4L11.4 12l4.6 4.6-1.4 1.4-6-6z',
  after: 'M4 6h12v2H4zm0 5h8v2H4zm0 5h8v2H4zm11-4.5v7l5.5-3.5z',
  upload: 'M11 16V8.4L7.9 11.5 6.5 10 12 4.6l5.5 5.4-1.4 1.5L13 8.4V16zM5 18h14v2H5z',
  crown: 'm3.5 7.5 4.6 3.6L12 5l3.9 6.1 4.6-3.6-1.8 10H5.3Z',
  check: 'm9.6 16.6-4.2-4.2L4 13.8l5.6 5.6L20.4 8.6 19 7.2z',
  trash: 'M9 4h6l1 2h4v2H4V6h4zM6 9h12l-1 11H7z',
  home: 'M12 4 3.5 11.2l1.3 1.5L6 11.7V19h4.6v-4.6h2.8V19H18v-7.3l1.2 1 1.3-1.5z',
  mic: 'M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3ZM6 11v.6a6 6 0 0 0 5 5.9V20h2v-2.5a6 6 0 0 0 5-5.9V11h-2v.6a4 4 0 0 1-8 0V11z',
  list: 'M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z',
  shelf: 'M4 5h3v14H4zm5 0h3v14H9zm5.2.6 2.9-.8L21 18.3l-2.9.8z',
};
export const Icon = ({ n, s = 20 }: { n: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d={P[n]} /></svg>
);

export function Btn({ icon, label, on, onClick, cls = '', disabled, children }: { icon?: string; label: string; on?: boolean; onClick?: (e: MouseEvent) => void; cls?: string; disabled?: boolean; children?: ComponentChildren }) {
  return (
    <button type="button" class={`btn ${children ? '' : 'round'} ${on ? 'on' : ''} ${cls}`} aria-label={children ? undefined : label} title={children ? undefined : label} aria-pressed={on} disabled={disabled} onClick={onClick}>
      {icon && <Icon n={icon} />}
      {children}
    </button>
  );
}

export const Cover = ({ src, cls = '' }: { src: string | null; cls?: string }) => {
  const [bad, setBad] = useState<string | null>(null);
  return src && src !== bad ? <img class={`cover ${cls}`} src={`./${src}`} alt="" loading="lazy" onError={() => setBad(src)} /> : <span class={`cover empty ${cls}`} aria-hidden="true">E</span>;
};

export const Mosaic = ({ list }: { list: Array<string | null> }) =>
  list.length < 4 ? <Cover src={list[0] ?? null} /> : <span class="cover mosaic">{list.map((src, i) => <Cover key={i} src={src} />)}</span>;

export const Face = ({ p, size = 28 }: { p: { name: string; img: string | null }; size?: number }) =>
  p.img ? <img class="face" src={`./${p.img}`} alt={p.name} title={p.name} width={size} height={size} /> : <span class="face" title={p.name} style={{ width: `${size}px`, height: `${size}px` }}>{p.name.slice(0, 1)}</span>;

export const Faces = ({ list }: { list: Person[] }) => (
  <span class="faces">
    {list.slice(0, 5).map((p) => <Face key={p.id} p={p} />)}
    {list.length > 5 && <span class="face more">+{list.length - 5}</span>}
  </span>
);

export const clock = (s: number): string => {
  const v = Math.max(0, Math.floor(s));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(v % 60).padStart(2, '0')}`;
};

export const Empty = ({ title, text, children }: { title: string; text?: string; children?: ComponentChildren }) => (
  <div class="empty-view">
    <h2>{title}</h2>
    {text && <p>{text}</p>}
    {children}
  </div>
);

export function Popover({ open, close, label, children, cls = '' }: { open: boolean; close: () => void; label: string; children: ComponentChildren; cls?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const last = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const out = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const id = setTimeout(() => addEventListener('pointerdown', out));
    addEventListener('keydown', esc);
    return () => {
      clearTimeout(id);
      removeEventListener('pointerdown', out);
      removeEventListener('keydown', esc);
      last?.focus();
    };
  }, [open]);
  return open ? <div class={`pop ${cls}`} role="dialog" aria-label={label} tabIndex={-1} ref={ref}>{children}</div> : null;
}

export async function addTracks(ctx: Ctx, keys: string[], next = false): Promise<void> {
  for (let i = 0; i < keys.length; i += 500) {
    if (!(await run(ctx, { do: 'add', keys: keys.slice(i, i + 500), next }))) return;
  }
  toast(ctx, t('Ajouté'));
}

export function Row({ c, ctx, select, selected, extra }: { c: Card; ctx: Ctx; select?: () => void; selected?: boolean; extra?: ComponentChildren }) {
  const current = ctx.state.player.track?.k === c.k;
  return (
    <li class={`row ${selected ? 'sel' : ''} ${current ? 'current' : ''}`}>
      <button type="button" class="row-main" aria-pressed={select ? selected : undefined} onClick={() => (select ? select() : void addTracks(ctx, [c.k]))}>
        {select && <span class="tick">{selected && <Icon n="check" s={16} />}</span>}
        <Cover src={c.img} />
        <span class="names"><b>{c.title}</b><i>{c.artist}</i></span>
      </button>
      <span class="time">{c.dur ? clock(c.dur) : ''}</span>
      {!select && <Btn icon="after" label={t('Lire ensuite')} onClick={() => void addTracks(ctx, [c.k], true)} />}
      {!select && <Btn icon="plus" label={t('Ajouter à la file')} onClick={() => void addTracks(ctx, [c.k])} />}
      {extra}
    </li>
  );
}
