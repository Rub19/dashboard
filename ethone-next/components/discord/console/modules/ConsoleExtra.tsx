"use client";

import { useCallback, useEffect, useState } from "react";
import ChannelPicker, { fetchGuildChannels, type ChannelOption } from "../../ChannelPicker";
import { Check, X } from "@/components/icons/ph";
import { useToast } from "@/components/ToastProvider";
import { ChannelAdder, Chip, ConsolePage, EmptyLine, GhostButton, Panel, RoleChips, Row, Select, Stepper, Switch, useGuildApi } from "../kit";
import { tx } from "@/lib/tx";

type Pair = { when: string; then: string; mode: "add" | "remove" };
type Reply = { word: string; text: string };
type Rule = { on: string; match: string; do: "message" | "add" | "remove"; channel: string | null; role: string | null; text: string };
type Item = Record<string, string | number | null>;
type Value = string | string[] | number | boolean | null | Pair[] | Reply[] | Rule[] | Item[];
type Field = { key: string; type: "channel" | "channels" | "role" | "roles" | "text" | "number" | "choice" | "switch" | "pairs" | "replies" | "rules" | "items"; label: string; hint?: string; min?: number; max?: number; unit?: string; options?: [string, string][]; required?: boolean; fallback?: string | number | null; pattern?: string; item?: Field[] };
type Extra = { id: string; label: string; description: string; enabled: boolean; commands: string[]; fields: Field[]; values: Record<string, Value>; missing: string[]; actions?: { id: string; label: string }[] };

function TextArea({ value, max, label, onCommit }: { value: string; max: number; label: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <textarea
      value={draft}
      maxLength={max}
      rows={max > 200 ? 3 : 1}
      aria-label={label}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft.trim() !== value && onCommit(draft.trim())}
      className="w-full resize-y rounded-lg border border-[var(--panel-border)] bg-[var(--surface-base,var(--bg-main))] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]/70"
    />
  );
}

function ChannelChips({ guildId, ids, onChange }: { guildId: string; ids: string[]; onChange: (ids: string[]) => void }) {
  const [channels, setChannels] = useState<ChannelOption[]>([]);
  useEffect(() => {
    void fetchGuildChannels(guildId).then(setChannels);
  }, [guildId]);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {ids.map((id) => (
        <Chip key={id} label={`#${channels.find((c) => c.id === id)?.name ?? id}`} onRemove={() => onChange(ids.filter((x) => x !== id))} />
      ))}
      <ChannelAdder guildId={guildId} label={tx("Salon")} excludeIds={ids} onPick={(c) => onChange([...ids, c.id])} />
    </div>
  );
}

function Pairs({ guildId, value, max, onChange }: { guildId: string; value: Pair[]; max: number; onChange: (v: Pair[]) => void }) {
  const [draft, setDraft] = useState<Pair>({ when: "", then: "", mode: "add" });
  const line = (p: Pair, set: (p: Pair) => void) => (
    <>
      <RoleChips guildId={guildId} ids={p.when ? [p.when] : []} max={1} addLabel={tx("Rôle reçu")} onChange={(ids) => set({ ...p, when: ids[0] ?? "" })} />
      <Select value={p.mode} options={[["add", tx("donne")], ["remove", tx("retire")]] as const} onChange={(mode) => set({ ...p, mode: mode as Pair["mode"] })} aria-label={tx("Effet")} />
      <RoleChips guildId={guildId} ids={p.then ? [p.then] : []} max={1} addLabel={tx("Rôle concerné")} onChange={(ids) => set({ ...p, then: ids[0] ?? "" })} />
    </>
  );
  const ready = draft.when && draft.then && draft.when !== draft.then && value.length < max;
  return (
    <ul className="space-y-2">
      {value.map((p, i) => (
        <li key={`${p.when}-${p.then}-${i}`} className="flex flex-wrap items-center gap-2">
          {line(p, (next) => next.when && next.then && next.when !== next.then && onChange(value.map((x, n) => (n === i ? next : x))))}
          <button type="button" aria-label={tx("Supprimer la liaison")} onClick={() => onChange(value.filter((_, n) => n !== i))} className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--danger)]">
            <X className="h-3.5 w-3.5" />
          </button>
        </li>
      ))}
      <li className="flex flex-wrap items-center gap-2">
        {line(draft, setDraft)}
        <GhostButton
          disabled={!ready}
          onClick={() => {
            onChange([...value, draft]);
            setDraft({ when: "", then: "", mode: "add" });
          }}
        >
          <Check className="h-3.5 w-3.5" />
          {tx("Ajouter la liaison")}
        </GhostButton>
      </li>
    </ul>
  );
}

