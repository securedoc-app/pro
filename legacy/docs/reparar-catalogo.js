/* SecureDoc · Backfill del catálogo (SOLO DIAGNÓSTICO)
 * Ejecutar en la consola con una sesión desbloqueada.
 * NO escribe en Firestore. Calcula la propuesta y descarga un JSON para revisarla.
 */
(async () => {
  'use strict';
  const OUT = [];
  const started = performance.now();
  const CATALOG_COLL = 'catalog';

  const dateOf = (v) => {
    if (!v) return null;
    if (typeof v.toDate === 'function') return v.toDate();
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  async function fingerprint(text) {
    if (window.AppCrypto && typeof AppCrypto.contentFingerprint === 'function') {
      return AppCrypto.contentFingerprint(text);
    }
    const bytes = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return {
      sha256: [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join(''),
      sizeBytes: bytes.byteLength,
    };
  }

  async function resolveCommit(owner, repo, branch) {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(branch)}`, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('GitHub API respondió ' + res.status);
    const data = await res.json();
    return data && data.sha ? String(data.sha) : '';
  }

  try {
    if (!window.firebase || typeof firebase.firestore !== 'function') throw new Error('Firebase SDK no está cargado.');
    if (!firebase.auth().currentUser) throw new Error('No hay una sesión autenticada.');
    const snap = await firebase.firestore().collection(CATALOG_COLL).orderBy('publishedAt', 'desc').limit(500).get();
    for (const doc of snap.docs) {
      const d = doc.data() || {};
      const missing = ['sourceCommit', 'sha256', 'sizeBytes'].filter((k) => d[k] == null || d[k] === '');
      if (!missing.length) continue;
      const item = {
        id: doc.id,
        name: d.name || '',
        version: Number(d.version) || 1,
        publishedAt: dateOf(d.publishedAt)?.toISOString() || null,
        source: d.source || null,
        missing,
        proposal: null,
        risk: 'La fuente puede haber cambiado desde la publicación. Revisar antes de aplicar.',
      };
      try {
        const src = d.source;
        if (!src || !src.owner || !src.repo || !src.path) throw new Error('source incompleto');
        const branch = src.branch || 'main';
        const commit = (d.sourceCommit && /^[0-9a-f]{7,40}$/i.test(String(d.sourceCommit)))
          ? String(d.sourceCommit)
          : await resolveCommit(src.owner, src.repo, branch);
        const raw = `https://raw.githubusercontent.com/${src.owner}/${src.repo}/${commit || branch}/${src.path}`;
        const res = await fetch(raw, { cache: 'no-store' });
        if (!res.ok) throw new Error('raw respondió ' + res.status);
        const text = await res.text();
        if (!text.trim()) throw new Error('el archivo está vacío');
        const fp = await fingerprint(text);
        item.proposal = {
          sourceCommit: commit || null,
          sha256: fp.sha256,
          sizeBytes: fp.sizeBytes,
          sourceUrl: raw,
        };
      } catch (error) {
        item.error = String(error.message || error);
      }
      OUT.push(item);
    }
  } catch (error) {
    OUT.push({ fatal: String(error.message || error) });
  }

  const report = {
    tool: 'SecureDoc catalog backfill dry-run',
    generatedAt: new Date().toISOString(),
    durationMs: Math.round(performance.now() - started),
    writes: 0,
    entries: OUT,
  };
  console.log('%cSecureDoc · propuesta de backfill (sin escribir)', 'font-weight:bold;color:#b45309');
  console.table(OUT.map((x) => ({ id: x.id, name: x.name, missing: (x.missing || []).join(', '), proposal: !!x.proposal, error: x.error || '' })));
  console.log(report);
  try {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'backfill-catalogo-propuesta-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (error) {
    console.warn('No se pudo descargar el JSON; copia el objeto de la consola.', error);
  }
  return report;
})();
