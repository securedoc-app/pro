const $ = (s) => document.querySelector(s);
const BROKER = 'https://securedoc-broker.securedoc-app.workers.dev';
const APP_ID = 'mvjvnuh5';
const state = { user: null, pointer: null };
function status(t, c) { const n = $('#status'); n.textContent = t; n.className = 'micro ' + (c || ''); }
function render() {
  const p = state.pointer;
  const box = $('#facts');
  box.replaceChildren(...[
    ['App', p ? p.name || 'Tetris' : '—'],
    ['Commit base', p && p.draftCommit ? String(p.draftCommit).slice(0, 12) : '—'],
    ['Release actual', p && p.releaseId ? p.releaseId : 'sin release'],
    ['Catálogo', p && p.publicTag ? 'publicado' : 'no publicado'],
  ].map(([k, v]) => { const d = document.createElement('div'); const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; d.append(dt, dd); return d; }));
  $('#status-badge').textContent = p && p.draftCommit ? 'En workspace' : 'Sin puntero';
  $('#release').disabled = !(p && p.draftCommit) || !!p.releaseId;
  $('#publish').disabled = !(p && p.releaseId) || !!p.publicTag;
  if (p && p.releaseId) status('Este puntero ya tiene release: ' + p.releaseId, 'text-success');
  if (p && p.publicTag) status('Publicado en catálogo: ' + p.publicTag, 'text-success');
}
async function boot() {
  if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
  firebase.auth().onAuthStateChanged(async (user) => {
    if (!user) { status('Necesitas una sesión activa.', 'text-danger'); return; }
    state.user = user;
    const snap = await firebase.firestore().collection('users').doc(user.uid).collection('appPointers').doc(APP_ID).get();
    state.pointer = snap.exists ? snap.data() : null;
    render();
  });
  $('#release').addEventListener('click', async () => {
    if (!confirm('Se creará el tag privado de Tetris y se actualizará el puntero. ¿Continuar?')) return;
    $('#release').disabled = true;
    status('Creando release…');
    try {
      const token = await state.user.getIdToken();
      const res = await fetch(BROKER + '/v1/releases', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ appId: APP_ID }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      state.pointer = { ...state.pointer, ...data };
      status('Release creado: ' + data.releaseId + ' · tag ' + data.privateTag, 'text-success');
      render();
      $('#release').disabled = true;
    } catch (e) { status('Error: ' + e.message, 'text-danger'); $('#release').disabled = false; }
  });
  $('#publish').addEventListener('click', async () => {
    if (!confirm('Se creará el tag público y se actualizará el catálogo. ¿Continuar?')) return;
    $('#publish').disabled = true;
    status('Publicando en catálogo…');
    try {
      const token = await state.user.getIdToken();
      const res = await fetch(BROKER + '/v1/publications', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ appId: APP_ID }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      state.pointer = { ...state.pointer, ...data };
      status('Publicado: ' + data.publicTag + ' · catálogo ' + data.catalogId, 'text-success');
      render();
      $('#publish').disabled = true;
    } catch (e) { status('Error: ' + e.message, 'text-danger'); $('#publish').disabled = false; }
  });
}
boot();
