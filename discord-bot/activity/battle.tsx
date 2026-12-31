import { useEffect, useRef, useState } from 'preact/hooks';
import type { Battle, Card, PickView, Side } from './api.js';
import { t } from './i18n.js';
import { run, toast, type Ctx } from './store.js';
import { addTracks, Btn, clock, Cover, Empty, Face, Faces, Icon } from './ui.js';
import { useSearch } from './views.js';

const seatName = (b: Battle, id: string) => b.seats.find((s) => s.id === id)?.name ?? '…';

function useLeft(b: Battle): number {
  const [, tick] = useState(0);
  const skew = useRef(0);
  useEffect(() => {
    skew.current = b.now - Date.now();
  }, [b.now]);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, []);
  return Math.max(0, Math.ceil((b.deadline - Date.now() - skew.current) / 1000));
}

const Crowns = ({ n }: { n: number }) => <span class="crowns" aria-label={`${n}`}>{Array.from({ length: n }, (_, i) => <Icon key={i} n="crown" s={16} />)}</span>;

export function BattleView({ ctx }: { ctx: Ctx }) {
  const b = ctx.state.battle;
  if (!b) {
    return (
      <div class="view battle-intro">
        <h1>{t('Prends l’enceinte')}</h1>
        <p>{t('Trois manches, un thème chacune. Choisis ton titre en secret, le salon vote, le meilleur garde l’enceinte.')}</p>
        <Btn icon="crown" label="" cls="solid xl" disabled={!ctx.state.me.same} onClick={() => void run(ctx, { do: 'battle.open' })}>{t('Ouvrir un duel')}</Btn>
        {!ctx.state.me.voice && <p class="note">{t('Rejoins un salon vocal pour écouter.')}</p>}
      </div>
    );
  }
  const boss = b.hostId === ctx.state.me.id || ctx.state.me.admin;
  return (
    <div class={`view battle ${b.phase}`}>
      {b.phase === 'lobby' ? <Lobby ctx={ctx} b={b} boss={boss} /> : b.phase === 'pick' ? <PickPhase ctx={ctx} b={b} /> : b.phase === 'results' ? <Results ctx={ctx} b={b} boss={boss} /> : <Duel ctx={ctx} b={b} />}
      {boss && b.phase !== 'results' && <Btn icon="close" label={t('Fermer')} cls="corner" onClick={() => void run(ctx, { do: 'battle.close' })} />}
    </div>
  );
}

function Seats({ b, locks }: { b: Battle; locks?: boolean }) {
  return (
    <ul class="seats">
      {b.seats.map((s) => (
        <li key={s.id} class={locks && b.locked.includes(s.id) ? 'locked' : ''}>
          <Face p={{ name: s.name, img: s.avatar }} size={64} /><b>{s.name}</b><Crowns n={s.crowns} />{locks && b.locked.includes(s.id) && <Icon n="check" s={18} />}
        </li>
      ))}
    </ul>
  );
}

function Lobby({ ctx, b, boss }: { ctx: Ctx; b: Battle; boss: boolean }) {
  const seated = b.seats.some((s) => s.id === ctx.state.me.id);
  return (
    <>
      <h1>{t('Prends l’enceinte')}</h1>
      <Seats b={b} />
      <div class="bar center">
        <Btn label="" cls={seated ? '' : 'solid'} onClick={() => void run(ctx, { do: seated ? 'battle.leave' : 'battle.sit' })}>{seated ? t('Quitter') : t('Participer')}</Btn>
        {boss && <Btn icon="play" label="" cls="solid" disabled={b.seats.length < 2} onClick={() => void run(ctx, { do: 'battle.start' })}>{t('Lancer')}</Btn>}
      </div>
      <p class="note">{b.seats.length < 2 ? t('Il faut au moins 2 joueurs.') : boss ? '' : t('L’hôte lance la partie.')}</p>
    </>
  );
}

