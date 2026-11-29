// 削除の取り消しスタック（DOM非依存・テスト可能）
// 直近 UNDO_LIMIT 件までの削除を復旧できる。古いものから捨てる。
export const UNDO_KEY = 'cube-timer.undo.v1';
export const UNDO_LIMIT = 3;

export function pushUndo(stack, entry) {
  return [...stack, entry].slice(-UNDO_LIMIT);
}

export function sanitizeUndoStack(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(e => e && (e.mode === 'solve' || e.mode === 'cross')
    && e.record && typeof e.record.id === 'string'
    && Number.isFinite(e.record.ms) && Number.isFinite(e.record.date)).slice(-UNDO_LIMIT);
}

export function loadUndoStack(storage) {
  try {
    return sanitizeUndoStack(JSON.parse(storage.getItem(UNDO_KEY) || '[]'));
  } catch {
    return [];
  }
}

export function saveUndoStack(storage, stack) {
  try {
    storage.setItem(UNDO_KEY, JSON.stringify(stack.slice(-UNDO_LIMIT)));
    return true;
  } catch {
    return false;
  }
}

// 記録を新しい順の配列へ、日付順を保って戻す
export function restoreRecord(records, record) {
  if (records.some(r => r.id === record.id)) return records;
  const next = [...records];
  const idx = next.findIndex(r => r.date <= record.date);
  if (idx === -1) next.push(record);
  else next.splice(idx, 0, record);
  return next;
}
