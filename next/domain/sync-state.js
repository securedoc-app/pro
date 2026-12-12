/** Lectura pura de punteros, locks y outbox. No escribe. */
export function lockState(pointer, now = Date.now()) {
  const lock = pointer && pointer.lock;
  if (!lock || !lock.owner || !lock.until) return { locked: false, owner: null, expiresAt: null };
  const until = Date.parse(lock.until);
  return { locked: Number.isFinite(until) && until > now, owner: lock.owner, expiresAt: lock.until };
}

export function summarizePointers(pointers) {
  const list = Array.isArray(pointers) ? pointers : [];
  return {
    total: list.length,
    published: list.filter((p) => p && p.publishedTag).length,
    drafts: list.filter((p) => p && p.draftCommit && !p.publishedTag).length,
    locked: list.filter((p) => lockState(p).locked).length,
    unsynced: list.filter((p) => p && p.outboxPending).length,
  };
}

export function summarizeOutbox(events) {
  const list = Array.isArray(events) ? events : [];
  const counts = { pending: 0, processing: 0, orphan: 0, dead: 0, done: 0 };
  list.forEach((event) => { if (event && counts[event.status] != null) counts[event.status] += 1; });
  return { total: list.length, ...counts, blocked: counts.pending + counts.processing + counts.orphan + counts.dead };
}
