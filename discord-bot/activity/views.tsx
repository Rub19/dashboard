import { useEffect, useRef, useState } from 'preact/hooks';
import { call, openLink, upload, type Card, type Home, type Library, type Mix } from './api.js';
import { t } from './i18n.js';
import { explain, load, position, run, toast, type Ctx } from './store.js';
import { addTracks, Btn, clock, Cover, Empty, Icon, Mosaic, Popover, Row } from './ui.js';

const mixTitle = (m: Mix): [string, string] =>
  m.kind === 'favorites' ? [t('Tes favoris'), t('{n} titres', { n: m.sub })]
  : m.kind === 'late' ? [t('Tard le soir'), t('Ce que tu lances après 22 h')]
  : m.kind === 'similar' ? [t('Dans l’esprit de {a}', { a: m.title }), t('Radio d’artiste')]
  : m.kind === 'charts' ? [t('Top du moment'), t('Avec {a} en tête', { a: m.sub })]
  : m.kind === 'playlist' ? [m.title, t('{n} titres', { n: m.sub })]
  : [m.title, m.sub];

export interface Collection { title: string; sub: string; cover: string | null; path: string; editable?: string }

export function HomeView({ ctx, home, open }: { ctx: Ctx; home: Home | null; open: (c: Collection) => void }) {
  const h = new Date().getHours();
  const hello = h < 5 || h >= 18 ? 'Bonsoir' : h < 12 ? 'Bonjour' : 'Bon après-midi';
  const tile = (m: Mix) => {
    const [title, sub] = mixTitle(m);
    return (
      <button type="button" class={`tile ${m.kind}`} key={m.id} onClick={() => open({ title, sub, cover: m.cover, path: `mix/${m.id}` })}>
        <Cover src={m.cover} />
        <span class="tile-text"><b>{title}</b><i>{sub}</i></span>
      </button>
    );
  };
  return (
    <div class="view home">
      <header class="hello">
        <h1>{t(hello)}, {ctx.state.me.name}</h1>
        <p>{ctx.state.listeners.length ? t('{n} à l’écoute', { n: ctx.state.listeners.length }) : t('Personne n’écoute')}{ctx.state.channel ? ` · ${ctx.state.channel}` : ''}</p>
      </header>
      {!home && <div class="skeleton" aria-hidden="true"><span /><span /><span /><span /></div>}
      {home && home.mixes.length > 0 && <section><h2>{t('Pour toi')}</h2><div class="tiles">{home.mixes.map(tile)}</div></section>}
      {home && (home.mine.length > 0 || home.last.length > 0) && (
        <div class="split">
          {home.mine.length > 0 && <section><h2>{t('Reprendre')}</h2><ul class="rows">{home.mine.map((c) => <Row key={c.k} c={c} ctx={ctx} />)}</ul></section>}
          {home.last.length > 0 && (
            <section>
              <h2>{t('La dernière fois ici')}<Btn icon="plus" label="" onClick={() => void addTracks(ctx, home.last.map((c) => c.k))}>{t('Tout ajouter')}</Btn></h2>
              <ul class="rows">{home.last.slice(0, 8).map((c) => <Row key={c.k} c={c} ctx={ctx} />)}</ul>
            </section>
          )}
        </div>
      )}
      {home && home.everyone.length > 0 && <section><h2>{t('Ce que vous écoutez tous')}</h2><ul class="rows cols">{home.everyone.map((c) => <Row key={c.k} c={c} ctx={ctx} />)}</ul></section>}
      {home && home.releases.length > 0 && <section><h2>{t('Nouveautés')}</h2><div class="tiles small">{home.releases.map(tile)}</div></section>}
    </div>
  );
}

export function CollectionView({ ctx, c, back }: { ctx: Ctx; c: Collection; back: () => void }) {
  const [tracks, setTracks] = useState<Card[] | null>(null);
  useEffect(() => {
    let live = true;
    void load<{ tracks: Card[] }>(ctx, c.path).then((r) => live && setTracks(r?.tracks ?? []));
    return () => {
      live = false;
    };
  }, [c.path]);
  return (
    <div class="view">
      <header class="head">
        <Btn icon="back" label={t('Retour')} onClick={back} />
        <Cover src={c.cover} cls="big" />
        <div><h1>{c.title}</h1><p>{c.sub}</p></div>
        {c.editable && <Btn icon="trash" label={t('Supprimer la playlist')} onClick={async () => { if (await run(ctx, { do: 'playlist.delete', id: c.editable })) back(); }} />}
      </header>
      <Tracks ctx={ctx} tracks={tracks} remove={c.editable ? async (index) => { if (await run(ctx, { do: 'playlist.remove', id: c.editable, index })) setTracks((l) => l?.filter((_, i) => i !== index) ?? null); } : undefined} />
    </div>
  );
}

