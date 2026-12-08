"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Copy, ExternalLink, House, ListChecks, Menu, Search, SquareSlash, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE_SNAP } from "@/lib/ease";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { CATEGORIES } from "@/components/discord/console/catalog";
import {
  COMMAND_NAMES,
  DOC_COMMANDS,
  DOC_PROTECTIONS,
  GUIDES,
  PROTECTION_COUNT,
  PROTECTION_GROUPS,
  START_STEPS,
  commandTopic,
  type DocCommand,
  type DocGuide,
  type DocTopicId,
} from "@/data/documentationData";
import "@/components/botsite/botsite.css";

const SUPPORT_URL = "https://discord.gg/WvEcyBuP45";
const TOPICS = CATEGORIES.filter((c) => c.id !== "settings").concat(CATEGORIES.filter((c) => c.id === "settings"));
const TOPIC_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<DocTopicId, (typeof CATEGORIES)[number]>;
const TOPIC_ORDER = TOPICS.map((t) => t.id as DocTopicId);
const SORTED_COMMANDS = [...DOC_COMMANDS].sort((x, y) => TOPIC_ORDER.indexOf(commandTopic(x)) - TOPIC_ORDER.indexOf(commandTopic(y)) || x.name.localeCompare(y.name));

type Route =
  | { kind: "home" }
  | { kind: "topic"; id: DocTopicId }
  | { kind: "guide"; id: string }
  | { kind: "commands"; open?: string }
  | { kind: "protections"; open?: string };

function parseHash(hash: string): Route {
  const [a, b] = decodeURIComponent(hash.replace(/^#\/?/, "")).split("/");
  if (a === "commandes") return { kind: "commands", open: b };
  if (a === "protections" || a === "modules") return { kind: "protections", open: b };
  if (a === "theme" && b && b in TOPIC_BY_ID) return { kind: "topic", id: b as DocTopicId };
  if (a === "guide" && GUIDES.some((g) => g.id === b)) return { kind: "guide", id: b };
  if (a === "securite") return { kind: "topic", id: "security" };
  return { kind: "home" };
}

const routeKey = (r: Route) => (r.kind === "topic" || r.kind === "guide" ? `${r.kind}/${r.id}` : r.kind);
const guideHref = (id: string) => `#guide/${id}`;
const topicHref = (id: DocTopicId) => `#theme/${id}`;
const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function parseExample(text: string) {
  const tokens = text.split(" ");
  const first = tokens.findIndex((t) => /^[\p{L}_]+:/u.test(t));
  const path = (first < 0 ? tokens : tokens.slice(0, first)).join(" ");
  const options = first < 0 ? [] : tokens.slice(first).join(" ").split(/ (?=[\p{L}_]+:)/u).map((o) => {
    const i = o.indexOf(":");
    return { name: o.slice(0, i), value: o.slice(i + 1), required: true };
  });
  return { path, options };
}

function parseSyntax(syntax: string) {
  const tokens = syntax.match(/<[^>]+>|\[[^\]]+\]|\S+/g) ?? [];
  const path = tokens.filter((t) => !/^[<[]/.test(t)).join(" ");
  const options = tokens
    .filter((t) => /^[<[]/.test(t))
    .map((t) => ({ name: t.slice(1, -1).split("|").join(" ou "), value: "", required: t.startsWith("<") }));
  return { path, options };
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        });
      }}
      className="ml-1 inline-flex shrink-0 items-center gap-1 border-l border-white/10 pl-2.5 text-[12px] text-[#b5bac1] transition-colors hover:text-white"
      aria-label={copied ? "Copié" : `Copier ${text}`}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={copied ? "y" : "n"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }} className="inline-flex items-center gap-1">
          {copied ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copié" : "Copier"}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

function DiscordCommand({ example, syntax, copy = true, small }: { example?: string; syntax?: string; copy?: boolean; small?: boolean }) {
  const { path, options } = example ? parseExample(example) : parseSyntax(syntax ?? "");
  const shown = options.slice(0, 4);
  return (
    <span className={cn("inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-[10px] bg-[#383a40] font-[gg_sans,Segoe_UI,sans-serif] text-[#f2f3f5]", small ? "px-2.5 py-1 text-[13.5px]" : "px-3.5 py-2 text-[14.5px]")}>
      <span className="font-semibold">{path}</span>
      {shown.map((o, i) => (
        <span key={i} className={cn("rounded-[5px] px-1.5 text-[13px]", o.required ? "bg-[#4e5058] text-[#dbdee1]" : "border border-dashed border-white/20 text-[#b5bac1]")}>
          {o.value ? (
            <>
              <span className="text-[#b5bac1]">{o.name}:</span> {o.value}
            </>
          ) : (
            o.name
          )}
        </span>
      ))}
      {options.length > shown.length && <span className="text-[12.5px] text-[#b5bac1]">+{options.length - shown.length}</span>}
      {copy && <CopyButton text={example ?? path} />}
    </span>
  );
}

function RichText({ text }: { text: string }) {
  const parts = text.split(/((?<=^|[\s(«])\/[a-z][a-z0-9-]*(?: [a-z][a-z0-9-]*)?)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (!part.startsWith("/")) return <Fragment key={i}>{part}</Fragment>;
        const [name, sub] = part.slice(1).split(" ");
        if (!COMMAND_NAMES.has(name)) return <Fragment key={i}>{part}</Fragment>;
        const cmd = DOC_COMMANDS.find((c) => c.name === name)!;
        const keepSub = sub && cmd.subcommands.some((s) => s.name === sub);
        return (
          <Fragment key={i}>
            <a href={`#commandes/${name}`} className="rounded-md bg-[var(--text-primary)]/[0.07] px-1.5 py-px font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-primary)]/15">
              /{name}
              {keepSub ? ` ${sub}` : ""}
            </a>
            {sub && !keepSub ? ` ${sub}` : ""}
          </Fragment>
        );
      })}
    </>
  );
}

