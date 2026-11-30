// 長押し＋インスペクションの状態遷移（DOM非依存・テスト可能）
// 状態: idle → holding → inspection → inspection-holding → inspection-ready → running
// - press: 待機中に押し始める。インスペクション中の press はスタート用の長押し開始
// - tick: 時間経過による遷移（長押し成立→インスペクション／スタート準備完了、
//   15秒経過→自動スタート。長押し中・準備完了中でも15秒で自動スタートする）
// - release: スタート準備完了（0.5秒長押し）後の release で計測開始。
//   準備未完了で離すとインスペクションに戻る（カウントダウン継続）。
//   インスペクション中に手を離しても何もしない。計測中の release も何もしない
//   （自動スタート後に指を離しても止まらない）
export const HOLD_MS = 500;
export const INSPECTION_MS = 15000;

const INSPECTION_STATES = ['inspection', 'inspection-holding', 'inspection-ready'];

export class InspectionTimer {
  constructor() {
    this.state = 'idle';
    this.pressAt = 0;
    this.inspectionEndsAt = 0;
    this.startedAt = 0;
    this.autoStarted = false;
  }

  press(now) {
    if (this.state === 'inspection') {
      // インスペクション中はスタート用の長押しを開始する
      this.state = 'inspection-holding';
      this.pressAt = now;
      return 'inspection-holding';
    }
    if (this.state !== 'idle') return null;
    this.state = 'holding';
    this.pressAt = now;
    return 'holding';
  }

  tick(now) {
    if (this.state === 'holding' && now - this.pressAt >= HOLD_MS) {
      this.state = 'inspection';
      this.inspectionEndsAt = now + INSPECTION_MS;
      return 'inspection-start';
    }
    if (INSPECTION_STATES.includes(this.state) && now >= this.inspectionEndsAt) {
      this.state = 'running';
      this.startedAt = this.inspectionEndsAt; // 15秒ちょうどの時刻を起点にする
      this.autoStarted = true;
      return 'auto-start';
    }
    if (this.state === 'inspection-holding' && now - this.pressAt >= HOLD_MS) {
      this.state = 'inspection-ready';
      return 'inspection-ready';
    }
    return null;
  }

  release(now) {
    if (this.state === 'holding') {
      this.state = 'idle';
      return 'hold-cancelled'; // 0.5秒未満: 何も起こらない
    }
    if (this.state === 'inspection-holding') {
      this.state = 'inspection';
      return 'inspection-hold-aborted'; // 準備未完了: インスペクションに戻る
    }
    if (this.state === 'inspection-ready') {
      this.state = 'running';
      this.startedAt = now;
      this.autoStarted = false;
      return 'solve-start';
    }
    // inspection 中に手を離しても開始しない（開始は長押し→離す or 15秒経過）
    // running 中の release も無視（自動スタート後の指離し対策）
    return null;
  }

  cancel() {
    if (this.state === 'holding' || INSPECTION_STATES.includes(this.state)) {
      this.state = 'idle';
      return true;
    }
    return false;
  }

  finish() {
    this.state = 'idle';
    this.autoStarted = false;
  }

  inspectionRemainingMs(now) {
    if (!INSPECTION_STATES.includes(this.state)) return 0;
    return Math.max(0, this.inspectionEndsAt - now);
  }
}