export function Tracks({ ctx, tracks, remove }: { ctx: Ctx; tracks: Card[] | null; remove?: (index: number) => void }) {
  const [picking, setPicking] = useState(false);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [lists, setLists] = useState(false);
  const [find, setFind] = useState('');
  if (!tracks) return <div class="skeleton rows" aria-hidden="true"><span /><span /><span /><span /></div>;
  if (!tracks.length) return <Empty title={t('Cette liste est vide.')} />;
  const chosen = picking && sel.size ? tracks.filter((_, i) => sel.has(i)) : tracks;
  const ks = chosen.map((c) => c.k);
  const toggle = (i: number) => setSel((s) => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n; });
  const want = find.trim().toLowerCase();
  return (
    <>
      <div class="bar">
        <Btn icon="plus" label="" cls="solid" onClick={() => void addTracks(ctx, ks)}>{picking && sel.size ? t('Ajouter à la file') : t('Tout ajouter')}</Btn>
        <Btn icon="after" label="" onClick={() => void addTracks(ctx, ks, true)}>{t('Lire ensuite')}</Btn>
        <span class="anchor"><Btn icon="heart" label="" onClick={() => setLists(true)}>{t('Ajouter à une playlist')}</Btn><PlaylistMenu ctx={ctx} open={lists} close={() => setLists(false)} keys={ks} /></span>
        <Btn icon="check" label="" on={picking} onClick={() => { setPicking(!picking); setSel(new Set()); }}>{picking ? t('{n} sélectionnés', { n: sel.size }) : t('Sélectionner')}</Btn>
        {picking && <Btn label="" onClick={() => setSel(new Set(tracks.map((_, i) => i)))}>{t('Tout sélectionner')}</Btn>}
        {tracks.length > 8 && <label class="search"><Icon n="search" /><input type="search" value={find} maxLength={100} placeholder={t('Chercher dans la liste')} aria-label={t('Chercher dans la liste')} onInput={(e) => setFind(e.currentTarget.value)} /></label>}
      </div>
      <ul class="rows">
        {tracks.map((c, i) => (!want || `${c.title} ${c.artist}`.toLowerCase().includes(want)) && <Row key={`${c.k}${i}`} c={c} ctx={ctx} select={picking ? () => toggle(i) : undefined} selected={sel.has(i)} extra={remove && !picking ? <Btn icon="close" label={t('Retirer')} onClick={() => remove(i)} /> : undefined} />)}
      </ul>
    </>
  );
}

export function PlaylistMenu({ ctx, open, close, keys, fav }: { ctx: Ctx; open: boolean; close: () => void; keys: string[]; fav?: boolean }) {
  const [lib, setLib] = useState<Library | null>(null);
  const [name, setName] = useState('');
  useEffect(() => {
    if (open) void load<Library>(ctx, keys.length === 1 ? `library?k=${keys[0]}` : 'library').then(setLib);
  }, [open]);
  const finish = (ok: boolean, undo?: Record<string, unknown>, text = 'Ajouté') => {
    if (!ok) return;
    toast(ctx, t(text), false, undo && (() => void run(ctx, undo)));
    setName('');
    close();
  };
  return (
    <Popover open={open} close={close} label={t('Ajouter à une playlist')}>
      {fav !== undefined && <button type="button" class="opt" onClick={async () => finish(await run(ctx, { do: 'favTrack', key: keys[0] }), { do: 'favTrack', key: keys[0] }, fav ? 'Retiré' : 'Ajouté')}><Icon n="heart" />{t('Favoris')}{fav && <Icon n="check" s={16} />}</button>}
      {lib?.playlists.filter((p) => p.editable).map((p) => <button type="button" class="opt" key={p.id} aria-pressed={p.at >= 0} onClick={async () => (p.at >= 0 ? finish(await run(ctx, { do: 'playlist.remove', id: p.id, index: p.at }), { do: 'playlist.add', id: p.id, keys }, 'Retiré') : finish(await run(ctx, { do: 'playlist.add', id: p.id, keys: keys.slice(0, 500) }), keys.length === 1 ? { do: 'playlist.remove', id: p.id, index: p.count } : undefined))}><Mosaic list={p.covers} />{p.name}{p.at >= 0 && <Icon n="check" s={16} />}</button>)}
      <form class="inline" onSubmit={async (e) => { e.preventDefault(); if (name.trim()) finish(await run(ctx, { do: 'playlist.create', name, keys: keys.slice(0, 500) })); }}>
        <input value={name} maxLength={60} placeholder={t('Nouvelle playlist')} aria-label={t('Nom de la playlist')} onInput={(e) => setName(e.currentTarget.value)} />
        <button type="submit" class="btn solid" disabled={!name.trim()}>{t('Créer')}</button>
      </form>
    </Popover>
  );
}

