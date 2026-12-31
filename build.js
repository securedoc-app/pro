const $=s=>document.querySelector(s),B='https://securedoc-broker.securedoc-app.workers.dev';let user,spec=null,originalSpec=null,functionalSpec=null,editId=null,lockToken=null,catalogServices=[],creationPrompt='',promptKind='creation',autosaveTimer=null,autosaveReady=false,autosaveDirty=false;
const st=(t,c)=>{const n=$('#status');n.textContent=t;n.className='micro '+(c||'')};const slugify=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80);
const AUTOSAVE_FIELDS=['name','subtitle','slug','brief','change-reason','functional','prompt','app-prompt','html'];
function autosaveKey(uid){return 'sd.next.builder.v1.'+uid+'.'+(editId||'new')}
function autosaveStatus(t,c){const n=$('#autosave-status');if(!n)return;n.textContent=t;n.className='micro '+(c||'')}
function saveAutosaveNow(){if(!autosaveReady||!user||!autosaveDirty)return;try{const fields={};for(const id of AUTOSAVE_FIELDS){const el=document.getElementById(id);if(el)fields[id]=el.value}localStorage.setItem(autosaveKey(user.uid),JSON.stringify({v:1,savedAt:new Date().toISOString(),fields,promptKind,slugEdited:$('#slug').dataset.edited||''}));autosaveDirty=false;autosaveStatus('Borrador local guardado '+(new Date()).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+'.','text-muted')}catch(e){autosaveStatus('No se pudo guardar el borrador local.','text-danger')}}
function scheduleAutosave(){if(!autosaveReady||!user)return;autosaveDirty=true;clearTimeout(autosaveTimer);autosaveStatus('Guardando borrador local…','text-muted');autosaveTimer=setTimeout(saveAutosaveNow,600)}
function restoreAutosave(u){if(!u)return;try{const raw=localStorage.getItem(autosaveKey(u.uid));if(!raw)return;const d=JSON.parse(raw);if(!d||!d.fields)return;for(const id of AUTOSAVE_FIELDS){const el=document.getElementById(id);if(el&&typeof d.fields[id]==='string')el.value=d.fields[id]}if(d.promptKind)promptKind=d.promptKind;if(d.slugEdited)$('#slug').dataset.edited='1';clearTimeout(autosaveTimer);autosaveStatus('Borrador local recuperado. Revísalo antes de continuar.','text-success')}catch(e){}}
function clearAutosave(){autosaveDirty=false;if(!user)return;try{localStorage.removeItem(autosaveKey(user.uid))}catch(e){}autosaveStatus('Borrador local limpio.','text-muted')}
function bindAutosave(){for(const id of AUTOSAVE_FIELDS){const el=document.getElementById(id);if(el&&!el.dataset.autosaveBound){el.dataset.autosaveBound='1';el.addEventListener('input',scheduleAutosave)}}
  window.addEventListener('beforeunload',()=>{if(autosaveReady)saveAutosaveNow()});}

firebase.initializeApp(window.FIREBASE_CONFIG);firebase.auth().onAuthStateChanged(async u=>{
  user=u;if(!u){st('Inicia sesión en SecureDoc.','session-note');return}
  const qs=new URLSearchParams(location.search);editId=qs.get('app');const maintainMode=qs.get('maintain')==='1';
  if(!editId&&!maintainMode){restoreAutosave(u);autosaveReady=true;bindAutosave()}
  try{const token=await u.getIdToken();const sr=await fetch(B+'/v1/tenant/services',{headers:{Authorization:'Bearer '+token}});if(sr.ok){const sd=await sr.json();catalogServices=(sd.services||[]).map(x=>x.name)}}catch(e){}
  if(editId){setMaintenanceHero();try{await loadExisting(editId);restoreAutosave(u);autosaveReady=true;bindAutosave()}catch(e){st('Error al abrir la app: '+(e.message||e),'text-danger')}return}
  if(maintainMode){await showMaintenancePicker(u);return}
});
function setMaintenanceHero(){const h=document.querySelector('.page-hero h1'),c=document.querySelector('.page-hero-claim');if(h)h.innerHTML='Un cambio.<br><em>En dos fases.</em>';if(c)c.textContent='Funcionalidad. Después script.'}
async function showMaintenancePicker(u){const panel=$('#maintain-panel'),bp=$('#build-panel'),sel=$('#maintain-app');if(panel)panel.hidden=false;if(bp)bp.hidden=true;const flow=document.querySelector('.flow-steps');if(flow)flow.hidden=true;const h=document.querySelector('.page-hero h1'),c=document.querySelector('.page-hero-claim');if(h)h.innerHTML='Mantenimiento.<br><em>Dos fases.</em>';if(c)c.textContent='Funcionalidad. Después script.';try{const token=await u.getIdToken();const r=await fetch(B+'/v1/apps',{headers:{Authorization:'Bearer '+token}});const d=await r.json();if(!r.ok)throw Error(d.error||('HTTP '+r.status));const apps=(d.apps||[]).filter(a=>a&&a.id);if(sel)sel.replaceChildren(...apps.map(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=a.name+(a.subtitle?' · '+a.subtitle:'');return o}));if(!apps.length&&$('#maintain-status'))$('#maintain-status').textContent='No tienes apps todavía. Crea una con IA.'}catch(e){if($('#maintain-status'))$('#maintain-status').textContent='Error: '+(e.message||e)}}
$('#maintain-go').onclick=()=>{const id=$('#maintain-app').value;if(!id)return;location.href='./build.html?app='+encodeURIComponent(id)};

