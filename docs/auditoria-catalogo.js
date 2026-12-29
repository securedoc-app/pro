/* SecureDoc · Autodiagnóstico del catálogo
 * Se ejecuta en la consola del navegador con una sesión desbloqueada.
 * Solo lee el catálogo. No importa, no publica, no modifica datos.
 * No envía tokens, correo, frase ni contenido de las apps.
 */
(async () => {
  'use strict';

  const VERSION = '1.0';
  const CATALOG_COLL = 'catalog';
  const REQUIRED = ['name', 'version', 'publishedAt', 'authorAlias', 'source', 'sourceCommit', 'sha256', 'sizeBytes'];
  const SHA_RE = /^[a-f0-9]{64}$/i;
  const started = performance.now();
  const issues = [];
  const report = {
    tool: 'SecureDoc catalog self-audit',
    toolVersion: VERSION,
    generatedAt: new Date().toISOString(),
    total: 0,
    durationMs: 0,
    summary: {},
    versions: {},
    issues: [],
    search: [],
  };

  function push(level, code, detail, id) {
    issues.push({ level, code, detail, entry: id || '' });
  }

  function dateOf(value) {
    if (!value) return null;
    if (typeof value.toDate === 'function') return value.toDate();
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function normalize(value) {
    return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
  }

  try {
    if (!window.firebase || typeof firebase.firestore !== 'function') {
      throw new Error('Firebase SDK no está cargado en esta página.');
    }
    const user = firebase.auth().currentUser;
    if (!user) throw new Error('No hay una sesión autenticada.');
    const snap = await firebase.firestore().collection(CATALOG_COLL)
      .orderBy('publishedAt', 'desc').limit(500).get();
    report.total = snap.size;
    const names = new Map();
    const authors = new Map();
    const dates = [];
    snap.forEach((doc) => {
      const d = doc.data() || {};
      const id = doc.id;
      const missing = REQUIRED.filter((key) => d[key] == null || d[key] === '');
      if (missing.length) push('error', 'missing_fields', 'Faltan campos: ' + missing.join(', '), id);
      if (d.name && String(d.name).length > 80) push('warn', 'name_too_long', 'Nombre de más de 80 caracteres.', id);
      if (d.version != null && (!Number.isInteger(Number(d.version)) || Number(d.version) < 1)) push('error', 'version_invalid', 'Versión no entera o menor que 1.', id);
      const when = dateOf(d.publishedAt);
      if (d.publishedAt && !when) push('error', 'published_invalid', 'publishedAt no es una fecha válida.', id);
      if (when) {
        dates.push(when.getTime());
        if (when.getTime() > Date.now() + 86400000) push('warn', 'published_future', 'publishedAt está en el futuro.', id);
      }
      if (d.sha256 && !SHA_RE.test(String(d.sha256))) push('warn', 'sha256_invalid', 'sha256 no tiene 64 caracteres hexadecimales.', id);
      if (d.sizeBytes != null && Number(d.sizeBytes) <= 0) push('warn', 'size_invalid', 'sizeBytes no es positivo.', id);
      if (d.source) {
        if (!d.source.owner || !d.source.repo || !d.source.path) push('warn', 'source_incomplete', 'source no tiene owner, repo y path completos.', id);
      } else if (!d.html) {
        push('warn', 'source_missing', 'No hay source ni html de respaldo.', id);
      }
      if (d.sourceCommit && !/^[0-9a-f]{7,40}$/i.test(String(d.sourceCommit))) push('warn', 'commit_invalid', 'sourceCommit no parece un SHA de Git.', id);
      if (d.name) {
        const key = normalize(d.name);
        names.set(key, (names.get(key) || 0) + 1);
      }
      if (d.authorAlias) authors.set(String(d.authorAlias), (authors.get(String(d.authorAlias)) || 0) + 1);
      const v = String(Number(d.version) || 1);
      report.versions[v] = (report.versions[v] || 0) + 1;
    });

    let duplicateNames = 0;
    names.forEach((count) => { if (count > 1) duplicateNames += 1; });
    if (duplicateNames) push('warn', 'duplicate_names', duplicateNames + ' nombre(s) normalizados se repiten.', '');
    report.summary = {
      entries: report.total,
      authors: authors.size,
      versions: Object.keys(report.versions).length,
      duplicateNormalizedNames: duplicateNames,
      invalidDates: report.issues.filter((i) => i.code === 'published_invalid').length,
      missingFields: report.issues.filter((i) => i.code === 'missing_fields').length,
      entriesWithSource: report.total - report.issues.filter((i) => i.code === 'source_missing').length,
      oldest: dates.length ? new Date(Math.min(...dates)).toISOString() : null,
      newest: dates.length ? new Date(Math.max(...dates)).toISOString() : null,
    };

    const sample = Array.from(snap.docs).slice(0, 12).map((doc) => String((doc.data() || {}).name || '')).filter(Boolean);
    for (const term of sample.slice(0, 5)) {
      const word = term.split(/\s+/)[0];
      if (!word) continue;
      const hits = Array.from(snap.docs).filter((doc) => {
        const d = doc.data() || {};
        return (String(d.name || '') + ' ' + String(d.authorAlias || '')).toLowerCase().includes(word.toLowerCase());
      }).length;
      report.search.push({ term: word, hits });
    }
  } catch (error) {
    report.error = String((error && error.message) || error);
  }

  report.issues = issues;
  report.durationMs = Math.round(performance.now() - started);
  const json = JSON.stringify(report, null, 2);
  console.log('%cSecureDoc · auditoría de catálogo', 'font-weight:bold;color:#4f46e5');
  console.table(report.summary);
  console.log(report.error ? 'Error: ' + report.error : 'Informe listo. Issues: ' + issues.length);
  console.log(json);
  try {
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'auditoria-catalogo-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (error) {
    console.warn('No se pudo descargar el JSON; copia el objeto de la consola.', error);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(json).catch(() => {});
  }
  return report;
})();
