import test from 'node:test';
import assert from 'node:assert/strict';
import { InspectionTimer, HOLD_MS, INSPECTION_MS } from '../inspection.js';

test('short press (<0.5s) does nothing', () => {
  const m = new InspectionTimer();
  assert.equal(m.press(1000), 'holding');
  assert.equal(m.tick(1000 + HOLD_MS - 1), null);
  assert.equal(m.release(1000 + HOLD_MS - 1), 'hold-cancelled');
  assert.equal(m.state, 'idle');
});

test('hold 0.5s starts inspection; releasing does NOT start the solve', () => {
  const m = new InspectionTimer();
  m.press(0);
  assert.equal(m.tick(HOLD_MS), 'inspection-start');
  assert.equal(m.state, 'inspection');
  assert.equal(m.inspectionRemainingMs(HOLD_MS), INSPECTION_MS);
  // 手を離しても開始せず、カウントダウンが続く
  assert.equal(m.release(HOLD_MS + 1000), null);
  assert.equal(m.state, 'inspection');
  assert.equal(m.inspectionRemainingMs(HOLD_MS + 1000), INSPECTION_MS - 1000);
});

test('during inspection: hold 0.5s to ready, release to start', () => {
  const m = new InspectionTimer();
  m.press(0);
  m.tick(HOLD_MS);
  const t = HOLD_MS + 3000;
  // 押し始めても即スタートしない（長押し開始）
  assert.equal(m.press(t), 'inspection-holding');
  assert.equal(m.state, 'inspection-holding');
  // カウントダウンは長押し中も続く
  assert.equal(m.inspectionRemainingMs(t), INSPECTION_MS - 3000);
  assert.equal(m.tick(t + HOLD_MS - 1), null);
  assert.equal(m.state, 'inspection-holding');
  // 0.5秒で準備完了
  assert.equal(m.tick(t + HOLD_MS), 'inspection-ready');
  assert.equal(m.state, 'inspection-ready');
  // 離した瞬間にスタートし、その時刻が起点になる
  assert.equal(m.release(t + HOLD_MS + 120), 'solve-start');
  assert.equal(m.state, 'running');
  assert.equal(m.startedAt, t + HOLD_MS + 120);
  assert.equal(m.autoStarted, false);
});

test('releasing before ready returns to inspection, countdown continues', () => {
  const m = new InspectionTimer();
  m.press(0);
  m.tick(HOLD_MS);
  const t = HOLD_MS + 2000;
  m.press(t);
  assert.equal(m.release(t + 200), 'inspection-hold-aborted');
  assert.equal(m.state, 'inspection');
  assert.equal(m.inspectionRemainingMs(t + 200), INSPECTION_MS - 2200);
});

test('inspection auto-starts at 15s and the later release does not stop it', () => {
  const m = new InspectionTimer();
  m.press(0);
  m.tick(HOLD_MS);
  const end = HOLD_MS + INSPECTION_MS;
  assert.equal(m.tick(end - 1), null);
  assert.equal(m.tick(end), 'auto-start');
  assert.equal(m.state, 'running');
  assert.equal(m.startedAt, end); // 15秒ちょうどが起点（インスペクションは計測に含めない）
  assert.equal(m.autoStarted, true);
  assert.equal(m.release(end + 500), null); // 指を離しても止まらない
  assert.equal(m.state, 'running');
});

test('auto-start wins even while holding to start near the 15s limit', () => {
  const m = new InspectionTimer();
  m.press(0);
  m.tick(HOLD_MS);
  const end = HOLD_MS + INSPECTION_MS;
  m.press(end - 300); // 残り0.3秒で長押し開始（準備完了は15秒超過後になる）
  assert.equal(m.state, 'inspection-holding');
  assert.equal(m.tick(end), 'auto-start');
  assert.equal(m.startedAt, end);
  assert.equal(m.autoStarted, true);
});

test('cancel works during holding, inspection, and start-hold states', () => {
  const m = new InspectionTimer();
  assert.equal(m.cancel(), false);
  m.press(0);
  assert.equal(m.cancel(), true);
  assert.equal(m.state, 'idle');
  m.press(0);
  m.tick(HOLD_MS);
  assert.equal(m.cancel(), true);
  assert.equal(m.state, 'idle');
  m.press(0);
  m.tick(HOLD_MS);
  m.press(HOLD_MS + 100);
  assert.equal(m.state, 'inspection-holding');
  assert.equal(m.cancel(), true);
  assert.equal(m.state, 'idle');
  m.press(0);
  m.tick(HOLD_MS);
  m.press(HOLD_MS + 100);
  m.tick(HOLD_MS + 100 + HOLD_MS);
  assert.equal(m.state, 'inspection-ready');
  assert.equal(m.cancel(), true);
  assert.equal(m.state, 'idle');
});

test('press while running is left to the caller (stop), release is ignored', () => {
  const m = new InspectionTimer();
  m.press(0);
  m.tick(HOLD_MS);
  m.press(HOLD_MS + 100);
  m.tick(HOLD_MS + 100 + HOLD_MS);
  m.release(HOLD_MS + 100 + HOLD_MS); // 長押し→離して開始
  assert.equal(m.state, 'running');
  assert.equal(m.press(HOLD_MS + 5000), null);
  assert.equal(m.state, 'running');
  m.finish();
  assert.equal(m.state, 'idle');
});
