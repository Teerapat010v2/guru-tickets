import assert from 'node:assert/strict';
import { cleanSpecs } from './asset.specs.ts';

const s = cleanSpecs({ model: 'x'.repeat(500), ramGB: 99999, diskGB: -5, year: 'abc', score: 140, serial: 'SN123', evil: '<script>', disks: Array.from({ length: 20 }, () => ({ name: 'd', sizeGB: 1e12 })) });
assert.equal(s.model.length, 120, 'model clipped');
assert.equal(s.ramGB, 4096, 'ramGB capped');
assert.equal(s.diskGB, 0, 'negative → 0');
assert.equal(s.year, null, 'bad year → null');
assert.equal(s.score, 100, 'score capped');
assert.equal(s.serial, 'SN123');
assert.equal(s.disks.length, 8, 'disks limited');
assert.equal(s.disks[0].sizeGB, 1000000, 'disk size capped');
assert.ok(!('evil' in s), 'unknown field dropped');
assert.equal(cleanSpecs({}).score, null, 'no score → null');
assert.equal(cleanSpecs({ model: null }).model, '', 'null → empty');
console.log('asset.specs: all tests passed');
