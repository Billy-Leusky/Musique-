/* Compte et synchronisation entre appareils (téléphone, tablette, ordinateur).
   Synchronise les partitions (avec leurs fichiers), le journal, les tempos, les résultats, les prises et les réglages
   avec le service musique-sync (Worker Cloudflare). Fonctionne hors ligne : les changements partent à la reconnexion. */
(()=>{const M=window.MA;if(!M)return;
const {$,esc}=M;
const SRV='https://musique-sync.billy-leusky.workers.dev';
const LS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
const MORCEAU=1500*1024;
const SY={run:false,again:false,t:null,last:+LS.get('sync.last')||0,err:'',etape:''};
const nom=()=>LS.get('sync.nom'),jeton=()=>LS.get('sync.jeton');

/* ---------- styles et fenêtre ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
#acctBtn{display:inline-flex;align-items:center;gap:6px;max-width:42vw}#acctLbl{overflow:hidden;text-overflow:ellipsis}
#acctBtn i{width:9px;height:9px;border-radius:50%;background:currentColor;opacity:.5;flex:none}#acctBtn i.ok{background:#3ddc84;opacity:1}#acctBtn i.err{background:#ff8a80;opacity:1}#acctBtn i.run{animation:acp 1s infinite alternate}
@keyframes acp{to{opacity:.15}}
.acd{border:1px solid var(--line);border-radius:18px;padding:0;background:var(--card);color:var(--ink);width:min(440px,calc(100vw - 32px));max-height:calc(100dvh - 32px)}
.acd::backdrop{background:#0008}.acd form,.acd .in{padding:20px}.acd h2{font:800 24px Archivo,system-ui,sans-serif;margin:0 0 6px}
.acd label{display:block;font-weight:600;margin:12px 0 4px}.acd input{width:100%;box-sizing:border-box}
.acd .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.acd .row .btn{flex:1}
.acd .msg{min-height:20px;margin:10px 0 0;font-size:14px}.acd .msg.e{color:#b3261e}
.acd .x{float:right;min-width:40px;min-height:40px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:18px;cursor:pointer}
.acd .lk{background:none;border:0;color:var(--acc);text-decoration:underline;font:inherit;font-size:14px;cursor:pointer;padding:6px 0}
.acd .note{color:var(--mute);font-size:13px;margin:10px 0 0}.acd .st{background:var(--soft);border-radius:12px;padding:12px;margin:12px 0;font-size:15px}
@media(prefers-color-scheme:dark){.acd .msg.e{color:#ff8a80}}
@media(max-width:600px){#acctLbl{display:none}}
</style>`);
document.body.insertAdjacentHTML('beforeend','<dialog class="acd" id="acct" aria-labelledby="acT"></dialog>');
const D=$('#acct');
D.addEventListener('click',e=>{if(e.target===D)D.close()});

function badge(){const b=$('#acctBtn');let i=b.querySelector('i');if(!i){i=document.createElement('i');b.prepend(i)}
 $('#acctLbl').textContent=nom()||'Compte';i.className=!nom()?'':SY.run?'run':SY.err?'err':'ok';
 b.title=!nom()?'Se connecter pour retrouver tes données sur tous tes appareils':SY.err?'Synchronisation : '+SY.err:'Synchronisé'+(SY.last?' '+quand(SY.last):'');b.setAttribute('aria-label','Compte'+(nom()?' '+nom()+(SY.err?', problème de synchronisation':', synchronisé'):''))}
const quand=t=>{const s=(Date.now()-t)/1000;return s<60?'à l\'instant':s<3600?'il y a '+Math.round(s/60)+' min':'le '+new Date(t).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})};

function vue(mode='connexion',msg='',err=false){
 if(nom()){D.innerHTML=`<div class="in"><button class="x" data-a="x" aria-label="Fermer">✕</button><h2 id="acT">Mon compte</h2>
<div class="st">👤 <b>${esc(nom())}</b><br><span id="acS">${SY.run?'Synchronisation en cours… '+esc(SY.etape):SY.err?'⚠️ '+esc(SY.err):SY.last?'✓ Synchronisé '+quand(SY.last):'Pas encore synchronisé'}</span></div>
<p class="note">Tes partitions, ton journal, tes progrès, tes prises et tes réglages sont les mêmes sur tous les appareils connectés à ce compte. Les changements faits hors ligne partent dès le retour d'Internet.</p>
<div class="row"><button class="btn pri" data-a="sync">⟳ Synchroniser maintenant</button></div>
<div class="row"><button class="btn" data-a="out">Se déconnecter</button></div>
<p class="note">Se déconnecter garde les données sur cet appareil.</p>
<button class="lk" data-a="delacc">Supprimer le compte et ses données en ligne…</button></div>`;return}
 const cr=mode==='creer';
 D.innerHTML=`<form method="dialog" novalidate><button class="x" type="button" data-a="x" aria-label="Fermer">✕</button><h2 id="acT">${cr?'Créer un compte':'Se connecter'}</h2>
<p class="note" style="margin-top:0">Pour retrouver tes partitions, ton journal et tes progrès sur ton téléphone, ta tablette et ton ordinateur.</p>
<label for="acN">Nom de compte</label><input id="acN" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="32" required>
<label for="acP">Mot de passe</label><input id="acP" type="password" autocomplete="${cr?'new-password':'current-password'}" minlength="8" required>
${cr?'<label for="acP2">Mot de passe (encore)</label><input id="acP2" type="password" autocomplete="new-password" required><p class="note">Au moins 8 caractères. Note-le bien : il n\'y a pas d\'adresse e-mail, donc pas de récupération possible en cas d\'oubli.</p>':''}
<p class="msg${err?' e':''}" id="acM" role="status">${esc(msg)}</p>
<div class="row"><button class="btn pri" data-a="${cr?'creer':'cnx'}" type="submit">${cr?'Créer le compte':'Se connecter'}</button></div>
<button class="lk" type="button" data-a="${cr?'vcnx':'vcreer'}">${cr?'J\'ai déjà un compte : me connecter':'Pas encore de compte ? En créer un'}</button>
<p class="note">Les données de cet appareil seront ajoutées au compte, puis celles du compte arriveront ici.</p></form>`;
 setTimeout(()=>{const n=$('#acN');if(n)n.focus()},50)}
$('#acctBtn').onclick=()=>{vue();D.showModal()};
D.addEventListener('submit',e=>{e.preventDefault();const b=e.submitter||D.querySelector('[type=submit]');act(b.dataset.a)});
D.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(!b||(b.type==='submit'&&b.form))return;e.preventDefault();act(b.dataset.a)});
const say=(m,err)=>{const e=$('#acM');if(e){e.textContent=m;e.className='msg'+(err?' e':'')}};

async function cleDe(n,p){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveBits']);
 const b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode('musique-sync:'+n),iterations:150000},k,256);
 return btoa(String.fromCharCode(...new Uint8Array(b)))}
async function api(path,opt={}){const h={...(opt.headers||{})};const j=jeton();if(j&&!opt.anon)h.Authorization='Bearer '+j;
 let r;try{r=await fetch(SRV+path,{...opt,headers:h,cache:'no-store'})}catch(e){throw new Error(navigator.onLine?'Le service de synchronisation est injoignable.':'Pas de connexion Internet.')}
 if(r.status===401&&j&&!opt.anon){deconnecte();throw new Error('Session expirée : reconnecte-toi.')}
 if(!r.ok){const x=await r.json().catch(()=>({}));throw new Error(x.erreur||'Erreur du service ('+r.status+').')}
 return opt.raw?r:r.json()}
function deconnecte(){['sync.nom','sync.jeton','sync.seq','sync.last'].forEach(LS.del);SY.last=0;SY.err='';badge()}

async function act(a){
 if(a==='x')return D.close();
 if(a==='vcreer'||a==='vcnx')return vue(a==='vcreer'?'creer':'connexion');
 if(a==='creer'||a==='cnx'){const n=$('#acN').value.trim().toLowerCase(),p=$('#acP').value;
  if(!/^[a-z0-9._-]{3,32}$/.test(n))return say('Le nom de compte doit faire 3 à 32 caractères : lettres sans accent, chiffres, point, tiret ou soulignement.',true);
  if(p.length<8)return say('Le mot de passe doit faire au moins 8 caractères.',true);
  if(a==='creer'&&p!==$('#acP2').value)return say('Les deux mots de passe ne sont pas identiques.',true);
  D.querySelectorAll('button').forEach(b=>b.disabled=true);say('Connexion…');
  try{const r=await api(a==='creer'?'/compte':'/connexion',{method:'POST',anon:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({nom:n,cle:await cleDe(n,p)})});
   LS.set('sync.nom',r.nom);LS.set('sync.jeton',r.jeton);LS.set('sync.seq','0');LS.set('sync.first','1');SY.err='';badge();vue();sync()}
  catch(e){say(e.message,true);D.querySelectorAll('button').forEach(b=>b.disabled=false)}return}
 if(a==='sync')return sync();
 if(a==='out'){if(!confirm('Se déconnecter ? Les données restent sur cet appareil, mais ne seront plus synchronisées.'))return;try{await api('/deconnexion',{method:'POST'})}catch(e){}deconnecte();vue();return}
 if(a==='delacc'){if(prompt(`Supprimer le compte « ${nom()} » et toutes ses données en ligne ? Les données restent sur cet appareil.\n\nTape SUPPRIMER pour confirmer.`)!=='SUPPRIMER')return;
  try{await api('/compte',{method:'DELETE'});deconnecte();vue('connexion','Compte supprimé. Les données restent sur cet appareil.')}catch(e){alert(e.message)}}}

/* ---------- données locales ---------- */
const COLS=['partitions',...M.progres.STORES];
const BLOBS={partitions:['blob'],prises:['blob']};
const LOCAL=['maj','_s','bh','thumb','noThumb'];
const L={all:c=>c==='partitions'?M.scoresAll():M.progres.all(c),get:c=>c==='partitions'?M.dbGet:id=>M.progres.get(c,id),
 put:(c,o)=>c==='partitions'?M.dbPut(o,true):M.progres.put(c,o,true),del:(c,id)=>c==='partitions'?M.dbDel(id,true):M.progres.del(c,id,true)};
const majDe=r=>r.maj||r.date||r.added||r.start||r.created||1;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const hashBlob=async b=>hex(await crypto.subtle.digest('SHA-256',await b.arrayBuffer()));
const PREFS=()=>{const o={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(M.SYNCK(k))o[k]=localStorage.getItem(k)}}catch(e){}return o};

async function telecharger(f){const parts=[];let n=1,type=f.type||'';
 for(let i=0;i<n;i++){const r=await api(`/fichier/${f.h}/${i}`,{raw:true});n=+r.headers.get('X-Morceaux')||1;type=r.headers.get('X-Type')||type;parts.push(await r.arrayBuffer())}
 return new Blob(parts,{type})}
async function envoyerFichier(h,b){const n=Math.max(1,Math.ceil(b.size/MORCEAU));
 for(let i=0;i<n;i++){SY.etape=`envoi d'un fichier (${Math.round(i/n*100)} %)`;etat();await api(`/fichier/${h}/${i}?n=${n}`,{method:'PUT',headers:{'X-Type':b.type||''},body:b.slice(i*MORCEAU,(i+1)*MORCEAU)})}}

/* ---------- synchronisation ---------- */
async function appliquer(it,ch){
 if(it.c==='reglages'){if(it.del||!it.data)return;const loc=+LS.get('sync.pmaj')||0;
  if(it.maj>loc){for(const [k,v] of Object.entries(it.data))if(M.SYNCK(k)&&LS.get(k)!==v){LS.set(k,v);ch.prefs=true}LS.set('sync.pmaj',it.maj)}
  if(it.maj>=loc)LS.set('sync.ps',it.maj);return}
 if(!COLS.includes(it.c))return;
 const loc=await L.get(it.c)(it.id),lm=loc?majDe(loc):0;
 if(it.del){if(loc&&lm<=it.maj){await L.del(it.c,it.id);ch.n++}return}
 if(loc&&lm>it.maj)return;
 if(loc&&lm===it.maj){if(loc._s!==it.maj){loc._s=it.maj;await L.put(it.c,loc)}return}
 const rec={...it.data,id:it.id,maj:it.maj,_s:it.maj};
 for(const [k,f] of Object.entries(it.f||{})){
  if(loc&&loc.bh===f.h&&loc[k]){rec[k]=loc[k];rec.bh=f.h;if(loc.thumb){rec.thumb=loc.thumb}continue}
  SY.etape='réception des fichiers';etat();rec[k]=await telecharger(f);if(k==='blob')rec.bh=f.h}
 await L.put(it.c,rec);ch.n++}

async function tirer(ch){let seq=+LS.get('sync.seq')||0;
 for(;;){SY.etape='réception';etat();const r=await api('/changements?depuis='+seq);
  for(const it of r.items)await appliquer(it,ch);
  seq=r.seq;LS.set('sync.seq',String(seq));if(r.fin)break}}

async function pousser(){const items=[],marquer=[];
 // suppressions
 let dels=[];try{dels=JSON.parse(LS.get('sync.del')||'[]')}catch(e){}
 for(const d of dels)items.push({c:d.c,id:d.id,maj:d.maj,del:1});
 // réglages
 const pm=+LS.get('sync.pmaj')||0;if(pm&&pm!==+LS.get('sync.ps'))items.push({c:'reglages',id:'prefs',maj:pm,data:PREFS(),_p:1});
 // éléments modifiés
 const fichiers=new Map();
 for(const c of COLS){for(const r of await L.all(c)){const m=majDe(r);if(r._s===m)continue;
  const data={},f={};
  for(const [k,v] of Object.entries(r)){if(LOCAL.includes(k)||k==='id')continue;if((BLOBS[c]||[]).includes(k)&&v instanceof Blob){
    if(!r.bh||k!=='blob'){SY.etape='préparation';etat();r.bh=await hashBlob(v)}
    f[k]={h:r.bh,type:v.type,size:v.size};fichiers.set(r.bh,v);continue}
   data[k]=v}
  items.push({c,id:r.id,maj:m,data,f});marquer.push({c,id:r.id,maj:m,bh:r.bh})}}
 if(!items.length)return 0;
 // fichiers manquants sur le serveur
 const hs=[...fichiers.keys()];
 for(let i=0;i<hs.length;i+=400){const {manquants}=await api('/manquants',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({h:hs.slice(i,i+400)})});
  for(const h of manquants)await envoyerFichier(h,fichiers.get(h))}
 // éléments, par paquets
 SY.etape='envoi';etat();let paquet=[],taille=0;
 const flush=async()=>{if(!paquet.length)return;await api('/envoi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:paquet.map(({_p,...x})=>x)})});paquet=[];taille=0};
 for(const it of items){const t=JSON.stringify(it).length;if(t>1.7e6)continue;if(taille+t>3e6)await flush();paquet.push(it);taille+=t}
 await flush();
 // marquer comme envoyés
 if(dels.length){let now=[];try{now=JSON.parse(LS.get('sync.del')||'[]')}catch(e){}LS.set('sync.del',JSON.stringify(now.slice(dels.length)))}
 if(items.some(x=>x._p))LS.set('sync.ps',pm);
 for(const x of marquer){const fr=await L.get(x.c)(x.id);if(!fr)continue;fr._s=x.maj;if(x.bh)fr.bh=x.bh;await L.put(x.c,fr)}
 return items.length}

function etat(){badge();const s=$('#acS');if(s)s.textContent=SY.run?'Synchronisation en cours… '+SY.etape:SY.err?'⚠️ '+SY.err:SY.last?'✓ Synchronisé '+quand(SY.last):'Pas encore synchronisé'}
async function sync(){if(!jeton())return;if(SY.run){SY.again=true;return}
 SY.run=true;SY.err='';SY.etape='';etat();const ch={n:0,prefs:false},first=LS.get('sync.first')==='1';
 try{await tirer(ch);await pousser();SY.last=Date.now();LS.set('sync.last',String(SY.last));LS.del('sync.first')}
 catch(e){SY.err=e.message}
 finally{SY.run=false;SY.etape='';etat()}
 if(ch.n){try{await M.renderLib()}catch(e){}dispatchEvent(new Event('musique-sync'))}
 if(ch.prefs&&first){location.reload();return}
 if(SY.again){SY.again=false;setTimeout(sync,500)}}
const bientot=()=>{if(!jeton())return;clearTimeout(SY.t);SY.t=setTimeout(sync,4000)};
addEventListener('musique-modif',bientot);
addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sync();else if(SY.t){clearTimeout(SY.t);sync()}});
setInterval(()=>{if(document.visibilityState==='visible')sync()},90000);
window.MS={sync,etat:()=>({...SY,nom:nom()})};
badge();if(jeton())setTimeout(sync,1200);
})();
