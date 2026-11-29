// 記録のファイル書き出し（バックアップJSON）
// プライベートブラウズ等で保存が残らない環境でも、ファイル経由で
// 記録管理アプリ（cube-records）へ渡せるようにするための形式。
export function buildBackup(solve, cross, now = Date.now()) {
  return { app: 'cube-timer', version: 1, exportedAt: now, solve, cross };
}
