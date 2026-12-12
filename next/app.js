import { readWorkspace, appSummary } from './domain/legacy-read-model.js';
import { buildMigrationPlan } from './domain/migration-dry-run.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { user: null, data: null, app: null, view: 'studio', loading: true, error: '' };
const BROKER_URL = 'https://securedoc-broker.securedoc-app.workers.dev';

async function checkBroker() {
  const node = document.getElementById('broker-status');
  if (!node) return;
  try {
    const res = await fetch(BROKER_URL + '/v1/health', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    node.textContent = 'conectado';
    node.classList.add('sage-text');
  } catch (e) {
    node.textContent = 'sin conexión';
    node.classList.add('draft');
  }
}

function showView(name) {
  state.view = name;
  $$('.view').forEach((view) => { view.hidden = view.id !== `${name}-view`; });
  $$('.nav-item').forEach((item) => item.classList.toggle('is-active', item.dataset.view === name));
  const labels = { studio: 'LECTURA', apps: 'APPS', documents: 'DOCUMENTOS', app: 'EXPEDIENTE' };
  const crumb = $('#crumb');
  if (crumb) crumb.textContent = labels[name] || 'LECTURA';
  document.body.classList.remove('nav-open');
  $('#mobile-menu')?.setAttribute('aria-expanded', 'false');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function initials(value) {
  const words = String(value || '?').trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0]).join('').toUpperCase() || '?';
}

