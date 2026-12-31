import type { ComponentType } from "react";

export type StepRow = { icon: ComponentType<{ className?: string }>; title: string; text: string; command?: string };

export default function Step({ title, text, rows }: { title: string; text: string; rows: StepRow[] }) {
  return (
    <div>
      <h2 className="botsite-display text-[28px] font-extrabold leading-[1.05] text-[var(--text-primary)] sm:text-[38px]">{title}</h2>
      <p className="mt-3 max-w-[56ch] text-[14.5px] leading-relaxed text-[var(--text-muted)]">{text}</p>
      <ul className="mt-6 divide-y divide-[var(--panel-border)] border-y border-[var(--panel-border)]">
        {rows.map(({ icon: Icon, title: name, text: detail, command }) => (
          <li key={name} className="flex items-start gap-3.5 py-3.5">
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-primary)]" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">{name}</p>
              <p className="mt-0.5 text-[13px] leading-snug text-[var(--text-muted)]">{detail}</p>
            </div>
            {command && <code className="shrink-0 rounded-md bg-[var(--bg-surface)] px-2 py-1 font-mono text-[12px] text-[var(--text-primary)]">{command}</code>}
          </li>
        ))}
      </ul>
    </div>
  );
}