function PickPhase({ ctx, b }: { ctx: Ctx; b: Battle }) {
  const left = useLeft(b);
  const [q, setQ] = useState('');
  const [choice, setChoice] = useState<Card | null>(null);
  const [start, setStart] = useState(0);
  const found = useSearch(q, '', ctx);
  const playing = b.seats.some((s) => s.id === ctx.state.me.id);
  useEffect(() => {
    setChoice(null);
    setQ('');
  }, [b.round]);
  return (
    <>
      <p class="round">{t('Manche {n} sur 3', { n: b.round })}</p>
      <h1>{t(b.theme)}</h1>
      <p class="timer">{left}</p>
      {!playing ? <p>{t('Les joueurs choisissent leur titre')}</p> : b.mine && !choice ? (
        <div class="chosen"><Cover src={b.mine.track.img} cls="big" /><div><b>{b.mine.track.title}</b><i>{b.mine.track.artist}</i><p class="note">{t('Choix validé')}</p></div><Btn label="" onClick={() => setChoice(b.mine!.track)}>{t('Changer de titre')}</Btn></div>
      ) : choice ? (
        <div class="chosen col">
          <div class="chosen"><Cover src={choice.img} cls="big" /><div><b>{choice.title}</b><i>{choice.artist}</i></div><Btn icon="close" label={t('Annuler')} onClick={() => setChoice(null)} /></div>
          {choice.dur > 20 && <label class="slide"><span>{t('Début de l’extrait')}</span><input type="range" min={0} max={choice.dur - 20} value={start} onInput={(e) => setStart(Number(e.currentTarget.value))} /><output>{clock(start)}</output></label>}
          <Btn icon="check" label="" cls="solid xl" onClick={async () => { if (await run(ctx, { do: 'battle.pick', key: choice.k, start })) setChoice(null); }}>{t('Valider')}</Btn>
        </div>
      ) : (
        <div class="picker">
          <label class="search"><Icon n="search" /><input value={q} maxLength={300} placeholder={t('Choisis ton titre en secret')} aria-label={t('Choisis ton titre en secret')} onInput={(e) => setQ(e.currentTarget.value)} /></label>
          <ul class="rows">{(found ?? []).slice(0, 8).map((c) => <li class="row" key={c.k}><button type="button" class="row-main" onClick={() => { setChoice(c); setStart(Math.max(0, Math.floor(c.dur / 3))); }}><Cover src={c.img} /><span class="names"><b>{c.title}</b><i>{c.artist}</i></span></button><span class="time">{clock(c.dur)}</span></li>)}</ul>
        </div>
      )}
      <Seats b={b} locks />
    </>
  );
}

function Duel({ ctx, b }: { ctx: Ctx; b: Battle }) {
  const left = useLeft(b);
  const d = b.duel;
  const me = ctx.state.me.id;
  if (b.roundWinner) return <div class="verdict"><Icon n="crown" s={64} /><h1>{t('{n} remporte la manche', { n: seatName(b, b.roundWinner) })}</h1></div>;
  if (!d) return null;
  const inDuel = me === d.holder.userId || me === d.challengerId;
  const mine: Side | null = d.votes.holder.includes(me) ? 'holder' : d.votes.challenger.includes(me) ? 'challenger' : null;
  const open = b.phase === 'duel' && d.stage !== 'holder';
  const side = (s: Side, p: PickView | null) => {
    const playing = b.phase === 'duel' && (d.stage === s || d.stage === 'vote');
    return (
      <div class={`side ${s} ${playing ? 'live' : ''} ${b.phase === 'verdict' ? (d.winner === s ? 'won' : 'lost') : ''}`}>
        {p && <img class="wall" src={p.track.img ? `./${p.track.img}` : undefined} alt="" />}
        <div class="side-in">
          <p class="round">{t(s === 'holder' ? 'Il tient l’enceinte' : 'Challenger')}{s === 'holder' && d.streak > 1 && <em class="streak">×{d.streak}</em>}</p>
          <h2>{seatName(b, p?.userId ?? d.challengerId)}</h2>
          {p && <><Cover src={p.track.img} cls="big" /><b>{p.track.title}</b><i>{p.track.artist}</i></>}
          {open && !inDuel && <Btn label="" cls="solid xl" on={mine === s} onClick={() => void run(ctx, { do: 'battle.vote', side: s })}>{mine === s ? t('Vote pris') : t('Voter')}</Btn>}
          <Faces list={d.votes[s].map((id) => ctx.state.listeners.find((l) => l.id === id) ?? { id, name: '?', img: null })} />
          {b.phase === 'verdict' && <strong class="score">{d.votes[s].length}</strong>}
        </div>
      </div>
    );
  };
  return (
    <>
      <div class="arena">{side('holder', d.holder)}{side('challenger', d.challenger)}<p class="timer">{b.phase === 'verdict' ? <Icon n="crown" s={32} /> : left}</p></div>
      <p class="note">{b.phase === 'verdict' ? t('{n} garde l’enceinte', { n: seatName(b, d.winner === 'challenger' ? d.challengerId : d.holder.userId) }) : inDuel ? t('Tu joues ce duel : pas de vote.') : open ? (d.stage === 'vote' && left <= 5 ? t('Derniers votes') : t('À toi de voter')) : t(b.theme)}</p>
    </>
  );
}

