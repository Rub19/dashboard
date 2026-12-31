"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useDocTitle } from "@/lib/siteLang";
import { useT, type T } from "../i18n";
import Message, { hex, Post } from "./Message";
import { decodeScript, encodeScript, findIssues, fromEmoji, getAt, measure, moveAt, removeAt, setAt, toEmoji, update, type CollapseNode, type Embed, type GalleryNode, type InnerNode, type Issue, type LinkButton, type MenuItem, type MenuNode, type Path, type RowNode, type Script, type SectionNode, type TopNode } from "./script";
import { BLANK, templates } from "./templates";

const DRAFT = "ethone-bot-message";
const URL_START = "https://";
type Edit = { t: T; script: Script; path: Path; put: (path: Path, value: unknown, keep?: boolean) => void; change: (next: Script, select?: Path) => void };

const newLink = (t: T): LinkButton => ({ type: 2, style: 5, label: t("Bouton"), url: URL_START });
const newItem = (t: T): MenuItem => ({ type: 26, style: 3, label: t("Lien"), url: URL_START });
const newMenu = (t: T): MenuNode => ({ type: 25, groups: [{ components: [newItem(t)] }] });

function makers(t: T, place: "root" | "box" | "inner"): { name: string; make: () => TopNode }[] {
  const list: { name: string; make: () => TopNode; at?: string[] }[] = [
    { name: t("Conteneur"), at: ["root"], make: () => ({ type: 17, accent_color: 0xffc53d, components: [{ type: 10, content: t("Nouveau texte") }] }) },
    { name: t("Texte"), make: () => ({ type: 10, content: t("Nouveau texte") }) },
    { name: t("Texte et vignette"), make: () => ({ type: 9, components: [{ type: 10, content: t("Nouveau texte") }], accessory: { type: 11, media: { url: "{server.icon}" } } }) },
    { name: t("Images"), make: () => ({ type: 12, items: [{ media: { url: "{server.icon}" } }] }) },
    { name: t("Séparateur"), make: () => ({ type: 14, divider: true, spacing: 1 }) },
    { name: t("Boutons"), make: () => ({ type: 1, components: [newLink(t)] }) },
    { name: t("Blocs repliables"), at: ["root", "box"], make: () => ({ type: 24, items: [{ label: t("Titre du bloc"), expanded: true, components: [{ type: 10, content: t("Nouveau texte") }] }] }) },
  ];
  return list.filter((m) => !m.at || m.at.includes(place));
}

