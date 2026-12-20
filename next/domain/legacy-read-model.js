/**
 * Adaptador de lectura del modelo legacy `users/{uid}.devProjects`.
 * No escribe ni normaliza datos persistidos: solo construye un read model.
 */
export function versionOf(app) {
  return Number(app && app.env && app.env.prod && app.env.prod.version) || 0;
}

export function appSummary(app) {
  const version = versionOf(app);
  return {
    id: app.id,
    name: app.name || app.slug || 'Sin título',
    slug: app.slug || '',
    brief: app.brief || (app.builder && app.builder.brief) || '',
    version,
    status: version ? (app.status || 'published') : (app.status || 'draft'),
    releaseHash: (app.env && app.env.prod && app.env.prod.sha256) || '',
    schemaVersion: Number(app.builder && app.builder.schemaVersion) || 1,
    imported: !!app.imported,
    icon: app.icon || null,
    appIcon: app.appIcon || null,
    catalogId: (app.catalog && app.catalog.id) || null,
    updatedAt: app.updatedAt || (app.builder && app.builder.updatedAt) || null,
    publishHistory: Array.isArray(app.publishHistory) ? app.publishHistory.slice(-20) : [],
    source: app.source || null,
    pointer: null,
  };
}

export function readWorkspace(doc) {
  const apps = Array.isArray(doc && doc.devProjects) ? doc.devProjects.filter((p) => p && !p.imported).map(appSummary) : [];
  const imported = Array.isArray(doc && doc.devProjects) ? doc.devProjects.filter((p) => p && p.imported).map(appSummary) : [];
  const sorted = apps.sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
  return {
    apps: sorted,
    imported,
    allApps: sorted.concat(imported),
    repos: Array.isArray(doc && doc.fileRepos) ? doc.fileRepos.map((r) => ({ id: r.id, name: r.name, private: !!r.private, pages: !!r.pages })) : [],
    profile: (doc && doc.profile) || {},
  };
}

export function assertNoLegacyHtmlPointer(app) {
  if (app && app.env && (app.env.draft || app.env.prod) && ((app.env.draft && app.env.draft.html) || (app.env.prod && app.env.prod.html))) {
    throw new Error('El read model no debe recibir HTML; usa projectHtml como fuente separada.');
  }
  return true;
}
