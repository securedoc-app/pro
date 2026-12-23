const $=s=>document.querySelector(s),B='https://securedoc-broker.securedoc-app.workers.dev';
const APP_ID=new URLSearchParams(location.search).get('app')||'';
let user=null,current=null,pending=null,page=1,hasMore=false,commits=[];
function st(t,c){const n=$('#history-status');if(n){n.textContent=t;n.className='micro '+(c||'')}}
function errText(e){const code=e&&e.message||String(e);const m={APP_SPEC_NOT_IN_COMMIT:'Ese commit no tiene definición funcional (spec/current.json); no se puede restaurar.',APP_COMMIT_NOT_FOUND:'Ese commit no modifica esta app.',COMMIT_NOT_ANCESTOR:'Ese commit no pertenece al historial de la app.',APP_LOCKED:'La app está bloqueada por una edición en curso.',ALREADY_CURRENT:'La app ya está en ese estado.'};return m[code]||('Error: '+code)}
const short=s=>String(s||'').slice(0,7);
function when(v){try{return v?new Date(v).toLocaleString('es'):'—'}catch(e){return String(v||'—')}}
async function req(path,opts={}){const token=await user.getIdToken();const r=await fetch(B+path,{...opts,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(opts.headers||{})}});const d=await r.json();if(!r.ok)throw Error(d.error||('HTTP '+r.status));return d}
function releaseText(list){return (list||[]).map(r=>r.releaseId+(r.status?' · '+r.status:'')).join(', ')}
function render(d){
  current=d;
  $('#history-app').textContent=d.app&&d.app.name?d.app.name:'App';
  $('#history-current').textContent=d.current&&d.current.draftCommit?'commit actual '+short(d.current.draftCommit):'';
  $('#current-commit').textContent=d.current&&d.current.draftCommit?short(d.current.draftCommit):'—';
  $('#current-release').textContent=d.current&&d.current.releaseId?d.current.releaseId:'—';
  $('#history-maintain').href='./build.html?app='+encodeURIComponent(APP_ID);
  const box=$('#history-list');box.replaceChildren();
  const list=commits;
  if(!list.length){const p=document.createElement('p');p.className='muted';p.textContent='No hay modificaciones registradas todavía.';box.append(p);return}
  for(const c of list){
    const item=document.createElement('article');item.style.cssText='padding:14px 0;border-top:1px solid var(--line);display:grid;gap:5px';
    const top=document.createElement('div');top.style.cssText='display:flex;justify-content:space-between;gap:12px;align-items:baseline';
    const strong=document.createElement('strong');strong.textContent=c.message||'Sin mensaje';
    const sha=document.createElement('span');sha.className='micro';sha.textContent=short(c.sha);
    top.append(strong,sha);
    const meta=document.createElement('p');meta.className='micro';meta.style.margin='0';meta.textContent=when(c.date)+(c.releases&&c.releases.length?' · '+releaseText(c.releases):'');
    const actions=document.createElement('div');actions.className='modal-actions';actions.style.cssText='padding:4px 0 0;border:0;justify-content:flex-start';
    const b=document.createElement('button');b.type='button';b.className='button button-line';b.textContent='Restaurar';
    if(current.current&&current.current.draftCommit===c.sha){b.disabled=true;b.textContent='Estado actual';}
    else b.onclick=()=>openConfirm(c);
    actions.append(b);
    item.append(top,meta,actions);box.append(item);
  }
}
function openConfirm(c){pending=c;$('#restore-copy').textContent='«'+(c.message||'Sin mensaje')+'» · '+when(c.date)+' · '+short(c.sha)+'. Se creará un commit nuevo con la definición funcional, los archivos y el HTML de ese punto.';$('#restore-dialog').showModal()}
async function load(reset){const targetPage=reset?1:page+1;const d=await req('/v1/apps/history?appId='+encodeURIComponent(APP_ID)+'&page='+targetPage);if(reset)commits=[];current=d;commits=commits.concat(d.commits||[]);hasMore=!!d.hasMore;page=targetPage;render(d);const more=$('#history-more');if(more)more.hidden=!hasMore}
firebase.initializeApp(window.FIREBASE_CONFIG);
firebase.auth().onAuthStateChanged(async u=>{
  user=u;
  if(!u){st('Necesitas una sesión activa.','text-danger');return}
  if(!APP_ID){st('Falta indicar la app. Abre el historial desde la ficha de una app.','text-danger');return}
  try{st('Cargando historial…');await load(true);st('')}catch(e){st(errText(e),'text-danger')}
});
$('#restore-cancel').onclick=()=>$('#restore-dialog').close();
$('#restore-confirm').onclick=async()=>{
  if(!pending||!user)return;
  const target=pending.sha;
  $('#restore-dialog').close();st('Restaurando…');
  try{
    const d=await req('/v1/apps/restore',{method:'POST',body:JSON.stringify({appId:APP_ID,commit:target})});
    st('Estado restaurado en el commit '+short(d.commit)+'.','text-success');
    pending=null;await load(true);
  }catch(e){st(errText(e),'text-danger')}
};

const moreButton=$('#history-more');if(moreButton)moreButton.onclick=async()=>{if(!user||!hasMore)return;moreButton.disabled=true;try{await load(false)}catch(e){st(errText(e),'text-danger')}finally{moreButton.disabled=false}};
