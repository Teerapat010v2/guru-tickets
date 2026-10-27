import assert from 'node:assert/strict';
import { lockedOut, bump, type Fails } from './throttle.ts';
import { LOCK_MS } from '../config.ts';

const m: Fails = new Map(), t0 = 1_000_000;
for (let i = 0; i < 9; i++) bump(m, 'a', t0);
assert.equal(lockedOut(m, 'a', 10, t0), false, '9 fails: not locked');
bump(m, 'a', t0);
assert.equal(lockedOut(m, 'a', 10, t0), true, '10 fails: locked');
assert.equal(lockedOut(m, 'a', 10, t0 + LOCK_MS), false, 'lock expires');
assert.equal(lockedOut(m, 'b', 10, t0), false, 'other key unaffected');
bump(m, 'a', t0 + LOCK_MS);
assert.equal(m.get('a')?.n, 1, 'count restarts after expiry');
console.log('throttle: all tests passed');
