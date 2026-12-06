import test from 'node:test';
import assert from 'node:assert/strict';
import { WakeLockKeeper, startWakeLock } from '../wakelock.js';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

function fakeSentinel() {
  const listeners = [];
  return {
    releasedCount: 0,
    addEventListener(name, fn) { if (name === 'release') listeners.push(fn); },
    release() { this.releasedCount++; return Promise.resolve(); },
    emitRelease() { listeners.forEach(fn => fn()); },
  };
}

function fakeEnv({ supported = true } = {}) {
  const env = {
    visible: true,
    calls: 0,
    sentinels: [],
    request: supported ? async () => {
      env.calls++;
      const s = fakeSentinel();
      env.sentinels.push(s);
      return s;
    } : null,
    isVisible: () => env.visible,
  };
  return env;
}

test('unsupported browser: enable is a silent no-op', async () => {
  const keeper = new WakeLockKeeper(fakeEnv({ supported: false }));
  assert.equal(keeper.supported, false);
  await keeper.enable();
  await keeper.handleVisibilityChange();
  assert.equal(keeper.active, false);
});

test('enable acquires once and repeated enables do not re-request', async () => {
  const env = fakeEnv();
  const keeper = new WakeLockKeeper(env);
  await keeper.enable();
  assert.equal(keeper.active, true);
  assert.equal(env.calls, 1);
  await keeper.enable();
  assert.equal(env.calls, 1);
});

test('does not acquire while hidden, acquires when visible again', async () => {
  const env = fakeEnv();
  env.visible = false;
  const keeper = new WakeLockKeeper(env);
  await keeper.enable();
  assert.equal(env.calls, 0);
  assert.equal(keeper.active, false);
  env.visible = true;
  await keeper.handleVisibilityChange();
  assert.equal(env.calls, 1);
  assert.equal(keeper.active, true);
});

test('system release while visible triggers re-acquire', async () => {
  const env = fakeEnv();
  const keeper = new WakeLockKeeper(env);
  await keeper.enable();
  env.sentinels[0].emitRelease();
  await flush();
  assert.equal(env.calls, 2);
  assert.equal(keeper.active, true);
});

test('system release while hidden does not re-acquire', async () => {
  const env = fakeEnv();
  const keeper = new WakeLockKeeper(env);
  await keeper.enable();
  env.visible = false;
  env.sentinels[0].emitRelease();
  await flush();
  assert.equal(env.calls, 1);
  assert.equal(keeper.active, false);
});

test('request failure is swallowed and nothing breaks', async () => {
  const keeper = new WakeLockKeeper({
    request: async () => { throw new Error('NotAllowedError'); },
    isVisible: () => true,
  });
  await keeper.enable();
  assert.equal(keeper.active, false);
});

test('startWakeLock wires pointerdown and visibilitychange', async () => {
  const handlers = {};
  const sentinel = fakeSentinel();
  let calls = 0;
  const win = {
    document: {
      visibilityState: 'visible',
      addEventListener(name, fn) { handlers[name] = fn; },
    },
    navigator: {
      wakeLock: { request: async () => { calls++; return sentinel; } },
    },
  };
  const keeper = startWakeLock(win);
  assert.equal(keeper.supported, true);
  assert.equal(keeper.active, false);
  handlers.pointerdown();
  await flush();
  assert.equal(calls, 1);
  assert.equal(keeper.active, true);
  // visibilitychange while already held stays a no-op
  handlers.visibilitychange();
  await flush();
  assert.equal(calls, 1);
});

test('startWakeLock on unsupported browser stays silent', () => {
  const win = {
    document: { visibilityState: 'visible', addEventListener() { throw new Error('must not register'); } },
    navigator: {},
  };
  const keeper = startWakeLock(win);
  assert.equal(keeper.supported, false);
});
