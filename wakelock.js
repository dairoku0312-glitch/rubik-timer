// Screen Wake Lock: アプリ表示中は画面を寝かせない（自動で暗くなるのを防ぐ）。
// ロジック本体（WakeLockKeeper）は依存を注入できる形にしてテスト可能にし、
// ブラウザとの接続は startWakeLock に寄せる。
// 未対応ブラウザ・取得失敗時は黙って何もしない（他の機能に影響させない）。

export class WakeLockKeeper {
  // request: () => Promise<sentinel|null>（未対応なら null を渡す）
  // isVisible: () => boolean（画面が表示中かどうか）
  constructor({ request, isVisible }) {
    this.requestFn = typeof request === 'function' ? request : null;
    this.isVisible = typeof isVisible === 'function' ? isVisible : () => true;
    this.sentinel = null;
    this.wanted = false;
    this.requesting = false;
  }

  get supported() { return this.requestFn !== null; }
  get active() { return this.sentinel !== null; }

  // ユーザー操作をきっかけに呼ぶ。以後は表示中ずっと保持を試みる
  async enable() {
    this.wanted = true;
    await this.acquire();
  }

  async acquire() {
    if (!this.supported || !this.wanted || this.sentinel || this.requesting) return;
    if (!this.isVisible()) return;
    this.requesting = true;
    try {
      const sentinel = await this.requestFn();
      if (!sentinel) return;
      if (!this.isVisible()) {
        // 取得を待つ間に画面が隠れた場合はすぐ手放す
        try { await sentinel.release(); } catch { /* 失敗しても無視 */ }
        return;
      }
      this.sentinel = sentinel;
      if (typeof sentinel.addEventListener === 'function') {
        sentinel.addEventListener('release', () => {
          if (this.sentinel === sentinel) this.sentinel = null;
          // システム都合で解放されたら、表示中なら取り直す
          this.acquire();
        });
      }
    } catch {
      // 取得できなくても他の機能に影響させない
    } finally {
      this.requesting = false;
    }
  }

  // 画面の表示/非表示が変わったときに呼ぶ（戻ってきたら取り直す）
  async handleVisibilityChange() {
    if (this.isVisible()) await this.acquire();
  }
}

export function startWakeLock(win = globalThis.window) {
  if (!win || !win.document || !win.navigator) return null;
  const doc = win.document;
  const nav = win.navigator;
  const keeper = new WakeLockKeeper({
    request: 'wakeLock' in nav ? () => nav.wakeLock.request('screen') : null,
    isVisible: () => doc.visibilityState === 'visible',
  });
  if (!keeper.supported) return keeper;
  // Wake Lock の取得にはユーザー操作のきっかけが要るため pointerdown で有効化する。
  // 保持中の呼び出しは no-op なので、解放後のタップでも自然に取り直せる。
  doc.addEventListener('pointerdown', () => { keeper.enable(); });
  doc.addEventListener('visibilitychange', () => { keeper.handleVisibilityChange(); });
  return keeper;
}