function PageTitle({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header>
      <h1 className="botsite-display max-w-[18ch] text-[38px] font-extrabold leading-[1.04] tracking-[-0.035em] text-[var(--text-primary)] sm:text-[50px]">{title}</h1>
      {lead && <p className="mt-4 max-w-[58ch] text-[16px] leading-relaxed text-[var(--text-muted)] sm:text-[17px]">{lead}</p>}
      {children}
    </header>
  );
}

function GuideRows({ guides }: { guides: DocGuide[] }) {
  return (
    <div className="border-b border-[var(--panel-border)]">
      {guides.map((g) => (
        <a key={g.id} href={guideHref(g.id)} className="group -mx-3 grid grid-cols-[1fr_auto] items-center gap-4 rounded-xl border-t border-[var(--panel-border)] px-3 py-4 transition-colors hover:bg-[var(--text-primary)]/[0.035]">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-[var(--text-primary)]">{g.title}</span>
            <span className="mt-0.5 block text-[13.5px] text-[var(--text-muted)]">{g.description}</span>
          </span>
          <span className="flex items-center gap-3 text-[12.5px] text-[var(--text-muted)]">
            <span className="hidden sm:inline">{g.readTime}</span>
            <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </a>
      ))}
    </div>
  );
}

function Expand({ open, children }: { open: boolean; children: ReactNode }) {
  const { reduced } = useMotionPref();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div initial={reduced ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={reduced ? undefined : { height: 0, opacity: 0 }} transition={{ duration: 0.26, ease: EASE_SNAP }} className="overflow-hidden">
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CommandList({ commands, openName }: { commands: DocCommand[]; openName?: string }) {
  const [open, setOpen] = useState<string | null>(openName ?? null);
  useEffect(() => {
    if (!openName) return;
    setOpen(openName);
    requestAnimationFrame(() => document.getElementById(`cmd-${openName}`)?.scrollIntoView({ block: "center" }));
  }, [openName]);
  return (
    <div className="border-b border-[var(--panel-border)]">
      {commands.map((cmd) => {
        const isOpen = open === cmd.name;
        const variants = cmd.subcommands.length > 0 ? cmd.subcommands : [{ name: cmd.name, syntax: cmd.syntax, description: cmd.description }];
        return (
          <div key={cmd.name} id={`cmd-${cmd.name}`} className={cn("border-t border-[var(--panel-border)] transition-colors", isOpen && "-mx-3 rounded-2xl border-transparent bg-[var(--text-primary)]/[0.035] px-3")}>
            <button type="button" onClick={() => setOpen(isOpen ? null : cmd.name)} aria-expanded={isOpen} className="grid w-full grid-cols-[1fr_20px] items-center gap-x-4 gap-y-1 py-3.5 text-left sm:grid-cols-[200px_1fr_auto_20px]">
              <span className="font-[gg_sans,Segoe_UI,sans-serif] text-[15px] font-semibold text-[var(--text-primary)]">/{cmd.name}</span>
              <ChevronDown className={cn("h-4 w-4 text-[var(--text-muted)] transition-transform duration-200 sm:order-last", isOpen && "rotate-180")} />
              <span className="col-span-2 text-[14px] text-[var(--text-muted)] sm:col-span-1">{cmd.description}</span>
              <span className="hidden sm:block">
                {cmd.permissions[0] && <span className="whitespace-nowrap rounded-full border border-[var(--panel-border)] px-2.5 py-0.5 text-[12px] text-[var(--text-muted)]">{cmd.permissions[0]}</span>}
              </span>
            </button>
            <Expand open={isOpen}>
              <div className="pb-3">
                {variants.map((s) => (
                  <div key={s.syntax} className="grid items-center gap-2 border-t border-[var(--panel-border)] py-2.5 sm:grid-cols-[minmax(0,340px)_1fr] sm:gap-5">
                    <span>
                      <DiscordCommand syntax={s.syntax} small />
                    </span>
                    <span className="text-[13.5px] text-[var(--text-muted)]">{s.description}</span>
                  </div>
                ))}
              </div>
            </Expand>
          </div>
        );
      })}
    </div>
  );
}

function HomeView() {
  const urgent = GUIDES.filter((g) => g.urgent);
  return (
    <>
      <PageTitle title="Comment se servir d'Etho" lead="Chaque page dit quoi taper sur Discord et où le régler dans la console. Tout est gratuit, et tout est éteint au départ." />
      <section className="mt-9 grid gap-5 rounded-[20px] border border-[var(--accent-primary)]/30 bg-gradient-to-r from-[var(--accent-primary)]/[0.15] to-[var(--accent-primary)]/[0.03] p-5 lg:grid-cols-[230px_1fr] lg:items-center">
        <div>
          <h2 className="botsite-display text-[20px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">Ton serveur est attaqué&nbsp;?</h2>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">Les gestes à faire tout de suite.</p>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {urgent.map((g) => (
            <a key={g.id} href={guideHref(g.id)} className="group rounded-xl border border-[var(--panel-border)] bg-[var(--bg-main)]/60 px-4 py-3 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-primary)]/50">
              <span className="flex items-center justify-between gap-2 text-[14px] font-semibold text-[var(--text-primary)]">
                {g.title}
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-[var(--text-muted)]">{g.description}</span>
            </a>
          ))}
        </div>
      </section>
      <div className="mt-12 grid gap-12 lg:grid-cols-2 lg:gap-14">
        <section>
          <h2 className="botsite-display mb-3 text-[21px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">Démarrer en 3 étapes</h2>
          <ol>
            {START_STEPS.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[30px_1fr] gap-4 border-t border-[var(--panel-border)] py-4">
                <span className="botsite-display flex h-[30px] w-[30px] items-center justify-center rounded-full border-[1.5px] border-[var(--panel-border)] text-[14px] font-bold text-[var(--text-primary)]">{i + 1}</span>
                <span>
                  <span className="block font-semibold text-[var(--text-primary)]">{s.title}</span>
                  <span className="mt-0.5 block text-[13.5px] text-[var(--text-muted)]">
                    <RichText text={s.command ? `${s.content} ${s.command}` : s.content} />
                  </span>
                </span>
              </li>
            ))}
          </ol>
          <a href={guideHref("bien-demarrer")} className="mt-2 inline-flex items-center gap-1 text-[13.5px] font-semibold text-[var(--text-primary)] underline-offset-4 hover:underline">
            Le guide complet
            <ChevronRight className="h-3.5 w-3.5" />
          </a>
        </section>
        <section>
          <h2 className="botsite-display mb-3 text-[21px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">Par thème</h2>
          {TOPICS.map((t) => {
            const count = GUIDES.filter((g) => g.topic === t.id).length;
            const cmds = DOC_COMMANDS.filter((c) => commandTopic(c) === t.id).length;
            return (
              <a key={t.id} href={topicHref(t.id)} className="group grid grid-cols-[22px_1fr_auto] items-center gap-4 border-t border-[var(--panel-border)] py-3">
                <t.icon className="h-5 w-5 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-primary)]" strokeWidth={1.8} />
                <span>
                  <span className="block font-semibold text-[var(--text-primary)]">{t.title}</span>
                  <span className="block text-[13px] text-[var(--text-muted)]">{t.goal}</span>
                </span>
                <span className="text-[12.5px] text-[var(--text-muted)]">
                  {count > 0 ? `${count} guide${count > 1 ? "s" : ""}, ` : ""}
                  {cmds} commandes
                </span>
              </a>
            );
          })}
        </section>
      </div>
    </>
  );
}

