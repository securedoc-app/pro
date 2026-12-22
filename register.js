const $=s=>document.querySelector(s),st=(t,c)=>{const n=$('#reg-status');n.textContent=t;n.className='micro '+(c||'')};
firebase.initializeApp(window.FIREBASE_CONFIG);const db=firebase.firestore();firebase.auth().onAuthStateChanged(u=>{if(u){try{if(window.PhraseVault&&PhraseVault.clearAll)PhraseVault.clearAll()}catch(e){};['sd_github_user_token','sd_github_user_token_exp','sd_github_user_login','sd_github_user_uid'].forEach(k=>{try{sessionStorage.removeItem(k)}catch(e){}})}});
let owner=null,verified=null,busy=false,verifyGen=0;const FB_IDS=['fb-apiKey','fb-authDomain','fb-projectId','fb-storageBucket','fb-messagingSenderId','fb-appId'];function setFbDisabled(v){for(const id of FB_IDS){const el=$('#'+id);if(el)el.disabled=v}$('#fb-verify').disabled=v}for(const id of FB_IDS){const el=$('#'+id);if(el)el.addEventListener('input',()=>{verifyGen++;verified=null;owner=null;$('#fb-rules-wrap').hidden=true;$('#fb-rules').textContent='';$('#reg-submit').disabled=true;$('#fb-status').textContent='Configuración modificada. Verifica el acceso de nuevo.';$('#fb-status').className='micro'})}
function cfg(){return{apiKey:$('#fb-apiKey').value.trim(),authDomain:$('#fb-authDomain').value.trim(),projectId:$('#fb-projectId').value.trim(),storageBucket:$('#fb-storageBucket').value.trim(),messagingSenderId:$('#fb-messagingSenderId').value.trim(),appId:$('#fb-appId').value.trim()}}
function parseFirebaseConfig(raw){
  const keys=FB_IDS.map(id=>id.replace('fb-',''));
  const out={};
  const text=String(raw||'').trim();
  try{
    const obj=JSON.parse(text);
    const src=obj&&(obj.firebaseConfig||obj);
    if(src&&typeof src==='object') for(const k of keys) if(typeof src[k]==='string') out[k]=src[k];
  }catch(e){}
  for(const k of keys){
    if(out[k]) continue;
    const re=new RegExp('["\']?'+k+'["\']?\\s*[:=]\\s*["\']([^"\']+)["\']','i');
    const m=text.match(re); if(m) out[k]=m[1];
  }
  return out;
}
function strongPassword(p){return p.length>=8&&p.length<=128&&/[a-z]/.test(p)&&/[A-Z]/.test(p)&&/[0-9]/.test(p)&&/[^A-Za-z0-9]/.test(p)}
function rules(){if(!owner)owner=UserFirebase.newOwner();if(!$('#fb-rules-wrap').hidden)return;const pre=$('#fb-rules');pre.textContent=UserFirebase.rulesText(owner.email);$('#fb-rules-wrap').hidden=false}
$('#fb-paste').onclick=()=>{$('#fb-paste-status').textContent='';$('#fb-paste-dialog').showModal();setTimeout(()=>$('#fb-paste-text').focus(),30)};
$('#fb-paste-cancel').onclick=()=>$('#fb-paste-dialog').close();
$('#fb-paste-extract').onclick=()=>{
  const dump=parseFirebaseConfig($('#fb-paste-text').value);
  const found=FB_IDS.map(id=>id.replace('fb-','')).filter(k=>dump[k]);
  if(!found.length){$('#fb-paste-status').textContent='No encontré los campos de Firebase. Revisa que hayas copiado el bloque firebaseConfig completo.';return}
  for(const k of found){const el=$('#'+FB_IDS.find(id=>id==='fb-'+k));if(el){el.value=dump[k];el.dispatchEvent(new Event('input',{bubbles:true}))}}
  $('#fb-paste-dialog').close();
  $('#fb-status').textContent='Configuración cargada. Pulsa «Verificar acceso a Firebase».';
  $('#fb-status').className='micro';
};
$('#fb-verify').onclick=async()=>{if(busy)return;const c=cfg();if(!c.apiKey||!c.authDomain||!c.projectId||!c.appId)return $('#fb-status').textContent='Completa apiKey, authDomain, projectId y appId.';const gen=verifyGen;if(!owner)owner=UserFirebase.newOwner();const ownerLocal=owner;busy=true;setFbDisabled(true);$('#fb-status').textContent='Validando configuración…';try{rules();const v=await UserFirebase.validate(c);if(gen!==verifyGen){$('#fb-status').textContent='Configuración modificada. Verifica el acceso de nuevo.';return}if(!v.ok){$('#fb-status').textContent=v.reason||'Configuración de Firebase inválida.';return}$('#fb-status').textContent='Verificando cuenta de SecureDoc, lectura/escritura y reglas…';const r=await UserFirebase.verifyAccess(c,ownerLocal);if(gen!==verifyGen){$('#fb-status').textContent='Configuración modificada. Verifica el acceso de nuevo.';return}if(!r.auth||!r.auth.ok){$('#fb-status').textContent=(r.auth&&r.auth.reason)||'No se pudo iniciar sesión con la cuenta de SecureDoc.';return}if(!r.rw||!r.rw.ok){$('#fb-status').textContent='No se pudo leer/escribir en Firestore. Revisa las reglas publicadas y vuelve a intentarlo.';return}if(!r.locked||!r.locked.ok){$('#fb-status').textContent='Las reglas aún permiten acceso a otras cuentas. Publica las reglas indicadas y vuelve a intentarlo.';return}verified={config:c,owner:ownerLocal};$('#reg-submit').disabled=false;$('#fb-status').textContent='Firebase verificado. Ya puedes crear tu cuenta.';$('#fb-status').className='micro text-success'}catch(e){$('#fb-status').textContent='Error: '+(e.message||e)}finally{busy=false;setFbDisabled(false)}};
function accountChecked(){const name=$('#reg-name').value.trim(),email=$('#reg-email').value.trim().toLowerCase(),password=$('#reg-password').value,phrase=$('#reg-phrase').value,phrase2=$('#reg-phrase2').value;if(name.length<2){st('Escribe tu nombre.');return null}if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){st('Escribe un correo válido.');return null}if(!strongPassword(password)){st('La contraseña necesita 8+ caracteres, mayúscula, minúscula, número y símbolo.');return null}const strength=AppCrypto.evaluatePassphrase(phrase);if(!strength.ok){st(strength.reasons.join(' ')||'Usa una frase maestra más fuerte.');return null}if(phrase!==phrase2){st('Las frases maestras no coinciden.');return null}return {name,email,password,phrase}}
$('#to-firebase').onclick=()=>{if(!accountChecked())return;st('');$('#reg-step-1').hidden=true;$('#reg-step-2').hidden=false;$('#reg-step-1-label').classList.remove('is-current');$('#reg-step-2-label').classList.add('is-current');setTimeout(()=>$('#fb-apiKey').focus(),30)};
$('#back-account').onclick=()=>{$('#reg-step-2').hidden=true;$('#reg-step-1').hidden=false;$('#reg-step-2-label').classList.remove('is-current');$('#reg-step-1-label').classList.add('is-current');setTimeout(()=>$('#reg-name').focus(),30)};
$('#reg-form').onsubmit=async ev=>{ev.preventDefault();if(busy)return;const snap=verified;if(!snap||!snap.owner||!snap.config)return st('Verifica tu Firebase antes de crear la cuenta.');const ac=accountChecked();if(!ac)return;const {name,email,password,phrase}=ac;busy=true;$('#reg-submit').disabled=true;try{st('Creando tu cuenta…');const cred=await firebase.auth().createUserWithEmailAndPassword(email,password);const uid=cred.user.uid;try{await cred.user.updateProfile({displayName:name})}catch(e){}try{const pkg=await AppCrypto.buildSecurityPackage(phrase);const github=await AppCrypto.encryptObject(phrase,pkg,{});const firebaseCfg=await AppCrypto.encryptObject(phrase,pkg,Object.assign({},snap.config,{owner:snap.owner}));await db.collection('users').doc(uid).set(Object.assign({},pkg,{email,github,firebase:firebaseCfg,profile:{name},createdAt:new Date(),updatedAt:new Date()}));try{await cred.user.sendEmailVerification()}catch(e){}}catch(writeErr){try{await cred.user.delete()}catch(e){}throw writeErr}st('Cuenta creada. Abriendo la vinculación de GitHub…','text-success');location.href='./tenant.html'}catch(e){st('Error: '+(e.message||e),'text-danger')}finally{busy=false;$('#reg-submit').disabled=!snap}};
