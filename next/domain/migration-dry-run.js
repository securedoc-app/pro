/**
 * Dry-run de migración legacy → manifiesto de workspace.
 * No escribe: devuelve un plan inspeccionable.
 */
export function buildMigrationPlan({ uid, doc, projectHtml = {}, now = new Date().toISOString() }) {
  const projects = Array.isArray(doc && doc.devProjects) ? doc.devProjects : [];
  const apps = projects.filter((p) => p && !p.imported).map((p) => ({
    legacyId: p.id,
    slug: p.slug || '',
    name: p.name || '',
    status: p.status || 'draft',
    version: Number(p.env && p.env.prod && p.env.prod.version) || 0,
    hasProd: !!(p.env && p.env.prod && (p.env.prod.html || (projectHtml[p.id] && projectHtml[p.id].prodHtml))),
    imported: false,
  }));
  const imported = projects.filter((p) => p && p.imported).map((p) => ({
    legacyId: p.id,
    slug: p.slug || '',
    catalogId: p.source && p.source.catalogId || null,
    releaseId: p.source && p.source.releaseId || null,
    imported: true,
  }));
  return {
    kind: 'legacy-to-workspace-dry-run',
    uid,
    generatedAt: now,
    writes: 0,
    apps,
    imported,
    repos: (doc && doc.fileRepos || []).map((r) => ({ id: r.id, name: r.name, private: !!r.private })),
    blockers: apps.filter((a) => !a.slug || !a.hasProd).map((a) => ({ appId: a.legacyId, reason: !a.slug ? 'sin slug' : 'sin HTML de producción' })),
  };
}
