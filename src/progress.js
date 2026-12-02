const KEY = 'paic-impact-code-v1';

export function loadProgress(knownIds) {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data.ids)) return [];
    const seen = new Set();
    return data.ids.filter((id) => {
      if (typeof id !== 'string' || !knownIds.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  } catch {
    return [];
  }
}

export function saveProgress(ids) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ids: [...ids] }));
  } catch {
    /* Storage can be unavailable in private modes. Progress still works for the session. */
  }
}

export function clearProgress() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* Ignore storage failures. */
  }
}