interface Line { t: number; end?: number; text: string; words?: Array<{ t: number; text: string }> }
interface Sheet { k: string | null; sheet: { synced: boolean; precise: boolean; lines: Line[] } | null }

export function LyricsView({ ctx }: { ctx: Ctx }) {
  const track = ctx.state.player.track;
  const k = track?.k;
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [active, setActive] = useState(-1);
  const [free, setFree] = useState(false);
  const box = useRef<HTMLOListElement>(null);
  const live = useRef(ctx);
  live.current = ctx;
  useEffect(() => {
    let on = true;
    setSheet(null);
    setActive(-1);
    if (k) void load<Sheet>(ctx, 'lyrics').then((r) => on && setSheet(r));
    return () => {
      on = false;
    };
  }, [k]);
  const lines = sheet?.sheet?.lines ?? [];
  const synced = Boolean(sheet?.sheet?.synced);
  useEffect(() => {
    if (!synced) return;
    let frame = 0;
    let shown = -1;
    const paint = () => {
      const p = position(live.current) + 0.12;
      let i = lines.length - 1;
      while (i >= 0 && lines[i].t > p) i--;
      if (i !== shown) setActive((shown = i));
      const line = lines[i];
      const spans = box.current?.children[i]?.querySelectorAll<HTMLElement>('.w');
      line?.words?.forEach((w, n) => {
        const end = line.words![n + 1]?.t ?? line.end ?? w.t + 0.6;
        const done = Math.max(0, Math.min(1, (p - w.t) / Math.max(0.08, end - w.t)));
        const el = spans?.[n];
        el?.style.setProperty('--p', `${done * 100}%`);
        el?.classList.toggle('sung', done > 0);
        el?.classList.toggle('held', done > 0 && done < 1 && end - w.t > 0.9);
      });
      frame = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(frame);
  }, [sheet]);
  useEffect(() => {
    if (free || active < 0) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.current?.children[active]?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  }, [active, free]);
  if (!track) return <Empty title={t('Rien ne joue')} text={t('Lance un titre pour voir ses paroles.')} />;
  if (!sheet) return <div class="skeleton lyrics" aria-hidden="true"><span /><span /><span /></div>;
  if (!lines.length) return <Empty title={t('Pas de paroles pour ce titre')} />;
  const gap = synced && (active < 0 || !lines[active].text) ? (lines[active + 1]?.t ?? 0) - Math.max(0, lines[active]?.t ?? 0) : 0;
  return (
    <div class="view stage" onWheel={() => setFree(true)} onTouchMove={() => setFree(true)}>
      <aside><Cover src={track.img} cls="disc" /><b>{track.title}</b><i>{track.artist}</i>{!synced && <p class="note">{t('Paroles non synchronisées')}</p>}<Upcoming ctx={ctx} /></aside>
      <ol class={`lyrics ${synced ? '' : 'plain'}`} ref={box}>
        {lines.map((l, i) => (
          <li key={i} class={i === active ? 'now' : i < active ? 'past' : ''} style={synced ? { '--d': Math.min(4, Math.abs(i - active)) } : undefined}>
            {synced
              ? <button type="button" disabled={!ctx.state.player.canSeek} onClick={() => { setFree(false); void run(ctx, { do: 'seek', to: l.t }); }}>
                  {!l.text ? <span class={`rest ${i === active && gap > 3 ? 'go' : ''}`}><em /><em /><em /></span> : i === active ? l.words?.map((w, n) => <span class="w" key={n}>{w.text}</span>) : l.text}
                </button>
              : l.text || ' '}
          </li>
        ))}
      </ol>
      {synced && free && <Btn icon="mic" label="" cls="solid follow" onClick={() => setFree(false)}>{t('Suivre les paroles')}</Btn>}
    </div>
  );
}

const Upcoming = ({ ctx }: { ctx: Ctx }) =>
  ctx.state.queue.length ? <div class="upcoming"><p class="note">{t('Ensuite')}</p>{ctx.state.queue.slice(0, 2).map((c, i) => <span class="row-main" key={i}><Cover src={c.img} /><span class="names"><b>{c.title}</b><i>{c.artist}</i></span></span>)}</div> : null;

const ROW = 60;
export function QueueView({ ctx }: { ctx: Ctx }) {
  const q = ctx.state.queue;
  const [drag, setDrag] = useState<{ from: number; dy: number; y: number } | null>(null);
  if (!q.length) return <Empty title={t('La file est vide')} text={t('Cherche un titre ou ouvre un mix pour la remplir.')} />;
  const to = drag ? Math.max(0, Math.min(q.length - 1, drag.from + Math.round(drag.dy / ROW))) : -1;
  const move = (from: number, dest: number) => void run(ctx, { do: 'move', from, to: dest, key: q[from].k });
  const total = q.reduce((n, c) => n + c.dur, 0);
  const track = ctx.state.player.track;
  return (
    <div class={`view ${track ? 'stage' : ''}`}>
      {track && <aside><Cover src={track.img} cls="disc" /><b>{track.title}</b><i>{track.artist}</i>{track.by && <span class="note">{t('Ajouté par {n}', { n: track.by.tag })}</span>}</aside>}
      <div class="queue-side">
      <header class="head"><div><h1>{t('File')}</h1><p>{t('{n} titres', { n: q.length })} · {clock(total)}</p></div>
        <Btn icon="shuffle" label="" onClick={() => void run(ctx, { do: 'shuffle' })}>{t('Mélanger')}</Btn>
        <Btn icon="trash" label="" onClick={() => void run(ctx, { do: 'clear' })}>{t('Vider')}</Btn>
      </header>
      <ul class="rows queue">
        {q.map((c, i) => {
          const shift = !drag ? 0 : i === drag.from ? drag.dy : i > drag.from && i <= to ? -ROW : i < drag.from && i >= to ? ROW : 0;
          return (
            <li class={`row ${drag?.from === i ? 'held' : ''}`} key={`${c.k}-${i}`} style={shift ? { transform: `translateY(${shift}px)` } : undefined}>
              <span
                class="grip"
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ from: i, dy: 0, y: e.clientY }); }}
                onPointerMove={(e) => drag && setDrag({ ...drag, dy: e.clientY - drag.y })}
                onPointerUp={() => { if (drag && to !== drag.from) move(drag.from, to); setDrag(null); }}
                onPointerCancel={() => setDrag(null)}
              ><Icon n="grip" /></span>
              <button type="button" class="row-main" title={t('Lire maintenant')} onClick={() => void run(ctx, { do: 'jump', index: i, key: c.k })}>
                <Cover src={c.img} /><span class="names"><b>{c.title}</b><i>{c.artist}</i></span>
              </button>
              {c.by && <span class="by" title={t('Ajouté par {n}', { n: c.by.tag })}>{c.by.img ? <img class="face" src={`./${c.by.img}`} width={24} height={24} alt={t('Ajouté par {n}', { n: c.by.tag })} /> : c.by.tag}</span>}
              <span class="time">{c.dur ? clock(c.dur) : ''}</span>
              <Btn icon="up" label={t('Monter d’un rang')} disabled={i === 0} onClick={() => move(i, i - 1)} />
              <Btn icon="down" label={t('Descendre d’un rang')} disabled={i === q.length - 1} onClick={() => move(i, i + 1)} />
              <Btn icon="close" label={t('Retirer')} onClick={() => void run(ctx, { do: 'remove', index: i, key: c.k })} />
            </li>
          );
        })}
      </ul>
      </div>
    </div>
  );
}

