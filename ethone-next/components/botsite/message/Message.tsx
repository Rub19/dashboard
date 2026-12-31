"use client";

import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Markdown, type Vars } from "./markdown";
import { type BoxNode, type CollapseNode, type Embed, type Emoji, type LinkButton, type MenuNode, type Path, type Script, type TopNode } from "./script";

export type ShowButton = { label?: string; icon?: string; tone?: "primary" | "success" | "danger"; onClick?: () => void };
type Ctx = { vars: Vars; selected?: string; onSelect?: (path: Path) => void };

export const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const fill = (s: string, vars: Vars) => s.replace(/\{([a-z.]+)\}/gi, (all, k: string) => vars[k.toLowerCase()] ?? all);

function Picture({ url, alt, className, vars }: { url: string; alt?: string; className: string; vars: Vars }) {
  const src = fill(url, vars);
  const [broken, setBroken] = useState("");
  if (!/^(https:\/\/|\/)/.test(src) || broken === src) return <span className={`${className} dm-noimg`} aria-hidden />;
  return <img className={className} src={src} alt={alt ?? ""} onError={() => setBroken(src)} />;
}

function EmojiView({ emoji }: { emoji?: Emoji }) {
  if (!emoji) return null;
  if (emoji.id) return <img className="dm-emoji" alt="" src={`https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? "gif" : "webp"}?size=48`} />;
  return <span>{emoji.name}</span>;
}

function Pick({ path, ctx, children, className = "", inline = false }: { path: Path; ctx: Ctx; children: ReactNode; className?: string; inline?: boolean }) {
  const { onSelect } = ctx;
  if (!onSelect) return inline ? <>{children}</> : <div className={className}>{children}</div>;
  const key = JSON.stringify(path);
  const pick = (e: MouseEvent | KeyboardEvent) => {
    e.stopPropagation();
    onSelect(path);
  };
  return (
    <div
      role="group"
      tabIndex={0}
      aria-current={ctx.selected === key}
      className={`dm-pick ${inline ? "inline" : ""} ${ctx.selected === key ? "on" : ""} ${className}`}
      onClick={pick}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          pick(e);
        }
      }}
    >
      {children}
    </div>
  );
}