function Results({ ctx, b, boss }: { ctx: Ctx; b: Battle; boss: boolean }) {
  const best = b.standings[0]?.crowns ?? 0;
  const champs = b.standings.filter((s) => s.crowns === best && best > 0);
  const keys = [...new Set(b.setlist.map((p) => p.track.k))];
  return (
    <>
      <p class="round">{champs.length > 1 ? t('Égalité') : t('Champion')}</p>
      <h1 class="champ">{champs.map((s) => seatName(b, s.id)).join(' · ') || t('Égalité')}</h1>
      <ol class="podium">{b.standings.map((s) => { const p = b.seats.find((x) => x.id === s.id)!; return <li key={s.id}><Face p={{ name: p.name, img: p.avatar }} size={48} /><b>{p.name}</b><Crowns n={s.crowns} /></li>; })}</ol>
      {b.longestHold && b.longestHold.count > 1 && <p>{t('Plus longue série : {n}, {c}', { n: seatName(b, b.longestHold.userId), c: b.longestHold.count })}</p>}
      {b.closest && b.closest.votes[1] > 0 && <p>{t('Duel le plus serré : {a} contre {b}, {x} à {y}', { a: seatName(b, b.closest.winnerId), b: seatName(b, b.closest.loserId), x: b.closest.votes[0], y: b.closest.votes[1] })}</p>}
      {b.upset && <p>{t('Plus gros renversement : {n} casse une série de {c}', { n: seatName(b, b.upset.userId), c: b.upset.count })}</p>}
      {keys.length > 0 && (
        <section>
          <h2>{t('Les titres joués')}</h2>
          <div class="bar center">
            <Btn icon="plus" label="" cls="solid" onClick={() => void addTracks(ctx, keys)}>{t('Ajouter à la file')}</Btn>
            <Btn icon="shelf" label="" onClick={async () => { if (await run(ctx, { do: 'playlist.create', name: `${t('Prends l’enceinte')} ${new Date().toLocaleDateString()}`.slice(0, 60), keys })) toast(ctx, t('Enregistré')); }}>{t('Enregistrer en playlist')}</Btn>
            {boss && <Btn icon="crown" label="" onClick={async () => { if (await run(ctx, { do: 'battle.close' })) await run(ctx, { do: 'battle.open' }); }}>{t('Rejouer')}</Btn>}
            {boss && <Btn icon="close" label="" onClick={() => void run(ctx, { do: 'battle.close' })}>{t('Fermer')}</Btn>}
          </div>
          <ul class="rows">{b.setlist.map((p, i) => <li class="row" key={i}><Cover src={p.track.img} /><span class="names"><b>{p.track.title}</b><i>{p.track.artist}</i></span><span class="time">{seatName(b, p.userId)}</span></li>)}</ul>
        </section>
      )}
      {!keys.length && <><Empty title={t('Cette liste est vide.')} />{boss && <Btn label="" onClick={() => void run(ctx, { do: 'battle.close' })}>{t('Fermer')}</Btn>}</>}
    </>
  );
}