export function LibraryView({ ctx, open }: { ctx: Ctx; open: (c: Collection) => void }) {
  const [lib, setLib] = useState<Library | null>(null);
  const [name, setName] = useState('');
  const refresh = () => void load<Library>(ctx, 'library').then((l) => l && setLib(l));
  useEffect(refresh, []);
  useEffect(() => {
    if (lib?.spotify.linked !== false) return;
    addEventListener('focus', refresh);
    return () => removeEventListener('focus', refresh);
  }, [lib]);
  if (!lib) return <div class="skeleton" aria-hidden="true"><span /><span /><span /><span /></div>;
  const shelf = (key: string, covers: Array<string | null>, title: string, sub: string, path: string, editable?: string) => (
    <button type="button" class="tile flat" key={key} onClick={() => open({ title, sub, cover: covers[0] ?? null, path, editable })}><Mosaic list={covers} /><span class="tile-text"><b>{title}</b><i>{sub}</i></span></button>
  );
  return (
    <div class="view">
      <section>
        <h2>{t('Playlists du serveur')}
          <form class="inline" onSubmit={async (e) => { e.preventDefault(); if (name.trim() && (await run(ctx, { do: 'playlist.create', name }))) { setName(''); refresh(); } }}>
            <input value={name} maxLength={60} placeholder={t('Nouvelle playlist')} aria-label={t('Nom de la playlist')} onInput={(e) => setName(e.currentTarget.value)} />
            <button type="submit" class="btn" disabled={!name.trim()}>{t('Créer')}</button>
          </form>
        </h2>
        <div class="tiles">
          {shelf('fav', [], t('Favoris'), t('{n} titres', { n: lib.favorites }), 'library/server/favorites')}
          {lib.playlists.map((p) => shelf(p.id, p.covers, p.name, `${t('{n} titres', { n: p.count })} · ${t('Par {n}', { n: p.by })}`, `library/server/${p.id}`, p.editable ? p.id : undefined))}
        </div>
      </section>
      <section>
        <h2>Spotify</h2>
        {lib.spotify.linked
          ? <div class="tiles">{shelf('liked', [], t('Titres likés'), 'Spotify', 'library/spotify/liked')}{lib.spotify.lists.map((p) => shelf(p.id, [p.cover], p.name, p.count === null ? 'Spotify' : t('{n} titres', { n: p.count }), `library/spotify/${p.id}`))}</div>
          : <div class="link-card"><p>{t('Retrouve tes playlists et tes titres likés ici.')}</p><Btn label="" cls="solid" onClick={() => lib.spotify.linked === false && openLink(lib.spotify.login)}>{t('Lier Spotify')}</Btn></div>}
      </section>
    </div>
  );
}

