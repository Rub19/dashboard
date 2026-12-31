import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { decodeScript, encodeScript, fillVariables, measure, scriptFromMessage, type Script } from '../src/modules/messages/messageScript.js';

const v2: Script = { v2: true, components: [{ type: 17, accent_color: 0xffc53d, components: [{ type: 10, content: 'Bonjour {user}' }, { type: 24, items: [{ label: 'Règles', components: [{ type: 10, content: 'Sois sympa' }] }] }, { type: 1, components: [{ type: 2, style: 5, label: 'Site', url: 'https://ethone.dev' }] }] }] };
assert.deepEqual(decodeScript(encodeScript(v2)), v2);
assert.deepEqual(decodeScript(`https://x.dev/bot/editeur#${encodeScript(v2)}`), v2);
assert.deepEqual(measure(v2), { nodes: 6, chars: 24 });
assert.equal(decodeScript('etho1.%%%'), null);
assert.equal(decodeScript('autre'), null);
const pack = (o: unknown) => 'etho1.' + deflateRawSync(Buffer.from(typeof o === 'string' ? o : JSON.stringify(o))).toString('base64url');
assert.equal(decodeScript(pack('a'.repeat(5_000_000))), null);
assert.equal(decodeScript(pack({ v2: true, components: [{ type: 1, components: [{ type: 2, style: 5, label: 'x', url: 'javascript:alert(1)' }] }] })), null);
assert.equal(decodeScript(pack({ v2: true, components: Array.from({ length: 5 }, () => ({ type: 10, content: 'a'.repeat(900) })) })), null);
assert.deepEqual(fillVariables({ a: ['{user} {x}'] }, { user: 'moi' }), { a: ['moi {x}'] });
const copied = scriptFromMessage({ v2: true, components: [{ type: 17, id: 1, components: [{ type: 10, id: 2, content: 'ok' }, { type: 1, id: 3, components: [{ type: 2, id: 4, style: 1, custom_id: 'a', label: 'x' }] }] }] });
assert.deepEqual(copied, { v2: true, components: [{ type: 17, components: [{ type: 10, content: 'ok' }] }] });
assert.equal(scriptFromMessage({ v2: false, content: '' }), null);
console.log('OK script de message');
