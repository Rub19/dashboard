"use client";

import { Fragment, useState, type ReactNode } from "react";

export type Vars = Record<string, string>;

function Spoiler({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className={open ? "dm-spoiler open" : "dm-spoiler"} onClick={() => setOpen(true)}>
      {children}
    </span>
  );
}

const INLINE: [RegExp, (m: RegExpMatchArray, inner: (s: string) => ReactNode) => ReactNode][] = [
  [/^\\([*_~`|>#\\[\]-])/, (m) => m[1]],
  [/^`([^`\n]+)`/, (m) => <code className="dm-code">{m[1]}</code>],
  [/^\|\|([\s\S]+?)\|\|/, (m, f) => <Spoiler>{f(m[1])}</Spoiler>],
  [/^\*\*\*([\s\S]+?)\*\*\*/, (m, f) => <strong><em>{f(m[1])}</em></strong>],
  [/^\*\*([\s\S]+?)\*\*/, (m, f) => <strong>{f(m[1])}</strong>],
  [/^__([\s\S]+?)__/, (m, f) => <u>{f(m[1])}</u>],
  [/^~~([\s\S]+?)~~/, (m, f) => <s>{f(m[1])}</s>],
  [/^\*([^*\n]+?)\*/, (m, f) => <em>{f(m[1])}</em>],
  [/^_([^_\n]+?)_(?!\w)/, (m, f) => <em>{f(m[1])}</em>],
  [/^\[([^\]\n]+)\]\(<?(https?:\/\/[^\s)>]+|\{[a-z.]+\})>?\)/, (m, f) => <span className="dm-link">{f(m[1])}</span>],
  [/^https?:\/\/[^\s<>)]+/, (m) => <span className="dm-link">{m[0]}</span>],
  [/^<(a?):(\w+):(\d{15,25})>/, (m) => <img className="dm-emoji" alt={`:${m[2]}:`} src={`https://cdn.discordapp.com/emojis/${m[3]}.${m[1] ? "gif" : "webp"}?size=48`} />],
  [/^<t:(\d{1,12})(?::[a-zA-Z])?>/, (m) => <span className="dm-time">{new Date(Number(m[1]) * 1000).toLocaleString()}</span>],
  [/^<@[!&]?\d+>/, () => <span className="dm-mention">@…</span>],
  [/^<#\d+>/, () => <span className="dm-mention">#…</span>],
];

function inline(source: string, vars: Vars): ReactNode[] {
  const out: ReactNode[] = [];
  let plain = "";
  let rest = source;
  const flush = () => {
    if (plain) out.push(plain);
    plain = "";
  };
  while (rest) {
    const variable = rest.match(/^\{([a-z.]+)\}/i);
    if (variable && vars[variable[1].toLowerCase()] !== undefined) {
      flush();
      const value = vars[variable[1].toLowerCase()];
      out.push(/^[@#]/.test(value) ? <span className="dm-mention">{value}</span> : value);
      rest = rest.slice(variable[0].length);
      continue;
    }
    const hit = INLINE.map(([re, draw]) => ({ m: rest.match(re), draw })).find((h) => h.m);
    if (hit?.m) {
      flush();
      out.push(hit.draw(hit.m, (s) => wrap(inline(s, vars))));
      rest = rest.slice(hit.m[0].length);
      continue;
    }
    plain += rest[0];
    rest = rest.slice(1);
  }
  flush();
  return out;
}

const wrap = (nodes: ReactNode[]) => nodes.map((n, i) => <Fragment key={i}>{n}</Fragment>);

export function Markdown({ text, vars = {} }: { text: string; vars?: Vars }) {
  const blocks: ReactNode[] = [];
  const lines = text.split("\n");
  const draw = (s: string) => wrap(inline(s, vars));
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const code: string[] = [];
      const single = line.match(/^```(.+)```$/);
      if (single) code.push(single[1]);
      else for (i += 1; i < lines.length && !lines[i].startsWith("```"); i += 1) code.push(lines[i]);
      blocks.push(<pre className="dm-pre">{code.join("\n")}</pre>);
      continue;
    }
    const head = line.match(/^(#{1,3}) +(.+)/);
    if (head) {
      blocks.push(<p className={`dm-h${head[1].length}`}>{draw(head[2])}</p>);
      continue;
    }
    const small = line.match(/^-# +(.+)/);
    if (small) {
      blocks.push(<p className="dm-small">{draw(small[1])}</p>);
      continue;
    }
    if (/^> /.test(line)) {
      blocks.push(<p className="dm-quote">{draw(line.slice(2))}</p>);
      continue;
    }
    const item = line.match(/^( *)(?:[-*]|(\d+)\.) +(.+)/);
    if (item) {
      blocks.push(
        <p className="dm-li" style={{ paddingInlineStart: `${1.3 + item[1].length * 0.6}em` }}>
          <span className="dm-bullet">{item[2] ? `${item[2]}.` : "•"}</span>
          {draw(item[3])}
        </p>
      );
      continue;
    }
    blocks.push(line ? <p>{draw(line)}</p> : <p className="dm-gap" />);
  }
  return <div className="dm-md">{wrap(blocks)}</div>;
}