function Field({ label, value, onChange, max, area, placeholder }: { label: string; value?: string; onChange: (v: string) => void; max: number; area?: boolean; placeholder?: string }) {
  const common = { value: value ?? "", maxLength: max, placeholder };
  return (
    <label className="ed-field">
      <span>{label}{area && <small>{(value ?? "").length} / {max}</small>}</span>
      {area ? <textarea {...common} rows={5} onChange={(e) => onChange(e.target.value)} /> : <input {...common} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );
}

function ColorField({ t, value, onChange }: { t: T; value?: number | null; onChange: (v: number | undefined) => void }) {
  return (
    <div className="ed-row">
      <label className="ed-field">
        <span>{t("Couleur de la bordure")}</span>
        <input type="color" value={hex(value ?? 0x3f4147)} onChange={(e) => onChange(parseInt(e.target.value.slice(1), 16))} />
      </label>
      {value != null && <Button onClick={() => onChange(undefined)}>{t("Retirer la couleur")}</Button>}
    </div>
  );
}

function Button({ onClick, children, danger, disabled }: { onClick: () => void; children: ReactNode; danger?: boolean; disabled?: boolean }) {
  return <button type="button" className={`et-btn ghost small ${danger ? "danger" : ""}`} onClick={onClick} disabled={disabled}>{children}</button>;
}

function AddBar({ edit, at, place }: { edit: Edit; at: Path; place: "root" | "box" | "inner" }) {
  const { t, script, change } = edit;
  const list = (getAt(script, at) as unknown[]) ?? [];
  return (
    <div className="ed-part">
      <h3>{t("Ajouter")}</h3>
      <div className="ed-row">
        {makers(t, place).map((m) => <Button key={m.name} onClick={() => change(setAt(script, at, [...list, m.make()]), [...at, list.length])}>{m.name}</Button>)}
      </div>
    </div>
  );
}

function LinkFields({ edit, at, node, more }: { edit: Edit; at: Path; node: LinkButton | MenuItem; more?: ReactNode }) {
  const { t, put } = edit;
  return (
    <div className="ed-part">
      <Field label={t("Texte du bouton")} value={node.label} max={80} onChange={(v) => put([...at, "label"], v, true)} />
      <Field label={t("Lien")} value={node.url} max={2048} placeholder={URL_START} onChange={(v) => put([...at, "url"], v, true)} />
      <Field label={t("Emoji")} value={fromEmoji(node.emoji)} max={100} onChange={(v) => put([...at, "emoji"], toEmoji(v))} />
      {node.type === 26 && <Field label={t("Description")} value={node.description} max={100} onChange={(v) => put([...at, "description"], v)} />}
      {more}
    </div>
  );
}

function ControlFields({ edit, at, node }: { edit: Edit; at: Path; node: LinkButton | MenuNode }) {
  const { t, script, put, change } = edit;
  if (node.type === 2) return <LinkFields edit={edit} at={at} node={node} />;
  return (
    <>
      {node.groups.map((g, i) => {
        const items: Path = [...at, "groups", i, "components"];
        return (
          <div key={i} className="ed-part">
            <Field label={t("Titre du groupe")} value={g.label} max={80} onChange={(v) => put([...at, "groups", i, "label"], v)} />
            {g.components.map((c, j) => <LinkFields key={j} edit={edit} at={[...items, j]} node={c} more={(g.components.length > 1 || node.groups.length > 1) && <div className="ed-row"><Button danger onClick={() => change(removeAt(script, g.components.length > 1 ? [...items, j] : [...at, "groups", i]))}>{t("Retirer ce lien")}</Button></div>} />)}
            <div className="ed-row"><Button disabled={g.components.length >= 8} onClick={() => put(items, [...g.components, newItem(t)])}>{t("Ajouter un lien")}</Button></div>
          </div>
        );
      })}
      <div className="ed-row"><Button disabled={node.groups.length >= 8} onClick={() => put([...at, "groups"], [...node.groups, { components: [newItem(t)] }])}>{t("Ajouter un groupe")}</Button></div>
    </>
  );
}

function RowFields({ edit, node }: { edit: Edit; node: RowNode }) {
  const { t, script, path, put, change } = edit;
  const at: Path = [...path, "components"];
  return (
    <>
      {node.components.map((c, i) => (
        <div key={i}>
          <ControlFields edit={edit} at={[...at, i]} node={c} />
          {node.components.length > 1 && <div className="ed-row"><Button danger onClick={() => change(removeAt(script, [...at, i]))}>{t("Retirer ce bouton")}</Button></div>}
        </div>
      ))}
      <div className="ed-row">
        <Button disabled={node.components.length >= 5} onClick={() => put(at, [...node.components, newLink(t)])}>{t("Ajouter un bouton")}</Button>
        <Button disabled={node.components.length >= 5} onClick={() => put(at, [...node.components, newMenu(t)])}>{t("Ajouter un menu •••")}</Button>
      </div>
    </>
  );
}

function SectionFields({ edit, node }: { edit: Edit; node: SectionNode }) {
  const { t, script, path, put, change } = edit;
  const texts: Path = [...path, "components"];
  const side: Path = [...path, "accessory"];
  const kinds: Record<string, () => SectionNode["accessory"]> = { 11: () => ({ type: 11, media: { url: "{server.icon}" } }), 2: () => newLink(t), 25: () => newMenu(t) };
  return (
    <>
      {node.components.map((c, i) => (
        <div key={i} className="ed-part">
          <Field area label={t("Texte")} value={c.content} max={4000} onChange={(v) => put([...texts, i, "content"], v, true)} />
          {node.components.length > 1 && <div className="ed-row"><Button danger onClick={() => change(removeAt(script, [...texts, i]))}>{t("Retirer ce texte")}</Button></div>}
        </div>
      ))}
      <div className="ed-row"><Button disabled={node.components.length >= 3} onClick={() => put(texts, [...node.components, { type: 10, content: t("Nouveau texte") }])}>{t("Ajouter un texte")}</Button></div>
      <label className="ed-field">
        <span>{t("À droite du texte")}</span>
        <select className="et-select" value={node.accessory.type} onChange={(e) => put(side, kinds[e.target.value]())}>
          <option value={11}>{t("Vignette")}</option>
          <option value={2}>{t("Bouton")}</option>
          <option value={25}>{t("Menu •••")}</option>
        </select>
      </label>
      {node.accessory.type === 11 ? <ImageFields edit={edit} at={side} node={node.accessory} /> : <ControlFields edit={edit} at={side} node={node.accessory} />}
    </>
  );
}

function ImageFields({ edit, at, node }: { edit: Edit; at: Path; node: { media: { url: string }; description?: string } }) {
  const { t, put } = edit;
  return (
    <>
      <Field label={t("Adresse de l’image")} value={node.media.url} max={2048} placeholder={URL_START} onChange={(v) => put([...at, "media", "url"], v, true)} />
      <Field label={t("Description de l’image")} value={node.description} max={1024} onChange={(v) => put([...at, "description"], v)} />
    </>
  );
}

function GalleryFields({ edit, node }: { edit: Edit; node: GalleryNode }) {
  const { t, script, path, put, change } = edit;
  const at: Path = [...path, "items"];
  return (
    <>
      {node.items.map((it, i) => (
        <div key={i} className="ed-part">
          <ImageFields edit={edit} at={[...at, i]} node={it} />
          {node.items.length > 1 && <div className="ed-row"><Button danger onClick={() => change(removeAt(script, [...at, i]))}>{t("Retirer cette image")}</Button></div>}
        </div>
      ))}
      <div className="ed-row"><Button disabled={node.items.length >= 10} onClick={() => put(at, [...node.items, { media: { url: URL_START } }])}>{t("Ajouter une image")}</Button></div>
    </>
  );
}

function CollapseFields({ edit, node }: { edit: Edit; node: CollapseNode }) {
  const { t, script, path, put, change } = edit;
  const at: Path = [...path, "items"];
  return (
    <>
      {node.items.map((it, i) => (
        <div key={i} className="ed-part">
          <Field label={t("Titre du bloc")} value={it.label} max={100} onChange={(v) => put([...at, i, "label"], v, true)} />
          <Field label={t("Description")} value={it.description} max={100} onChange={(v) => put([...at, i, "description"], v)} />
          <label className="ed-check"><input type="checkbox" checked={!!it.expanded} onChange={(e) => put([...at, i, "expanded"], e.target.checked || undefined)} />{t("Ouvert au départ")}</label>
          <AddBar edit={edit} at={[...at, i, "components"]} place="inner" />
          {node.items.length > 1 && <div className="ed-row"><Button danger onClick={() => change(removeAt(script, [...at, i]))}>{t("Retirer ce bloc")}</Button></div>}
        </div>
      ))}
      <div className="ed-row"><Button disabled={node.items.length >= 10} onClick={() => put(at, [...node.items, { label: t("Titre du bloc"), components: [{ type: 10, content: t("Nouveau texte") } satisfies InnerNode] }])}>{t("Ajouter un bloc")}</Button></div>
    </>
  );
}

function EmbedFields({ edit, node }: { edit: Edit; node: Embed }) {
  const { t, script, path, put, change } = edit;
  const at = (...k: Path): Path => [...path, ...k];
  const fields = node.fields ?? [];
  const whole = (key: "author" | "footer", name: string, v: string) => put(at(key), v ? { ...node[key], [name]: v } : undefined);
  return (
    <>
      <ColorField t={t} value={node.color} onChange={(v) => put(at("color"), v)} />
      <Field label={t("Titre")} value={node.title} max={256} onChange={(v) => put(at("title"), v)} />
      <Field label={t("Lien du titre")} value={node.url} max={2048} placeholder={URL_START} onChange={(v) => put(at("url"), v)} />
      <Field area label={t("Texte")} value={node.description} max={4096} onChange={(v) => put(at("description"), v)} />
      <Field label={t("Image")} value={node.image?.url} max={2048} placeholder={URL_START} onChange={(v) => put(at("image"), v ? { url: v } : undefined)} />
      <Field label={t("Vignette")} value={node.thumbnail?.url} max={2048} placeholder={URL_START} onChange={(v) => put(at("thumbnail"), v ? { url: v } : undefined)} />
      <div className="ed-part">
        <Field label={t("Auteur")} value={node.author?.name} max={256} onChange={(v) => whole("author", "name", v)} />
        {node.author && <Field label={t("Icône de l’auteur")} value={node.author.icon_url} max={2048} placeholder={URL_START} onChange={(v) => put(at("author", "icon_url"), v)} />}
        <Field label={t("Pied de page")} value={node.footer?.text} max={2048} onChange={(v) => whole("footer", "text", v)} />
        {node.footer && <Field label={t("Icône du pied de page")} value={node.footer.icon_url} max={2048} placeholder={URL_START} onChange={(v) => put(at("footer", "icon_url"), v)} />}
      </div>
      {fields.map((f, i) => (
        <div key={i} className="ed-part">
          <Field label={t("Nom du champ")} value={f.name} max={256} onChange={(v) => put(at("fields", i, "name"), v, true)} />
          <Field area label={t("Contenu du champ")} value={f.value} max={1024} onChange={(v) => put(at("fields", i, "value"), v, true)} />
          <label className="ed-check"><input type="checkbox" checked={!!f.inline} onChange={(e) => put(at("fields", i, "inline"), e.target.checked || undefined)} />{t("Côte à côte")}</label>
          <div className="ed-row"><Button danger onClick={() => change(removeAt(script, at("fields", i)))}>{t("Retirer ce champ")}</Button></div>
        </div>
      ))}
      <div className="ed-row"><Button disabled={fields.length >= 25} onClick={() => put(at("fields"), [...fields, { name: t("Nom"), value: t("Contenu") }])}>{t("Ajouter un champ")}</Button></div>
    </>
  );
}

function Inspector({ edit, node }: { edit: Edit; node: TopNode | LinkButton | MenuNode | Embed }) {
  const { t, path, put } = edit;
  if (!("type" in node)) return <EmbedFields edit={edit} node={node} />;
  switch (node.type) {
    case 10:
      return <Field area label={t("Texte")} value={node.content} max={4000} onChange={(v) => put([...path, "content"], v, true)} />;
    case 1:
      return <RowFields edit={edit} node={node} />;
    case 2:
    case 25:
      return <ControlFields edit={edit} at={path} node={node} />;
    case 9:
      return <SectionFields edit={edit} node={node} />;
    case 12:
      return <GalleryFields edit={edit} node={node} />;
    case 14:
      return (
        <>
          <label className="ed-check"><input type="checkbox" checked={node.divider !== false} onChange={(e) => put([...path, "divider"], e.target.checked)} />{t("Ligne visible")}</label>
          <label className="ed-check"><input type="checkbox" checked={node.spacing === 2} onChange={(e) => put([...path, "spacing"], e.target.checked ? 2 : 1)} />{t("Grand espace")}</label>
        </>
      );
    case 24:
      return <CollapseFields edit={edit} node={node} />;
    case 17:
      return (
        <>
          <ColorField t={t} value={node.accent_color} onChange={(v) => put([...path, "accent_color"], v)} />
          <AddBar edit={edit} at={[...path, "components"]} place="box" />
        </>
      );
  }
}

export const KIND: Record<number, string> = { 1: "Boutons", 2: "Bouton", 9: "Texte et vignette", 10: "Texte", 12: "Images", 14: "Séparateur", 17: "Conteneur", 24: "Blocs repliables", 25: "Menu •••" };
export const REASON: Record<Issue["reason"], string> = { empty: "Il manque du contenu.", text: "Un texte est vide.", url: "Un lien n’est pas valide. Il doit commencer par https://", label: "Un bouton ou un bloc n’a pas de titre.", nodes: "Trop d’éléments : Discord en accepte 40.", chars: "Trop de texte pour un seul message." };

function kindOf(node: unknown): string {
  const type = (node as { type?: number } | undefined)?.type;
  return type ? (KIND[type] ?? "") : "Embed";
}

const parents = (script: Script, path: Path): Path[] =>
  path
    .map((_, i) => path.slice(0, i + 1))
    .slice(0, -1)
    .filter((p) => typeof (getAt(script, p) as { type?: number } | undefined)?.type === "number");

export default function Editor() {
  const { t } = useT();
  const [script, setScript] = useState<Script>(BLANK);
  const [path, setPath] = useState<Path>([]);
  const [past, setPast] = useState<Script[]>([]);
  const [note, setNote] = useState("");
  const [incoming, setIncoming] = useState("");
  const [ready, setReady] = useState(false);
  const last = useRef({ at: 0, key: "" });
  const side = useRef<HTMLDivElement>(null);
  const list = useMemo(() => templates(t), [t]);
  useDocTitle(t("Éditeur de messages Discord"));

  useEffect(() => {
    let alive = true;
    const open = async (first: boolean) => {
      const shared = await decodeScript(window.location.hash.slice(1));
      let draft: string | null = null;
      try {
        draft = first ? localStorage.getItem(DRAFT) : null;
      } catch {}
      const next = shared ?? (draft ? await decodeScript(draft) : null) ?? (first ? list[0].script : null);
      if (!alive) return;
      if (next) {
        setScript(next);
        setPath([]);
      }
      if (window.location.hash.length > 1 && !shared) setNote(t("Ce lien de partage est illisible."));
      setReady(true);
    };
    void open(true);
    const onHash = () => void open(false);
    window.addEventListener("hashchange", onHash);
    return () => {
      alive = false;
      window.removeEventListener("hashchange", onHash);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      void encodeScript(script).then((code) => localStorage.setItem(DRAFT, code)).catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [script, ready]);

  const change = (next: Script, select?: Path, key = "") => {
    const now = Date.now();
    if (!key || key !== last.current.key || now - last.current.at > 900) setPast((p) => [...p.slice(-99), script]);
    last.current = { at: now, key };
    setScript(next);
    setNote("");
    if (select) setPath(select);
  };
  const put: Edit["put"] = (at, value, keep) => change(keep ? update(script, at, (_v, parent: Record<string | number, unknown>, key) => void (parent[key] = value)) : setAt(script, at, value), undefined, JSON.stringify(at));
  const undo = () => {
    const before = past[past.length - 1];
    if (!before) return;
    setPast(past.slice(0, -1));
    last.current.key = "";
    setScript(before);
    setPath([]);
  };
  const select = (p: Path) => {
    setPath(p);
    if (window.matchMedia("(max-width: 860px)").matches) requestAnimationFrame(() => side.current?.scrollIntoView({ block: "start" }));
  };
  const load = (next: Script) => change(next, []);

  const node = path.length ? getAt(script, path) : undefined;
  const isContent = path[0] === "content";
  const active = isContent || node ? path : [];
  const edit: Edit = { t, script, path: active, put, change };
  const issues = findIssues(script);
  const size = measure(script);
  const index = active[active.length - 1];
  const siblings = typeof index === "number" ? (getAt(script, active.slice(0, -1)) as unknown[]) : [];

  const remove = () => {
    const up = active.slice(0, -2);
    const parent = getAt(script, up) as { type?: number } | undefined;
    change(removeAt(script, parent?.type === 1 && siblings.length === 1 ? up : active), []);
  };
  const copy = async (share: boolean) => {
    const code = await encodeScript(script);
    try {
      await navigator.clipboard.writeText(share ? `${window.location.origin}/bot/editeur#${code}` : code);
      setNote(share ? t("Lien copié. Toute personne qui l’ouvre voit ce message.") : code.length > 6000 ? t("Script copié. Il est long : enregistre-le dans un fichier .txt et envoie-le avec l’option `fichier`.") : t("Script copié. Colle-le dans la commande /message envoyer."));
    } catch {
      setIncoming(code);
      setNote(t("La copie automatique est bloquée. Le script est dans la case « Importer »."));
    }
  };
  const bring = async () => {
    const next = await decodeScript(incoming);
    if (!next) return setNote(t("Script illisible. Il commence par etho1."));
    load(next);
    setIncoming("");
  };
  const vars = { user: "@toi", "user.name": t("Toi"), "user.avatar": "/branding/etho-mark.png", server: t("Ton serveur"), "server.icon": "/branding/etho-mark.png", count: "128", channel: "#général" };
  const meanings: [string, string][] = [["{user}", t("mentionne le membre")], ["{user.name}", t("son pseudo")], ["{user.avatar}", t("son avatar, dans un champ image")], ["{server}", t("le nom du serveur")], ["{server.icon}", t("l’icône du serveur, dans un champ image")], ["{count}", t("le nombre de membres")], ["{channel}", t("le salon d’envoi")]];

  return (
    <div className="ed">
      <div className="ed-top">
        <div>
          <h1>{t("Éditeur de messages")}</h1>
          <p className="et-lead">{t("Clique sur un élément du message pour le modifier.")}</p>
        </div>
        <div className="ed-row">
          <button type="button" className="et-btn ghost" onClick={() => void copy(true)}>{t("Partager le lien")}</button>
          <button type="button" className="et-btn" onClick={() => void copy(false)} disabled={issues.length > 0}>{t("Copier le script")}</button>
        </div>
      </div>
      <div className="ed-row ed-tools">
        <div className="ed-row" role="group" aria-label={t("Modèles")}>
          {list.map((m) => <Button key={m.name} onClick={() => load(m.script)}>{m.name}</Button>)}
        </div>
        <div className="ed-row">
          <Button onClick={undo} disabled={!past.length}>{t("Annuler")}</Button>
          <Button onClick={() => load(script.v2 ? BLANK : { v2: false, content: "", embeds: [], components: [] })}>{t("Vider")}</Button>
        </div>
      </div>
      <p role="status" className="et-count">{note}</p>
      <div className="ed-grid">
        <div className="ed-view">
          <Post>
            <Message script={script} vars={vars} selected={JSON.stringify(active)} onSelect={select} />
          </Post>
          {script.v2 && !script.components.length && <p className="ed-note">{t("Le message est vide. Ajoute un élément ou choisis un modèle.")}</p>}
        </div>
        <div className="ed-side" ref={side}>
          {issues.length > 0 && (
            <ul className="ed-issues" aria-label={t("À corriger")}>
              {issues.slice(0, 4).map((i, k) => <li key={k}><button type="button" onClick={() => setPath(i.path)}>{t(REASON[i.reason])}</button></li>)}
            </ul>
          )}
          {active.length > 0 ? (
            <>
              <nav className="ed-crumbs" aria-label={t("Position")}>
                <button type="button" onClick={() => setPath([])}>{t("Message")}</button>
                {parents(script, active).map((p) => <button key={JSON.stringify(p)} type="button" onClick={() => setPath(p)}>{t(kindOf(getAt(script, p)))}</button>)}
              </nav>
              <h2>{isContent ? t("Texte") : t(kindOf(node))}</h2>
              {typeof index === "number" && (
                <div className="ed-row">
                  <Button disabled={index === 0} onClick={() => change(moveAt(script, active, -1), [...active.slice(0, -1), index - 1])}>{t("Monter")}</Button>
                  <Button disabled={index === siblings.length - 1} onClick={() => change(moveAt(script, active, 1), [...active.slice(0, -1), index + 1])}>{t("Descendre")}</Button>
                  <Button onClick={() => change(update(script, active, (v, list: unknown[]) => void list.splice(index + 1, 0, structuredClone(v))), [...active.slice(0, -1), index + 1])}>{t("Dupliquer")}</Button>
                  <Button danger onClick={remove}>{t("Supprimer")}</Button>
                </div>
              )}
              {isContent && !script.v2 ? <Field area label={t("Texte")} value={script.content} max={2000} onChange={(v) => put(["content"], v)} /> : <Inspector edit={edit} node={node as TopNode} />}
            </>
          ) : (
            <>
              <h2>{t("Message")}</h2>
              <label className="ed-field">
                <span>{t("Format")}</span>
                <select className="et-select" value={script.v2 ? "v2" : "embed"} onChange={(e) => load(e.target.value === "v2" ? list[0].script : list[list.length - 1].script)}>
                  <option value="v2">{t("Nouveaux composants")}</option>
                  <option value="embed">{t("Embed classique")}</option>
                </select>
              </label>
              {script.v2 ? (
                <AddBar edit={edit} at={["components"]} place="root" />
              ) : (
                <div className="ed-row">
                  <Button disabled={(script.embeds?.length ?? 0) >= 10} onClick={() => change(setAt(script, ["embeds"], [...(script.embeds ?? []), { title: t("Titre"), color: 0xffc53d }]), ["embeds", script.embeds?.length ?? 0])}>{t("Ajouter un embed")}</Button>
                  <Button disabled={(script.components?.length ?? 0) >= 5} onClick={() => change(setAt(script, ["components"], [...(script.components ?? []), { type: 1, components: [newLink(t)] }]), ["components", script.components?.length ?? 0])}>{t("Ajouter des boutons")}</Button>
                </div>
              )}
              <p className="ed-note">{script.v2 ? t("{n} éléments sur 40, {c} caractères sur 4000.", { n: size.nodes, c: size.chars }) : t("{n} embeds sur 10, {c} caractères sur 6000.", { n: size.nodes, c: size.chars })}</p>
            </>
          )}
          <details className="ed-part">
            <summary>{t("Variables")}</summary>
            <div className="ed-vars">{meanings.map(([v, m]) => <p key={v}><code>{v}</code> {m}</p>)}</div>
          </details>
          <details className="ed-part" open={!!incoming || undefined}>
            <summary>{t("Importer")}</summary>
            <label className="ed-field">
              <span>{t("Script ou lien de partage")}</span>
              <textarea value={incoming} onChange={(e) => setIncoming(e.target.value)} placeholder="etho1.…" rows={3} spellCheck={false} />
            </label>
            <div className="ed-row"><Button disabled={!incoming.trim()} onClick={() => void bring()}>{t("Ouvrir ce script")}</Button></div>
            <p className="ed-note">{t("Pour partir d’un message existant : clic droit sur le message dans Discord, Applications, « Copier le script ».")}</p>
          </details>
        </div>
      </div>
    </div>
  );
}
