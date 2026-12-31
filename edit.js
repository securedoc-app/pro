const $=s=>document.querySelector(s),B='https://securedoc-broker.securedoc-app.workers.dev';let user,apps=[];let lock=null,base='',dirty=false,lockedPath='';
const st=(t,c)=>{const n=$('#status');n.textContent=t;n.className='micro '+(c||'')};
async function req(path,opts={}){if(!user)throw Error('Sesión no lista.');const token=await user.getIdToken();const r=await fetch(B+path,{...opts,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(opts.headers||{})}});const d=await r.json();if(!r.ok)throw Error(d.error||('HTTP '+r.status));return d}
const appId=()=>$('#app').value,path=()=>`apps/${appId()}/${$('#file').value}`;
$('#app').addEventListener('change',()=>{markImport();fillSubtitle();updateCatalogButtons();if(!lock){$('#content').value='';$('#out').hidden=true;$('#diff').disabled=true;$('#apply').disabled=true;$('#release').disabled=true;$('#publish').disabled=true}});
$('#file').addEventListener('change',()=>{if(!lock){$('#content').value='';$('#out').hidden=true;$('#diff').disabled=true;$('#apply').disabled=true;$('#release').disabled=true;$('#publish').disabled=true}});const selectedApp=()=>apps.find(a=>a.id===appId());const markImport=()=>{const a=selectedApp();const canUpdate=!!(a&&a.imported&&a.source&&a.source.kind==='catalog'&&a.source.catalogId);const b=$('#update-catalog');if(b){b.disabled=!canUpdate;b.title=canUpdate?'Actualizar desde el catálogo':'Esta copia no tiene catálogo de origen.'}};const fillSubtitle=()=>{const a=selectedApp();$('#subtitle').value=(a&&a.subtitle)||''};
firebase.initializeApp(window.FIREBASE_CONFIG);firebase.auth().onAuthStateChanged(async u=>{user=u;if(!u){st('Inicia sesión en SecureDoc.','session-note');return}const snap=await firebase.firestore().collection('users').doc(u.uid).get();const doc=snap.data()||{};apps=(doc.devProjects||[]).filter(a=>a&&a.slug);$('#app').replaceChildren(...apps.map(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=a.name+(a.subtitle?' · '+a.subtitle:'');return o}));const q=new URLSearchParams(location.search).get('app');if(q&&apps.some(a=>a.id===q))$('#app').value=q;$('#lock').disabled=false;markImport();fillSubtitle();updateCatalogButtons();st('Sesión lista.','text-success')});
$('#content').addEventListener('input',()=>{dirty=true;$('#diff').disabled=!lock});
$('#lock').onclick=async()=>{try{lock=await req('/v1/locks/acquire',{method:'POST',body:JSON.stringify({appId:appId()})});lockedPath=path();const f=await req(`/v1/workspaces/${appId()}/file?path=${encodeURIComponent(lockedPath)}`);base=f.commit;$('#content').value=f.content;$('#content').disabled=false;$('#lock').disabled=true;$('#update-catalog').disabled=true;$('#app').disabled=true;$('#file').disabled=true;$('#diff').disabled=false;$('#unlock').disabled=false;$('#apply').disabled=true;$('#release').disabled=true;$('#publish').disabled=true;dirty=false;if(selectedApp()&&selectedApp().imported){$('#publish').disabled=true;st('App importada: puedes adaptarla y crear releases privados, pero no publicarla.','text-success')}st('Lock adquirido hasta '+lock.leaseUntil,'text-success')}catch(e){st('Error: '+(e.message||e),'text-danger')}};
$('#diff').onclick=async()=>{try{const d=await req('/v1/change-requests',{method:'POST',body:JSON.stringify({appId:appId(),baseCommit:base,lockToken:lock.lockToken,prompt:$('#prompt').value,files:[{path:lockedPath,content:$('#content').value}]})});$('#out').hidden=false;$('#out').textContent=(d.changes||[]).map(c=>`${c.kind} ${c.path}`).join('\n')||'Sin cambios';$('#apply').disabled=!(d.changes||[]).length;st((d.changes||[]).length+' cambio(s)','text-success')}catch(e){st('Error: '+(e.message||e),'text-danger')}};
$('#apply').onclick=async()=>{try{const d=await req('/v1/change-requests/apply',{method:'POST',body:JSON.stringify({appId:appId(),baseCommit:base,lockToken:lock.lockToken,files:[{path:lockedPath,content:$('#content').value}],message:'SecureDoc: '+$('#prompt').value})});base=d.commit;$('#apply').disabled=true;$('#release').disabled=false;$('#diff').disabled=true;dirty=false;st('Commit aplicado: '+d.commit,'text-success')}catch(e){st('Error: '+(e.message||e),'text-danger')}};
$('#release').onclick=async()=>{try{const d=await req('/v1/releases',{method:'POST',body:JSON.stringify({appId:appId()})});$('#release').disabled=true;$('#publish').disabled=!!(selectedApp()&&selectedApp().imported);st('Release privado: '+d.releaseId,'text-success')}catch(e){st('Error: '+(e.message||e),'text-danger')}};
$('#publish').onclick=()=>{const a=selectedApp();$('#publish-brief').value=(a&&a.brief)||'';$('#publish-error').textContent='';$('#publish-dialog').showModal()};$('#publish-cancel').onclick=()=>$('#publish-dialog').close();$('#publish-confirm').onclick=async()=>{const b=$('#publish-brief').value.trim();$('#publish-confirm').disabled=true;try{const d=await req('/v1/catalog/publish',{method:'POST',body:JSON.stringify({appId:appId(),brief:b})});$('#publish-dialog').close();$('#publish').disabled=true;const se=selectedApp();if(se){se.catalog={id:d.catalogId,version:d.version,publishedAt:new Date().toISOString(),updatedAt:new Date().toISOString()};se.brief=b}updateCatalogButtons();st('Catálogo actualizado a v'+d.version,'text-success')}catch(e){$('#publish-error').textContent='Error: '+(e.message||e);st('Error catálogo: '+(e.message||e),'text-danger')}$('#publish-confirm').disabled=false};
$('#unlock').onclick=async()=>{try{if(lock)await req('/v1/locks/release',{method:'POST',body:JSON.stringify({appId:appId(),lockToken:lock.lockToken})});lock=null;lockedPath='';$('#lock').disabled=false;markImport();$('#app').disabled=false;$('#file').disabled=false;$('#diff').disabled=true;$('#apply').disabled=true;$('#release').disabled=true;$('#unlock').disabled=true;$('#content').disabled=true;st('Lock liberado.','text-success')}catch(e){st('Error: '+(e.message||e),'text-danger')}};