function extractHtml(raw){let s=String(raw||'').trim();const fenced=s.match(/```(?:html)?\s*([\s\S]*?)```/i);if(fenced)s=fenced[1];const i=s.search(/<!doctype\s+html|<html[\s>]/i);if(i>=0)s=s.slice(i);return s.trim()}
function readAppInput(raw){const parsed=AppBundle.parse(raw);if(!parsed.ok)return parsed;let bundle;try{bundle=parsed.kind==='files'?AppBundle.bundle(parsed.files):parsed.files[0].contenido}catch(e){return {ok:false,error:'No se pudo empaquetar la app: '+(e.message||e)}}return {ok:true,kind:parsed.kind,files:parsed.files,bundle}}
function filesMatchDefinition(definition,input){const plan=(Array.isArray(definition&&definition.archivos)?definition.archivos:[]).map(f=>f&&f.ruta).filter(Boolean).sort();if(plan.length>1&&input.kind!=='files')return 'La definición pide varios archivos. Pide a la IA el paquete JSON con esos archivos y pégalo aquí.';if(plan.length<2&&input.kind==='files')return 'El paquete contiene varios archivos, pero la definición no los declara. Actualiza «archivos» en la definición o pide a la IA un solo HTML.';if(input.kind==='files'&&plan.length>1){const actual=input.files.map(f=>f.ruta).sort();if(plan.join('|')!==actual.join('|'))return 'El paquete debe contener exactamente los archivos declarados en «archivos»: '+plan.join(', ')+'.';}return ''}
$('#name').oninput=()=>{if(!$('#slug').dataset.edited)$('#slug').value=slugify($('#name').value)};$('#slug').oninput=()=>{$('#slug').dataset.edited='1'};
function buildAppPrompt(name,definition,opts){
  const options=opts||{};
  const definitionJson=JSON.stringify(definition,null,2);
  const files=Array.isArray(definition&&definition.archivos)?definition.archivos:[];
  const multi=files.length>1;
  const delivery=multi
    ? 'Devuelve SOLO un JSON con esta forma exacta: {"archivos":[{"ruta":"index.html","contenido":"..."}]}. Incluye TODOS los archivos necesarios, con sus rutas y contenidos, sin Markdown ni explicaciones.'
    : 'Devuelve SOLO el HTML completo, sin explicación ni bloques Markdown.';
  const currentHtml=options.mode==='maintain'&&options.currentHtml?String(options.currentHtml):'';
  return `[ROL]
Eres un asistente que crea o actualiza una aplicación web de una sola página para SecureDoc Next.
La app corre dentro de un iframe sandbox, como app personal de un solo usuario.

[APP]
Nombre: ${name}

[DEFINICIÓN FUNCIONAL — OBLIGATORIA]
${definitionJson}

Implementa esa definición funcional. Respeta sus entidades, pantallas, reglas, menú, casos de uso, servicios y librerías. No inventes funciones fuera de la definición.
${currentHtml?`
[HTML ACTUAL — CONSÉRVALO Y ACTUALÍZALO]
Actualiza el HTML actual para implementar la definición actualizada. Conserva lo que no cambie.

${currentHtml}
`:''}
[ARCHIVOS]
- index.html es la entrada.
- Si la definición incluye varios archivos, respeta sus rutas y tipos.
- Los CSS y JS locales se referencian desde index.html con <link ...> y <script src="./..."></script>; SecureDoc los empaquetará.
- No uses imports ES ni módulos; usa scripts clásicos y variables globales.
- Los HTML adicionales se expondrán en window.SD_VIEWS por su ruta; úsalos como vistas o plantillas.
- No inventes archivos fuera de los declarados en "archivos".

[DATOS — OBLIGATORIO]
- NO uses Firebase, Firebase SDK, firebaseConfig, Firebase Auth ni login.
- NO uses localStorage como base de datos.
- Usa SOLO el objeto global SecureDoc, disponible dentro de la app.
- Arranca la lógica dentro de SecureDoc.ready(function(){ ... }).
- API:
  SecureDoc.data.list(options?) -> Promise<Array<{id,...campos}>>
  SecureDoc.data.get(id) -> Promise<{id,...} | null>
  SecureDoc.data.add(obj) -> Promise<{id}>
  SecureDoc.data.update(id, patch) -> Promise<void>
  SecureDoc.data.remove(id) -> Promise<void>
  SecureDoc.data.watch(options?, cb, onError?) -> unsubscribe
  SecureDoc.data.serverTimestamp() -> Promise/valor de tiempo
  SecureDoc.data.now() -> ISO local
  SecureDoc.openLink(url) -> Promise
  Todas las operaciones de datos devuelven Promises: usa await o .then().
- options = { orderBy: campo | {field,dir}, where: [[campo,op,valor],...], limit:n }
- Operadores: == != < <= > >= in array-contains
- No hay que elegir colección: SecureDoc enlaza la app a su propia colección.

[ARCHIVOS — SOLO SI LA APP LOS USA]
SecureDoc.files.repos() / list(repoId, folder?) / read(repoId,path) /
url(repoId,path) / save(path, contenido, opts?) / remove(path) / requestRepo()
Todas devuelven Promises.

[ SERVICIOS EXTERNOS — SOLO SI LA APP LOS USA ]
- No hagas fetch directo a APIs externas.
- Declara el servicio en HTML:
  <script type="application/json" id="securedoc-services">[{"name":"..."}]</script>
- Llama con SecureDoc.api.call("nombre", {parametros}).
- No inventes URLs ni tokens.

[INTERFAZ]
${multi?'- Usa varios archivos según la definición; index.html es la entrada y los HTML extra son vistas.':'- Un solo archivo HTML completo, CSS y JS inline.'}
- Responsive, clara y accesible.
- Estados vacíos, de carga y de error.
- Feedback visible al guardar, borrar o actualizar.
- No uses frameworks de build ni módulos externos innecesarios.

[ENTREGA]
${delivery}`;
}
$('#gen').onclick=()=>{
  promptKind='creation';
  const name=$('#name').value.trim(),brief=$('#brief').value.trim();
  if(!name||!brief)return st('Escribe nombre y descripción.','text-danger');
  const prompt=FunctionalSpec.buildAnalysisPrompt({name,brief,services:catalogServices});
  $('#prompt').value=prompt;$('#copy').disabled=false;
  functionalSpec=null;spec=null;originalSpec=null;
  $('#functional').value='';$('#functional-warnings').replaceChildren();$('#definition-warnings').replaceChildren();
  $('#app-prompt').value='';$('#copy-app-prompt').disabled=true;$('#functional-summary').textContent='';
  $('#functional-wrap').hidden=false;$('#validate-functional').hidden=false;$('#app-prompt-wrap').hidden=false;$('#to-html').hidden=true;
  st('Prompt de análisis generado.','text-success');showBuildStep(2)
};
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#prompt').value);st('Prompt copiado.','text-success')}catch(e){st('Selecciona y copia el prompt manualmente.','text-danger')}};
function showFunctionalWarnings(list){
  for(const id of ['#functional-warnings','#definition-warnings']){const box=$(id);if(!box)continue;box.replaceChildren();if(!list||!list.length)continue;for(const w of list){const p=document.createElement('p');p.className='micro';p.textContent='⚠ '+w;box.append(p)}}
}
$('#validate-functional').onclick=()=>{
  const raw=$('#functional').value;
  if(!raw.trim())return st('Pega la definición funcional en JSON.','text-danger');
  const res=FunctionalSpec.parse(raw,{name:$('#name').value.trim(),preserve:editId?(originalSpec||spec||null):null});
  if(!res.ok){showFunctionalWarnings([res.error]);return st(res.error,'text-danger')}
  showFunctionalWarnings(res.warnings);
  functionalSpec=res.spec;spec=res.spec;
  $('#functional').value=JSON.stringify(res.spec,null,2);
  const appPrompt=buildAppPrompt($('#name').value.trim(),res.spec,{mode:editId?'maintain':'create',currentHtml:editId?$('#html').value:''});
  $('#app-prompt').value=appPrompt;$('#copy-app-prompt').disabled=false;
  $('#functional-summary').textContent='Definición: '+(res.spec.entidades||[]).length+' entidades · '+(res.spec.pantallas||[]).length+' pantallas · '+(res.spec.reglas||[]).length+' reglas · '+(res.spec.archivos||[]).length+' archivo(s).';
  showBuildStep(3);
  st(res.warnings.length?'Definición validada con '+res.warnings.length+' aviso(s). Prompt de app generado.':'Definición funcional validada. Prompt de app generado.','text-success')
};
$('#copy-app-prompt').onclick=async()=>{try{await navigator.clipboard.writeText($('#app-prompt').value);st('Prompt de app copiado.','text-success')}catch(e){st('Selecciona y copia el prompt de app manualmente.','text-danger')}};
function htmlWarnings(html){const w=[];const t=String(html||'');if(/\bon\w+\s*=/.test(t))w.push('Se encontraron atributos de evento inline (on*).');if(/\beval\s*\(|new\s+Function\s*\(/.test(t))w.push('Se encontró eval() o new Function().');if(/document\.write\s*\(/.test(t))w.push('Se encontró document.write().');if(/javascript\s*:/.test(t))w.push('Se encontró un enlace javascript:.');if(/\.innerHTML\s*=/.test(t))w.push('Se encontró innerHTML; usa textContent para datos dinámicos.');if(/_0x[0-9a-fA-F]{4,}/.test(t))w.push('El código parece ofuscado o minificado.');if(t.split('\n').some(l=>l.length>3000))w.push('Hay una línea de código enorme; parece minificado.');if(/\bSecureDoc\s*\.\s*(data|context)\b/.test(t)&&!/\bSecureDoc\s*\.\s*ready\s*\(/.test(t))w.push('Usas SecureDoc.data/SecureDoc.context sin envolver en SecureDoc.ready(...).');if(/\bSecureDoc\s*\.\s*schema\b/.test(t))w.push('SecureDoc.schema no existe; usa SecureDoc.data.*.');if(/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/i.test(t))w.push('La app puede hacer peticiones de red. Revisa los destinos.');if(/<script[^>]+src=/i.test(t))w.push('La app carga scripts externos; revisa su origen.');let declared=[];try{if(typeof Connections!=='undefined'&&Connections.extractDeclaration){const dec=Connections.extractDeclaration(t);if(dec.found){if(!dec.ok){for(const er of (dec.errors||[]))w.push('Servicios externos: '+er)}else{declared=(Array.isArray(dec.value)?dec.value:[]).map(x=>String((x&&x.name)||'')).filter(Boolean);if(declared.length&&!catalogServices.length)w.push('No se pudo verificar tu Catálogo de Servicios.');if(catalogServices.length)for(const n of declared)if(!catalogServices.includes(n))w.push('El servicio "'+n+'" no está en tu Catálogo de Servicios.')}}}}catch(e){w.push('No se pudo revisar la declaración de servicios.')}const calls=[...t.matchAll(/SecureDoc\.api\.call\(['"]([^'"]+)/g)].map(m=>m[1]);for(const n of calls)if(!declared.includes(n))w.push('SecureDoc.api.call("'+n+'") no está declarado en securedoc-services.');return w}
function showReview(){const name=$('#name').value.trim(),slug=$('#slug').value.trim(),subtitle=$('#subtitle').value.trim();const input=readAppInput($('#html').value);if(!input.ok)return st(input.error,'text-danger');const html=input.bundle;if(name.length<2)return st('Escribe un nombre.','text-danger');if(!/^[a-z0-9-]{2,80}$/.test(slug))return st('Slug inválido.','text-danger');if(!html.includes('<html')&&!html.includes('<!doctype'))return st('Pega un HTML completo.','text-danger');if(!functionalSpec)return st('Valida la definición funcional antes de crear.','text-danger');spec=functionalSpec;const fileError=filesMatchDefinition(spec,input);if(fileError)return st(fileError,'text-danger');const facts=$('#review-summary');facts.replaceChildren();for(const [k,v] of [['App',name],['Slug',slug],['Subtítulo',subtitle||'—'],['Entidades',(spec.entidades||[]).length],['Pantallas',(spec.pantallas||[]).length],['Archivos',input.files.length],['HTML empaquetado',Math.round(html.length/1024)+' KB'],['Prompt',($('#app-prompt').value||'').length+' caracteres']]){const d=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;d.append(dt,dd);facts.append(d)}const box=$('#review-warnings');box.replaceChildren();const warnings=htmlWarnings(html);if(!warnings.length){const p=document.createElement('p');p.className='micro text-success';p.textContent='Sin advertencias de validación.';box.append(p)}else{for(const w of warnings){const p=document.createElement('p');p.className='micro';p.textContent='⚠ '+w;box.append(p)}}$('#review-ack').checked=false;$('#create').disabled=true;showBuildStep(4);st('Revisión lista.','text-success')}
$('#review-btn').onclick=showReview;
$('#back-html').onclick=()=>showBuildStep(3);
$('#review-ack').onchange=()=>{$('#create').disabled=!$('#review-ack').checked};
$('#create').onclick=async()=>{if(!user)return st('Sin sesión.','text-danger');if(!$('#review-ack').checked)return st('Marca que revisaste el HTML.','text-danger');if(!functionalSpec)return st('Valida la definición funcional antes de crear.','text-danger');const currentPrompt=$('#prompt').value||'';const appPrompt=$('#app-prompt').value||'';const promptPayload=(editId&&promptKind==='change')?{prompt:appPrompt,changePrompt:currentPrompt}:{prompt:appPrompt};const name=$('#name').value.trim(),slug=$('#slug').value.trim(),subtitle=$('#subtitle').value.trim(),brief=$('#brief').value.trim();const input=readAppInput($('#html').value);if(!input.ok)return st(input.error,'text-danger');const html=input.bundle;const sourceFiles=input.kind==='files'?input.files:null;const fileError=filesMatchDefinition(spec,input);if(fileError)return st(fileError,'text-danger');spec=spec||originalSpec||{name,subtitle,slug,brief:$('#brief').value.trim(),source:'external-ai',schemaVersion:1,createdAt:new Date().toISOString()};$('#create').disabled=true;st('Creando app…');try{const token=await user.getIdToken();let d;if(editId){const r=await fetch(B+'/v1/apps/builder',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(Object.assign({appId:editId,lockToken,name,subtitle,brief,html,spec,files:sourceFiles||undefined},promptPayload))});d=await r.json();if(!r.ok)throw Error(d.error||('HTTP '+r.status));if(lockToken){try{await fetch(B+'/v1/locks/release',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({appId:editId,lockToken})})}catch(e){}lockToken=null}st('App actualizada.','text-success')}else{const r=await fetch(B+'/v1/apps/create',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(Object.assign({name,slug,subtitle,brief,html,spec,files:sourceFiles||undefined},promptPayload))});d=await r.json();if(!r.ok)throw Error(d.error||('HTTP '+r.status));st('App creada: '+d.appId,'text-success')}clearAutosave();const a=document.createElement('a');a.className='button button-line';a.href='./build.html?app='+encodeURIComponent(d.appId);a.textContent='Abrir mantenimiento';$('#status').after(a)}catch(e){$('#create').disabled=false;st('Error: '+(e.message||e),'text-danger')}};

let previewPending='';
window.addEventListener('message',e=>{const f=$('#preview');if(!f||e.source!==f.contentWindow)return;if(e.data&&e.data.type==='sd-preview-ready'&&previewPending){f.contentWindow.postMessage({type:'sd-preview-html',html:previewPending},'*');previewPending=''}if(e.data&&e.data.type==='sd-preview-loaded')st('Vista previa lista.','text-success')});
$('#preview-btn').onclick=()=>{const input=readAppInput($('#html').value);if(!input.ok)return st(input.error,'text-danger');const html=input.bundle;const f=$('#preview');previewPending=html;f.src='./catalog-preview.html?t='+Date.now();$('#preview-wrap').hidden=false;$('#preview-wrap').scrollIntoView({behavior:'smooth',block:'start'});st('Cargando vista previa…','text-success')};

$('#gen-change').onclick=()=>{
  promptKind='change';
  const name=$('#name').value.trim(),reason=$('#change-reason').value.trim();
  if(!name||!reason)return st('Escribe el motivo del cambio.','text-danger');
  const prompt=FunctionalSpec.buildChangeAnalysisPrompt({name},originalSpec||spec||{},reason);
  $('#prompt').value=prompt;$('#copy').disabled=false;
  functionalSpec=null;
  $('#functional').value=originalSpec?JSON.stringify(originalSpec,null,2):'';
  $('#functional-warnings').replaceChildren();$('#definition-warnings').replaceChildren();
  $('#app-prompt').value='';$('#copy-app-prompt').disabled=true;$('#functional-summary').textContent='';
  $('#functional-wrap').hidden=false;$('#validate-functional').hidden=false;$('#app-prompt-wrap').hidden=false;$('#to-html').hidden=true;
  showBuildStep(2);st('Prompt de análisis de cambio generado.','text-success')
};
async function loadExisting(id){const token=await user.getIdToken();const r=await fetch(B+'/v1/apps/builder?appId='+encodeURIComponent(id),{headers:{Authorization:'Bearer '+token}});const d=await r.json();if(!r.ok)throw Error(d.error||('HTTP '+r.status));const a=d.app||{};$('#name').value=a.name||'';$('#subtitle').value=a.subtitle||'';$('#slug').value=a.slug||'';$('#slug').disabled=true;$('#brief').value=a.brief||'';$('#change-wrap').hidden=false;$('#gen').hidden=true;$('#gen-change').hidden=false;$('#functional-wrap').hidden=false;$('#validate-functional').hidden=false;$('#to-html').hidden=true;$('#app-prompt-wrap').hidden=true;$('#functional').value=a.spec?JSON.stringify(a.spec,null,2):'';$('#functional-warnings').replaceChildren();$('#definition-warnings').replaceChildren();$('#app-prompt').value='';$('#copy-app-prompt').disabled=true;$('#functional-summary').textContent='';$('#prompt').value=d.prompt||'';$('#html').value=d.html||'';spec=a.spec||null;originalSpec=a.spec||null;creationPrompt=d.prompt||'';promptKind='creation';const lr=await fetch(B+'/v1/locks/acquire',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({appId:id,ttlSeconds:900})});const ld=await lr.json();if(!lr.ok)throw Error(ld.error||('HTTP '+lr.status));lockToken=ld.lockToken;st('Editando '+a.name+' · lock activo.','text-success')}

function showBuildStep(n){
  for(const k of [1,2,3,4]){const el=document.getElementById('build-step-'+k); if(el) el.hidden=k!==n; const fl=document.getElementById('flow-'+k); if(fl) fl.classList.toggle('is-current',k===n);}
  const target=n===1?document.getElementById('name'):n===2?document.getElementById('prompt'):n===3?(!document.getElementById('app-prompt-wrap').hidden?document.getElementById('app-prompt'):document.getElementById('html')):document.getElementById('review-ack'); if(target) target.focus({preventScroll:true});
}
const genBtn=document.getElementById('gen');
if(genBtn){const prev=genBtn.onclick; genBtn.onclick=function(ev){if(prev)prev.call(this,ev); if(document.getElementById('prompt').value.trim()) showBuildStep(2);};}
const toHtml=document.getElementById('to-html'); if(toHtml) toHtml.onclick=()=>showBuildStep(3);
const backDesc=document.getElementById('back-desc'); if(backDesc) backDesc.onclick=()=>showBuildStep(1);
const backPrompt=document.getElementById('back-prompt'); if(backPrompt) backPrompt.onclick=()=>showBuildStep(2);