function iconFor(app) {
  const icon = app.appIcon || app.icon;
  if (icon && icon.type === 'emoji') return { text: String(icon.value || '?'), emoji: true };
  if (icon && icon.type === 'bootstrap') return { text: '◈', emoji: false };
  return { text: initials(app.name), emoji: false };
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function appIcon(app, large) {
  const data = iconFor(app);
  return el('span', 'app-icon' + (large ? ' large' : '') + (data.emoji ? ' emoji' : ''), data.text);
}

function renderAppRow(app) {
  const button = el('button', 'app-row');
  button.type = 'button';
  button.append(appIcon(app, false));
  const main = el('span', 'app-main');
  main.append(el('strong', '', app.name));
  const meta = el('small');
  meta.textContent = `${app.slug || 'sin-slug'} · ${app.version ? 'v' + app.version : 'sin release'}${app.imported ? ' · importada' : ''}${app.pointer && app.pointer.draftCommit ? ' · workspace ' + String(app.pointer.draftCommit).slice(0, 7) : ''}`;
  main.append(meta);
  button.append(main);
  button.append(el('span', 'status ' + (app.pointer ? 'published' : (app.version ? 'published' : 'draft')), app.pointer ? 'En workspace' : (app.version ? 'Publicada' : 'Borrador')));
  button.addEventListener('click', () => openApp(app));
  return button;
}

function renderStudio() {
  const data = state.data;
  const apps = data.allApps || data.apps;
  const repos = data.repos;
  $('#nav-app-count').textContent = String(apps.length);
  $('#nav-repo-count').textContent = String(repos.length);
  $('#workspace-count').textContent = `${apps.length} ${apps.length === 1 ? 'app' : 'apps'} · ${repos.length} ${repos.length === 1 ? 'repositorio' : 'repositorios'}`;
  const studioApps = $('#studio-apps');
  studioApps.replaceChildren(...apps.slice(0, 5).map(renderAppRow));
  $('#studio-apps-empty').hidden = apps.length > 0;
  const studioRepos = $('#studio-repos');
  studioRepos.replaceChildren(...repos.slice(0, 4).map((repo) => {
    const line = el('div', 'repo-line');
    line.append(el('span', '', repo.name));
    line.append(el('small', '', repo.private ? 'privado' : 'público'));
    return line;
  }));
  $('#studio-repos-empty').hidden = repos.length > 0;
  $('#workspace-facts').replaceChildren(
    fact('Cuenta', state.user.email || '—'),
    fact('Apps', String(apps.length)),
    fact('Repos', String(repos.length)),
    fact('Escrituras', '0'),
  );
}

function fact(label, value) {
  const div = el('div');
  div.append(el('dt', '', label), el('dd', '', value));
  return div;
}

function formatDate(value) {
  if (!value) return 'sin fecha';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try { return date.toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' }); }
  catch (e) { return date.toISOString().slice(0, 10); }
}

function renderAppsView() {
  const apps = state.data.allApps || state.data.apps;
  const list = $('#apps-list');
  list.replaceChildren(...apps.map(renderAppRow));
  $('#apps-empty').hidden = apps.length > 0;
}

function renderDocumentsView() {
  const list = $('#documents-list');
  list.replaceChildren(...state.data.repos.map((repo) => {
    const card = el('article', 'repo-card');
    card.append(el('p', 'mono', repo.private ? 'PRIVADO' : 'PÚBLICO'));
    card.append(el('h2', '', repo.name));
    card.append(el('p', 'muted', repo.pages ? 'GitHub Pages activo.' : 'Sin GitHub Pages.'));
    const facts = el('dl', 'facts');
    facts.append(fact('Tipo', repo.private ? 'Privado' : 'Público'), fact('Pages', repo.pages ? 'Sí' : 'No'));
    card.append(facts);
    return card;
  }));
  $('#documents-empty').hidden = state.data.repos.length > 0;
}

function openApp(app) {
  state.app = app;
  const title = $('#app-title');
  title.textContent = app.name;
  $('#app-eyebrow').textContent = (app.version ? 'APP PUBLICADA' : 'APP EN BORRADOR') + ' · ' + (app.imported ? 'IMPORTADA' : 'PROPIA');
  $('#app-brief').textContent = app.brief || 'Sin descripción guardada.';
  $('#app-status').textContent = app.version ? 'Publicada' : 'Borrador';
  $('#app-status').className = 'status ' + (app.version ? 'published' : 'draft');
  $('#app-version').textContent = app.version ? 'v' + app.version : '—';
  $('#app-hash').textContent = app.releaseHash ? app.releaseHash.slice(0, 12) : '—';
  $('#app-schema').textContent = String(app.schemaVersion || '—');
  $('#app-origin').textContent = app.imported ? 'importada' : 'propia';
  const icon = $('#app-icon');
  const data = iconFor(app);
  icon.textContent = data.text;
  icon.className = 'app-icon large' + (data.emoji ? ' emoji' : '');
  const identity = $('#app-identity');
  identity.replaceChildren(
    fact('Slug', app.slug || '—'), fact('Estado', app.status || '—'),
    fact('Catálogo', app.pointer && app.pointer.publicTag ? 'publicada' : 'no publicada'),
    fact('Actualizada', formatDate(app.updatedAt)),
    fact('Workspace', app.pointer ? 'conectado' : 'sin puntero'),
    fact('Commit base', app.pointer && app.pointer.draftCommit ? String(app.pointer.draftCommit).slice(0, 12) : '—'),
    fact('Release', app.pointer && app.pointer.releaseId ? app.pointer.releaseId : 'sin release'),
    fact('Tag público', app.pointer && app.pointer.publicTag ? app.pointer.publicTag.split('/').pop() : '—'),
    fact('Commit público', app.pointer && app.pointer.publicCommit ? String(app.pointer.publicCommit).slice(0, 12) : '—'),
    fact('Outbox', app.pointer && app.pointer.outboxPending ? 'pendiente' : 'completado'),
  );
  renderTimeline(app);
  showView('app');
}

function renderTimeline(app) {
  const timeline = $('#app-timeline');
  const versions = Array.isArray(app.publishHistory) ? app.publishHistory.slice().reverse() : [];
  const rows = versions.length ? versions : (app.version ? [{ version: app.version, publishedAt: app.updatedAt, sha256: app.releaseHash }] : []);
  timeline.replaceChildren(...rows.slice(0, 8).map((release, index) => {
    const li = el('li');
    li.append(el('span', 'timeline-marker'));
    li.append(el('div', 'timeline-date', formatDate(release.publishedAt)));
    const body = el('div', 'timeline-body');
    body.append(el('strong', '', 'v' + (release.version || app.version)));
    body.append(el('span', 'mono', release.sha256 ? String(release.sha256).slice(0, 12) : 'sin hash'));
    body.append(el('p', '', index === 0 ? 'Versión publicada en producción.' : 'Versión anterior.'))
    body.append(el('span', 'status published', index === 0 ? 'Producción' : 'Archivada'));
    li.append(body);
    return li;
  }));
  $('#app-versions-empty').hidden = rows.length > 0;
}

function render() {
  if (!state.data) return;
  renderStudio();
  renderAppsView();
  renderDocumentsView();
  $('#loading-state').hidden = true;
  $('#auth-state').hidden = true;
  $('#error-state').hidden = true;
  showView(state.view === 'app' && state.app ? 'app' : state.view);
}

async function load() {
  $('#loading-state').hidden = false;
  $('#auth-state').hidden = true;
  $('#error-state').hidden = true;
  try {
    const user = firebase.auth().currentUser;
    if (!user) {
      state.loading = false;
      $('#loading-state').hidden = true;
      $('#auth-state').hidden = false;
      return;
    }
    state.user = user;
    const snap = await firebase.firestore().collection('users').doc(user.uid).get();
    if (!snap.exists) throw new Error('La cuenta no tiene documento de usuario.');
    state.doc = snap.data() || {};
    const htmlSnap = await firebase.firestore().collection('users').doc(user.uid).collection('projectHtml').get();
    state.projectHtml = {};
    htmlSnap.forEach((htmlDoc) => { state.projectHtml[htmlDoc.id] = htmlDoc.data() || {}; });
    const pointerSnap = await firebase.firestore().collection('users').doc(user.uid).collection('appPointers').get();
    state.pointers = {};
    pointerSnap.forEach((pointerDoc) => { state.pointers[pointerDoc.id] = pointerDoc.data() || {}; });
    state.data = readWorkspace(state.doc);
    (state.data.allApps || []).forEach((app) => { app.pointer = state.pointers[app.id] || null; });
    $('#user-avatar').textContent = initials(state.data.profile.name || user.email);
    $('#user-name').textContent = state.data.profile.name || 'Cuenta';
    $('#user-email').textContent = user.email || '—';
    render();
  } catch (error) {
    console.error('SecureDoc Next:', error);
    state.loading = false;
    state.error = error.message || String(error);
    $('#loading-state').hidden = true;
    $('#error-state').hidden = false;
    $('#error-copy').textContent = 'No se pudo leer el workspace: ' + (error.message || error);
  }
}

function boot() {
  if (!window.FIREBASE_CONFIG) {
    $('#loading-state').hidden = true;
    $('#error-state').hidden = false;
    $('#error-copy').textContent = 'Falta la configuración de Firebase.';
    return;
  }
  if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
  firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
  firebase.auth().onAuthStateChanged((user) => {
    if (user) load();
    else {
      $('#loading-state').hidden = true;
      $('#auth-state').hidden = false;
    }
  });
  $('#dry-run-button')?.addEventListener('click', () => {
    if (!state.user || !state.doc) return;
    const plan = buildMigrationPlan({ uid: state.user.uid, doc: state.doc, projectHtml: state.projectHtml || {} });
    const out = $('#dry-run-output');
    out.hidden = false;
    out.textContent = JSON.stringify(plan, null, 2);
  });
  $('#retry')?.addEventListener('click', load);
  $('#reload')?.addEventListener('click', load);
  $('#mobile-menu')?.addEventListener('click', () => {
    const open = document.body.classList.toggle('nav-open');
    $('#mobile-menu').setAttribute('aria-expanded', String(open));
  });
  $$('[data-view]').forEach((button) => button.addEventListener('click', () => {
    const view = button.dataset.view;
    if (view === 'app' && state.app) { showView('app'); return; }
    if (view === 'apps') showView('apps');
    else if (view === 'documents') showView('documents');
    else showView('studio');
  }));
}

boot();
checkBroker();