function Replies({ value, max, onChange }: { value: Reply[]; max: number; onChange: (v: Reply[]) => void }) {
  const [draft, setDraft] = useState<Reply>({ word: "", text: "" });
  const input = "w-full rounded-lg border border-[var(--panel-border)] bg-[var(--surface-base,var(--bg-main))] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]/70";
  const word = draft.word.trim();
  const taken = value.some((r) => r.word.toLowerCase() === word.toLowerCase());
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {value.map((r, i) => (
          <li key={r.word} className="flex items-start gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="break-words text-[13px] font-semibold text-[var(--text-primary)]">{r.word}</p>
              <TextArea value={r.text} max={1500} label={tx("Réponse à {word}", { word: r.word })} onCommit={(text) => text && onChange(value.map((x, n) => (n === i ? { ...x, text } : x)))} />
            </div>
            <button type="button" aria-label={tx("Supprimer la réponse à {word}", { word: r.word })} onClick={() => onChange(value.filter((_, n) => n !== i))} className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--danger)]">
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <input value={draft.word} maxLength={80} onChange={(e) => setDraft({ ...draft, word: e.target.value })} placeholder={tx("Mot qui déclenche")} aria-label={tx("Mot qui déclenche")} className={input} />
      <textarea value={draft.text} maxLength={1500} rows={2} onChange={(e) => setDraft({ ...draft, text: e.target.value })} placeholder={tx("Réponse d’Etho")} aria-label={tx("Réponse d’Etho")} className={input} />
      <GhostButton
        disabled={!word || !draft.text.trim() || taken || value.length >= max}
        onClick={() => {
          onChange([...value, { word, text: draft.text.trim() }]);
          setDraft({ word: "", text: "" });
        }}
      >
        <Check className="h-3.5 w-3.5" />
        {tx("Ajouter la réponse")}
      </GhostButton>
    </div>
  );
}

const EVENTS = [
  ["join", "Un membre arrive"],
  ["leave", "Un membre part"],
  ["boost", "Un membre booste"],
  ["level", "Un membre monte de niveau"],
  ["voice", "Un membre rejoint un vocal"],
  ["reaction", "Une réaction est ajoutée"],
  ["unreaction", "Une réaction est retirée"],
] as const;
const EFFECTS = [
  ["message", "Écrire un message"],
  ["add", "Donner un rôle"],
  ["remove", "Retirer un rôle"],
] as const;
const NEW_RULE: Rule = { on: "join", match: "", do: "message", channel: null, role: null, text: "" };

function ruleReady(r: Rule): boolean {
  if (r.do === "message" ? !r.channel || !r.text.trim() : !r.role || r.on === "leave") return false;
  return r.on.endsWith("reaction") ? r.match.trim() !== "" : r.on !== "level" || /^\d{0,4}$/.test(r.match.trim());
}

