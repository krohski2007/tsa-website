/** Minimal persisted store with subscriptions. Storage failures degrade to memory. */
export function createStore(key, initial) {
  let value = initial;
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) value = JSON.parse(raw);
  } catch { /* storage unavailable: stay in memory */ }
  const subs = new Set();
  let lastError = null;
  return {
    /** The last persistence error (e.g. quota exceeded), or null. */
    error: () => lastError,
    get: () => value,
    set(next) {
      value = typeof next === 'function' ? next(value) : next;
      try {
        if (value === null || value === undefined) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(value));
        lastError = null;
      } catch (e) { lastError = e; /* quota or privacy mode: value kept in memory */ }
      subs.forEach((fn) => fn(value));
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}
