const $ = (s) => document.querySelector(s);
const BROKER = 'https://securedoc-broker.securedoc-app.workers.dev';
const state = { user: null, apps: [], projectHtml: {}, selected: null };
const esc = (v) => String(v == null ? '' : v);
function status(text, kind) { const el = $('#status'); el.textContent = text; el.className = 'micro ' + (kind || ''); }

async function boot() {
  if (!window.FIREBASE_CONFIG) throw new Error('Falta configuración Firebase');
  if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
  firebase.auth().onAuthStateChanged(async (user) => {
    if (!user) { status('Necesitas una sesión activa. Abre la consola y vuelve.', 'text-danger'); return; }
    state.user = user;
    try {
      const db = firebase.firestore();
      const snap = await db.collection('users').doc(user.uid).get();
      const doc = snap.data() || {};
      const htmlSnap = await db.collection('users').doc(user.uid).collection('projectHtml').get();
      htmlSnap.forEach((d) => { state.projectHtml[d.id] = d.data() || {}; });
      state.apps = (doc.devProjects || []).filter((p) => p && !p.imported && state.projectHtml[p.id] && state.projectHtml[p.id].prodHtml);
      render();
    } catch (e) { status('Error de lectura: ' + e.message, 'text-danger'); }
  });
  $('#confirm').addEventListener('change', () => { $('#migrate').disabled = !$('#confirm').checked; });
  $('#migrate').addEventListener('click', migrate);
}

function render() {
  const select = $('#app-select');
  select.replaceChildren(...state.apps.map((app) => {
    const option = document.createElement('option');
    option.value = app.id;
    option.textContent = app.name + ' · ' + app.slug + ' · v' + (app.env && app.env.prod && app.env.prod.version || 0);
    return option;
  }));
  const preferred = state.apps.find((a) => a.slug === 'tetris') || state.apps[0];
  if (preferred) select.value = preferred.id;
  $('#count').textContent = state.apps.length + ' disponibles';
  select.addEventListener('change', () => renderPreview(select.value));
  renderPreview(preferred && preferred.id);
}
function renderPreview(id) {
  const app = state.apps.find((a) => a.id === id);
  state.selected = app || null;
  const box = $('#preview');
  if (!app) { box.replaceChildren(); return; }
  const html = state.projectHtml[app.id].prodHtml || '';
  const rows = [['App', app.name], ['Slug', app.slug], ['Versión', 'v' + (app.env.prod.version || 0)], ['HTML', Math.round(html.length / 1024) + ' KB'], ['Spec', app.builder && (app.builder.spec || app.builder.specText) ? 'incluida' : 'sin spec']];
  box.replaceChildren(...rows.map(([k, v]) => { const d = document.createElement('div'); const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; d.append(dt, dd); return d; }));
}
function buildFiles(app) {
  const html = state.projectHtml[app.id].prodHtml || '';
  const base = 'apps/' + app.id;
  const manifest = {
    appId: app.id, slug: app.slug, name: app.name, appVersion: Number(app.env.prod.version) || 0,
    schemaVersion: Number(app.builder && app.builder.schemaVersion) || 1,
    legacyId: app.id, status: app.status || 'published',
    createdAt: app.createdAt || null, updatedAt: app.updatedAt || null,
    migration: { source: 'legacy-devProjects', at: new Date().toISOString(), writes: 0 },
  };
  const files = {
    [base + '/manifest.json']: JSON.stringify(manifest, null, 2),
    [base + '/src/index.html']: html,
    [base + '/README.md']: '# ' + app.name + '\n\nMigrada desde SecureDoc legacy. Solo lectura en esta etapa.\n',
  };
  const spec = app.builder && app.builder.spec ? JSON.stringify(app.builder.spec, null, 2) : (app.builder && app.builder.specText ? app.builder.specText : '');
  if (spec) files[base + '/spec/current.json'] = spec;
  const prompt = app.builder && app.builder.discoveryPrompt ? String(app.builder.discoveryPrompt) : '';
  if (prompt) files[base + '/prompts/creation.md'] = prompt;
  return files;
}
async function migrate() {
  const app = state.selected;
  if (!app) return;
  if (!confirm('Se creará un commit en securedoc-workspace para ' + app.name + '. ¿Continuar?')) return;
  const btn = $('#migrate');
  btn.disabled = true;
  status('Creando commit…');
  try {
    const token = await state.user.getIdToken();
    const res = await fetch(BROKER + '/v1/workspaces/' + encodeURIComponent(app.id) + '/import', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ files: buildFiles(app), message: 'SecureDoc migra ' + app.name + ' (piloto)' }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
    status('Migración completada: ' + data.commit + ' · ' + data.files.length + ' archivos.', 'text-success');
    $('#confirm').checked = false;
    btn.disabled = true;
  } catch (e) {
    status('Error: ' + e.message, 'text-danger');
    btn.disabled = false;
  }
}
boot();
