const $=s=>document.querySelector(s),B='https://securedoc-broker.securedoc-app.workers.dev';let user,spec=null;
const st=(t,c)=>{const n=$('#status');n.textContent=t;n.className='micro '+(c||'')};const slugify=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80);
firebase.initializeApp(window.FIREBASE_CONFIG);firebase.auth().onAuthStateChanged(u=>{user=u;if(!u)st('Inicia sesión en SecureDoc.','session-note')});
function extractHtml(raw){let s=String(raw||'').trim();const fenced=s.match(/```(?:html)?\s*([\s\S]*?)```/i);if(fenced)s=fenced[1];const i=s.search(/<!doctype\s+html|<html[\s>]/i);if(i>=0)s=s.slice(i);return s.trim()}
$('#name').oninput=()=>{if(!$('#slug').dataset.edited)$('#slug').value=slugify($('#name').value)};$('#slug').oninput=()=>{$('#slug').dataset.edited='1'};
$('#gen').onclick=()=>{const name=$('#name').value.trim(),brief=$('#brief').value.trim();if(!name||!brief)return st('Escribe nombre y descripción.','text-danger');const prompt=`[ROL]
Eres un asistente que crea una aplicación web de una sola página para SecureDoc Next.
La app corre dentro de un iframe sandbox, como app personal de un solo usuario.

[APP]
Nombre: ${name}
Objetivo: ${brief}

[DATOS — OBLIGATORIO]
- NO uses Firebase, Firebase SDK, firebaseConfig, Firebase Auth ni login.
- NO uses localStorage como base de datos.
- Usa SOLO el objeto global SecureDoc, disponible dentro de la app.
- Arranca la lógica dentro de SecureDoc.ready(function(){ ... }).
- API:
  SecureDoc.data.list(options?) -> Array<{id,...campos}>
  SecureDoc.data.get(id) -> {id,...} | null
  SecureDoc.data.add(obj) -> {id}
  SecureDoc.data.update(id, patch)
  SecureDoc.data.remove(id)
  SecureDoc.data.watch(options?, cb, onError?) -> unsubscribe
  SecureDoc.data.serverTimestamp()
  SecureDoc.data.now() -> ISO local
- options = { orderBy: campo | {field,dir}, where: [[campo,op,valor],...], limit:n }
- Operadores: == != < <= > >= in array-contains
- No hay que elegir colección: SecureDoc enlaza la app a su propia colección.

[ARCHIVOS — SOLO SI LA APP LOS USA]
SecureDoc.files.repos() / list(repoId, folder?) / read(repoId,path) /
url(repoId,path) / save(path, contenido, opts?) / remove(path) / requestRepo()

[ SERVICIOS EXTERNOS — SOLO SI LA APP LOS USA ]
- No hagas fetch directo a APIs externas.
- Declara el servicio en HTML:
  <script type="application/json" id="securedoc-services">[{"name":"..."}]</script>
- Llama con SecureDoc.api.call("nombre", {parametros}).
- No inventes URLs ni tokens.

[INTERFAZ]
- Un solo archivo HTML completo, CSS y JS inline.
- Responsive, clara y accesible.
- Estados vacíos, de carga y de error.
- Feedback visible al guardar, borrar o actualizar.
- No uses frameworks de build ni módulos externos innecesarios.

[ENTREGA]
Devuelve SOLO el HTML completo, sin explicación ni bloques Markdown.`;$('#prompt').value=prompt;$('#copy').disabled=false;spec={name,subtitle:$('#subtitle').value.trim(),slug:$('#slug').value.trim(),brief,source:'external-ai',schemaVersion:1,createdAt:new Date().toISOString()};st('Prompt generado.','text-success')};
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#prompt').value);st('Prompt copiado.','text-success')}catch(e){st('Selecciona y copia el prompt manualmente.','text-danger')}};
function htmlWarnings(html){const w=[];const t=String(html||'');if(/\bon\w+\s*=/.test(t))w.push('Se encontraron atributos de evento inline (on*).');if(/\beval\s*\(|new\s+Function\s*\(/.test(t))w.push('Se encontró eval() o new Function().');if(/document\.write\s*\(/.test(t))w.push('Se encontró document.write().');if(/javascript\s*:/.test(t))w.push('Se encontró un enlace javascript:.');if(/\.innerHTML\s*=/.test(t))w.push('Se encontró innerHTML; usa textContent para datos dinámicos.');if(/_0x[0-9a-fA-F]{4,}/.test(t))w.push('El código parece ofuscado o minificado.');if(t.split('\n').some(l=>l.length>3000))w.push('Hay una línea de código enorme; parece minificado.');if(/\bSecureDoc\s*\.\s*(data|context)\b/.test(t)&&!/\bSecureDoc\s*\.\s*ready\s*\(/.test(t))w.push('Usas SecureDoc.data/SecureDoc.context sin envolver en SecureDoc.ready(...).');if(/\bSecureDoc\s*\.\s*schema\b/.test(t))w.push('SecureDoc.schema no existe; usa SecureDoc.data.*.');if(/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/i.test(t))w.push('La app puede hacer peticiones de red. Revisa los destinos.');if(/<script[^>]+src=/i.test(t))w.push('La app carga scripts externos; revisa su origen.');return w}
function showReview(){const name=$('#name').value.trim(),slug=$('#slug').value.trim(),subtitle=$('#subtitle').value.trim(),html=extractHtml($('#html').value);if(name.length<2)return st('Escribe un nombre.','text-danger');if(!/^[a-z0-9-]{2,80}$/.test(slug))return st('Slug inválido.','text-danger');if(!html.includes('<html')&&!html.includes('<!doctype'))return st('Pega un HTML completo.','text-danger');spec={name,subtitle,slug,brief:$('#brief').value.trim(),source:'external-ai',schemaVersion:1,createdAt:new Date().toISOString()};const facts=$('#review-summary');facts.replaceChildren();for(const [k,v] of [['App',name],['Slug',slug],['Subtítulo',subtitle||'—'],['HTML',Math.round(html.length/1024)+' KB'],['Prompt',($('#prompt').value||'').length+' caracteres']]){const d=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;d.append(dt,dd);facts.append(d)}const box=$('#review-warnings');box.replaceChildren();const warnings=htmlWarnings(html);if(!warnings.length){const p=document.createElement('p');p.className='micro text-success';p.textContent='Sin advertencias de validación.';box.append(p)}else{for(const w of warnings){const p=document.createElement('p');p.className='micro';p.textContent='⚠ '+w;box.append(p)}}$('#review-ack').checked=false;$('#create').disabled=true;showBuildStep(4);st('Revisión lista.','text-success')}
$('#review-btn').onclick=showReview;
$('#back-html').onclick=()=>showBuildStep(3);
$('#review-ack').onchange=()=>{$('#create').disabled=!$('#review-ack').checked};
$('#create').onclick=async()=>{if(!user)return st('Sin sesión.','text-danger');if(!$('#review-ack').checked)return st('Marca que revisaste el HTML.','text-danger');const name=$('#name').value.trim(),slug=$('#slug').value.trim(),subtitle=$('#subtitle').value.trim(),brief=$('#brief').value.trim(),html=extractHtml($('#html').value);spec=spec||{name,subtitle,slug,brief:$('#brief').value.trim(),source:'external-ai',schemaVersion:1,createdAt:new Date().toISOString()};$('#create').disabled=true;st('Creando app…');try{const token=await user.getIdToken();const r=await fetch(B+'/v1/apps/create',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name,slug,subtitle,brief,html,prompt:$('#prompt').value||'',spec})});const d=await r.json();if(!r.ok)throw Error(d.error||('HTTP '+r.status));st('App creada: '+d.appId,'text-success');const a=document.createElement('a');a.className='button button-line';a.href='./edit.html?app='+encodeURIComponent(d.appId);a.textContent='Abrir mantenimiento';$('#status').after(a)}catch(e){$('#create').disabled=false;st('Error: '+(e.message||e),'text-danger')}};

$('#preview-btn').onclick=()=>{const html=extractHtml($('#html').value);if(!html.includes('<html')&&!html.includes('<!doctype'))return st('Pega un HTML completo antes de previsualizar.','text-danger');const f=$('#preview');f.srcdoc=html;$('#preview-wrap').hidden=false;$('#preview-wrap').scrollIntoView({behavior:'smooth',block:'start'});st('Vista previa estática. Los datos se conectan al abrir la app en el runner.','text-success')};

function showBuildStep(n){
  for(const k of [1,2,3,4]){const el=document.getElementById('build-step-'+k); if(el) el.hidden=k!==n; const fl=document.getElementById('flow-'+k); if(fl) fl.classList.toggle('is-current',k===n);}
  const target=n===1?document.getElementById('name'):n===2?document.getElementById('prompt'):n===3?document.getElementById('html'):document.getElementById('review-ack'); if(target) target.focus({preventScroll:true});
}
const genBtn=document.getElementById('gen');
if(genBtn){const prev=genBtn.onclick; genBtn.onclick=function(ev){if(prev)prev.call(this,ev); if(document.getElementById('prompt').value.trim()) showBuildStep(2);};}
const skip=document.getElementById('skip-html'); if(skip) skip.onclick=()=>showBuildStep(3);
const toHtml=document.getElementById('to-html'); if(toHtml) toHtml.onclick=()=>showBuildStep(3);
const backDesc=document.getElementById('back-desc'); if(backDesc) backDesc.onclick=()=>showBuildStep(1);
const backPrompt=document.getElementById('back-prompt'); if(backPrompt) backPrompt.onclick=()=>showBuildStep(2);

