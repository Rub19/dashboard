const PARIS = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' });

export function parisNow(now = new Date()): { day: string; hour: number; weekday: string; date: number } {
  const p = Object.fromEntries(PARIS.formatToParts(now).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), weekday: p.weekday, date: Number(p.day) };
}

export function boardDue(period: string, hour: number, last: string | undefined, now = new Date()): string | null {
  const p = parisNow(now);
  if (p.hour !== hour || last === p.day) return null;
  if (period === 'week' && p.weekday !== 'Mon') return null;
  if (period === 'month' && p.date !== 1) return null;
  return p.day;
}

export const periodDays = (period: string, now = new Date()): number => (period === 'day' ? 1 : period === 'week' ? 7 : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).getUTCDate());

export function isOpenAt(open: number, close: number, now = new Date()): boolean {
  if (open === close) return true;
  const { hour } = parisNow(now);
  return open < close ? hour >= open && hour < close : hour >= open || hour < close;
}