$('#unpublish').onclick=()=>$('#unpublish-dialog').showModal();$('#unpublish-cancel').onclick=()=>$('#unpublish-dialog').close();$('#unpublish-confirm').onclick=async()=>{$('#unpublish-dialog').close();try{await req('/v1/catalog/unpublish',{method:'POST',body:JSON.stringify({appId:appId()})});const se=selectedApp();if(se)delete se.catalog;updateCatalogButtons();st('App retirada del catálogo.','text-success')}catch(e){st('Error: '+(e.message||e),'text-danger')}};async function updateCatalogButtons(){const a=selectedApp();const id=appId();let published=!!(a&&a.catalog&&a.catalog.id);$('#unpublish').disabled=!published;if(!published&&id){try{const d=await req('/v1/catalog/status?appId='+encodeURIComponent(id));published=!!d.published;if(appId()===id)$('#unpublish').disabled=!published}catch(e){}}}
$('#update-catalog').onclick=()=>{const a=selectedApp();if(!a||!a.imported||!a.source||a.source.kind!=='catalog'||!a.source.catalogId){st('Esta copia no tiene catálogo de origen.','text-danger');return} $("#update-dialog").showModal()};
$('#update-cancel').onclick=()=>$('#update-dialog').close();
$('#update-confirm').onclick=async()=>{ $('#update-dialog').close(); if(!user||!selectedApp())return; st('Actualizando desde catálogo…'); try{const token=await user.getIdToken();const r=await fetch(B+'/v1/apps/update-from-catalog',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({appId:appId()})});const d=await r.json();if(!r.ok)throw Error(d.error||('HTTP '+r.status));st('Copia actualizada a catálogo v'+(d.catalogVersion||'')+'.','text-success')}catch(e){st('Error: '+(e.message||e),'text-danger')} };

$('#save-subtitle').onclick=async()=>{const a=selectedApp();if(!a)return;st('Guardando subtítulo…');try{const d=await req('/v1/apps/subtitle',{method:'PATCH',body:JSON.stringify({appId:a.id,subtitle:$('#subtitle').value.trim()})});a.subtitle=d.subtitle||'';const opt=$('#app').querySelector('option[value="'+a.id+'"]');if(opt)opt.textContent=a.name+(a.subtitle?' · '+a.subtitle:'');st('Subtítulo guardado.','text-success')}catch(e){st('Error: '+(e.message||e),'text-danger')}};

function setEditFlow(n) {
  for (const k of [1, 2, 3]) {
    const el = document.getElementById('eflow-' + k);
    if (el) el.classList.toggle('is-current', k === n);
  }
}
function setLockState(text, locked) {
  const el = document.getElementById('edit-lock-state');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('is-locked', !!locked);
}
const lockBtn = document.getElementById('lock');
if (lockBtn) {
  const prev = lockBtn.onclick;
  lockBtn.onclick = async function (ev) {
    if (prev) await prev.call(this, ev);
    if (lock) { setEditFlow(2); setLockState('LOCK ACTIVO · ' + (lock.leaseUntil || ''), true); }
  };
}
const unlockBtn = document.getElementById('unlock');
if (unlockBtn) {
  const prev = unlockBtn.onclick;
  unlockBtn.onclick = async function (ev) {
    if (prev) await prev.call(this, ev);
    if (!lock) { setEditFlow(1); setLockState('SIN LOCK · elige app y archivo', false); }
  };
}
setEditFlow(1);
