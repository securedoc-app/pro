const $=s=>document.querySelector(s),B='https://securedoc-broker.securedoc-app.workers.dev';let user;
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
Devuelve SOLO el HTML completo, sin explicación ni bloques Markdown.`;$('#prompt').value=prompt;$('#copy').disabled=false;st('Prompt generado.','text-success')};
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#prompt').value);st('Prompt copiado.','text-success')}catch(e){st('Selecciona y copia el prompt manualmente.','text-danger')}};
$('#create').onclick=async()=>{if(!user)return st('Sin sesión.','text-danger');const name=$('#name').value.trim(),slug=$('#slug').value.trim(),subtitle=$('#subtitle').value.trim(),html=extractHtml($('#html').value);if(name.length<2)return st('Escribe un nombre.','text-danger');if(!/^[a-z0-9-]{2,80}$/.test(slug))return st('Slug inválido.','text-danger');if(!html.includes('<html')&&!html.includes('<!doctype'))return st('Pega un HTML completo.','text-danger');$('#create').disabled=true;st('Creando app…');try{const token=await user.getIdToken();const r=await fetch(B+'/v1/apps/create',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name,slug,subtitle,html})});const d=await r.json();if(!r.ok)throw Error(d.error||('HTTP '+r.status));st('App creada: '+d.appId,'text-success');const a=document.createElement('a');a.className='button button-line';a.href='./edit.html';a.textContent='Abrir mantenimiento';$('#status').after(a)}catch(e){$('#create').disabled=false;st('Error: '+(e.message||e),'text-danger')}};

$('#preview-btn').onclick=()=>{const html=extractHtml($('#html').value);if(!html.includes('<html')&&!html.includes('<!doctype'))return st('Pega un HTML completo antes de previsualizar.','text-danger');const f=$('#preview');f.srcdoc=html;$('#preview-wrap').hidden=false;$('#preview-wrap').scrollIntoView({behavior:'smooth',block:'start'});st('Vista previa estática. Los datos se conectan al abrir la app en el runner.','text-success')};

function showBuildStep(n){
  for(const k of [1,2,3]){const el=document.getElementById('build-step-'+k); if(el) el.hidden=k!==n; const fl=document.getElementById('flow-'+k); if(fl) fl.classList.toggle('is-current',k===n);}
  const target=n===1?document.getElementById('name'):n===2?document.getElementById('prompt'):document.getElementById('html'); if(target) target.focus({preventScroll:true});
}
const genBtn=document.getElementById('gen');
if(genBtn){const prev=genBtn.onclick; genBtn.onclick=function(ev){if(prev)prev.call(this,ev); if(document.getElementById('prompt').value.trim()) showBuildStep(2);};}
const skip=document.getElementById('skip-html'); if(skip) skip.onclick=()=>showBuildStep(3);
const toHtml=document.getElementById('to-html'); if(toHtml) toHtml.onclick=()=>showBuildStep(3);
const backDesc=document.getElementById('back-desc'); if(backDesc) backDesc.onclick=()=>showBuildStep(1);
const backPrompt=document.getElementById('back-prompt'); if(backPrompt) backPrompt.onclick=()=>showBuildStep(2);

(function initAI(){
  const provider=document.getElementById('ai-provider'); const model=document.getElementById('ai-model'); const key=document.getElementById('ai-key'); const btn=document.getElementById('ai-generate'); const aiStatus=document.getElementById('ai-status');
  if(!provider||!model||!key||!btn||!aiStatus) return;
  const setModel=()=>{ if(provider.value==='openrouter'){ if(!model.value||model.value==='gemini-2.0-flash') model.value='openai/gpt-4o-mini'; } else { if(!model.value||model.value==='openai/gpt-4o-mini') model.value='gemini-2.0-flash'; } };
  provider.addEventListener('change',setModel);
  const fail=(msg)=>{aiStatus.textContent=msg;btn.disabled=false;};
  btn.addEventListener('click',async()=>{
    const prompt=document.getElementById('prompt').value.trim(); const k=key.value.trim(); const m=model.value.trim(); const p=provider.value;
    if(!prompt)return fail('Genera primero el prompt.');
    if(!k)return fail('Escribe una API key para generar el HTML.');
    if(!m)return fail('Escribe un modelo.');
    btn.disabled=true; aiStatus.textContent='Generando HTML con IA…';
    try{
      let text='';
      if(p==='gemini'){
        const url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(m)+':generateContent?key='+encodeURIComponent(k);
        const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}]})});
        const d=await r.json().catch(()=>({}));
        if(!r.ok) throw new Error((d.error&&d.error.message)||('Gemini HTTP '+r.status));
        text=(d.candidates&&d.candidates[0]&&d.candidates[0].content&&d.candidates[0].content.parts||[]).map(x=>x.text||'').join('');
      } else {
        const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+k,'Content-Type':'application/json'},body:JSON.stringify({model:m,messages:[{role:'user',content:prompt}]})});
        const d=await r.json().catch(()=>({}));
        if(!r.ok) throw new Error((d.error&&d.error.message)||('OpenRouter HTTP '+r.status));
        text=(d.choices&&d.choices[0]&&d.choices[0].message&&d.choices[0].message.content)||'';
      }
      const html=extractHtml(text); if(!html||!html.includes('<html')) throw new Error('La IA no devolvió un HTML completo.');
      document.getElementById('html').value=html; showBuildStep(3); aiStatus.textContent='HTML generado. Revísalo y crea la app.'; st('HTML generado con IA. Revísalo y crea la app.','text-success');
    }catch(e){fail('Error: '+(e.message||e));}
    finally{btn.disabled=false;}
  });
})();