function TopicView({ id }: { id: DocTopicId }) {
  const topic = TOPIC_BY_ID[id];
  const guides = GUIDES.filter((g) => g.topic === id);
  const commands = SORTED_COMMANDS.filter((c) => commandTopic(c) === id);
  return (
    <>
      <PageTitle title={topic.title} lead={topic.lead} />
      {guides.length > 0 && (
        <section className="mt-10">
          <h2 className="botsite-display mb-3 text-[21px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">Guides</h2>
          <GuideRows guides={guides} />
        </section>
      )}
      {id === "security" && (
        <a href="#protections" className="group mt-8 flex items-center justify-between gap-4 rounded-2xl border border-[var(--panel-border)] px-5 py-4 transition-colors hover:border-[var(--text-primary)]/25">
          <span>
            <span className="block font-semibold text-[var(--text-primary)]">Les {PROTECTION_COUNT} protections</span>
            <span className="text-[13.5px] text-[var(--text-muted)]">Ce que chacune fait par défaut et ce qu'Etho répare après une attaque.</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5" />
        </a>
      )}
      {commands.length > 0 && (
        <section className="mt-10">
          <h2 className="botsite-display mb-3 text-[21px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">Commandes</h2>
          <CommandList commands={commands} />
        </section>
      )}
    </>
  );
}

