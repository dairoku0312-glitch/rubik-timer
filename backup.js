// 記録のファイル書き出し（バックアップJSON）
// プライベートブラウズ等で保存が残らない環境でも、ファイル経由で
// 記録管理アプリ（cube-records）へ渡せるようにするための形式。
export function buildBackup(solve, cross, now = Date.now()) {
  return { app: 'cube-timer', version: 1, exportedAt: now, solve, cross };
}

export function mergeBackup(current, backup) {
  if (!backup || backup.app !== 'cube-timer' || backup.version !== 1 ||
      !['solve', 'cross'].every(mode => Array.isArray(backup[mode]))) {
    throw new Error('対応していないバックアップ形式です。');
  }
  const merged = {}, added = {};
  for (const mode of ['solve', 'cross']) {
    const map = new Map(current[mode].map(r => [r.id, r]));
    added[mode] = 0;
    for (const r of backup[mode]) {
      if (!r || typeof r.id !== 'string' || !r.id || !Number.isFinite(r.ms) ||
          r.ms < 0 || !Number.isFinite(r.date) || !Number.isFinite(new Date(r.date).getTime())) {
        throw new Error('不正な記録が含まれています。');
      }
      if (!map.has(r.id)) {
        map.set(r.id, {id: r.id, ms: r.ms, date: r.date});
        added[mode]++;
      }
    }
    merged[mode] = [...map.values()].sort((a, b) => b.date - a.date);
  }
  return {merged, added};
}
