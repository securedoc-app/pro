const $ = (s) => document.querySelector(s);
const BROKER = 'https://securedoc-broker.securedoc-app.workers.dev';
const MAX = 3;
const state = { user: null, apps: [], projectHtml: {}, selected: new Set() };
function status(t, c) { const n = $('#status'); n.textContent = t; n.className = 'micro ' + (c || ''); }
function buildFiles(app) {
  const html = state.projectHtml[app.id].prodHtml || '';
  const base = 'apps/' + app.id;
  const manifest = { appId: app.id, slug: app.slug, name: app.name, appVersion: Number(app.env.prod.version) || 0, schemaVersion: Number(app.builder && app.builder.schemaVersion) || 1, legacyId: app.id, status: app.status || 'published', createdAt: app.createdAt || null, updatedAt: app.updatedAt || null, migration: { source: 'legacy-devProjects', at: new Date().toISOString(), files: 4, writes: 4 } };
  const files = { [base + '/manifest.json']: JSON.stringify(manifest, null, 2), [base + '/src/index.html']: html, [base + '/README.md']: '# ' + app.name + '\n\nMigrada desde SecureDoc legacy. Solo lectura en esta etapa.\n' };
  const spec = app.builder && app.builder.spec ? JSON.stringify(app.builder.spec, null, 2) : (app.builder && app.builder.specText ? app.builder.specText : '');
  if (spec) files[base + '/spec/current.json'] = spec;
  const prompt = app.builder && app.builder.discoveryPrompt ? String(app.builder.discoveryPrompt) : '';
  if (prompt) files[base + '/prompts/creation.md'] = prompt;
  return files;
}
function render() {
  const box = $('#apps');
  box.replaceChildren(...state.apps.map((app) => {
    const row = document.createElement('label'); row.className = 'batch-row';
    const input = document.createElement('input'); input.type = 'checkbox'; input.value = app.id; input.checked = state.selected.has(app.id);
    input.addEventListener('change', () => {
      if (input.checked) { if (state.selected.size >= MAX) { input.checked = false; status('Máximo 3 apps por lote.', 'text-danger'); return; } state.selected.add(app.id); }
      else state.selected.delete(app.id);
      $('#run').disabled = state.selected.size === 0;
      $('#count').textContent = state.selected.size + ' de ' + MAX;
    });
    const main = document.createElement('span'); main.className = 'batch-main'; const strong = document.createElement('strong'); strong.textContent = app.name; const small = document.createElement('small'); small.textContent = app.slug + ' · v' + (app.env.prod.version || 0); main.append(strong, small);
    row.append(input, main); return row;
  }));
  $('#count').textContent = '0 de ' + MAX;
  $('#run').disabled = true;
}
async function boot() {
  if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
  firebase.auth().onAuthStateChanged(async (user) => {
    if (!user) { status('Necesitas una sesión activa.', 'text-danger'); return; }
    state.user = user;
    const db = firebase.firestore();
    const snap = await db.collection('users').doc(user.uid).get(); const doc = snap.data() || {};
    const hs = await db.collection('users').doc(user.uid).collection('projectHtml').get(); hs.forEach((d) => { state.projectHtml[d.id] = d.data() || {}; });
    const ps = await db.collection('users').doc(user.uid).collection('appPointers').get(); const existing = new Set(); ps.forEach((d) => existing.add(d.id));
    state.apps = (doc.devProjects || []).filter((p) => p && !p.imported && !existing.has(p.id) && state.projectHtml[p.id] && state.projectHtml[p.id].prodHtml);
    render();
  });
  $('#run').addEventListener('click', async () => {
    const picked = state.apps.filter((a) => state.selected.has(a.id));
    if (!picked.length) return;
    if (!confirm('Se migrarán ' + picked.length + ' apps al workspace. No se crearán releases ni catálogo. ¿Continuar?')) return;
    $('#run').disabled = true; let done = 0;
    for (const app of picked) {
      status('Migrando ' + app.name + ' (' + (done + 1) + '/' + picked.length + ')…');
      try {
        const token = await state.user.getIdToken();
        const files = buildFiles(app);
        const imp = await fetch(BROKER + '/v1/workspaces/' + encodeURIComponent(app.id) + '/import', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ files, message: 'SecureDoc lote 1: ' + app.name }) });
        const impData = await imp.json(); if (!imp.ok) throw new Error(impData.error || ('IMPORT_' + imp.status));
        const boot = await fetch(BROKER + '/v1/pointers/bootstrap', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ appId: app.id, slug: app.slug, name: app.name, manifestPath: 'apps/' + app.id + '/manifest.json', draftCommit: impData.commit, appVersion: Number(app.env.prod.version) || 0, schemaVersion: Number(app.builder && app.builder.schemaVersion) || 1 }) });
        const bootData = await boot.json(); if (!boot.ok) throw new Error(bootData.error || ('POINTER_' + boot.status));
        done++; status('OK: ' + app.name + ' · ' + impData.commit.slice(0, 8) + ' · ' + done + '/' + picked.length, 'text-success');
      } catch (e) { status('Error en ' + app.name + ': ' + e.message, 'text-danger'); $('#run').disabled = false; return; }
    }
    status('Lote completado: ' + done + ' apps migradas. Sin releases ni catálogo.', 'text-success');
  });
}
boot();