const SOURCES = [['', 'Spotify'], ['youtube', 'YouTube'], ['soundcloud', 'SoundCloud'], ['upload', '']] as const;

export function useSearch(q: string, src: string, ctx: Ctx): Card[] | null {
  const [tracks, setTracks] = useState<Card[] | null>(null);
  useEffect(() => {
    let on = true;
    setTracks(null);
    if (!q.trim() || src === 'upload') return;
    const id = setTimeout(() => {
      void call<{ tracks: Card[] }>(`search?${new URLSearchParams({ q: q.trim().slice(0, 300), src })}`).then((r) => on && setTracks(r.tracks), (err) => { if (on) { setTracks([]); toast(ctx, explain(err), true); } });
    }, 350);
    return () => {
      on = false;
      clearTimeout(id);
    };
  }, [q, src]);
  return tracks;
}

export function SearchView({ ctx, q }: { ctx: Ctx; q: string }) {
  const [src, setSrc] = useState('');
  const [busy, setBusy] = useState(false);
  const found = useSearch(q, src, ctx);
  const [mine, setMine] = useState<Card[]>([]);
  const give = async (file: File | undefined) => {
    if (!file || busy) return;
    if (file.size > 20 * 1024 * 1024) return toast(ctx, t('Fichier trop lourd : 20 Mo maximum.'), true);
    setBusy(true);
    try {
      const { tracks } = await upload(file);
      setMine((l) => [...tracks, ...l]);
      await addTracks(ctx, tracks.map((c) => c.k));
    } catch (err) {
      toast(ctx, explain(err), true);
    }
    setBusy(false);
  };
  return (
    <div class="view">
      <div class="seg" role="tablist">{SOURCES.map(([id, label]) => <button type="button" role="tab" key={id} aria-selected={src === id} onClick={() => setSrc(id)}>{label || t('Importer')}</button>)}</div>
      {src === 'upload' ? (
        <>
          <label class={`drop ${busy ? 'busy' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void give(e.dataTransfer?.files[0]); }}>
            <Icon n="upload" s={32} />
            <b>{busy ? t('Envoi en cours…') : t('Dépose un fichier audio ou choisis-en un')}</b>
            <span>{t('mp3, ogg, wav, flac ou m4a, 20 Mo maximum. Effacé après 24 h.')}</span>
            <input type="file" accept=".mp3,.ogg,.wav,.flac,.m4a,audio/*" disabled={busy} onChange={(e) => { void give(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
          </label>
          <ul class="rows">{mine.map((c) => <Row key={c.k} c={c} ctx={ctx} />)}</ul>
        </>
      ) : !q.trim() ? null : !found ? (
        <div class="skeleton rows" aria-hidden="true"><span /><span /><span /><span /></div>
      ) : found.length ? <ul class="rows">{found.map((c) => <Row key={c.k} c={c} ctx={ctx} />)}</ul> : <Empty title={t('Aucun résultat pour « {q} »', { q })} text={t('Essaie une autre source ou colle un lien.')} />}
    </div>
  );
}
