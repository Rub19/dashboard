import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const FILE = path.resolve('data', 'uptime.json');
const MINUTE = 60_000;
const DAY = 86_400_000;
const KEEP = 90;

export type UptimeLog = { since: number | null; last: number; days: Record<string, number> };

export const dayOf = (at: number): string => new Date(at).toISOString().slice(0, 10);

export function record(log: UptimeLog, now: number, up: boolean): boolean {
  const minute = Math.floor(now / MINUTE);
  if (minute <= log.last) return false;
  log.last = minute;
  log.since ??= minute * MINUTE;
  if (up) log.days[dayOf(now)] = (log.days[dayOf(now)] ?? 0) + 1;
  const oldest = dayOf(now - (KEEP - 1) * DAY);
  for (const day of Object.keys(log.days)) if (day < oldest) delete log.days[day];
  return true;
}

export function lastDays(log: UptimeLog, now: number): { date: string; up: number | null }[] {
  return Array.from({ length: KEEP }, (_, i) => {
    const date = dayOf(now - (KEEP - 1 - i) * DAY);
    const start = Date.parse(date);
    const from = log.since === null ? Infinity : Math.max(start, log.since);
    const expected = Math.floor((Math.min(start + DAY, now) - from) / MINUTE);
    return { date, up: expected > 0 ? Math.min(1, (log.days[date] ?? 0) / expected) : null };
  });
}

function load(): UptimeLog {
  try {
    return JSON.parse(readFileSync(FILE, 'utf8')) as UptimeLog;
  } catch {
    return { since: null, last: 0, days: {} };
  }
}

export const uptimeLog = load();

export function startUptimeLog(isUp: () => boolean): void {
  const tick = () => {
    if (!record(uptimeLog, Date.now(), isUp())) return;
    mkdirSync(path.dirname(FILE), { recursive: true });
    writeFileSync(`${FILE}.tmp`, JSON.stringify(uptimeLog));
    renameSync(`${FILE}.tmp`, FILE);
  };
  const safe = () => {
    try {
      tick();
    } catch {}
  };
  safe();
  setInterval(safe, MINUTE / 4).unref();
}
