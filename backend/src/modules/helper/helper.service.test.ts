import assert from 'node:assert/strict';
import { newNonce, ack, status, TTL } from './helper.service.ts';

const t0 = 1_000_000, t = newNonce('u1', t0)!;
assert.match(t, /^[0-9a-f]{24}$/, 'nonce format');
assert.deepEqual(status(t, 'u1', t0), { v: null }, 'no reply yet');
assert.equal(status(t, 'u2', t0), undefined, 'other user cannot read');
ack('ffffffffffffffffffffffff', 2, t0);   // unknown nonce: ignored
ack(t, 2, t0 + 1000);
assert.deepEqual(status(t, 'u1', t0 + 1000), { v: 2 }, 'reply recorded');
assert.equal(status(t, 'u1', t0 + TTL), undefined, 'expires');
const t2 = newNonce('u1', t0)!; ack(t2, 2, t0 + TTL + 1);
assert.equal(status(t2, 'u1', t0 + TTL + 1), undefined, 'late ack ignored');
console.log('helper.service: all tests passed');
