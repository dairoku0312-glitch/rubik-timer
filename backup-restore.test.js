import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, mergeBackup } from './backup.js';
const r = (id, date) => ({id, date, ms: 1000});
test('merge preserves existing IDs, separates modes and sorts newest first', () => {
  const current = {solve:[r('a', 1)], cross:[]};
  const backup = buildBackup([r('a', 9), r('b', 2), r('b', 2)], [r('a', 3)]);
  const result = mergeBackup(current, backup);
  assert.deepEqual(result.added, {solve:1,cross:1});
  assert.deepEqual(result.merged.solve, [r('b',2),r('a',1)]);
  assert.deepEqual(result.merged.cross, [r('a',3)]);
  assert.deepEqual(mergeBackup(result.merged, backup).added, {solve:0,cross:0});
  assert.deepEqual(current.solve,[r('a',1)]);
});
test('rejects invalid data without modifying current records', () => {
  const current = {solve:[r('a',1)],cross:[]};
  assert.throws(() => mergeBackup(current, buildBackup([r('b',2)], [{id:'bad',ms:-1,date:1}])));
  assert.throws(() => mergeBackup(current, {version:2}));
  assert.deepEqual(current,{solve:[r('a',1)],cross:[]});
});