function RuleFields({ guildId, rule, set }: { guildId: string; rule: Rule; set: (r: Rule) => void }) {
  const reaction = rule.on.endsWith("reaction");
  const input = "rounded-lg border border-[var(--panel-border)] bg-[var(--surface-base,var(--bg-main))] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]/70";
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={rule.on} options={EVENTS.map(([v, l]) => [v, tx(l)] as const)} onChange={(on) => set({ ...rule, on, match: "", do: on === "leave" ? "message" : rule.do })} aria-label={tx("Événement")} />
        {(reaction || rule.on === "level") && (
          <input value={rule.match} maxLength={80} inputMode={reaction ? "text" : "numeric"} onChange={(e) => set({ ...rule, match: e.target.value })} placeholder={reaction ? tx("Émoji") : tx("Niveau, tous si vide")} aria-label={reaction ? tx("Émoji") : tx("Niveau, tous si vide")} className={`${input} w-44`} />
        )}
        <Select value={rule.do} options={EFFECTS.filter(([v]) => rule.on !== "leave" || v === "message").map(([v, l]) => [v, tx(l)] as const)} onChange={(v) => set({ ...rule, do: v as Rule["do"] })} aria-label={tx("Action")} />
        {rule.do !== "message" && <RoleChips guildId={guildId} ids={rule.role ? [rule.role] : []} max={1} addLabel={tx("Rôle")} onChange={(ids) => set({ ...rule, role: ids[0] ?? null })} />}
      </div>
      {rule.do === "message" && (
        <>
          <ChannelPicker guildId={guildId} value={rule.channel ?? ""} filterTypes={[0, 5]} placeholder={tx("Choisir un salon")} onChange={(id) => set({ ...rule, channel: id || null })} />
          <textarea value={rule.text} maxLength={1000} rows={2} onChange={(e) => set({ ...rule, text: e.target.value })} placeholder={tx("Message")} aria-label={tx("Message")} className={`${input} w-full`} />
        </>
      )}
    </div>
  );
}

function RuleCard({ guildId, rule, onSave, onDrop }: { guildId: string; rule: Rule; onSave: (r: Rule) => void; onDrop: () => void }) {
  const [draft, setDraft] = useState(rule);
  const changed = JSON.stringify(draft) !== JSON.stringify(rule);
  return (
    <li className="space-y-2 border-b border-[var(--panel-border)] pb-4">
      <RuleFields guildId={guildId} rule={draft} set={setDraft} />
      <div className="flex gap-2">
        {changed && (
          <GhostButton disabled={!ruleReady(draft)} onClick={() => onSave(draft)}>
            <Check className="h-3.5 w-3.5" />
            {tx("Enregistrer")}
          </GhostButton>
        )}
        <GhostButton onClick={onDrop}>
          <X className="h-3.5 w-3.5" />
          {tx("Supprimer")}
        </GhostButton>
      </div>
    </li>
  );
}

function Rules({ guildId, value, max, onChange }: { guildId: string; value: Rule[]; max: number; onChange: (v: Rule[]) => void }) {
  const [draft, setDraft] = useState<Rule>(NEW_RULE);
  return (
    <div className="space-y-4">
      <ul className="space-y-4">
        {value.map((r, i) => (
          <RuleCard key={`${i}-${JSON.stringify(r)}`} guildId={guildId} rule={r} onSave={(next) => onChange(value.map((x, n) => (n === i ? next : x)))} onDrop={() => onChange(value.filter((_, n) => n !== i))} />
        ))}
      </ul>
      <RuleFields guildId={guildId} rule={draft} set={setDraft} />
      <GhostButton
        disabled={!ruleReady(draft) || value.length >= max}
        onClick={() => {
          onChange([...value, draft]);
          setDraft(NEW_RULE);
        }}
      >
        <Check className="h-3.5 w-3.5" />
        {tx("Ajouter l’action")}
      </GhostButton>
    </div>
  );
}

const newItem = (fields: Field[]): Item => Object.fromEntries(fields.map((f) => [f.key, f.fallback ?? (f.type === "text" ? "" : null)]));

function itemReady(fields: Field[], item: Item): boolean {
  return fields.every((f) => {
    const v = item[f.key];
    if (f.required && (v === null || v === undefined || String(v).trim() === "")) return false;
    return !f.pattern || new RegExp(f.pattern).test(String(v).trim());
  });
}

