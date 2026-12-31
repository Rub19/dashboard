import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import './style.css';
import { call, connect, HubError, type Home, type State } from './api.js';
import { BattleView } from './battle.js';
import { setLang, t } from './i18n.js';
import { load, position, run, type Ctx, type Toast } from './store.js';
import { Btn, clock, Cover, Empty, Faces, Icon, Popover } from './ui.js';
import { CollectionView, HomeView, LibraryView, LyricsView, PlaylistMenu, QueueView, SearchView, type Collection } from './views.js';

const TABS = [['home', 'Accueil', 'home'], ['lyrics', 'Paroles', 'mic'], ['queue', 'File', 'list'], ['library', 'Bibliothèque', 'shelf'], ['battle', 'Duel', 'crown']] as const;
type Tab = (typeof TABS)[number][0];

function App() {
  const [state, setRaw] = useState<State | null>(null);
  const [fail, setFail] = useState('');
  const [lost, setLost] = useState(false);
  const [msg, setToast] = useState<Toast | null>(null);
  const [tab, setTab] = useState<Tab>('home');
  const [shelf, setShelf] = useState<Collection | null>(null);
  const [q, setQ] = useState('');
  const [home, setHome] = useState<Home | null>(null);
  const [panel, setPanel] = useState(false);
  const at = useRef(0);
  const last = useRef<State | null>(null);
  const setState = (s: State) => {
    at.current = performance.now();
    last.current = { ...s, queue: s.queue ?? last.current?.queue ?? [] };
    setRaw(last.current);
  };

  useEffect(() => {
    let on = true;
    let timer = 0;
    const loop = async () => {
      try {
        const s = await call<State>(`state?rev=${last.current?.rev ?? ''}`);
        if (!on) return;
        setState(s);
        setLost(false);
        setFail('');
      } catch (err) {
        if (!on) return;
        const m = err instanceof HubError ? err.message : '';
        if (['guild', 'disabled', 'session'].includes(m)) setFail(m);
        else setLost(true);
      }
      timer = window.setTimeout(loop, document.hidden ? 4000 : last.current?.battle ? 700 : 1000);
    };
    connect()
      .then((locale) => {
        setLang(locale);
        return loop();
      })
      .catch((err) => {
        setLang(navigator.language);
        setFail(err instanceof HubError ? err.message : 'server');
      });
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, []);

  const ctx = state ? ({ state, at: at.current, setState, setToast } satisfies Ctx) : null;
  const ready = Boolean(ctx);
  useEffect(() => {
    if (ctx && tab === 'home' && !shelf && !q) void load<Home>(ctx, 'home').then((h) => h && setHome(h));
  }, [ready, tab, shelf]);
  const live = useRef(ctx);
  live.current = ctx;
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const c = live.current;
      if (!c || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, select, button, [role=dialog]')) return;
      if (e.key === '/') document.querySelector<HTMLInputElement>('.top .search input')?.focus();
      else if (e.key === ' ' && c.state.me.same && c.state.player.track) void run(c, { do: c.state.player.status === 'PLAYING' ? 'pause' : 'resume' });
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, []);
  const phase = state?.battle?.phase;
  useEffect(() => {
    if (phase === 'pick') setTab('battle');
  }, [phase]);

  if (fail) {
    const copy: Record<string, [string, string]> = {
      outside: ['Ouvre le lecteur depuis Discord', 'Rejoins un salon vocal, puis envoie /music player sur ton serveur.'],
      dm: ['Ouvre le lecteur depuis Discord', 'Le lecteur fonctionne sur un serveur, pas en message privé.'],
      disabled: ['Le module musique est désactivé ici', 'Un administrateur peut l’activer avec /module.'],
    };
    const [title, text] = copy[fail] ?? ['Impossible d’ouvrir le lecteur', 'Action impossible pour le moment.'];
    return <main class="gate"><span class="mark">ETHONE</span><Empty title={t(title)} text={t(text)}>{!copy[fail] && <Btn label="" cls="solid" onClick={() => location.reload()}>{t('Réessayer')}</Btn>}</Empty></main>;
  }
  if (!ctx || !state) return <main class="gate" aria-busy="true"><span class="mark pulse">ETHONE</span></main>;

  const go = (to: Tab) => {
    setTab(to);
    setShelf(null);
    setQ('');
  };
  const cover = state.player.track?.img;
  return (
    <div class="app">
      <div class="backdrop" aria-hidden="true">{cover && <img key={cover} src={`./${cover}`} alt="" />}</div>
      <header class="top">
        <nav aria-label="Etho">
          {TABS.map(([id, label, icon]) => (
            <button type="button" key={id} class={tab === id && !q ? 'tab on' : 'tab'} aria-current={tab === id && !q ? 'page' : undefined} onClick={() => go(id)}>
              <Icon n={icon} /><span>{t(label)}</span>{id === 'queue' && state.queue.length > 0 && <em>{state.queue.length}</em>}{id === 'battle' && state.battle && <em class="dot" />}
            </button>
          ))}
        </nav>
        <label class="search"><Icon n="search" /><input type="search" value={q} maxLength={300} placeholder={t('Rechercher un titre ou coller un lien')} aria-label={t('Rechercher un titre ou coller un lien')} onInput={(e) => setQ(e.currentTarget.value)} /></label>
        <Faces list={state.listeners} />
        <span class="anchor"><Btn icon="gear" label={t('Réglages')} on={panel} onClick={() => setPanel(true)} /><Settings ctx={ctx} open={panel} close={() => setPanel(false)} /></span>
      </header>
      <main key={q ? 'q' : shelf?.path ?? tab}>
        {q ? <SearchView ctx={ctx} q={q} /> : shelf ? <CollectionView ctx={ctx} c={shelf} back={() => setShelf(null)} /> : tab === 'home' ? <HomeView ctx={ctx} home={home} open={setShelf} /> : tab === 'lyrics' ? <LyricsView ctx={ctx} /> : tab === 'queue' ? <QueueView ctx={ctx} /> : tab === 'library' ? <LibraryView ctx={ctx} open={setShelf} /> : <BattleView ctx={ctx} />}
      </main>
      <Player ctx={ctx} />
      <div class="toasts" role="status">{lost ? <span class="toast bad">{t('Connexion perdue, nouvelle tentative…')}</span> : msg && <span class={`toast ${msg.bad ? 'bad' : ''}`}>{msg.text}{msg.undo && <button type="button" onClick={() => { setToast(null); msg.undo?.(); }}>{t('Annuler')}</button>}</span>}</div>
    </div>
  );
}

function Settings({ ctx, open, close }: { ctx: Ctx; open: boolean; close: () => void }) {
  const s = ctx.state.settings;
  const [roles, setRoles] = useState<Array<{ id: string; name: string }>>([]);
  const admin = ctx.state.me.admin;
  useEffect(() => {
    if (open && admin) void load<{ roles: typeof roles }>(ctx, 'roles').then((r) => setRoles(r?.roles ?? []));
  }, [open]);
  const rows = [['stay', 'Rester 24 h/24', 'Le bot garde le salon vocal, même vide.'], ['autoplay', 'Lecture automatique', 'Des titres proches prennent la suite quand la file se termine.'], ['autoShuffle', 'Mélange automatique', 'Les playlists ajoutées arrivent déjà mélangées.'], ['voiceStatus', 'Statut du salon vocal', 'Affiche le titre en cours sous le nom du salon.'], ['maxBitrate', 'Débit maximal', 'Monte la qualité du salon au maximum du serveur.']] as const;
  return (
    <Popover open={open} close={close} label={t('Réglages')} cls="wide">
      <h2>{t('Réglages')}</h2>
      {rows.map(([k, label, help]) => (
        <label class="switch" key={k}><span><b>{t(label)}</b><i>{t(help)}</i></span><input type="checkbox" role="switch" checked={s[k]} disabled={!ctx.state.me.admin} onChange={(e) => void run(ctx, { do: 'settings', [k]: e.currentTarget.checked })} /></label>
      ))}
      <label class="slide"><span>{t('Volume de départ')}</span><input type="range" min={1} max={100} value={s.volume} style={{ '--v': `${s.volume}%` }} disabled={!admin} onChange={(e) => void run(ctx, { do: 'settings', volume: Number(e.currentTarget.value) })} /><output>{s.volume} %</output></label>
      {admin && <label class="switch"><span><b>{t('Rôle DJ')}</b><i>{t('Seul ce rôle contrôle la musique.')}</i></span><select value={s.dj ?? ''} onChange={(e) => void run(ctx, { do: 'settings', dj: e.currentTarget.value || null })}><option value="">{t('Tout le monde')}</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
      {!admin && <p class="note">{t('Il faut « Gérer le serveur » pour changer ces réglages.')}</p>}
    </Popover>
  );
}

let presets: Array<{ id: string; label: string; group: string }> | null = null;
function Filters({ ctx, open, close }: { ctx: Ctx; open: boolean; close: () => void }) {
  const [, redraw] = useState(0);
  const f = ctx.state.player.filter ?? { preset: null, bass: 0, treble: 0 };
  useEffect(() => {
    if (open && !presets) void load<{ presets: NonNullable<typeof presets> }>(ctx, 'filters').then((r) => { presets = r?.presets ?? null; redraw(1); });
  }, [open]);
  const set = (patch: object) => void run(ctx, { do: 'filter', ...patch });
  return (
    <Popover open={open} close={close} label={t('Filtres')} cls="wide up">
      <h2>{t('Filtres')}<Btn label="" onClick={() => set({ preset: null, bass: 0, treble: 0 })}>{t('Réinitialiser')}</Btn></h2>
      {([['vitesse', 'Vitesse'], ['espace', 'Espace'], ['son', 'Son']] as const).map(([g, label]) => (
        <fieldset key={g}><legend>{t(label)}</legend>{presets?.filter((p) => p.group === g).map((p) => <button type="button" key={p.id} class={`chip ${f.preset === p.id ? 'on' : ''}`} aria-pressed={f.preset === p.id} onClick={() => set({ preset: f.preset === p.id ? null : p.id })}>{p.label}</button>)}</fieldset>
      ))}
      {([['bass', 'Basses'], ['treble', 'Aigus']] as const).map(([k, label]) => <label class="slide" key={k}><span>{t(label)}</span><input type="range" min={-6} max={6} step={1} value={f[k]} onChange={(e) => set({ [k]: Number(e.currentTarget.value) })} /><output>{f[k] > 0 ? '+' : ''}{f[k]} dB</output></label>)}
    </Popover>
  );
}

function Player({ ctx }: { ctx: Ctx }) {
  const p = ctx.state.player;
  const [, tick] = useState(0);
  const [hold, setHold] = useState<number | null>(null);
  const [vol, setVol] = useState<number | null>(null);
  const [menu, setMenu] = useState<'' | 'fav' | 'filters'>('');
  useEffect(() => {
    if (p.status !== 'PLAYING') return;
    const id = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [p.status]);
  const off = !ctx.state.me.same;
  const pos = hold ?? position(ctx);
  const next = { OFF: 'QUEUE', QUEUE: 'SONG', SONG: 'OFF' } as const;
  const volume = vol ?? (p.muted ? 0 : p.volume);
  const pct = p.dur ? (pos / p.dur) * 100 : 0;
  return (
    <footer class="player">
      <div class="now">
        <Cover src={p.track?.img ?? null} />
        <span class="names"><b>{p.track?.title ?? t('Rien ne joue')}</b><i>{p.track?.artist ?? (off ? t('Rejoins un salon vocal pour écouter.') : '')}</i></span>
        {p.track && <span class="anchor"><Btn icon="heart" label={t('Ajouter aux favoris')} on={p.fav} onClick={() => setMenu('fav')} /><PlaylistMenu ctx={ctx} open={menu === 'fav'} close={() => setMenu('')} keys={[p.track.k]} fav={p.fav} /></span>}
      </div>
      <div class="transport">
        <div class="keys">
          <Btn icon="shuffle" label={t('Mélanger')} disabled={off || ctx.state.queue.length < 2} onClick={() => void run(ctx, { do: 'shuffle' })} />
          <Btn icon="prev" label={t('Précédent')} disabled={off} onClick={() => void run(ctx, { do: 'previous' })} />
          <Btn icon={p.status === 'PLAYING' ? 'pause' : 'play'} label={p.status === 'PLAYING' ? t('Pause') : t('Lecture')} cls="main" disabled={off || !p.track} onClick={() => void run(ctx, { do: p.status === 'PLAYING' ? 'pause' : 'resume' })} />
          <Btn icon="next" label={t('Suivant')} disabled={off || !p.track} onClick={() => void run(ctx, { do: 'skip' })} />
          <Btn icon="repeat" label={t(p.repeat === 'OFF' ? 'Répétition désactivée' : p.repeat === 'QUEUE' ? 'Répéter la file' : 'Répéter le titre')} on={p.repeat !== 'OFF'} cls={p.repeat === 'SONG' ? 'one' : ''} disabled={off} onClick={() => void run(ctx, { do: 'repeat', to: next[p.repeat] })} />
        </div>
        <div class="seek">
          <span>{clock(pos)}</span>
          <input type="range" min={0} max={Math.max(1, Math.floor(p.dur))} value={Math.floor(pos)} style={{ '--v': `${pct}%` }} aria-label={t('Progression')} aria-valuetext={clock(pos)} disabled={off || !p.canSeek} onInput={(e) => setHold(Number(e.currentTarget.value))} onChange={async (e) => { await run(ctx, { do: 'seek', to: Number(e.currentTarget.value) }); setHold(null); }} />
          <span>{p.dur ? clock(p.dur) : '∞'}</span>
        </div>
      </div>
      <div class="side-keys">
        <span class="anchor"><Btn icon="tune" label={t('Filtres')} on={Boolean(p.filter && (p.filter.preset || p.filter.bass || p.filter.treble))} disabled={off} onClick={() => setMenu('filters')} /><Filters ctx={ctx} open={menu === 'filters'} close={() => setMenu('')} /></span>
        <Btn icon={p.muted ? 'mute' : 'volume'} label={t('Couper le son')} on={p.muted} disabled={off} onClick={() => void run(ctx, { do: 'mute' })} />
        <input class="vol" type="range" min={0} max={100} value={volume} style={{ '--v': `${volume}%` }} aria-label={t('Volume')} disabled={off} onInput={(e) => setVol(Number(e.currentTarget.value))} onChange={async (e) => { await run(ctx, { do: 'volume', to: Number(e.currentTarget.value) }); setVol(null); }} />
      </div>
    </footer>
  );
}

render(<App />, document.getElementById('app')!);
