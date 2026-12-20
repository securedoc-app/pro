const $ = (s) => document.querySelector(s);
const BROKER = 'https://securedoc-broker.securedoc-app.workers.dev';
const APP_ID = 'mvjvnuh5';
const state = { user: null, pointer: null, releases: [] };
function status(t, c) { const n = $('#status'); n.textContent = t; n.className = 'micro ' + (c || ''); }
function render() {
  const current = state.pointer && state.pointer.releaseId;
  $('#current').textContent = current || 'sin release';
  const options = state.releases.filter((r) => r.releaseId !== current && r.status !== 'rolled-back');
  const select = $('#target');
  select.replaceChildren(...options.map((r) => { const o = document.createElement('option'); o.value = r.releaseId; o.textContent = r.releaseId + (r.status ? ' · ' + r.status : ''); return o; }));
  select.disabled = options.length === 0;
  $('#rollback').disabled = options.length === 0;
  if (options.length === 0) status('No hay otro release al cual volver.', '');
}
async function boot() {
  if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
  firebase.auth().onAuthStateChanged(async (user) => {
    if (!user) { status('Necesitas una sesión activa.', 'text-danger'); return; }
    state.user = user;
    const db = firebase.firestore();
    const ptr = await db.collection('users').doc(user.uid).collection('appPointers').doc(APP_ID).get();
    state.pointer = ptr.exists ? ptr.data() : null;
    const rel = await db.collection('users').doc(user.uid).collection('releases').get();
    state.releases = [];
    rel.forEach((d) => state.releases.push({ releaseId: d.id, ...d.data() }));
    state.releases.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    render();
  });
  $('#rollback').addEventListener('click', async () => {
    const target = $('#target').value;
    if (!target || !confirm('El puntero volverá a ' + target + '. Los tags no se borran. ¿Continuar?')) return;
    $('#rollback').disabled = true;
    status('Ejecutando rollback…');
    try {
      const token = await state.user.getIdToken();
      const res = await fetch(BROKER + '/v1/rollbacks', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ appId: APP_ID, releaseId: target }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      status('Rollback completado a ' + data.releaseId + '.', 'text-success');
      $('#current').textContent = data.releaseId;
    } catch (e) { status('Error: ' + e.message, 'text-danger'); $('#rollback').disabled = false; }
  });
}
boot();
