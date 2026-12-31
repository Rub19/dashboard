import assert from 'node:assert/strict';
import { lastDays, record, type UptimeLog } from '../src/modules/status/uptimeLog.js';

const log: UptimeLog = { since: null, last: 0, days: {} };
const start = Date.parse('2026-05-10T12:00:00Z');
assert.ok(lastDays(log, start).every((d) => d.up === null));
for (let i = 0; i < 100; i += 1) record(log, start + i * 60_000, i < 75);
assert.equal(record(log, start + 99 * 60_000 + 5_000, true), false);
const days = lastDays(log, start + 100 * 60_000);
assert.equal(days.length, 90);
assert.equal(days[89].date, '2026-05-10');
assert.equal(days[89].up, 0.75);
assert.equal(days[88].up, null);
const later = lastDays(log, start + 2 * 86_400_000);
assert.equal(later[88].up, 0);
record(log, start + 200 * 86_400_000, true);
assert.equal(Object.keys(log.days).length, 1);
console.log('OK journal de disponibilité');