function Menu({ node, ctx }: { node: MenuNode; ctx: Ctx }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="dm-menu">
      <span className="dm-btn icon" onClick={() => setOpen((v) => !v)}>•••</span>
      {open && (
        <span className="dm-pop">
          {node.groups.map((g, i) => (
            <span key={i} className="dm-group">
              {g.label && <span className="dm-small">{g.label}</span>}
              {g.components.map((c, j) => (
                <span key={j} className="dm-item">
                  <EmojiView emoji={c.emoji} />
                  <span>
                    {fill(c.label, ctx.vars)}
                    {c.description && <span className="dm-small">{c.description}</span>}
                  </span>
                </span>
              ))}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

function Control({ node, path, ctx }: { node: LinkButton | MenuNode; path: Path; ctx: Ctx }) {
  return (
    <Pick path={path} ctx={ctx} inline>
      {node.type === 25 ? (
        <Menu node={node} ctx={ctx} />
      ) : (
        <span className="dm-btn">
          <EmojiView emoji={node.emoji} />
          {node.label && <span>{fill(node.label, ctx.vars)}</span>}
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
        </span>
      )}
    </Pick>
  );
}

function Collapse({ node, path, ctx }: { node: CollapseNode; path: Path; ctx: Ctx }) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  return (
    <div className="dm-collapse">
      {node.items.map((it, i) => {
        const shown = open[i] ?? it.expanded ?? false;
        return (
          <div key={i}>
            <button type="button" className="dm-fold" aria-expanded={shown} onClick={() => setOpen((o) => ({ ...o, [i]: !shown }))}>
              <span>
                <strong>{fill(it.label, ctx.vars)}</strong>
                {it.description && <span className="dm-small">{it.description}</span>}
              </span>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            {shown && <div className="dm-stack">{it.components.map((c, j) => <NodeView key={j} node={c} path={[...path, "items", i, "components", j]} ctx={ctx} />)}</div>}
          </div>
        );
      })}
    </div>
  );
}

function body(node: Exclude<TopNode, BoxNode>, path: Path, ctx: Ctx): ReactNode {
  switch (node.type) {
    case 10:
      return <Markdown text={node.content || "…"} vars={ctx.vars} />;
    case 1:
      return <div className="dm-row">{node.components.map((c, i) => <Control key={i} node={c} path={[...path, "components", i]} ctx={ctx} />)}</div>;
    case 9:
      return (
        <div className="dm-section">
          <div className="dm-stack tight">{node.components.map((c, i) => <Markdown key={i} text={c.content || "…"} vars={ctx.vars} />)}</div>
          {node.accessory.type === 11 ? <Picture url={node.accessory.media.url} alt={node.accessory.description} className="dm-thumb" vars={ctx.vars} /> : <Control node={node.accessory} path={[...path, "accessory"]} ctx={{ ...ctx, onSelect: undefined }} />}
        </div>
      );
    case 12:
      return <div className={`dm-gallery n${Math.min(node.items.length, 4)}`}>{node.items.length ? node.items.map((it, i) => <Picture key={i} url={it.media.url} alt={it.description} className="dm-media" vars={ctx.vars} />) : <span className="dm-media dm-noimg" />}</div>;
    case 14:
      return <div className={`dm-rule s${node.spacing ?? 1} ${node.divider === false ? "blank" : ""}`} />;
    case 24:
      return <Collapse node={node} path={path} ctx={ctx} />;
  }
}

function NodeView({ node, path, ctx }: { node: TopNode; path: Path; ctx: Ctx }) {
  if (node.type !== 17) return <Pick path={path} ctx={ctx}>{body(node, path, ctx)}</Pick>;
  return (
    <Pick path={path} ctx={ctx} className="dm-box">
      <div className="dm-stack" style={node.accent_color != null ? { borderInlineStartColor: hex(node.accent_color) } : undefined}>
        {node.components.map((c, i) => <NodeView key={i} node={c} path={[...path, "components", i]} ctx={ctx} />)}
      </div>
    </Pick>
  );
}

function EmbedView({ embed: e, ctx }: { embed: Embed; ctx: Ctx }) {
  return (
    <div className="dm-embed" style={{ borderInlineStartColor: hex(e.color ?? 0x3f4147) }}>
      <div className="dm-embed-grid">
        <div className="dm-stack tight">
          {e.author && (
            <p className="dm-author">
              {e.author.icon_url && <Picture url={e.author.icon_url} className="dm-ico" vars={ctx.vars} />}
              {fill(e.author.name, ctx.vars)}
            </p>
          )}
          {e.title && <p className={`dm-title ${e.url ? "dm-link" : ""}`}>{fill(e.title, ctx.vars)}</p>}
          {e.description && <Markdown text={e.description} vars={ctx.vars} />}
          {!!e.fields?.length && (
            <div className="dm-fields">
              {e.fields.map((f, i) => (
                <div key={i} className={f.inline ? "in" : ""}>
                  <strong>{fill(f.name, ctx.vars) || "…"}</strong>
                  <Markdown text={f.value || "…"} vars={ctx.vars} />
                </div>
              ))}
            </div>
          )}
        </div>
        {e.thumbnail && <Picture url={e.thumbnail.url} className="dm-thumb" vars={ctx.vars} />}
      </div>
      {e.image && <Picture url={e.image.url} className="dm-media" vars={ctx.vars} />}
      {e.footer && (
        <p className="dm-foot">
          {e.footer.icon_url && <Picture url={e.footer.icon_url} className="dm-ico" vars={ctx.vars} />}
          {fill(e.footer.text, ctx.vars)}
        </p>
      )}
    </div>
  );
}

export function ButtonRow({ buttons }: { buttons: ShowButton[] }) {
  return (
    <div className="dm-row">
      {buttons.map((b, i) => {
        const inner = (
          <>
            {b.icon && <img src={`/bot-icons/${b.icon}.png`} alt="" width={18} height={18} />}
            {b.label && <span>{b.label}</span>}
          </>
        );
        const cls = `dm-btn ${b.tone ?? ""} ${b.label ? "" : "icon"}`;
        return b.onClick ? <button key={i} type="button" className={cls} onClick={b.onClick}>{inner}</button> : <span key={i} className={cls}>{inner}</span>;
      })}
    </div>
  );
}

export function Post({ children, time = "21:04" }: { children: ReactNode; time?: string }) {
  return (
    <div className="dm">
      <img className="dm-avatar" src="/branding/etho-mark.png" alt="" width={40} height={40} />
      <div className="dm-main">
        <p className="dm-name">
          Etho <span className="dm-app">APP</span> <span className="dm-time">{time}</span>
        </p>
        {children}
      </div>
    </div>
  );
}

export default function Message({ script, vars, selected, onSelect }: { script: Script } & Ctx) {
  const ctx = { vars, selected, onSelect };
  if (script.v2) return <div className="dm-stack">{script.components.map((c, i) => <NodeView key={i} node={c} path={["components", i]} ctx={ctx} />)}</div>;
  return (
    <div className="dm-stack">
      {(script.content || onSelect) && <Pick path={["content"]} ctx={ctx}><Markdown text={script.content || "…"} vars={vars} /></Pick>}
      {script.embeds?.map((e, i) => <Pick key={i} path={["embeds", i]} ctx={ctx}><EmbedView embed={e} ctx={ctx} /></Pick>)}
      {script.components?.map((c, i) => <NodeView key={i} node={c} path={["components", i]} ctx={ctx} />)}
    </div>
  );
}
