const $=s=>document.querySelector(s),B='https://securedoc-broker.securedoc-app.workers.dev',GH='https://api.github.com',APPID=6174167;
let user=null,ghLogin='',migrationPending=0,workspaceChecked=false,lastUid='',actionSeq=0;
async function ownerIdToken(fb){if(!fb||!fb.owner||!fb.owner.email||!fb.owner.password)throw Error('Falta la cuenta owner de Firebase.');const name='tenant-proof-'+Date.now();const app=firebase.initializeApp({apiKey:fb.apiKey,authDomain:fb.authDomain,projectId:fb.projectId,storageBucket:fb.storageBucket,messagingSenderId:fb.messagingSenderId,appId:fb.appId},name);try{const auth=firebase.auth(app);await auth.setPersistence(firebase.auth.Auth.Persistence.NONE);try{await auth.signInWithEmailAndPassword(fb.owner.email,fb.owner.password)}catch(e){if(['auth/user-not-found','auth/invalid-credential','auth/invalid-login-credentials'].includes(e.code))await auth.createUserWithEmailAndPassword(fb.owner.email,fb.owner.password);else throw e}return await auth.currentUser.getIdToken()}finally{try{await app.delete()}catch(e){}}}
const st=(t,c)=>{const n=$('#status');n.textContent=t;n.className='micro '+(c||'')};
function ghSessionToken(u){const t=sessionStorage.getItem('sd_github_user_token'),uid=sessionStorage.getItem('sd_github_user_uid'),exp=sessionStorage.getItem('sd_github_user_token_exp');if(!t||!u||uid!==u.uid)return '';if(exp&&Date.parse(exp)<=Date.now())return '';return t}
async function ensureWorkspace(login,token){
  const repo='securedoc-workspace',headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'};
  let r=await fetch(GH+'/repos/'+encodeURIComponent(login)+'/'+repo,{headers});
  if(r.ok)return {exists:true};
  if(r.status!==404)throw Error('GITHUB_WORKSPACE_CHECK_'+r.status);
  r=await fetch(GH+'/user/repos',{method:'POST',headers,body:JSON.stringify({name:repo,private:true,auto_init:true,description:'Workspace privado de SecureDoc'})});
  if(r.ok)return {created:true};
  if(r.status===422)return {exists:true};
  throw Error('GITHUB_WORKSPACE_CREATE_'+r.status);
}
async function getPlan(u){try{const r=await fetch(B+'/v1/tenant/legacy-migration',{headers:{Authorization:'Bearer '+await u.getIdToken()}});if(!r.ok)return null;return await r.json()}catch(e){return null}}
function syncLinkLabel(){
  const link=$('#link'),wrap=$('#migrate-on-link-wrap'),cb=$('#migrate-on-link');
  if(!link)return;
  if(!migrationPending){link.textContent='Buscar y vincular';return}
  link.textContent=(wrap&&!wrap.hidden&&cb&&cb.checked)?'Vincular y migrar':'Vincular sin migrar';
}
function setMigrationUI(plan){
  const pending=((plan&&plan.apps)||[]).filter(a=>a&&!a.pointerExists);
  migrationPending=pending.length;
  const wrap=$('#migrate-on-link-wrap');
  if(wrap)wrap.hidden=!migrationPending;
  syncLinkLabel();
}
function showDone(copy,review){
  const stateBox=$('#state');if(stateBox)stateBox.innerHTML='<p class="eyebrow">TENANT ACTIVO</p><p class="muted">Tenant vinculado. Tu workspace está listo.</p>';
  const setup=$('#setup'),done=$('#done');
  if(setup)setup.hidden=true;
  if(done)done.hidden=false;
  const c=$('#done-copy');if(c)c.textContent=copy;
  const gm=$('#go-migrate');if(gm)gm.hidden=!review;
}
function friendly(e){
  const m=String(e&&e.message||e||'');
  if(m==='GITHUB_IDENTITY_NOT_VERIFIED')return 'Verifica tu GitHub con OAuth antes de vincular.';
  if(m==='GITHUB_APP_NOT_INSTALLED')return 'Instala la GitHub App securedoc-next-securedoc-app y vuelve a intentar.';
  if(m==='WORKSPACE_NOT_SELECTED')return 'La GitHub App no tiene acceso a securedoc-workspace. Instálala o dale acceso al repositorio.';
  if(m.startsWith('FIREBASE_PROOF'))return 'No se pudo verificar la propiedad de tu proyecto Firebase.';
  if(m.startsWith('GITHUB_WORKSPACE_CHECK_')||m.startsWith('GITHUB_WORKSPACE_CREATE_'))return 'No se pudo crear el workspace automáticamente. Puedes crearlo manualmente y volver a intentar.';
  return 'Error: '+m;
}
async function runMigration(u,pending){
  const r=await fetch(B+'/v1/tenant/legacy-migration',{method:'POST',headers:{Authorization:'Bearer '+await u.getIdToken(),'Content-Type':'application/json'},body:JSON.stringify({confirm:true,appIds:pending.map(a=>a.appId)})});
  const d=await r.json();if(!r.ok)throw Error(d.error||('MIGRATION_'+r.status));
  return d;
}
const migrateToggle=$('#migrate-on-link');if(migrateToggle)migrateToggle.addEventListener('change',syncLinkLabel);
document.querySelectorAll('[data-eye]').forEach(b=>b.addEventListener('click',()=>{const i=document.getElementById(b.dataset.eye),show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Ocultar':'Ver'}));
firebase.initializeApp(window.FIREBASE_CONFIG);
firebase.auth().onAuthStateChanged(async u=>{
  const uid=u?u.uid:'';
  if(uid!==lastUid){lastUid=uid;actionSeq++;workspaceChecked=false;ghLogin='';migrationPending=0;const wrap=$('#migrate-on-link-wrap');if(wrap)wrap.hidden=true;const done=$('#done');if(done)done.hidden=true;const pi=$('#phrase');if(pi)pi.value='';}
  user=u;
  if(!u){st('Inicia sesión en SecureDoc.','session-note');return}
  const authUid=u.uid;
  let identityOk=false;ghLogin='';
  try{
    const id=await firebase.firestore().collection('users').doc(u.uid).collection('identity').doc('github').get();
    if(!user||user.uid!==authUid)return;
    identityOk=!!(id.exists&&id.data().login);ghLogin=identityOk?id.data().login:'';
    const el=$('#github-identity');if(el)el.textContent=identityOk?'GitHub verificado: '+ghLogin:'GitHub pendiente: autoriza con OAuth antes de vincular.';
    const vt=ghSessionToken(u),vb=$('#verify-github');if(vb){vb.hidden=identityOk&&!!vt;vb.textContent=identityOk&&!vt?'Reconectar GitHub para crear el workspace':'Conectar GitHub';}
  }catch(e){}
  const r=await fetch(B+'/v1/tenant',{headers:{Authorization:'Bearer '+await u.getIdToken()}});
  if(!user||user.uid!==authUid)return;
  if(r.ok){
    const t=await r.json();$('#state').innerHTML=`<p class="muted">Tenant activo:</p><dl class="facts"><div><dt>GitHub</dt><dd>${t.githubOwner}</dd></div><div><dt>Workspace</dt><dd>${t.workspaceRepo}</dd></div><div><dt>Firebase</dt><dd>${t.firebaseProjectId}</dd></div></dl>`;
    $('#setup').hidden=true;$('#done').hidden=true;return;
  }
  const stateBox=$('#state');if(stateBox)stateBox.innerHTML='<p class="muted">Tu espacio aún no está vinculado.</p>';$('#setup').hidden=false;$('#done').hidden=true;st('Falta vincular el tenant.','session-note');
  const plan=await getPlan(u);if(!user||user.uid!==authUid)return;setMigrationUI(plan);
  const token=ghSessionToken(u);
  if(identityOk&&token&&!workspaceChecked){
    workspaceChecked=true;const ws=$('#workspace-status');
    try{
      if(ws)ws.textContent='Creando o verificando tu workspace privado…';
      const res=await ensureWorkspace(ghLogin,token);
      if(!user||user.uid!==authUid)return;
      if(ws)ws.textContent=res.created?'Workspace privado creado. Ahora instala la GitHub App y dale acceso.':'Workspace privado listo. Instala la GitHub App si aún no la tienes.';
      if($('#workspace-manual'))$('#workspace-manual').hidden=true;
    }catch(e){
      if(ws)ws.textContent='No se pudo crear el workspace automáticamente. Puedes crearlo manualmente.';
      if($('#workspace-manual'))$('#workspace-manual').hidden=false;
    }
  }else if(identityOk&&!token){
    const ws=$('#workspace-status');if(ws)ws.textContent='Autoriza GitHub para que la app cree el workspace automáticamente.';
  }else if(!identityOk){
    const ws=$('#workspace-status');if(ws)ws.textContent='Primero conecta tu GitHub con OAuth.';
  }
});
$('#link').onclick=async()=>{
  if(!user)return st('Sin sesión.','text-danger');
  const phrase=$('#phrase').value;if(!phrase)return st('Escribe tu frase.','text-danger');
  st('Verificando la instalación de la GitHub App…');
  const actUser=user,actUid=actUser.uid,actSeq=++actionSeq;
  const stale=()=>!user||user.uid!==actUid||actSeq!==actionSeq;
  const optionVisibleBefore=!!$('#migrate-on-link-wrap')&&!$('#migrate-on-link-wrap').hidden;
  const choiceBefore=optionVisibleBefore&&!!$('#migrate-on-link')&&$('#migrate-on-link').checked;
  let tenantLinked=false;
  try{
    const snap=await firebase.firestore().collection('users').doc(actUid).get();const doc=snap.data();const fb=await AppCrypto.decryptObject(phrase,doc,doc.firebase);const proof=await ownerIdToken(fb);if(stale())return;
    const r=await fetch(B+'/v1/tenant/provision',{method:'POST',headers:{Authorization:'Bearer '+await actUser.getIdToken(),'Content-Type':'application/json'},body:JSON.stringify({workspaceRepo:'securedoc-workspace',firebaseProjectId:fb.projectId,firebaseIdToken:proof,firebaseApiKey:fb.apiKey})});
    const d=await r.json();if(!r.ok)throw Error(d.error||('HTTP '+r.status));
    if(stale())return;
    tenantLinked=true;
    const plan=await getPlan(actUser);
    if(stale())return;const pending=((plan&&plan.apps)||[]).filter(a=>a&&!a.pointerExists);
    setMigrationUI(plan);
    const auto=optionVisibleBefore&&choiceBefore&&migrationPending>0;
    if(auto){
      st('Migrando '+migrationPending+' app'+(migrationPending===1?'':'s')+'…');
      const out=await runMigration(actUser,pending);
      if(stale())return;
      const copy='Tenant vinculado. '+(out.migrated||0)+' app'+(out.migrated===1?'':'s')+' migrada'+(out.migrated===1?'':'s')+' y '+(out.verified||0)+' verificada'+(out.verified===1?'':'s')+'. La copia central se conserva.';
      st(copy,'text-success');showDone(copy,true);
    }else{
      const copy='Tenant vinculado.';
      st(copy,'text-success');showDone(copy,migrationPending>0);
    }
    $('#phrase').value='';
  }catch(e){
    if(tenantLinked){st('Tenant vinculado, pero la migración automática no terminó. Puedes completarla desde Migración legacy.','text-danger');showDone('Tenant vinculado. La migración automática no terminó; revisa Migración legacy.',true)}else st(friendly(e),'text-danger');
  }
};