function ItemFields({ guildId, fields, item, set }: { guildId: string; fields: Field[]; item: Item; set: (i: Item) => void }) {
  const input = "w-full rounded-lg border border-[var(--panel-border)] bg-[var(--surface-base,var(--bg-main))] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]/70";
  return (
    <div className="space-y-3">
      {fields.map((f) => (
        <div key={f.key} className="space-y-1">
          <p className="text-[13px] text-[var(--text-primary)]">{tx(f.label)}</p>
          {f.type !== "text" ? (
            <Control guildId={guildId} f={f} value={item[f.key] ?? null} save={(v) => set({ ...item, [f.key]: v as Item[string] })} />
          ) : (f.max ?? 0) > 200 ? (
            <textarea value={String(item[f.key] ?? "")} maxLength={f.max} rows={3} aria-label={tx(f.label)} onChange={(e) => set({ ...item, [f.key]: e.target.value })} className={input} />
          ) : (
            <input value={String(item[f.key] ?? "")} maxLength={f.max} aria-label={tx(f.label)} onChange={(e) => set({ ...item, [f.key]: e.target.value })} className={input} />
          )}
          {f.hint && <p className="text-[12px] text-[var(--text-muted)]">{tx(f.hint)}</p>}
        </div>
      ))}
    </div>
  );
}

function ItemCard({ guildId, fields, item, onSave, onDrop }: { guildId: string; fields: Field[]; item: Item; onSave: (i: Item) => void; onDrop: () => void }) {
  const [draft, setDraft] = useState(item);
  const changed = JSON.stringify(draft) !== JSON.stringify(item);
  return (
    <li className="space-y-3 border-b border-[var(--panel-border)] pb-4">
      <ItemFields guildId={guildId} fields={fields} item={draft} set={setDraft} />
      <div className="flex gap-2">
        {changed && (
          <GhostButton disabled={!itemReady(fields, draft)} onClick={() => onSave(draft)}>
            <Check className="h-3.5 w-3.5" />
            {tx("Enregistrer")}
          </GhostButton>
        )}
        <GhostButton onClick={onDrop}>
          <X className="h-3.5 w-3.5" />
          {tx("Supprimer")}
        </GhostButton>
      </div>
    </li>
  );
}

function Items({ guildId, fields, value, max, onChange }: { guildId: string; fields: Field[]; value: Item[]; max: number; onChange: (v: Item[]) => void }) {
  const [draft, setDraft] = useState<Item>(() => newItem(fields));
  return (
    <div className="space-y-4">
      <ul className="space-y-4">
        {value.map((item, i) => (
          <ItemCard key={`${i}-${JSON.stringify(item)}`} guildId={guildId} fields={fields} item={item} onSave={(next) => onChange(value.map((x, n) => (n === i ? next : x)))} onDrop={() => onChange(value.filter((_, n) => n !== i))} />
        ))}
      </ul>
      <ItemFields guildId={guildId} fields={fields} item={draft} set={setDraft} />
      <GhostButton
        disabled={!itemReady(fields, draft) || value.length >= max}
        onClick={() => {
          onChange([...value, draft]);
          setDraft(newItem(fields));
        }}
      >
        <Check className="h-3.5 w-3.5" />
        {tx("Ajouter")}
      </GhostButton>
    </div>
  );
}