function GuideView({ id }: { id: string }) {
  const { reduced } = useMotionPref();
  const guide = GUIDES.find((g) => g.id === id)!;
  const topic = TOPIC_BY_ID[guide.topic];
  const siblings = GUIDES.filter((g) => g.topic === guide.topic);
  const next = siblings[siblings.indexOf(guide) + 1] ?? GUIDES[(GUIDES.indexOf(guide) + 1) % GUIDES.length];
  const outline = [...(guide.steps ?? []).map((s, i) => ({ id: `etape-${i + 1}`, label: s.title })), ...(guide.content.length ? [{ id: "a-savoir", label: "Bon à savoir" }] : [])];
  const go = (anchor: string) => document.getElementById(anchor)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  return (
    <div className="grid gap-12 xl:grid-cols-[minmax(0,700px)_250px] xl:gap-16">
      <article>
        <a href={topicHref(guide.topic)} className="group mb-5 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]">
          <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          {topic.title}
        </a>
        <PageTitle title={guide.title} lead={guide.description}>
          <p className="mt-4 text-[13px] text-[var(--text-muted)]">{guide.readTime} de lecture</p>
        </PageTitle>
        {guide.steps && (
          <motion.ol initial={reduced ? false : "hidden"} animate="show" variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } } }} className="mt-8">
            {guide.steps.map((s, i) => (
              <motion.li
                key={s.title}
                id={`etape-${i + 1}`}
                variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE_SNAP } } }}
                className="grid scroll-mt-24 grid-cols-[32px_1fr] gap-4 border-t border-[var(--panel-border)] py-5"
              >
                <span className="botsite-display flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[var(--accent-primary)] text-[14px] font-bold text-white">{i + 1}</span>
                <div className="min-w-0">
                  <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{s.title}</h2>
                  <p className="mt-1 text-[14.5px] leading-relaxed text-[var(--text-muted)]">
                    <RichText text={s.content} />
                  </p>
                  {s.command && (
                    <div className="mt-3">
                      <DiscordCommand example={s.command} />
                    </div>
                  )}
                </div>
              </motion.li>
            ))}
          </motion.ol>
        )}
        {guide.content.length > 0 && (
          <section id="a-savoir" className={cn("scroll-mt-24", guide.steps ? "mt-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--text-primary)]/[0.025] p-5" : "mt-8")}>
            {guide.steps && <h2 className="botsite-display text-[17px] font-bold tracking-[-0.01em] text-[var(--text-primary)]">Bon à savoir</h2>}
            {guide.content.map((c, i) => (
              <p key={i} className={cn("text-[15px] leading-relaxed text-[var(--text-primary)]/85", guide.steps ? "mt-2 text-[14.5px]" : "mt-4 first:mt-0")}>
                <RichText text={c} />
              </p>
            ))}
          </section>
        )}
        {next && next.id !== guide.id && (
          <a href={guideHref(next.id)} className="group mt-12 flex items-center justify-between gap-4 border-t border-[var(--panel-border)] pt-5">
            <span>
              <span className="block text-[12.5px] text-[var(--text-muted)]">Guide suivant</span>
              <span className="botsite-display text-[19px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">{next.title}</span>
            </span>
            <ChevronRight className="h-5 w-5 text-[var(--text-muted)] transition-transform group-hover:translate-x-1" />
          </a>
        )}
      </article>
      <aside className="hidden xl:block">
        <div className="sticky top-24">
          {outline.length > 1 && (
            <>
              <p className="mb-2.5 text-[12.5px] font-semibold text-[var(--text-muted)]">Sur cette page</p>
              {outline.map((o) => (
                <button key={o.id} type="button" onClick={() => go(o.id)} className="block w-full border-l border-[var(--panel-border)] py-1.5 pl-3 text-left text-[13.5px] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]">
                  {o.label}
                </button>
              ))}
            </>
          )}
          {guide.consoleHint && (
            <div className="mt-7 rounded-2xl border border-[var(--panel-border)] p-4">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">Dans la console</p>
              <p className="mt-1 text-[12.5px] leading-snug text-[var(--text-muted)]">{guide.consoleHint}</p>
              <Link href="/discord" className="mt-3 inline-flex h-9 items-center rounded-xl bg-[var(--accent-primary)] px-4 text-[13px] font-semibold text-white transition-[filter] hover:brightness-110">
                Ouvrir la console
              </Link>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function CommandsView({ open }: { open?: string }) {
  const [topic, setTopic] = useState<DocTopicId | "all">("all");
  const [query, setQuery] = useState("");
  const list = useMemo(() => {
    const q = normalize(query.trim().replace(/^\//, ""));
    return SORTED_COMMANDS.filter((c) => (topic === "all" || commandTopic(c) === topic) && (!q || normalize(`${c.name} ${c.description} ${c.subcommands.map((s) => `${s.name} ${s.description}`).join(" ")}`).includes(q)));
  }, [topic, query]);
  const chips: { id: DocTopicId | "all"; label: string; count: number }[] = [
    { id: "all", label: "Toutes", count: DOC_COMMANDS.length },
    ...TOPICS.map((t) => ({ id: t.id, label: t.title, count: DOC_COMMANDS.filter((c) => commandTopic(c) === t.id).length })),
  ];
  return (
    <>
      <PageTitle title="Toutes les commandes" lead={<>Tape <b className="text-[var(--text-primary)]">/</b> dans un salon Discord pour les voir. Clique sur une commande pour voir ses variantes.</>} />
      <div className="mt-7 flex flex-wrap items-center gap-2">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setTopic(c.id)}
            className={cn("relative rounded-full border px-3.5 py-1.5 text-[13px] transition-colors", topic === c.id ? "border-transparent font-semibold text-[var(--bg-main)]" : "border-[var(--panel-border)] text-[var(--text-muted)] hover:text-[var(--text-primary)]")}
          >
            {topic === c.id && <motion.span layoutId="docs-chip" className="absolute inset-0 rounded-full bg-[var(--text-primary)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative">
              {c.label}
              <span className="ml-1.5 opacity-60">{c.count}</span>
            </span>
          </button>
        ))}
      </div>
      <label className="mt-5 flex h-10 max-w-md items-center gap-2 rounded-xl border border-[var(--panel-border)] px-3 text-[var(--text-muted)] focus-within:border-[var(--text-primary)]/30">
        <Search className="h-4 w-4" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filtrer les commandes" className="h-full flex-1 bg-transparent text-[14px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]" />
      </label>
      <div className="mt-5">
        {list.length > 0 ? <CommandList commands={list} openName={open} /> : <p className="border-t border-[var(--panel-border)] py-10 text-center text-[14px] text-[var(--text-muted)]">Aucune commande ne correspond. Essaie un autre mot, ou choisis « Toutes ».</p>}
      </div>
    </>
  );
}

function ProtectionsView({ open: initial }: { open?: string }) {
  const [open, setOpen] = useState<string | null>(initial ?? null);
  useEffect(() => {
    if (!initial) return;
    setOpen(initial);
    requestAnimationFrame(() => document.getElementById(`prot-${initial}`)?.scrollIntoView({ block: "center" }));
  }, [initial]);
  return (
    <>
      <PageTitle title="Toutes les protections" lead={`Les ${PROTECTION_COUNT} protections d'Etho, ce que chacune fait par défaut et ce qu'il répare après une attaque. Toutes sont gratuites.`} />
      {PROTECTION_GROUPS.map((group) => (
        <section key={group.label} className="mt-10">
          <h2 className="botsite-display mb-3 text-[19px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
            {group.label}
            <span className="ml-2 font-sans text-[13px] font-normal text-[var(--text-muted)]">{group.items.length}</span>
          </h2>
          <div className="border-b border-[var(--panel-border)]">
            {group.items.map((p) => {
              const isOpen = open === p.key;
              return (
                <div key={p.key} id={`prot-${p.key}`} className={cn("border-t border-[var(--panel-border)]", isOpen && "-mx-3 rounded-2xl border-transparent bg-[var(--text-primary)]/[0.035] px-3")}>
                  <button type="button" onClick={() => setOpen(isOpen ? null : p.key)} aria-expanded={isOpen} className="grid w-full grid-cols-[1fr_auto_20px] items-center gap-4 py-3.5 text-left">
                    <span className="min-w-0">
                      <span className="block font-semibold text-[var(--text-primary)]">{p.label}</span>
                      <span className="mt-0.5 block text-[13.5px] text-[var(--text-muted)]">{p.description}</span>
                    </span>
                    {p.recommended ? <span className="whitespace-nowrap rounded-full bg-[var(--success)]/12 px-2.5 py-0.5 text-[12px] font-medium text-[var(--success)]">Recommandée</span> : <span />}
                    <ChevronDown className={cn("h-4 w-4 text-[var(--text-muted)] transition-transform duration-200", isOpen && "rotate-180")} />
                  </button>
                  <Expand open={isOpen}>
                    <div className="grid gap-4 border-t border-[var(--panel-border)] py-4 sm:grid-cols-2">
                      <div>
                        <p className="text-[12.5px] font-semibold text-[var(--text-muted)]">Par défaut</p>
                        <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-primary)]/90">{p.behaviour}</p>
                      </div>
                      {p.aftermath && (
                        <div>
                          <p className="text-[12.5px] font-semibold text-[var(--text-muted)]">Après l'attaque</p>
                          <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-primary)]/90">{p.aftermath}</p>
                        </div>
                      )}
                      {p.lockdownAdvised && <p className="text-[13px] text-[var(--warning)] sm:col-span-2">Etho conseille de verrouiller le serveur quand elle se déclenche.</p>}
                      <div className="sm:col-span-2">
                        <DiscordCommand example={`/protection voir protection:${p.key}`} small />
                      </div>
                    </div>
                  </Expand>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}

type SearchItem = { kind: string; title: string; text: string; href: string };

const SEARCH_INDEX: SearchItem[] = [
  ...GUIDES.map((g) => ({ kind: "Guide", title: g.title, text: `${g.description} ${g.content.join(" ")} ${(g.steps ?? []).map((s) => `${s.title} ${s.content}`).join(" ")}`, href: guideHref(g.id) })),
  ...DOC_COMMANDS.map((c) => ({ kind: "Commande", title: `/${c.name}`, text: `${c.description} ${c.subcommands.map((s) => `${s.name} ${s.description}`).join(" ")}`, href: `#commandes/${c.name}` })),
  ...DOC_PROTECTIONS.map((p) => ({ kind: "Protection", title: p.label, text: `${p.description} ${p.behaviour} ${p.category}`, href: `#protections/${p.key}` })),
];

function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { reduced } = useMotionPref();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => {
    const q = normalize(query.trim().replace(/^\//, ""));
    if (!q) return SEARCH_INDEX.filter((i) => i.kind === "Guide").slice(0, 8);
    const words = q.split(/\s+/);
    return SEARCH_INDEX.map((item) => {
      const title = normalize(item.title);
      const all = `${title} ${normalize(item.text)}`;
      if (!words.every((w) => all.includes(w))) return null;
      return { item, score: (title.includes(q) ? 0 : 10) + (title.startsWith(q) || title.startsWith(`/${q}`) ? -5 : 0) };
    })
      .filter((r): r is { item: SearchItem; score: number } => r !== null)
      .sort((a, b) => a.score - b.score)
      .slice(0, 12)
      .map((r) => r.item);
  }, [query]);
  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);
  const pick = (item?: SearchItem) => {
    if (!item) return;
    window.location.hash = item.href;
    onClose();
  };
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onMouseDown={onClose}>
          <motion.div
            role="dialog"
            aria-label="Recherche dans la documentation"
            initial={reduced ? false : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE_SNAP }}
            onMouseDown={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--bg-main)] shadow-2xl"
          >
            <div className="flex h-14 items-center gap-3 border-b border-[var(--panel-border)] px-4">
              <Search className="h-4.5 w-4.5 text-[var(--text-muted)]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => (e.key === "ArrowDown" ? Math.min(a + 1, results.length - 1) : Math.max(a - 1, 0)));
                  } else if (e.key === "Enter") pick(results[active]);
                  else if (e.key === "Escape") onClose();
                }}
                placeholder="Un problème, une commande, une protection"
                className="h-full flex-1 bg-transparent text-[15px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
              />
              <kbd className="rounded-md border border-[var(--panel-border)] px-1.5 text-[11px] text-[var(--text-muted)]">Échap</kbd>
            </div>
            <ul className="max-h-[52vh] overflow-y-auto p-2">
              {results.length === 0 && <li className="px-3 py-8 text-center text-[14px] text-[var(--text-muted)]">Rien trouvé pour « {query} ». Essaie un mot plus court, comme « raid » ou « musique ».</li>}
              {results.map((r, i) => (
                <li key={r.href}>
                  <button type="button" onMouseEnter={() => setActive(i)} onClick={() => pick(r)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors", i === active && "bg-[var(--text-primary)]/[0.06]")}>
                    <span className="w-[76px] shrink-0 text-[12px] text-[var(--text-muted)]">{r.kind}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-[var(--text-primary)]">{r.title}</span>
                      <span className="block truncate text-[12.5px] text-[var(--text-muted)]">{r.text}</span>
                    </span>
                    {i === active && <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function NavLink({ href, active, icon: Icon, label, count, sub }: { href: string; active: boolean; icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>; label: string; count?: number; sub?: boolean }) {
  if (sub)
    return (
      <a href={href} className={cn("block py-1.5 pl-[42px] pr-2 text-[13.5px] transition-colors", active ? "text-[var(--text-primary)] shadow-[inset_2px_0_0_var(--accent-primary)]" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
        {label}
      </a>
    );
  return (
    <a href={href} className={cn("relative flex items-center gap-3 rounded-[10px] px-2.5 py-2 text-[14.5px] font-medium transition-colors", active ? "text-[var(--text-primary)]" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
      {active && <motion.span layoutId="docs-nav-active" className="absolute inset-0 rounded-[10px] bg-[var(--text-primary)]/[0.07]" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
      {Icon && <Icon className={cn("relative h-[18px] w-[18px] shrink-0", active && "text-[var(--accent-primary)]")} strokeWidth={1.8} />}
      <span className="relative">{label}</span>
      {count !== undefined && <span className="relative ml-auto text-[12px] text-[var(--text-muted)]/70">{count}</span>}
    </a>
  );
}

function Sidebar({ route, onSearch }: { route: Route; onSearch: () => void }) {
  const currentTopic = route.kind === "topic" ? route.id : route.kind === "guide" ? GUIDES.find((g) => g.id === route.id)?.topic : undefined;
  return (
    <div className="flex h-full flex-col px-3.5 pb-4 pt-5">
      <Link href="/bot" className="mb-5 flex items-center gap-2.5 px-2">
        <img src="/branding/etho-mark.png" alt="" width={28} height={28} className="h-7 w-7 rounded-lg" />
        <span className="botsite-display text-[17px] font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">Etho</span>
        <span className="text-[12px] font-medium text-[var(--text-muted)]">Documentation</span>
      </Link>
      <button type="button" onClick={onSearch} className="mb-4 flex h-9 items-center gap-2 rounded-[10px] border border-[var(--panel-border)] px-3 text-[13px] text-[var(--text-muted)] transition-colors hover:border-[var(--text-primary)]/25 lg:hidden">
        <Search className="h-4 w-4" />
        Chercher
      </button>
      <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
        <NavLink href="#" active={route.kind === "home"} icon={House} label="Accueil" />
        {TOPICS.map((t) => (
          <Fragment key={t.id}>
            <NavLink href={topicHref(t.id)} active={currentTopic === t.id} icon={t.icon} label={t.title} count={GUIDES.filter((g) => g.topic === t.id).length || undefined} />
            {currentTopic === t.id && route.kind === "guide" && GUIDES.filter((g) => g.topic === t.id).map((g) => <NavLink key={g.id} sub href={guideHref(g.id)} active={route.id === g.id} label={g.title} />)}
          </Fragment>
        ))}
        <hr className="mx-1 my-2.5 border-[var(--panel-border)]" />
        <NavLink href="#commandes" active={route.kind === "commands"} icon={SquareSlash} label="Commandes" count={DOC_COMMANDS.length} />
        <NavLink href="#protections" active={route.kind === "protections"} icon={ListChecks} label="Protections" count={PROTECTION_COUNT} />
      </nav>
      <div className="mt-4 flex flex-col gap-0.5 border-t border-[var(--panel-border)] pt-3 text-[13px]">
        <Link href="/discord" className="rounded-lg px-2.5 py-1.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]">Ouvrir la console</Link>
        <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]">
          Serveur de support
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <Link href="/bot" className="rounded-lg px-2.5 py-1.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]">Site du bot</Link>
      </div>
    </div>
  );
}

export default function DocumentationView() {
  const { reduced } = useMotionPref();
  const [route, setRoute] = useState<Route>({ kind: "home" });
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);

  const sync = useCallback(() => {
    const next = parseHash(window.location.hash);
    setRoute(next);
    setMenuOpen(false);
    if (!("open" in next && next.open)) window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    sync();
    window.addEventListener("hashchange", sync);
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        e.stopPropagation();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [sync]);

  const crumb =
    route.kind === "guide"
      ? [TOPIC_BY_ID[GUIDES.find((g) => g.id === route.id)!.topic].title, GUIDES.find((g) => g.id === route.id)!.title]
      : route.kind === "topic"
      ? [TOPIC_BY_ID[route.id].title]
      : route.kind === "commands"
      ? ["Commandes"]
      : route.kind === "protections"
      ? ["Protections"]
      : ["Accueil"];

  return (
    <div className="min-h-dvh bg-[var(--bg-main)] text-[var(--text-primary)] lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="hidden border-r border-[var(--panel-border)] lg:sticky lg:top-0 lg:block lg:h-dvh">
        <Sidebar route={route} onSearch={() => setSearchOpen(true)} />
      </aside>
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/55 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMenuOpen(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[280px] border-r border-[var(--panel-border)] bg-[var(--bg-main)] lg:hidden"
              initial={reduced ? false : { x: -290 }}
              animate={{ x: 0 }}
              exit={reduced ? undefined : { x: -290 }}
              transition={{ duration: 0.28, ease: EASE_SNAP }}
            >
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu" className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="h-4 w-4" />
              </button>
              <Sidebar route={route} onSearch={() => setSearchOpen(true)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div ref={mainRef} className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--panel-border)] bg-[var(--bg-main)]/85 px-4 backdrop-blur-md sm:px-8 lg:px-12">
          <div className="flex min-w-0 items-center gap-2 text-[13px] text-[var(--text-muted)]">
            <button type="button" onClick={() => setMenuOpen(true)} aria-label="Ouvrir le menu" className="-ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:text-[var(--text-primary)] lg:hidden">
              <Menu className="h-4 w-4" />
            </button>
            {crumb.map((c, i) => (
              <Fragment key={i}>
                {i > 0 && <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 sm:block" />}
                <span className={cn("truncate", i === crumb.length - 1 ? "font-medium text-[var(--text-primary)]" : "hidden sm:inline")}>{c}</span>
              </Fragment>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSearchOpen(true)} className="flex h-9 items-center gap-2 rounded-[10px] border border-[var(--panel-border)] bg-[var(--text-primary)]/[0.03] px-3 text-[13px] text-[var(--text-muted)] transition-colors hover:border-[var(--text-primary)]/25 sm:w-[300px] xl:w-[380px]">
              <Search className="h-4 w-4 shrink-0" />
              <span className="hidden truncate sm:inline">Chercher un problème, une commande</span>
              <kbd className="ml-auto hidden rounded-md border border-[var(--panel-border)] px-1.5 text-[11px] sm:inline">Ctrl K</kbd>
            </button>
            <Link href="/discord" className="hidden h-9 items-center rounded-[10px] border border-[var(--panel-border)] px-3.5 text-[13px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--text-primary)]/25 md:inline-flex">
              Ouvrir la console
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1100px] px-5 pb-24 pt-10 sm:px-8 lg:px-14 lg:pt-12">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={routeKey(route)} initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? undefined : { opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.3, ease: EASE_SNAP }}>
              {route.kind === "home" && <HomeView />}
              {route.kind === "topic" && <TopicView id={route.id} />}
              {route.kind === "guide" && <GuideView id={route.id} />}
              {route.kind === "commands" && <CommandsView open={route.open} />}
              {route.kind === "protections" && <ProtectionsView open={route.open} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