function Control({ guildId, f, value, save }: { guildId: string; f: Field; value: Value; save: (v: Value) => void }) {
  if (f.type === "channel") return <ChannelPicker guildId={guildId} value={String(value ?? "")} filterTypes={[0, 5]} placeholder={tx("Choisir un salon")} onChange={(id) => save(id || null)} />;
  if (f.type === "channels") return <ChannelChips guildId={guildId} ids={value as string[]} onChange={save} />;
  if (f.type === "role") return <RoleChips guildId={guildId} ids={value ? [String(value)] : []} max={1} addLabel={tx("Rôle")} onChange={(ids) => save(ids[0] ?? null)} />;
  if (f.type === "roles") return <RoleChips guildId={guildId} ids={value as string[]} max={f.max ?? 25} addLabel={tx("Rôle")} onChange={save} />;
  if (f.type === "switch") return <Switch checked={value === true} onChange={save} label={tx(f.label)} />;
  if (f.type === "number") return <Stepper value={Number(value)} min={f.min ?? 0} max={f.max ?? 1000} unit={f.unit ? tx(f.unit) : undefined} onCommit={save} />;
  if (f.type === "choice") return <Select value={String(value)} options={(f.options ?? []).map(([v, l]) => [v, tx(l)] as const)} onChange={save} aria-label={tx(f.label)} />;
  if (f.type === "pairs") return <Pairs guildId={guildId} value={value as Pair[]} max={f.max ?? 25} onChange={save} />;
  if (f.type === "rules") return <Rules guildId={guildId} value={value as Rule[]} max={f.max ?? 25} onChange={save} />;
  if (f.type === "items") return <Items guildId={guildId} fields={f.item ?? []} value={value as Item[]} max={f.max ?? 25} onChange={save} />;
  if (f.type === "replies") return <Replies value={value as Reply[]} max={f.max ?? 25} onChange={save} />;
  return <TextArea value={String(value ?? "")} max={f.max ?? 1000} label={tx(f.label)} onCommit={save} />;
}

export default function ConsoleExtra({ guildId, id }: { guildId: string; id: string }) {
  const api = useGuildApi(guildId);
  const { success } = useToast();
  const [extra, setExtra] = useState<Extra | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await api<{ extras: Extra[] }>("/extras");
    const found = r?.extras.find((e) => e.id === id) ?? null;
    setExtra(found);
    setFailed(!found);
  }, [api, id]);
  useEffect(() => {
    void load();
  }, [load]);

  const save = async (key: string, value: Value) => {
    setExtra((e) => (e ? { ...e, values: { ...e.values, [key]: value } } : e));
    const r = await api<Extra>(`/extras/${id}`, { method: "PUT", json: { [key]: value } });
    if (r) setExtra(r);
    else void load();
  };
  const run = async (action: string) => {
    setBusy(true);
    const r = await api<{ message: string }>(`/extras/${id}/actions/${action}`, { method: "POST" });
    setBusy(false);
    if (r) success("Etho", r.message);
  };

  if (!extra) return <Panel>{failed ? <EmptyLine>{tx("Ce module n'a pas pu être chargé.")}</EmptyLine> : <EmptyLine>{tx("Chargement…")}</EmptyLine>}</Panel>;
  const missing = extra.fields.filter((f) => extra.missing.includes(f.key));
  return (
    <ConsolePage
      title={tx(extra.label)}
      actions={
        extra.actions?.length ? (
          <div className="flex flex-wrap gap-2">
            {extra.actions.map((a) => (
              <GhostButton key={a.id} disabled={busy || missing.length > 0} onClick={() => void run(a.id)}>
                {tx(a.label)}
              </GhostButton>
            ))}
          </div>
        ) : undefined
      }
    >
      <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">{tx(extra.description)}</p>
      {missing.length > 0 && (
        <Panel>
          <p className="px-5 py-3 text-[13px] text-[var(--warning)]">{tx("À régler pour que ce module fonctionne : {fields}", { fields: missing.map((f) => tx(f.label)).join(", ") })}</p>
        </Panel>
      )}
      <Panel>
        {extra.fields.length === 0 ? (
          <EmptyLine>{tx("Rien à régler : allume le module et il fonctionne.")}</EmptyLine>
        ) : (
          extra.fields.map((f) => (
            <Row key={f.key} label={tx(f.label)} hint={f.hint ? tx(f.hint) : undefined}>
              <Control guildId={guildId} f={f} value={extra.values[f.key]} save={(v) => void save(f.key, v)} />
            </Row>
          ))
        )}
      </Panel>
      {extra.commands.length > 0 && <p className="text-[13px] text-[var(--text-muted)]">{tx("Commandes sur Discord :")} {extra.commands.map((c) => `/${c}`).join("  ")}</p>}
    </ConsolePage>
  );
}
