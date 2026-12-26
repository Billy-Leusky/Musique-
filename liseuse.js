/* Liseuse de partitions : affichage lisible (PDF, images, MusicXML), lecture audio avec instruments virtuels,
   annotations, défilement automatique, métronome. Utilise les fonctions partagées par index.html (window.MA). */
(()=>{const M=window.MA;if(!M)return;
const {$,A,store,esc,met,setBpm,metStart,metStop,osmdLib,dbGet,dbPut,pMsg,renderLib,pdfjs,pdfOpts}=M;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

/* ---------- styles ---------- */
const css=document.createElement('style');css.textContent=`
body.reading{overflow:hidden}
.lect{position:fixed;inset:0;z-index:50;background:var(--bg);display:flex;flex-direction:column;--la:#24527a;--paper:#fff}
.lect[hidden],.lect [hidden]{display:none!important}
.lect .ib{flex:none;min-width:40px;min-height:40px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:600 16px Archivo,system-ui,sans-serif;cursor:pointer;padding:0 8px;display:inline-flex;align-items:center;justify-content:center;gap:4px;touch-action:manipulation}
.lect .ib[aria-pressed=true]{background:var(--la);color:#fff;border-color:transparent}
.lect .ib.go{background:var(--la);color:#fff;border-color:transparent;min-width:52px;font-size:18px}
.lbar{display:flex;align-items:center;gap:4px;padding:6px 8px;padding-top:max(6px,env(safe-area-inset-top));padding-left:max(8px,env(safe-area-inset-left));padding-right:max(8px,env(safe-area-inset-right));background:var(--card);border-bottom:1px solid var(--line)}
.lect.nobar .lbar,.lect.nobar .lfoot{display:none}
.ltit{flex:1 1 auto;min-width:0;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lgrp{display:flex;align-items:center;gap:3px;flex:none}
.lpg{min-width:56px;min-height:40px;text-align:center;font:600 14px Archivo,system-ui,sans-serif;font-variant-numeric:tabular-nums;background:none;border:0;color:var(--ink);cursor:pointer;border-radius:8px;padding:0 4px}
.lbeat{width:12px;height:12px;border-radius:50%;background:var(--mute);flex:none}
.lbeat.acc{background:#c0392b}.lbeat.pulse{animation:lpulse .18s ease-out}
@keyframes lpulse{from{transform:scale(1.7)}to{transform:scale(1)}}
.lzone{flex:1;overflow:auto;position:relative;background:light-dark(#d9d7d1,#0a0a0a);-webkit-overflow-scrolling:touch;outline:0;overscroll-behavior:contain;touch-action:pan-x pan-y}
.pages{display:flex;gap:8px;justify-content:center;align-items:flex-start;padding:8px;width:max-content;min-width:100%;box-sizing:border-box;transform-origin:0 0}
.pages.flow{flex-direction:column;align-items:center;gap:10px;padding-bottom:30vh}
.lect .pg{position:relative;flex:none;background:var(--paper);box-shadow:0 1px 6px #0004}
.lect .pg canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.lect .pg .pc{mix-blend-mode:multiply}
.lect.pen .pg .an{touch-action:none;cursor:crosshair}
.lect .xml{background:var(--paper);color:#000;width:100%;min-height:100%;padding:8px 0 45vh;box-sizing:border-box}
.lect.creme{--paper:#f6eedb}
.lect.night .pg,.lect.night .xml{filter:invert(1) hue-rotate(180deg)}
.lect.hc .pg .pc{filter:contrast(1.7) brightness(1.04)}
.lmsg{color:var(--mute);padding:40px 16px;text-align:center}
.lfoot{background:var(--card);border-top:1px solid var(--line);padding-bottom:env(safe-area-inset-bottom)}
.lbars{display:flex;align-items:center;gap:4px;padding:6px 8px;overflow-x:auto;scrollbar-width:none}
.lbars+.lbars{border-top:1px solid var(--line)}
.lbars .sp{flex:1}
.ltv{min-width:58px;min-height:40px;text-align:center;font:600 15px Archivo,system-ui,sans-serif;font-variant-numeric:tabular-nums;background:none;border:0;color:var(--ink);cursor:pointer;border-radius:8px}
.lmes{font-size:13px;color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums;padding:0 4px}
.lsw{width:28px;height:28px;border-radius:50%;border:2px solid var(--line);cursor:pointer;flex:none}
.lsw[aria-pressed=true]{outline:3px solid var(--la);outline-offset:1px}
.llab{font-size:14px;color:var(--mute);white-space:nowrap}
.lsheet{position:absolute;z-index:5;right:0;top:0;bottom:0;width:min(380px,100%);background:var(--card);border-left:1px solid var(--line);box-shadow:-4px 0 18px #0003;display:flex;flex-direction:column}
.lsh{display:flex;align-items:center;gap:8px;padding:10px 12px;padding-top:max(10px,env(safe-area-inset-top));border-bottom:1px solid var(--line)}
.lsh b{flex:1;font-size:17px}
.lsb{overflow:auto;padding:2px 14px calc(18px + env(safe-area-inset-bottom));overscroll-behavior:contain}
.lsb h3{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--mute);margin:18px 0 6px}
.lrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0}
.lrow>span:first-child{flex:1 1 110px;font-size:15px}
.lsb select,.lsb input[type=number]{min-height:40px;font-size:15px;padding:0 8px}
.lsb input[type=number]{width:76px}
.lsb input[type=range]{flex:1;min-width:120px;accent-color:var(--la)}
.lsb .btn{min-height:40px;font-size:15px}
.lck{display:flex;align-items:center;gap:10px;min-height:40px;font-size:15px;cursor:pointer}
.lck input{width:22px;height:22px;min-height:0;accent-color:var(--la);margin:0}
.lseg{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden;flex-wrap:wrap}
.lseg button{border:0;background:transparent;min-height:38px;padding:0 11px;color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
.lseg button[aria-pressed=true]{background:var(--la);color:#fff}
.lnote{font-size:14px;color:var(--mute);margin:6px 0;line-height:1.45}
.lzv{min-width:54px;text-align:center;font-variant-numeric:tabular-nums}
.lpart{border:1px solid var(--line);border-radius:12px;padding:6px 10px;margin:8px 0}
.lpart .lrow{margin:4px 0}
.ltip{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#151515e6;color:#fff;font-size:14px;padding:8px 14px;border-radius:999px;pointer-events:none;opacity:0;transition:opacity .3s;z-index:60;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis}
.ltip.on{opacity:1}
@media(max-width:600px){.lect .lw{display:none!important}.lsheet{top:auto;left:0;width:auto;max-height:80%;border-left:0;border-top:1px solid var(--line);border-radius:16px 16px 0 0;box-shadow:0 -4px 18px #0003}.lsh{padding-top:10px}}
@media(min-width:601px){.lect .ln{display:none!important}}
@media(max-width:380px){.lect .ib{min-width:38px;padding:0 6px}.lmes{display:none}}
`;document.head.append(css);

/* ---------- structure ---------- */
const L=$('#lect');
L.innerHTML=`<div class="lbar">
<button class="ib" id="lClose" aria-label="Retour à la bibliothèque" title="Retour">←</button>
<b class="ltit" id="lTit"></b>
<span class="lbeat" id="lBeat" hidden></span>
<div class="lgrp"><button class="ib" id="lPrev" aria-label="Précédent">◀</button><button class="lpg" id="lPg" title="Aller à la page…"></button><button class="ib" id="lNext" aria-label="Suivant">▶</button></div>
<div class="lgrp lw"><button class="ib" id="lZm" aria-label="Zoom arrière" title="Plus petit">−</button><button class="ib" id="lZp" aria-label="Zoom avant" title="Plus grand">+</button></div>
<button class="ib lw" id="lPen" aria-pressed="false" aria-label="Annoter" title="Annoter (stylo, surligneur)">✏️</button>
<button class="ib" id="lSetB" aria-label="Réglages" title="Réglages d'affichage">⚙</button>
<button class="ib lw" id="lFs" aria-label="Plein écran" title="Plein écran">⛶</button>
</div>
<div class="lzone" id="lZone" tabindex="-1"><div class="pages" id="lPages"></div></div>
<div class="lfoot">
<div class="lbars" id="lAuto" hidden><span class="llab">⇣ Défilement</span><button class="ib" id="aSl" aria-label="Plus lent">−</button><b class="lzv" id="aV"></b><button class="ib" id="aFa" aria-label="Plus rapide">+</button><span class="sp"></span><button class="ib" id="aP" aria-label="Pause">❚❚</button><button class="ib" id="aX" aria-label="Arrêter le défilement">✕</button></div>
<div class="lbars" id="lPenBar" hidden role="toolbar" aria-label="Annotations">
<button class="ib" data-t="p" aria-pressed="true" title="Stylo">✒️</button><button class="ib" data-t="h" aria-pressed="false" title="Surligneur">🖍</button><button class="ib" data-t="e" aria-pressed="false" title="Gomme">⌫</button>
<span id="penCols" class="lgrp"></span><span class="sp"></span>
<button class="ib" id="penU" title="Annuler" aria-label="Annuler">↶</button><button class="ib" id="penC" title="Effacer la page" aria-label="Effacer les annotations de la page">🗑</button><button class="ib go" id="penOk" title="Terminer">✓</button></div>
<div class="lbars" id="lPlay" hidden role="toolbar" aria-label="Lecture audio">
<button class="ib lw" id="pTop" aria-label="Revenir au début" title="Revenir au début">⏮</button>
<button class="ib go" id="pGo" aria-label="Jouer" title="Jouer (Espace)">▶</button>
<button class="ib" id="pStop" aria-label="Arrêter" title="Arrêter">⏹</button>
<button class="ib" id="pSl" aria-label="Plus lent" title="Plus lent">−</button><button class="ltv" id="pTv" title="Tempo (touche pour le saisir)"></button><button class="ib" id="pFa" aria-label="Plus rapide" title="Plus rapide">+</button>
<span class="lmes" id="pMes"></span><span class="sp"></span>
<button class="ib" id="pLoop" aria-pressed="false" title="Répéter un passage (boucle)" aria-label="Boucle">🔁</button>
<button class="ib" id="pMixB" title="Instruments et options de lecture" aria-label="Instruments et options">🎛</button>
</div></div>
<div class="lsheet" id="lSheet" hidden role="dialog"><div class="lsh"><b id="lShT"></b><button class="ib" id="lShX" aria-label="Fermer">✕</button></div><div class="lsb" id="lShB"></div></div>
<div class="ltip" id="lTip" role="status"></div>`;
const Z=$('#lZone'),PG=$('#lPages'),isXml=r=>r&&(r.kind==='xml'||r.kind==='mxl');
let tipT=0;function tip(t,ms=1500){const e=$('#lTip');e.textContent=t;e.classList.add('on');clearTimeout(tipT);tipT=setTimeout(()=>e.classList.remove('on'),ms)}

/* ---------- état ---------- */
const S={cur:null,doc:null,bmp:null,osmd:null,page:1,pages:1,zoom:1,fit:store.get('lfit','page'),two:store.get('ltwo','0')==='1',flow:store.get('lflow','pages'),crop:store.get('lcrop','1')==='1',
 paper:store.get('lpaper',store.get('lnight','0')==='1'?'nuit':'blanc'),hc:store.get('lhc','0')==='1',mnum:store.get('lmnum','1')==='1',ncol:store.get('lncol','0')==='1',
 cache:new Map(),geo:new Map(),dtok:0,otok:0,lock:null,saveT:0,tAcc:0,tStart:0,pen:false,rules:null,io:null,ftw:0};
const save=()=>{const r=S.cur;if(!r)return;clearTimeout(S.saveT);S.saveT=setTimeout(()=>dbPut(r).catch(()=>{}),500)};
const TRP=[['Sax alto ou baryton (Mi♭)',9],['Sax ténor ou clarinette basse (Si♭)',14],['Sax soprano, trompette, clarinette (Si♭)',2],['Clarinette en La',3],['Cor en Fa',7]],dst=v=>`${v>0?'+':'−'}${Math.abs(v)} demi-ton${Math.abs(v)>1?'s':''}`;
const trOpts=()=>{const t=S.cur.tr||0;let h=`<option value="0">Son réel (non transposé)</option><optgroup label="Pour un instrument">`+TRP.map(([n,v])=>`<option value="${v}"${v===t?' selected':''}>${n} : ${dst(v)}</option>`).join('')+'</optgroup><optgroup label="Libre">';
 const pre=TRP.some(x=>x[1]===t);h+=[-12,...Array.from({length:23},(_,j)=>j-11),12].filter(v=>v).map(v=>`<option value="${v}|"${v===t&&!pre?' selected':''}>${Math.abs(v)===12?(v>0?'Une octave plus haut':'Une octave plus bas'):dst(v)}</option>`).join('');return h+'</optgroup>'};

function syncBar(){const r=S.cur;if(!r)return;const x=isXml(r);
 L.classList.toggle('night',S.paper==='nuit');L.classList.toggle('creme',S.paper==='creme');L.classList.toggle('hc',S.hc);
 $('#lPen').hidden=x;$('#lPlay').hidden=!x||S.pen;$('#lPenBar').hidden=!S.pen;$('#lPen').setAttribute('aria-pressed',S.pen);L.classList.toggle('pen',S.pen);
 $('#lPg').hidden=x;$('#lPrev').title=$('#lNext').title=x||S.flow==='continu'?'Faire défiler':'Tourner la page'}

/* ---------- ouverture / fermeture ---------- */
async function lockOn(){try{if(navigator.wakeLock&&!S.lock&&!L.hidden){S.lock=await navigator.wakeLock.request('screen');S.lock.addEventListener('release',()=>S.lock=null)}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){lockOn();if(S.cur&&!S.tStart)S.tStart=Date.now()}else if(S.cur&&S.tStart){S.tAcc+=Date.now()-S.tStart;S.tStart=0}});
async function openScore(id){const r=await dbGet(id);if(!r)return;const tok=++S.otok;
 if(L.hidden){history.pushState({lect:1},'');L.hidden=false;document.body.classList.add('reading')}
 cleanup();S.cur=r;S.page=r.page||1;S.pages=r.pages||1;S.zoom=r.zoom||1;S.pen=false;L.classList.remove('nobar');sheet(null);
 $('#lTit').textContent=r.name;$('#lPg').textContent='';syncBar();PG.className='pages';PG.innerHTML='<p class="lmsg">Chargement…</p>';Z.focus({preventScroll:true});lockOn();
 r.opened=Date.now();dbPut(r).catch(()=>{});S.tAcc=0;S.tStart=document.visibilityState==='visible'?Date.now():0;
 try{if(r.kind==='pdf'){const lib=await pdfjs(),d=await lib.getDocument(pdfOpts(new Uint8Array(await r.blob.arrayBuffer()))).promise;if(tok!==S.otok){d.destroy();return}S.doc=d;S.pages=d.numPages;if(r.pages!==S.pages){r.pages=S.pages;save()}}
  else if(r.kind==='image'){const b=await createImageBitmap(r.blob);if(tok!==S.otok){b.close();return}S.bmp=b;S.pages=1}
  else{await openXml(r,tok);return}
  S.page=clamp(S.page,1,S.pages);syncBar();await draw();if(S.page>1)tip(`Reprise à la page ${S.page}`)}
 catch(e){console.error(e);if(tok===S.otok)PG.innerHTML=`<p class="lmsg">Impossible d'ouvrir ce fichier${navigator.onLine?'':' (vérifie que l\'app a déjà été ouverte une fois en ligne)'}. Il est peut-être abîmé ou protégé.</p>`}}
function cleanup(){stop(true);asStop();S.cache.clear();S.geo.clear();S.dtok++;if(S.io){S.io.disconnect();S.io=null}if(S.doc){S.doc.destroy();S.doc=null}if(S.bmp){S.bmp.close();S.bmp=null}if(S.osmd){try{S.osmd.clear()}catch(e){}S.osmd=null}PL.items=null;S.undo=[]}
function closeScore(){if(L.hidden)return;S.otok++;if(RM.mine)rmStop();
 if(S.cur){clearTimeout(S.saveT);const ms=S.tAcc+(S.tStart?Date.now()-S.tStart:0),r=S.cur;r.time=(r.time||0)+ms;dbPut(r).catch(()=>{});if(ms>=60000&&window.MP)MP.logReading(r,ms).then(m=>{if(m)pMsg(`${m} min de lecture ajoutées à ton journal de pratique.`)}).catch(()=>{})}
 cleanup();S.cur=null;PG.innerHTML='';L.hidden=true;sheet(null);document.body.classList.remove('reading');
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(S.lock){S.lock.release().catch(()=>{});S.lock=null}renderLib()}
addEventListener('popstate',()=>closeScore());
$('#lClose').onclick=()=>{if(history.state&&history.state.lect)history.back();else closeScore()};

/* ---------- MusicXML ---------- */
async function openXml(r,tok){const O=await osmdLib();if(tok!==S.otok)return;const div=document.createElement('div');div.className='xml';PG.replaceChildren(div);
 const o=new O.OpenSheetMusicDisplay(div,{autoResize:false,backend:'svg',drawTitle:true,drawComposer:true,drawPartNames:true,coloringMode:1,coloringEnabled:S.ncol,cursorsOptions:[{type:0,color:'#1f8fff',alpha:.45,follow:false}]});
 o.TransposeCalculator=new O.TransposeCalculator();
 let data;if(r.kind==='mxl'){const u=new Uint8Array(await r.blob.arrayBuffer());data='';for(let i=0;i<u.length;i+=32768)data+=String.fromCharCode.apply(null,u.subarray(i,i+32768))}else data=await r.blob.text();
 await o.load(data);if(tok!==S.otok)return;S.osmd=o;S.pages=1;const R=o.EngravingRules;S.rules={sl:R.StaffLineWidth,st:R.StemWidth,ll:R.LedgerLineWidth,mo:R.MeasureNumberLabelOffset||2};
 renderXml();try{buildPlayer(o)}catch(e){console.error(e);PL.items=null}syncBar();uiPlay()}
function renderXml(keep){const o=S.osmd;if(!o)return;const r=S.cur,R=o.EngravingRules,k=S.hc?1.8:1,f=keep&&fracPos();
 o.zoom=S.zoom*clamp(Z.clientWidth/720,.78,1.25);o.Sheet.Transpose=r.tr||0;
 R.RenderMeasureNumbersOnlyAtSystemStart=!S.mnum;R.MeasureNumberLabelOffset=S.mnum?1:S.rules.mo;R.StaffLineWidth=S.rules.sl*k;R.StemWidth=S.rules.st*k;R.LedgerLineWidth=S.rules.ll*k;
 try{o.setOptions({coloringEnabled:S.ncol,coloringMode:1})}catch(e){}
 o.updateGraphic();o.render();if(PL.shown)try{o.cursor.show()}catch(e){}if(f)setFrac(f)}

/* ---------- PDF / images : géométrie, recadrage, rendu ---------- */
async function baseSize(n){if(S.doc){const pg=await S.doc.getPage(n),v=pg.getViewport({scale:1,rotation:(pg.rotate+(S.cur.rot||0))%360});return{w:v.width,h:v.height}}const b=S.bmp,q=(S.cur.rot||0)%180;return{w:q?b.height:b.width,h:q?b.width:b.height}}
async function paint(n,sc,k,g){const c=document.createElement('canvas');c.width=Math.max(1,Math.floor(g.cw*sc*k));c.height=Math.max(1,Math.floor(g.ch*sc*k));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
 if(S.doc){const pg=await S.doc.getPage(n),vp=pg.getViewport({scale:sc,rotation:(pg.rotate+(S.cur.rot||0))%360});await pg.render({canvasContext:x,viewport:vp,transform:[k,0,0,k,-g.cx*sc*k,-g.cy*sc*k]}).promise}
 else{const b=S.bmp;x.imageSmoothingQuality='high';x.setTransform(k*sc,0,0,k*sc,-g.cx*sc*k,-g.cy*sc*k);x.translate(g.w/2,g.h/2);x.rotate((S.cur.rot||0)*Math.PI/180);x.drawImage(b,-b.width/2,-b.height/2)}
 return c}
const gkey=n=>`${n}|${S.cur.rot||0}|${S.crop?1:0}`;
function geom(n){const key=gkey(n);if(S.geo.has(key))return S.geo.get(key);
 const p=(async()=>{const s=await baseSize(n),full={w:s.w,h:s.h,cx:0,cy:0,cw:s.w,ch:s.h};if(!S.crop)return full;
  try{const sc=Math.min(420/s.w,420/s.h)*1.4,c=await paint(n,sc,1,full),W=c.width,H=c.height,d=c.getContext('2d').getImageData(0,0,W,H).data,rows=new Uint32Array(H),cols=new Uint32Array(W);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(d[i]*.3+d[i+1]*.59+d[i+2]*.11<165){rows[y]++;cols[x]++}}
   const tr=Math.max(2,W*.004),tc=Math.max(2,H*.004),edge=(a,t,lim)=>{let lo=0,hi=a.length-1;while(lo<hi&&(a[lo]<t||a[lo]>lim))lo++;while(hi>lo&&(a[hi]<t||a[hi]>lim))hi--;return[lo,hi]};
   const[y0,y1]=edge(rows,tr,W*.92),[x0,x1]=edge(cols,tc,H*.92);if(x1-x0<W*.2||y1-y0<H*.1)return full;
   const m=Math.max(W,H)*.018,cx=Math.max(0,x0-m)/sc,cy=Math.max(0,y0-m)/sc,cw=Math.min(W,x1+m)/sc-cx,ch=Math.min(H,y1+m)/sc-cy;
   if(cw*ch>s.w*s.h*.94)return full;return{w:s.w,h:s.h,cx,cy,cw,ch}}catch(e){return full}})();
 S.geo.set(key,p);return p}
function canvasFor(n,sc,g){const key=`${gkey(n)}|${sc.toFixed(5)}`;if(S.cache.has(key)){const v=S.cache.get(key);S.cache.delete(key);S.cache.set(key,v);return v}
 const dpr=Math.min(devicePixelRatio||1,3),w=g.cw*sc,h=g.ch*sc;let k=dpr;if(w*h*k*k>1.6e7)k=Math.sqrt(1.6e7/(w*h));
 const pr=paint(n,sc,k,g).then(c=>{c.className='pc';c.setAttribute('role','img');c.setAttribute('aria-label','Page '+n);return c});
 pr.catch(()=>S.cache.delete(key));S.cache.set(key,pr);while(S.cache.size>12)S.cache.delete(S.cache.keys().next().value);return pr}
function pageEl(n,sc,g,c){const d=document.createElement('div');d.className='pg';d.dataset.n=n;d.style.width=Math.floor(g.cw*sc)+'px';d.style.height=Math.floor(g.ch*sc)+'px';d.append(c,annLayer(n,g,sc));return d}
const twoOn=()=>S.two&&S.doc&&S.pages>1&&S.flow!=='continu';
const flowOn=()=>S.flow==='continu'&&S.doc&&S.pages>1;
async function draw(o={}){const r=S.cur;if(!r||isXml(r)||(!S.doc&&!S.bmp))return;if(flowOn())return drawFlow(o);
 if(S.io){S.io.disconnect();S.io=null}const tok=++S.dtok,two=twoOn(),f=o.keep&&fracPos();
 const nums=two?[S.page,S.page+1].filter(n=>n<=S.pages):[S.page],gs=await Promise.all(nums.map(geom));if(tok!==S.dtok)return;
 const W=Math.max(100,Z.clientWidth-16),H=Math.max(100,Z.clientHeight-16),gap=(nums.length-1)*8,tw=gs.reduce((a,g)=>a+g.cw,0),mh=Math.max(...gs.map(g=>g.ch));
 let sc=(W-gap)/tw;if(S.fit==='page')sc=Math.min(sc,H/mh);sc*=S.zoom;
 const cv=await Promise.all(nums.map((n,i)=>canvasFor(n,sc,gs[i])));if(tok!==S.dtok)return;
 PG.className='pages';PG.replaceChildren(...nums.map((n,i)=>pageEl(n,sc,gs[i],cv[i])));
 if(f)setFrac(f);else{Z.scrollTop=0;Z.scrollLeft=Math.max(0,(Z.scrollWidth-Z.clientWidth)/2)}
 $('#lPg').textContent=(nums.length>1?`${nums[0]}–${nums[1]}`:S.page)+` / ${S.pages}`;r.page=S.page;save();
 if(!two&&S.page<S.pages){const n=S.page+1;setTimeout(()=>{if(tok!==S.dtok)return;geom(n).then(g=>{if(tok!==S.dtok)return;let s2=W/g.cw;if(S.fit==='page')s2=Math.min(s2,H/g.ch);canvasFor(n,s2*S.zoom,g)})},150)}}
/* défilement continu : pages empilées, rendues seulement près de l'écran */
async function drawFlow(o={}){const tok=++S.dtok;if(S.io){S.io.disconnect();S.io=null}
 const anc=o.keep?flowAnchor():{n:S.page,f:0};
 const bs=await Promise.all(Array.from({length:S.pages},(_,i)=>baseSize(i+1)));if(tok!==S.dtok)return;
 const tw=Math.floor(Math.min(Z.clientWidth-16,1200)*S.zoom);S.ftw=tw;
 const slots=bs.map((b,i)=>{const d=document.createElement('div');d.className='pg';d.dataset.n=i+1;d.style.width=tw+'px';d.style.height=Math.round(tw*b.h/b.w)+'px';return d});
 PG.className='pages flow';PG.replaceChildren(...slots);
 /* applique d'abord les tailles déjà connues (recadrage) pour limiter les sauts */
 for(const d of slots){const g=S.geo.get(gkey(+d.dataset.n));if(g)g.then(v=>{if(tok===S.dtok&&!d.dataset.h){d.style.height=Math.round(tw*v.ch/v.cw)+'px'}})}
 await new Promise(r=>setTimeout(r,0));const s=slots[anc.n-1];if(s)Z.scrollTop=s.offsetTop-8+anc.f*s.offsetHeight;Z.scrollLeft=Math.max(0,(Z.scrollWidth-Z.clientWidth)/2);
 S.io=new IntersectionObserver(es=>{for(const e of es){const d=e.target;if(e.isIntersecting)fillSlot(d,tok);else if(d.dataset.ok){d.replaceChildren();delete d.dataset.ok}}},{root:Z,rootMargin:'120% 0px'});
 slots.forEach(d=>S.io.observe(d));flowPos()}
async function fillSlot(d,tok){if(d._busy||d.dataset.ok)return;d._busy=1;const n=+d.dataset.n;
 try{const g=await geom(n);if(tok!==S.dtok)return;const sc=S.ftw/g.cw,h=Math.round(g.ch*sc),old=d.offsetHeight;
  if(h!==old){const above=d.offsetTop<Z.scrollTop;d.style.height=h+'px';if(above)Z.scrollTop+=h-old}d.dataset.h=1;
  const c=await canvasFor(n,sc,g);if(tok!==S.dtok||!d.isConnected)return;d.replaceChildren(c,annLayer(n,g,sc));d.dataset.ok=1}
 catch(e){}finally{d._busy=0}}
function flowAnchor(){const y=Z.scrollTop+8;for(const d of PG.children){if(d.offsetTop+d.offsetHeight>y)return{n:+d.dataset.n,f:Math.max(0,(y-d.offsetTop)/d.offsetHeight)}}return{n:S.page,f:0}}
let fpT=0;function flowPos(){if(!flowOn()||PG.className!=='pages flow')return;const y=Z.scrollTop+Z.clientHeight*.3;let n=1;for(const d of PG.children){if(d.offsetTop<=y)n=+d.dataset.n;else break}
 if(n!==S.page||!$('#lPg').textContent){S.page=n;S.cur.page=n;save()}$('#lPg').textContent=`${n} / ${S.pages}`}
Z.addEventListener('scroll',()=>{if(!fpT)fpT=requestAnimationFrame(()=>{fpT=0;flowPos()})},{passive:true});
const fracPos=()=>({y:(Z.scrollTop+Z.clientHeight/2)/Math.max(1,Z.scrollHeight),x:(Z.scrollLeft+Z.clientWidth/2)/Math.max(1,Z.scrollWidth)});
const setFrac=f=>{Z.scrollTop=f.y*Z.scrollHeight-Z.clientHeight/2;Z.scrollLeft=f.x*Z.scrollWidth-Z.clientWidth/2};

/* ---------- navigation ---------- */
function goPage(n){n=clamp(n,1,S.pages);if(flowOn()){const d=PG.children[n-1];if(d)Z.scrollTo({top:d.offsetTop-8});return}S.page=n;draw()}
function go(d){const r=S.cur;if(!r)return;
 if(isXml(r)||flowOn()){const before=Z.scrollTop;Z.scrollBy({top:d*Z.clientHeight*.85,behavior:'smooth'});setTimeout(()=>{if(Z.scrollTop===before)tip(d>0?'Fin de la partition':'Début de la partition')},450);return}
 const np=clamp(S.page+d*(twoOn()?2:1),1,S.pages);if(np===S.page){tip(d>0?'Dernière page':'Première page');return}S.page=np;draw()}
$('#lPrev').onclick=()=>go(-1);$('#lNext').onclick=()=>go(1);
$('#lPg').onclick=()=>{if(S.pages<2)return;const v=prompt(`Aller à la page (1 à ${S.pages}) :`,S.page);const n=parseInt(v,10);if(n)goPage(n)};
function zoom(f){if(!S.cur)return;S.zoom=clamp(f?S.zoom*f:1,.3,5);S.cur.zoom=S.zoom;save();if(isXml(S.cur))renderXml(true);else draw({keep:true});tip(`Taille ${Math.round(S.zoom*100)} %`);const z=$('#lZv');if(z)z.textContent=Math.round(S.zoom*100)+' %'}
$('#lZp').onclick=()=>zoom(1.2);$('#lZm').onclick=()=>zoom(1/1.2);
function fs(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else if(L.requestFullscreen)L.requestFullscreen().catch(()=>tip('Plein écran indisponible'));else tip('Plein écran indisponible')}
$('#lFs').onclick=fs;

/* ---------- gestes ---------- */
let pd=null,lp=0,pinch=null;
Z.addEventListener('pointerdown',e=>{if(S.pen){penDown(e);return}if(pinch)return;pd={x:e.clientX,y:e.clientY,t:Date.now(),moved:false};clearTimeout(lp);
 if(isXml(S.cur)&&PL.items&&e.button===0)lp=setTimeout(()=>{if(pd&&!pd.moved){pd.long=true;pickMeasure(e.clientX,e.clientY)}},550)});
Z.addEventListener('pointermove',e=>{if(S.pen){penMove(e);return}if(pd&&Math.hypot(e.clientX-pd.x,e.clientY-pd.y)>12){pd.moved=true;clearTimeout(lp)}});
Z.addEventListener('pointercancel',()=>{pd=null;clearTimeout(lp);if(S.pen)penUp()});
Z.addEventListener('pointerup',e=>{clearTimeout(lp);if(S.pen){penUp();return}if(!pd)return;const dx=e.clientX-pd.x,dy=e.clientY-pd.y,p0=pd;pd=null;if(p0.long||pinch)return;
 if(Math.abs(dx)>60&&Math.abs(dy)<50&&Date.now()-p0.t<700&&Z.scrollWidth<=Z.clientWidth+2){go(dx<0?1:-1);return}
 if(p0.moved||e.button>0)return;if(!$('#lSheet').hidden){sheet(null);return}const rc=Z.getBoundingClientRect(),x=(e.clientX-rc.left)/rc.width;
 if(x<.28)go(-1);else if(x>.72)go(1);else{L.classList.toggle('nobar');if(L.classList.contains('nobar'))tip('Touche le centre pour réafficher les commandes')}});
Z.addEventListener('contextmenu',e=>{if(isXml(S.cur))e.preventDefault()});
Z.addEventListener('wheel',e=>{if(e.ctrlKey){e.preventDefault();zoom(e.deltaY<0?1.1:1/1.1)}else PL.user=Date.now()+3500},{passive:false});
const tdist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
Z.addEventListener('touchstart',e=>{if(e.touches.length===2&&!S.pen){const r=PG.getBoundingClientRect();pinch={d:tdist(e.touches),f:1};pd=null;clearTimeout(lp);PG.style.transformOrigin=`${(e.touches[0].clientX+e.touches[1].clientX)/2-r.left}px ${(e.touches[0].clientY+e.touches[1].clientY)/2-r.top}px`}else PL.user=Date.now()+3500},{passive:true});
Z.addEventListener('touchmove',e=>{if(pinch&&e.touches.length===2){e.preventDefault();pinch.f=clamp(tdist(e.touches)/pinch.d,.4,3);PG.style.transform=`scale(${pinch.f})`}},{passive:false});
Z.addEventListener('touchend',e=>{if(pinch&&e.touches.length<2){const f=pinch.f;PG.style.transform='';setTimeout(()=>pinch=null,50);if(Math.abs(f-1)>.06)zoom(f)}});
document.addEventListener('keydown',e=>{if(L.hidden||e.altKey||e.metaKey||(e.ctrlKey&&!['+','-','=','0'].includes(e.key)))return;const k=e.key;if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)||(e.target.tagName==='BUTTON'&&(k===' '||k==='Enter')))return;
 const x=isXml(S.cur);
 if(k===' '&&x&&PL.items){e.preventDefault();toggle()}
 else if(['ArrowRight','ArrowDown','PageDown',' ','Enter'].includes(k)){e.preventDefault();go(k===' '&&e.shiftKey?-1:1)}
 else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].includes(k)){e.preventDefault();go(-1)}
 else if(k==='Home'){e.preventDefault();if(x)Z.scrollTo({top:0});else goPage(1)}else if(k==='End'){e.preventDefault();if(x)Z.scrollTo({top:Z.scrollHeight});else goPage(S.pages)}
 else if(k==='+'||k==='='){e.preventDefault();zoom(1.2)}else if(k==='-'){e.preventDefault();zoom(1/1.2)}else if(k==='0'){e.preventDefault();zoom(0)}
 else if(k==='f'||k==='F'){e.preventDefault();fs()}
 else if(k==='Escape'&&!document.fullscreenElement){e.preventDefault();if(!$('#lSheet').hidden)sheet(null);else if(S.pen)penMode(false);else $('#lClose').click()}});
let rzT=0,lastW=0,lastH=0;new ResizeObserver(()=>{if(L.hidden||!S.cur)return;const w=Z.clientWidth,h=Z.clientHeight;if(w===lastW&&h===lastH)return;const wc=w!==lastW;lastW=w;lastH=h;clearTimeout(rzT);
 rzT=setTimeout(()=>{if(isXml(S.cur)){if(S.osmd&&wc)renderXml(true)}else if(wc||(S.fit==='page'&&!flowOn()))draw({keep:true})},150)}).observe(Z);

/* ---------- annotations (PDF, images) ---------- */
const PEN={t:'p',c:'#d32f2f',cur:null,layer:null},COLS=['#d32f2f','#1565c0','#111111','#2e7d32'];
$('#penCols').innerHTML=COLS.map(c=>`<button class="lsw" data-c="${c}" style="background:${c}" aria-label="Couleur" aria-pressed="${c===PEN.c}"></button>`).join('');
const akey=n=>`${n}|${S.cur.rot||0}`,strokes=n=>(S.cur.ann||(S.cur.ann={}))[akey(n)]||[];
function annLayer(n,g,sc){const c=document.createElement('canvas');c.className='an';const k=Math.min(devicePixelRatio||1,2);c.width=Math.max(1,Math.floor(g.cw*sc*k));c.height=Math.max(1,Math.floor(g.ch*sc*k));c._a={n,g,sc,k};drawAnn(c);return c}
function drawAnn(c,extra){const{n,g,sc,k}=c._a,x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);x.lineCap=x.lineJoin='round';
 for(const s of extra?[...strokes(n),extra]:strokes(n)){const p=s.p;if(p.length<2)continue;x.globalAlpha=s.t==='h'?.35:1;x.strokeStyle=s.c;x.lineWidth=s.w*g.w*sc*k;x.beginPath();
  for(let i=0;i<p.length;i+=2){const X=(p[i]*g.w-g.cx)*sc*k,Y=(p[i+1]*g.h-g.cy)*sc*k;if(i)x.lineTo(X,Y);else x.moveTo(X,Y)}if(p.length===2)x.lineTo((p[0]*g.w-g.cx)*sc*k+.1,(p[1]*g.h-g.cy)*sc*k);x.stroke()}x.globalAlpha=1}
const npt=(c,e)=>{const r=c.getBoundingClientRect(),{g}=c._a;return[+((g.cx+(e.clientX-r.left)/r.width*g.cw)/g.w).toFixed(4),+((g.cy+(e.clientY-r.top)/r.height*g.ch)/g.h).toFixed(4)]};
function snap(n){(S.undo||(S.undo=[])).push({k:akey(n),v:strokes(n).slice()});if(S.undo.length>60)S.undo.shift()}
function setStrokes(n,v){(S.cur.ann||(S.cur.ann={}))[akey(n)]=v;save()}
function penDown(e){const c=e.target.closest&&e.target.closest('.an');if(!c)return;e.preventDefault();try{c.setPointerCapture(e.pointerId)}catch(x){}PEN.layer=c;const n=c._a.n,p=npt(c,e);
 if(PEN.t==='e'){snap(n);PEN.cur={e:true,hit:false};erase(c,p);return}
 PEN.cur={t:PEN.t,c:PEN.t==='h'?'#ffd400':PEN.c,w:PEN.t==='h'?.016:.0028,p:[...p]};drawAnn(c,PEN.cur)}
function penMove(e){const c=PEN.layer;if(!c||!PEN.cur)return;const p=npt(c,e);if(PEN.cur.e){erase(c,p);return}const q=PEN.cur.p;if(Math.hypot(p[0]-q[q.length-2],p[1]-q[q.length-1])<.0015)return;q.push(...p);
 if(!PEN.raf)PEN.raf=requestAnimationFrame(()=>{PEN.raf=0;if(PEN.cur&&!PEN.cur.e)drawAnn(c,PEN.cur)})}
function penUp(){const c=PEN.layer,s=PEN.cur;PEN.cur=null;PEN.layer=null;if(!c||!s)return;const n=c._a.n;
 if(s.e){if(!s.hit)S.undo.pop();return}snap(n);setStrokes(n,[...strokes(n),s]);drawAnn(c)}
function erase(c,p){const n=c._a.n,a=strokes(n),r=.018,keep=a.filter(s=>{for(let i=0;i<s.p.length;i+=2)if(Math.hypot(s.p[i]-p[0],(s.p[i+1]-p[1])*c._a.g.h/c._a.g.w)<r)return false;return true});
 if(keep.length!==a.length){PEN.cur.hit=true;setStrokes(n,keep);drawAnn(c)}}
const layers=()=>[...PG.querySelectorAll('.an')];
function penMode(on){S.pen=on;if(on){asStop();sheet(null);L.classList.remove('nobar');tip('Dessine sur la page. ◀ ▶ pour changer de page.')}syncBar()}
$('#lPen').onclick=()=>penMode(!S.pen);$('#penOk').onclick=()=>penMode(false);
$('#lPenBar').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.t){PEN.t=b.dataset.t;$('#lPenBar').querySelectorAll('[data-t]').forEach(x=>x.setAttribute('aria-pressed',x===b))}
 else if(b.dataset.c){PEN.c=b.dataset.c;PEN.t='p';$('#lPenBar').querySelectorAll('[data-c]').forEach(x=>x.setAttribute('aria-pressed',x===b));$('#lPenBar').querySelectorAll('[data-t]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.t==='p'))}});
$('#penU').onclick=()=>{const u=S.undo&&S.undo.pop();if(!u){tip('Rien à annuler');return}S.cur.ann[u.k]=u.v;save();layers().forEach(c=>drawAnn(c))};
function clearPage(){const n=S.page;if(!strokes(n).length){tip('Aucune annotation sur cette page');return}if(!confirm(`Effacer toutes les annotations de la page ${n} ?`))return;snap(n);setStrokes(n,[]);layers().forEach(c=>drawAnn(c));tip('Annotations effacées')}
$('#penC').onclick=clearPage;

/* ---------- défilement automatique ---------- */
const SPD=[5,8,12,17,23,30,40,52,66,85],AS={on:false,paused:false,v:+store.get('lasv','3'),raf:0,last:0,acc:0,frac:0};
function asStart(){if(S.pen)penMode(false);AS.on=true;AS.paused=false;AS.last=0;AS.acc=0;$('#lAuto').hidden=false;asUI();cancelAnimationFrame(AS.raf);AS.raf=requestAnimationFrame(asTick)}
function asStop(){AS.on=false;cancelAnimationFrame(AS.raf);$('#lAuto').hidden=true}
function asUI(){$('#aV').textContent=AS.v+' / 10';$('#aP').textContent=AS.paused?'▶':'❚❚';$('#aP').setAttribute('aria-label',AS.paused?'Reprendre':'Pause')}
function asTick(t){if(!AS.on)return;AS.raf=requestAnimationFrame(asTick);const dt=AS.last?Math.min(.1,(t-AS.last)/1000):0;AS.last=t;if(AS.paused||pd||Date.now()<PL.user)return;
 const v=SPD[AS.v-1]*dt,max=Z.scrollHeight-Z.clientHeight;
 if(Z.scrollTop<max-1){AS.frac+=v;const s=Math.floor(AS.frac);if(s>=1){Z.scrollTop+=s;AS.frac-=s}AS.acc=0}
 else if(!isXml(S.cur)&&!flowOn()&&S.page<S.pages){AS.acc+=v;if(AS.acc>Z.clientHeight*.6){AS.acc=0;go(1)}}
 else if(Z.scrollTop>=max-1){asStop();tip('Fin du défilement')}}
const asSpeed=d=>{AS.v=clamp(AS.v+d,1,10);store.set('lasv',AS.v);asUI();const r=$('#lShB [data-k=asv]');if(r)r.value=AS.v};
$('#aSl').onclick=()=>asSpeed(-1);$('#aFa').onclick=()=>asSpeed(1);$('#aP').onclick=()=>{AS.paused=!AS.paused;asUI()};$('#aX').onclick=asStop;

/* ---------- métronome de la liseuse ---------- */
const RM={mine:false,prev:null};
function rmStart(){if(PL.on)pause();if(met.on)metStop();RM.prev=met.onFlash;RM.mine=true;const dot=$('#lBeat');
 met.onFlash=b=>{if(RM.prev)try{RM.prev(b)}catch(e){}if(b<0){dot.hidden=true;return}dot.hidden=false;dot.classList.toggle('acc',b===0);dot.classList.remove('pulse');void dot.offsetWidth;dot.classList.add('pulse')};metStart();if(!met.on){rmEnd();tip('Audio indisponible')}}
function rmEnd(){if(!RM.mine)return;met.onFlash=RM.prev;RM.prev=null;RM.mine=false;$('#lBeat').hidden=true}
function rmStop(){metStop();rmEnd()}

/* ---------- panneau de réglages / instruments ---------- */
function sheet(kind){const sh=$('#lSheet');if(!kind||(sh.dataset.k===kind&&!sh.hidden)){sh.hidden=true;sh.dataset.k='';return}sh.dataset.k=kind;$('#lShT').textContent=kind==='mix'?'Lecture audio':'Réglages';fillSheet();sh.hidden=false}
$('#lShX').onclick=()=>sheet(null);$('#lSetB').onclick=()=>sheet('set');$('#pMixB').onclick=()=>sheet('mix');
const seg=(k,v,list)=>`<span class="lseg" data-k="${k}">${list.map(([a,b])=>`<button data-v="${a}" aria-pressed="${a===v}">${b}</button>`).join('')}</span>`;
const ck=(k,on,l)=>`<label class="lck"><input type="checkbox" data-k="${k}"${on?' checked':''}> ${l}</label>`;
function fillSheet(){const sh=$('#lSheet'),b=$('#lShB'),r=S.cur;if(!r||sh.hidden&&!sh.dataset.k)return;b.innerHTML=sh.dataset.k==='mix'?mixHTML():setHTML()}
function setHTML(){const r=S.cur,x=isXml(r),pdf=r.kind==='pdf';
 let h=`<h3>Affichage</h3><div class="lrow"><span>Taille</span><span class="lgrp"><button class="ib" data-k="zm" aria-label="Plus petit">−</button><b class="lzv" id="lZv">${Math.round(S.zoom*100)} %</b><button class="ib" data-k="zp" aria-label="Plus grand">+</button><button class="ib" data-k="z0">Auto</button></span></div>`;
 if(!x){if(!flowOn())h+=`<div class="lrow"><span>Ajuster à</span>${seg('fit',S.fit,[['page','La page'],['largeur','La largeur']])}</div>`;
  if(pdf&&S.pages>1)h+=`<div class="lrow"><span>Pages</span>${seg('flow',S.flow,[['pages','Une à une'],['continu','Défilement continu']])}</div>`;
  if(pdf&&S.pages>1&&!flowOn())h+=ck('two',S.two,'Deux pages côte à côte (écran large)');
  h+=ck('crop',S.crop,'Recadrer les marges blanches (notes plus grandes)')+`<div class="lrow"><span>Orientation</span><button class="btn" data-k="rot">⟳ Pivoter</button></div>`}
 h+=`<div class="lrow"><span>Papier</span>${seg('paper',S.paper,[['blanc','Blanc'],['creme','Crème'],['nuit','Nuit']])}</div>`+ck('hc',S.hc,x?'Traits plus épais':'Contraste renforcé (scans pâles)');
 if(x)h+=ck('mnum',S.mnum,'Numéro sur chaque mesure')+ck('ncol',S.ncol,'Notes en couleur (une couleur par note)')+`<div class="lrow"><span>Transposer pour</span><select data-k="tr" aria-label="Transposer pour">${trOpts()}</select></div><p class="lnote">La transposition change l'affichage. Le son joué reste celui de la partition d'origine (sons réels).</p>`;
 h+=`<div class="lrow ln"><button class="btn" data-k="fs">⛶ Plein écran</button></div>`;
 h+=`<h3>Défilement automatique</h3><div class="lrow"><button class="btn" data-k="as">${AS.on?'⏹ Arrêter':'▶ Démarrer'}</button><input type="range" min="1" max="10" data-k="asv" value="${AS.v}" aria-label="Vitesse de défilement"></div><p class="lnote">${x?'Pendant la lecture audio, la partition suit déjà la musique.':'En mode « une à une », la page suivante arrive toute seule en bas de page.'}</p>`;
 h+=`<h3>Métronome</h3><div class="lrow"><span class="lgrp"><button class="ib" data-k="bm" aria-label="Moins vite">−</button><b class="lzv" id="lBpm">${met.bpm}</b><button class="ib" data-k="bp" aria-label="Plus vite">+</button></span><button class="btn" data-k="met">${met.on?'⏹ Arrêter':'▶ Démarrer'}</button></div>`;
 if(!x)h+=`<h3>Annotations</h3><div class="lrow"><button class="btn" data-k="pen">✏️ Annoter</button><button class="btn" data-k="anclr">Effacer la page</button></div><p class="lnote">Stylo, surligneur et gomme. Les annotations sont enregistrées avec la partition.</p>
<h3>Écouter la partition</h3><p class="lnote">La lecture audio a besoin d'un fichier <b>MusicXML</b> : un PDF ou une photo n'est qu'une image. L'app peut la convertir en partition jouable (reconnaissance optique avec homr et Audiveris, 1 à 4 minutes).</p>
<div class="lrow"><span>Instrument de la partition</span><select data-k="omrIns" aria-label="Instrument de la partition">${OMR_INS.map(([v,n])=>`<option value="${v}"${v===omrIns(r)?' selected':''}>${n}</option>`).join('')}</select></div><p class="lnote">Pour un instrument transpositeur (saxophone, clarinette, trompette…), choisis-le : la partition reste écrite comme sur la page, mais le son joué sera le son réel.</p>
<div class="lrow"><button class="btn" data-k="omr"${OMR.busy?' disabled':''}>🎼 Convertir en partition jouable</button></div><p class="lnote" id="lOmrS" aria-live="polite">${esc(OMR.msg)}</p>
<p class="lnote">Le fichier est envoyé à un service de conversion (Cloudflare et GitHub), puis effacé sous 3 heures. Marche le mieux avec un PDF net ou une photo bien droite et bien éclairée. Autres solutions :</p>
<ul class="lnote" style="padding-left:18px;margin:4px 0"><li><b>MuseScore</b> (gratuit, ordinateur) : Fichier › Importer un PDF, puis Fichier › Exporter › MusicXML.</li><li><b>Audiveris</b> (gratuit, ordinateur) : ouvre le PDF ou l'image, puis exporte en MusicXML.</li><li>Applis mobiles de scan de partitions (ex. PlayScore 2) : photographie la page, puis exporte en MusicXML.</li></ul>
<p class="lnote">Importe ensuite le fichier MusicXML ici : tu pourras l'écouter, le transposer et le jouer en boucle. Vérifie les notes, la reconnaissance fait parfois des erreurs, surtout sur les photos et les partitions manuscrites.</p>`;
 else h+=`<h3>Lecture audio</h3><p class="lnote">Barre du bas : ▶ pour jouer, − + pour le tempo, 🔁 pour répéter un passage, 🎛 pour choisir les instruments. Appui long sur une mesure pour démarrer à cet endroit.</p>`;
 h+=`<h3>Suivi</h3><div class="lrow"><span>Statut</span><select data-k="st" aria-label="Statut de la partition"><option value="">—</option>${[['travailler','À travailler'],['encours','En cours'],['maitrise','Maîtrisé']].map(([v,t])=>`<option value="${v}"${r.status===v?' selected':''}>${t}</option>`).join('')}</select></div>`;
 h+=`<h3 class="lw">Clavier</h3><p class="lnote lw">← → ou pédalier : ${x?'défiler':'tourner les pages'} · Espace : ${x?'lecture / pause':'page suivante'} · + − 0 : taille · F : plein écran · Échap : fermer</p>`;return h}
function mixHTML(){if(!PL.cfg)return'<p class="lnote">Cette partition ne contient pas de notes lisibles.</p>';const c=PL.cfg,sh=S.osmd.Sheet,SM=sh.SourceMeasures,num=m=>SM[m]?SM[m].MeasureNumber:1,fromN=num(c.from||0);
 let h=`<h3>Instruments</h3>`+c.parts.map((p,i)=>`<div class="lpart"><label class="lck"><input type="checkbox" data-k="pon" data-i="${i}"${p.on?' checked':''}> <b>${esc(PL.names[i])}</b></label>
<div class="lrow"><select data-k="pins" data-i="${i}" aria-label="Instrument pour ${esc(PL.names[i])}">${Object.entries(INS).map(([k,v])=>`<option value="${k}"${k===p.ins?' selected':''}>${v}</option>`).join('')}</select><input type="range" min="0" max="100" data-k="pvol" data-i="${i}" value="${Math.round(p.vol*100)}" aria-label="Volume"></div></div>`).join('');
 if(c.parts.length>1)h+=`<p class="lnote">Décoche ta partie pour jouer avec l'accompagnement seulement.</p>`;
 h+=`<h3>Options</h3>`+ck('cin',c.cin,'Décompte d\'une mesure avant de jouer')+ck('clk',c.clk,'Clic du métronome pendant la lecture')+ck('fol',c.fol,'La partition défile avec la musique')+ck('expr',c.expr!==false,'Respecter nuances et articulations (p, f, crescendo, staccato, accents, points d\'orgue)')+`<div class="lrow"><span>Volume général</span><input type="range" min="0" max="100" data-k="vol" value="${Math.round(c.vol*100)}" aria-label="Volume général"></div>`;
 h+=`<h3>Départ et boucle</h3><div class="lrow"><span>Commencer à la mesure</span><input type="number" min="${num(0)}" max="${num(SM.length-1)}" data-k="from" value="${fromN}"></div><p class="lnote">Astuce : un appui long sur une mesure de la partition la choisit comme départ.</p>
<div class="lrow"><span>Boucle de la mesure</span><input type="number" data-k="la" value="${num(c.loop[0])}" aria-label="Début de la boucle"> à <input type="number" data-k="lb" value="${num(c.loop[1])}" aria-label="Fin de la boucle"></div>
${ck('lon',PL.loop,'Répéter ce passage en boucle')}${ck('up',c.up,'Accélérer de 5 % à chaque tour (jusqu\'à 100 %)')}
<p class="lnote">Les reprises et les 1re / 2e fois sont jouées. Les D.C., D.S. et Coda ne sont pas suivis. Le son est celui de la partition d'origine, même si elle est affichée transposée.</p>`;return h}
const mIdx=v=>{const SM=S.osmd.Sheet.SourceMeasures,n=parseInt(v,10);let i=SM.findIndex(m=>m.MeasureNumber===n);if(i<0)i=clamp((n||1)-1,0,SM.length-1);return i};
$('#lShB').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const sg=b.closest('.lseg'),k=sg?sg.dataset.k:b.dataset.k,v=b.dataset.v,r=S.cur;if(!k||!r)return;
 if(k==='zm')zoom(1/1.2);else if(k==='zp')zoom(1.2);else if(k==='z0')zoom(0);
 else if(k==='fit'){S.fit=v;store.set('lfit',v);S.zoom=r.zoom=1;save();draw();fillSheet()}
 else if(k==='flow'){S.flow=v;store.set('lflow',v);S.zoom=r.zoom=1;save();syncBar();draw();fillSheet()}
 else if(k==='paper'){S.paper=v;store.set('lpaper',v);syncBar();fillSheet()}
 else if(k==='rot'){r.rot=((r.rot||0)+90)%360;S.cache.clear();save();draw()}
 else if(k==='fs')fs();
 else if(k==='as'){AS.on?asStop():(sheet(null),asStart());fillSheet()}
 else if(k==='bm'||k==='bp'){setBpm(met.bpm+(k==='bp'?5:-5));$('#lBpm').textContent=met.bpm}
 else if(k==='met'){met.on?rmStop():rmStart();fillSheet()}
 else if(k==='pen')penMode(true);else if(k==='anclr')clearPage();else if(k==='omr')omrRun()});

/* ---- conversion PDF / image → MusicXML (relais Cloudflare + GitHub Actions + Audiveris) ---- */
const RELAIS='https://musique-omr.billy-leusky.workers.dev';
const OMR_INS=[['','Automatique (sons réels)'],['piano','Piano'],['sax-alto','Saxophone alto (Mi♭)'],['sax-tenor','Saxophone ténor (Si♭)'],['sax-soprano','Saxophone soprano (Si♭)'],['sax-baryton','Saxophone baryton (Mi♭)'],['clarinette','Clarinette (Si♭)'],['trompette','Trompette (Si♭)'],['cor','Cor (Fa)'],['flute','Flûte'],['violon','Violon'],['guitare','Guitare'],['basse','Basse'],['chant','Chant']];
const OMR_LIB={flute:'Flûte',piano:'Piano','sax-alto':'Saxophone','sax-tenor':'Saxophone','sax-soprano':'Saxophone','sax-baryton':'Saxophone',guitare:'Guitare',basse:'Basse',chant:'Chant'};
function omrIns(r){const v=r&&r.omrIns!=null?r.omrIns:store.get('omr.ins',null);if(v!=null&&OMR_INS.some(x=>x[0]===v))return v;
 return ({Piano:'piano',Saxophone:'sax-alto','Flûte':'flute',Basse:'basse',Guitare:'guitare',Chant:'chant'})[r&&r.inst]||''}
const OMR={busy:false,msg:''};
const omrSay=m=>{OMR.msg=m;const e=$('#lOmrS');if(e)e.textContent=m};
async function omrFile(r){const t=r.blob.type;
 if(r.kind==='pdf'||/^image\/(png|jpeg|tiff)$/.test(t))return r.blob;
 const b=await createImageBitmap(r.blob),c=document.createElement('canvas');c.width=b.width;c.height=b.height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0);b.close();
 return new Promise(res=>c.toBlob(res,'image/png'))}
async function omrRun(){const r=S.cur;if(!r||OMR.busy)return;
 if(!navigator.onLine){omrSay('Il faut être connecté à Internet pour convertir.');return}
 OMR.busy=true;const btn=$('#lShB [data-k=omr]');if(btn)btn.disabled=true;const nom=r.name;
 try{omrSay('Envoi du fichier…');const body=await omrFile(r);
  if(body.size>20*1048576)throw new Error('Fichier trop gros pour la conversion (20 Mo max).');
  const ins=omrIns(r);let res=await fetch(RELAIS+'/convertir'+(ins?'?instrument='+encodeURIComponent(ins):''),{method:'POST',body});let j=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(j.erreur||'Le service de conversion ne répond pas.');
  const id=j.id,t0=Date.now();
  for(;;){await new Promise(z=>setTimeout(z,5000));
   const s=Math.round((Date.now()-t0)/1000);
   try{res=await fetch(RELAIS+'/etat/'+id,{cache:'no-store'});j=await res.json()}catch(e){j={etat:'?'}}
   if(j.etat==='fini')break;
   if(j.etat==='erreur'||res.status===404)throw new Error(j.message||j.erreur||'La conversion a échoué.');
   if(s>15*60)throw new Error('La conversion prend trop de temps. Réessaie plus tard.');
   omrSay(`${j.etat==='encours'?'Reconnaissance des notes':'En attente du serveur de conversion'}… ${Math.floor(s/60)} min ${String(s%60).padStart(2,'0')} s (compte 1 à 4 min)`)}
  res=await fetch(RELAIS+'/resultat/'+id,{cache:'no-store'});if(!res.ok)throw new Error('Impossible de récupérer la partition convertie.');
  const f=new File([await res.blob()],nom+' (convertie).mxl',{type:'application/vnd.recordare.musicxml'});
  const added=await M.addFiles([f]);if(!added||!added.length)throw new Error('La partition convertie n\'a pas pu être enregistrée.');
  if(OMR_LIB[ins]&&added[0].inst!==OMR_LIB[ins]){added[0].inst=OMR_LIB[ins];await dbPut(added[0]);renderLib()}
  omrSay('');OMR.busy=false;
  if(!L.hidden&&S.cur===r&&confirm(`« ${nom} » est convertie et ajoutée à ta bibliothèque. L'ouvrir maintenant ?\n\nVérifie les notes : la reconnaissance fait parfois des erreurs.`))openScore(added[0].id);
  else M.pMsg(`« ${nom} (convertie) » a été ajoutée. Vérifie les notes : la reconnaissance fait parfois des erreurs.`)}
 catch(e){omrSay('⚠️ '+(e.message==='Failed to fetch'?'Le service de conversion est injoignable.':e.message));M.pMsg('Conversion de « '+nom+' » : '+OMR.msg.replace('⚠️ ',''))}
 finally{OMR.busy=false;const b2=$('#lShB [data-k=omr]');if(b2)b2.disabled=false}}

$('#lShB').addEventListener('change',e=>{const t=e.target,k=t.dataset.k,r=S.cur;if(!k||!r)return;const on=t.checked,i=+t.dataset.i;
 if(k==='two'){S.two=on;store.set('ltwo',on?'1':'0');draw()}
 else if(k==='crop'){S.crop=on;store.set('lcrop',on?'1':'0');draw({keep:true})}
 else if(k==='hc'){S.hc=on;store.set('lhc',on?'1':'0');syncBar();if(isXml(r))renderXml(true)}
 else if(k==='mnum'){S.mnum=on;store.set('lmnum',on?'1':'0');renderXml(true)}
 else if(k==='ncol'){S.ncol=on;store.set('lncol',on?'1':'0');renderXml(true)}
 else if(k==='omrIns'){r.omrIns=t.value;store.set('omr.ins',t.value);save()}
 else if(k==='tr'){r.tr=parseInt(t.value,10)||0;save();renderXml(true)}
 else if(k==='st'){r.status=t.value;save()}
 else if(k==='asv'){AS.v=+t.value;store.set('lasv',AS.v);asUI()}
 else if(PL.cfg){const c=PL.cfg;
  if(k==='pon'){c.parts[i].on=on}else if(k==='pins'){c.parts[i].ins=t.value;demo(i)}else if(k==='pvol'){c.parts[i].vol=t.value/100;if(PL.pgs[i])PL.pgs[i].gain.value=c.parts[i].vol}
  else if(k==='cin')c.cin=on;else if(k==='clk')c.clk=on;else if(k==='fol')c.fol=on;else if(k==='expr')c.expr=on;else if(k==='up')c.up=on;
  else if(k==='vol'){c.vol=t.value/100;if(G)G.master.gain.value=c.vol}
  else if(k==='from'){setFrom(mIdx(t.value))}
  else if(k==='la'||k==='lb'){c.loop[k==='la'?0:1]=mIdx(t.value);if(c.loop[0]>c.loop[1])c.loop.reverse();if(PL.loop)setLoop()}
  else if(k==='lon'){PL.loop=on;if(on)setLoop();uiPlay()}
  saveCfg()}});
$('#lShB').addEventListener('input',e=>{const t=e.target,k=t.dataset.k;if(k==='pvol'&&PL.cfg){const i=+t.dataset.i;PL.cfg.parts[i].vol=t.value/100;if(PL.pgs[i])PL.pgs[i].gain.value=PL.cfg.parts[i].vol}else if(k==='vol'&&PL.cfg){PL.cfg.vol=t.value/100;if(G)G.master.gain.value=PL.cfg.vol}});

/* ======================================================================
   Lecture audio (MusicXML) : instruments virtuels synthétisés en Web Audio
   ====================================================================== */
const INS={piano:'Piano',sax:'Saxophone',guitare:'Guitare',basse:'Basse',flute:'Flûte',violon:'Violon / cordes',trompette:'Trompette',clarinette:'Clarinette',orgue:'Orgue',vibra:'Vibraphone',synth:'Synthé doux'};
const VEL={piano:.34,sax:.2,guitare:.5,basse:.6,flute:.26,violon:.18,trompette:.17,clarinette:.24,orgue:.13,vibra:.3,synth:.22};
const HARM={piano:[1,.55,.32,.22,.12,.09,.05,.04,.02,.015],sax:[1,.85,.62,.55,.42,.36,.26,.2,.15,.11,.08,.05],violon:Array.from({length:16},(_,i)=>1/(i+1)),trompette:[1,.9,.8,.7,.55,.45,.35,.25,.18,.12,.08,.05],
 clarinette:[1,0,.62,0,.38,0,.22,0,.12,0,.06],orgue:[1,.75,.5,.45,0,.3,0,.25],flute:[1,.28,.1,.04],vibra:[1,0,0,.2,0,0,0,0,0,.04],synth:[1,.3,.12,.06,.03]};
let G=null;const WV={},KS=new Map();
function graph(c){if(G&&G.c===c)return G;for(const k in WV)delete WV[k];KS.clear();
 const comp=c.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=4;comp.attack.value=.004;comp.release.value=.2;comp.connect(c.destination);
 const master=c.createGain();master.gain.value=PL.cfg?PL.cfg.vol:.8;master.connect(comp);
 const sr=c.sampleRate,Lr=Math.floor(sr*1.7),ir=c.createBuffer(2,Lr,sr);for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<Lr;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/Lr,3.2)*.6}
 const rev=c.createConvolver();rev.buffer=ir;const wet=c.createGain();wet.gain.value=.2;rev.connect(wet);wet.connect(master);
 const nb=c.createBuffer(1,sr*2,sr),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
 G={c,master,rev,noise:nb};return G}
const pwave=(c,k)=>WV[k]||(WV[k]=c.createPeriodicWave(new Float32Array(HARM[k].length+1),Float32Array.from([0,...HARM[k]])));
function ksBuf(c,f,kind){const key=kind+Math.round(f*4);let v=KS.get(key);if(v)return v;
 const sr=c.sampleRate,N=Math.max(4,Math.round(sr/f)),len=kind==='basse'?3:2.4,Lb=Math.floor(sr*len),buf=c.createBuffer(1,Lb,sr),d=buf.getChannelData(0),T60=kind==='basse'?3.2:(f>400?1.5:2.6),dec=Math.pow(.001,N/(sr*T60)),br=kind==='basse'?.3:.55;
 let l=0,mean=0;for(let i=0;i<N;i++){l+=(Math.random()*2-1-l)*br;d[i]=l;mean+=l}mean/=N;for(let i=0;i<N;i++)d[i]-=mean;
 for(let i=N;i<Lb;i++)d[i]=dec*.5*(d[i-N]+(i>N?d[i-N-1]:0));
 let mx=0;for(let i=0;i<Math.min(Lb,N*4);i++)mx=Math.max(mx,Math.abs(d[i]));if(mx>0)for(let i=0;i<Lb;i++)d[i]/=mx;
 v={buf,rate:f*(N+.5)/sr,len};KS.set(key,v);if(KS.size>120)KS.delete(KS.keys().next().value);return v}
function voice(c,out,kind,f,T,dur,v=1){const P=(VEL[kind]||.2)*v,bri=clamp(.7+.3*v,.55,1.25),end=T+Math.max(.06,dur);
 if(kind==='guitare'||kind==='basse'){const b=ksBuf(c,f,kind),s=c.createBufferSource(),g=c.createGain(),rel=kind==='basse'?.07:.12;s.buffer=b.buf;s.playbackRate.value=b.rate;
  g.gain.setValueAtTime(P,T);g.gain.setTargetAtTime(0,end,rel);let n=s;if(kind==='basse'){const lpf=c.createBiquadFilter();lpf.frequency.value=1500;s.connect(lpf);n=lpf}n.connect(g);g.connect(out);s.start(T);s.stop(Math.min(end+rel*7,T+b.len/b.rate));return}
 const o=c.createOscillator(),lpf=c.createBiquadFilter(),g=c.createGain();o.setPeriodicWave(pwave(c,HARM[kind]?kind:'synth'));o.frequency.value=f;lpf.type='lowpass';o.connect(lpf);lpf.connect(g);g.connect(out);let stopAt;
 if(kind==='piano'||kind==='vibra'){const tau=kind==='vibra'?1.8:clamp(1.4*Math.sqrt(220/f),.3,2.2);
  lpf.frequency.setValueAtTime(Math.min(f*(kind==='vibra'?5:9)*bri,12000),T);lpf.frequency.setTargetAtTime(Math.max(f*2.2,700),T,.45);
  g.gain.setValueAtTime(0,T);g.gain.linearRampToValueAtTime(P,T+.004);g.gain.setTargetAtTime(0,T+.004,tau);g.gain.setTargetAtTime(0,end,kind==='vibra'?.35:.08);stopAt=end+(kind==='vibra'?2:.6)}
 else{const a0=Math.min(({sax:.035,violon:.09,trompette:.03,clarinette:.04,flute:.06,orgue:.008}[kind]||.025)*(v>1.25?.55:1),dur*.4),rel={violon:.12,orgue:.04,synth:.1,flute:.08}[kind]||.065,br={sax:5,violon:6,trompette:6,clarinette:5,flute:4,orgue:10}[kind]||4;
  if(kind==='trompette'){lpf.frequency.setValueAtTime(f*1.6,T);lpf.frequency.linearRampToValueAtTime(Math.min(f*br*bri,9000),T+a0+.04)}else lpf.frequency.value=Math.min(f*br*bri,kind==='sax'?4800:9000);
  lpf.Q.value=kind==='sax'?2:.7;g.gain.setValueAtTime(0,T);g.gain.linearRampToValueAtTime(P,T+a0);g.gain.setTargetAtTime(P*(kind==='orgue'?1:.8),T+a0,.15);g.gain.setTargetAtTime(0,end,rel/3);stopAt=end+rel*2.5;
  if((kind==='sax'||kind==='violon'||kind==='flute')&&dur>.35){const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=kind==='violon'?5.6:5.1;lg.gain.setValueAtTime(0,T);lg.gain.linearRampToValueAtTime(0,T+.22);lg.gain.linearRampToValueAtTime(f*(kind==='violon'?.006:.004),T+.6);lfo.connect(lg);lg.connect(o.frequency);lfo.start(T);lfo.stop(stopAt)}
  if((kind==='sax'||kind==='flute')&&G){const ns=c.createBufferSource(),bp=c.createBiquadFilter(),ng=c.createGain();ns.buffer=G.noise;ns.loop=true;bp.type='bandpass';bp.frequency.value=kind==='sax'?1900:2600;bp.Q.value=.8;const nv=P*(kind==='flute'?.22:.1);
   ng.gain.setValueAtTime(0,T);ng.gain.linearRampToValueAtTime(nv*1.6,T+a0);ng.gain.setTargetAtTime(nv*.5,T+a0,.08);ng.gain.setTargetAtTime(0,end,.03);ns.connect(bp);bp.connect(ng);ng.connect(out);ns.start(T,Math.random()*1.5);ns.stop(stopAt)}}
 o.start(T);o.stop(stopAt)}
function tick(c,out,T,acc){const o=c.createOscillator(),g=c.createGain();o.frequency.value=acc?1600:1050;g.gain.setValueAtTime(acc?.4:.25,T);g.gain.exponentialRampToValueAtTime(.001,T+.05);o.connect(g);g.connect(out);o.start(T);o.stop(T+.06)}

/* ---- construction de la séquence : notes, liaisons, tempo, reprises et 1re/2e fois ---- */
const PL={items:null,on:false,idx:0,start:0,nextT:0,endT:0,timer:0,raf:0,bus:null,pgs:[],vq:[],si:-1,cur:-1,m:-1,loop:false,oa:0,ob:0,lstart:0,lastOi:-1,user:0,shown:false,cfg:null,names:[],rate:1,SM:null};
function guessIns(name,avg){const n=(name||'').toLowerCase();
 return /sax/.test(n)?'sax':/piano|clav|keys|keyboard|rhodes/.test(n)?'piano':/guit/.test(n)?'guitare':/bass|basse|contreb/.test(n)?'basse':/fl[uû]t|piccolo|recorder/.test(n)?'flute':/viol|cello|string|cordes|contrebasse/.test(n)?'violon':/tromp|trump|cornet|bugle|trombon/.test(n)?'trompette':/clar/.test(n)?'clarinette':/orgu|organ/.test(n)?'orgue':/vib|marimba|xylo/.test(n)?'vibra':/voice|voix|chant|vocal|soprano|alto|tenor|ténor/.test(n)?'flute':
  avg&&avg<130?'basse':({Saxophone:'sax',Piano:'piano','Flûte':'flute',Basse:'basse',Guitare:'guitare',Chant:'flute'})[S.cur.inst]||'piano'}
function unroll(SM){const N=SM.length,ES=3,ST0=0,BJ=2,has=(a,t)=>(a||[]).some(x=>x.type===t),fEnd=m=>(SM[m].FirstRepetitionInstructions||[]).find(x=>x.type===ES),closeOf=j=>{while(j<N-1&&!has(SM[j].LastRepetitionInstructions,ES))j++;return j},idxs=e=>e&&e.endingIndices&&e.endingIndices.length?e.endingIndices:[1];
 const ord=[],jumped=new Map();let i=0,start=0,pass=1,arrived=false;
 while(i<N&&ord.length<20000){const F=SM[i].FirstRepetitionInstructions,Lr=SM[i].LastRepetitionInstructions;
  if(has(F,ST0)&&!arrived){start=i;pass=1}arrived=false;
  const en=fEnd(i);if(en&&!idxs(en).includes(pass)){i=closeOf(i)+1;continue}
  ord.push(i);
  if(has(Lr,BJ)){let mx=2;for(let j=start;j<=i;j++){const e=fEnd(j);if(e)mx=Math.max(mx,...idxs(e))}let j=i+1;while(j<N){const e=fEnd(j);if(!e)break;mx=Math.max(mx,...idxs(e));j=closeOf(j)+1}
   const c=jumped.get(i)||0;if(pass<mx&&c<mx-1){jumped.set(i,c+1);pass++;i=start;arrived=true;continue}start=i+1;pass=1}
  if(has(Lr,ES)&&!has(Lr,BJ)){start=i+1;pass=1}
  i++}
 return ord}
/* nuances : intensité (0..1 selon OSMD) en fonction du temps, par instrument ; crescendos et diminuendos en rampe */
function dynMap(sh,ins){const SM=sh.SourceMeasures,pts=ins.map(()=>[]),ramps=ins.map(()=>[]);
 const insOf=si=>{try{return ins.indexOf(sh.Staves[si].ParentInstrument)}catch(e){return -1}};
 SM.forEach(sm=>(sm.StaffLinkedExpressions||[]).forEach((arr,si)=>{const p=insOf(si);if(p<0)return;for(const me of arr||[]){const t=me.AbsoluteTimestamp&&me.AbsoluteTimestamp.RealValue;if(t==null)continue;
  const id=me.InstantaneousDynamic;if(id&&id.Volume>0)pts[p].push({t,v:id.Volume});
  const cd=me.StartingContinuousDynamic;if(cd){const e=cd.EndMultiExpression||cd.endMultiExpression,te=e&&e.AbsoluteTimestamp?e.AbsoluteTimestamp.RealValue:t+1;ramps[p].push({t,te:Math.max(te,t+.125),up:(cd.DynamicType??cd.dynamicType)===0})}}}));
 pts.forEach(a=>a.sort((x,y)=>x.t-y.t));
 const base=(p,t)=>{let v=null;for(const x of pts[p]){if(x.t<=t+1e-6)v=x.v;else break}return v};
 return (p,t)=>{if(!pts[p]||(!pts[p].length&&!ramps[p].length))return 1;let v=base(p,t);const r=ramps[p].find(r=>t>=r.t-1e-6&&t<r.te);
  const fin=r=>{const v0=base(p,r.t)??.6,nx=pts[p].find(x=>x.t>=r.te-1e-6&&x.t<r.te+.5);return [v0,nx?nx.v:clamp(v0+(r.up?.25:-.25),.1,1)]};
  if(r){const [v0,v1]=fin(r);v=v0+(v1-v0)*clamp((t-r.t)/(r.te-r.t),0,1)}
  else{/* après un crescendo sans nuance d'arrivée, on garde le niveau atteint */const fr=ramps[p].filter(r=>r.te<=t+1e-6).pop();if(fr&&!pts[p].some(x=>x.t>fr.t+1e-6&&x.t<=t+1e-6))v=fin(fr)[1]}
  return v==null?1:clamp(.3+.95*v,.3,1.3)}}
/* articulations OSMD : 0 accent, 1 accent fort, 2 accent doux, 3-5 marcato, 6 staccato, 7 staccatissimo, 8 spiccato, 9 tenuto, 10-11 point d'orgue */
function artMods(ve){let v=1,k=.97,ferm=false;for(const a of ve.Articulations||[]){const e=a.articulationEnum;
 if(e===0)v*=1.35;else if(e===1||e===3||e===4||e===5){v*=1.5;k=Math.min(k,.8)}else if(e===2)v*=1.15;else if(e===6)k=Math.min(k,.45);else if(e===7||e===8)k=Math.min(k,.3);else if(e===9){k=1;v*=1.05}else if(e===10||e===11)ferm=true}
 return {v,k,ferm}}
function buildPlayer(o){const sh=o.Sheet,ins=sh.Instruments,SM=sh.SourceMeasures,N=SM.length,byM=Array.from({length:N},()=>[]),sum=ins.map(()=>[0,0]);let dyn=()=>1;try{dyn=dynMap(sh,ins)}catch(e){console.warn(e)}
 o.cursor.hide();o.cursor.reset();const it=o.cursor.Iterator;let si=0,guard=0;
 while(!it.EndReached&&guard++<300000){const m=it.CurrentMeasureIndex,t=it.currentTimeStamp.RealValue,notes=[];
  let ferm=false;for(const ve of it.CurrentVoiceEntries){if(ve.IsGrace)continue;let p=0;try{p=ins.indexOf(ve.ParentSourceStaffEntry.ParentStaff.ParentInstrument)}catch(e){}if(p<0)p=0;const am=artMods(ve),dv=dyn(p,t);if(am.ferm)ferm=true;
   for(const n of ve.Notes){if(n.isRest()||!n.Pitch)continue;if(n.NoteTie&&n.NoteTie.StartNote&&n.NoteTie.StartNote!==n)continue;const d=n.NoteTie&&n.NoteTie.Duration?n.NoteTie.Duration.RealValue:n.Length.RealValue;if(!(d>0))continue;
    let f=n.Pitch.Frequency;const tp=ins[p]&&ins[p].PlaybackTranspose||0;if(tp)f*=2**(tp/12);if(!(f>15&&f<9000))continue;notes.push({f,d:am.ferm?d*1.75:d,p,v:dv*am.v,k:am.k});sum[p][0]+=f;sum[p][1]++}}
  if(byM[m])byM[m].push({i:si,t,notes,ferm});si++;it.moveToNextVisibleVoiceEntry(false)}
 o.cursor.reset();
 const len=SM.map((m,i)=>{const a=m.AbsoluteTimestamp.RealValue,b=i<N-1?SM[i+1].AbsoluteTimestamp.RealValue-a:0;return b>0?b:(m.Duration?m.Duration.RealValue:1)||1});
 const bpm0=sh.DefaultStartTempoInBpm||0,ord=unroll(SM),items=[];let pos=0;
 ord.forEach((m,oi)=>{const ts=SM[m].ActiveTimeSignature,den=ts&&ts.Denominator||4,bl=1/den,bpm=SM[m].TempoInBPM||bpm0||100,st=SM[m].AbsoluteTimestamp.RealValue;
  for(let k=0;k*bl<len[m]-1e-6;k++)items.push({pos:pos+k*bl,m,oi,beat:k,bpm});for(const s of byM[m])items.push({pos:pos+(s.t-st),m,oi,beat:-1,s,bpm});pos+=len[m]});
 items.sort((a,b)=>a.pos-b.pos||(a.s?1:0)-(b.s?1:0));items.forEach((x,i)=>{x.w=(i+1<items.length?items[i+1].pos:pos)-x.pos;if(x.s&&x.s.ferm)x.w*=1.75});
 PL.items=items;PL.ord=ord;PL.SM=SM;PL.names=ins.map((x,i)=>x.Name||`Partie ${i+1}`);
 const saved=S.cur.play,parts=ins.map((x,i)=>{const sp=saved&&saved.parts&&saved.parts[i];return sp&&INS[sp.ins]?sp:{on:true,ins:guessIns(x.Name,sum[i][1]?sum[i][0]/sum[i][1]:0),vol:.8}});
 PL.cfg=Object.assign({rate:1,cin:true,clk:false,fol:true,vol:.8,up:false,from:0,loop:[0,Math.min(N-1,3)]},saved||{},{parts});PL.cfg.from=clamp(PL.cfg.from||0,0,N-1);PL.cfg.loop=PL.cfg.loop.map(v=>clamp(v,0,N-1));
 PL.rate=PL.cfg.rate;PL.loop=false;PL.si=-1;PL.cur=-1;PL.m=-1;PL.idx=firstIdx(PL.cfg.from);PL.shown=false}
function saveCfg(){if(!S.cur||!PL.cfg)return;PL.cfg.rate=PL.rate;S.cur.play=JSON.parse(JSON.stringify(PL.cfg));save()}
const firstIdx=m=>{const i=PL.items.findIndex(x=>x.m===m);return i<0?0:i};
function setLoop(){const c=PL.cfg,ord=PL.ord;let a=ord.indexOf(c.loop[0]);if(a<0)a=0;let b=ord.indexOf(c.loop[1],a);if(b<0)b=ord.length-1;PL.oa=a;PL.ob=b;PL.lstart=PL.items.findIndex(x=>x.oi===a)}
function setFrom(m){PL.cfg.from=m;saveCfg();const i=firstIdx(m);if(PL.on){pause();PL.idx=i;play()}else{PL.idx=i;PL.cur=-1;showAt(i)}}

/* ---- curseur et défilement ---- */
function cursorTo(si){const c=S.osmd&&S.osmd.cursor;if(!c||PL.si===si)return;if(PL.si<0||si<PL.si){c.reset();PL.si=0}const it=c.Iterator;while(PL.si<si&&!it.EndReached){it.moveToNextVisibleVoiceEntry(false);PL.si++}c.update();follow()}
function follow(force){if(!PL.cfg.fol&&!force)return;if(!force&&Date.now()<PL.user)return;const el=S.osmd.cursor.cursorElement;if(!el)return;const zr=Z.getBoundingClientRect(),cr=el.getBoundingClientRect(),top=cr.top-zr.top,h=Z.clientHeight;
 if(force?(top<0||cr.bottom-zr.top>h*.9):(top<h*.04||top>h*.55||cr.bottom-zr.top>h*.96))Z.scrollTo({top:Math.max(0,Z.scrollTop+top-h*.18),behavior:force?'auto':'smooth'})}
function showAt(i){if(!PL.items)return;const o=S.osmd;if(!PL.shown){o.cursor.show();PL.shown=true}let j=i;while(j<PL.items.length&&!PL.items[j].s)j++;if(j<PL.items.length)cursorTo(PL.items[j].s.i);PL.m=PL.items[Math.min(i,PL.items.length-1)].m;follow(true);uiPlay()}
function pickMeasure(cx,cy){const o=S.osmd;if(!o||!o.GraphicSheet)return;const svg=PG.querySelector('.xml svg');if(!svg)return;const r=svg.getBoundingClientRect(),u=10*o.zoom,x=(cx-r.left)/u,y=(cy-r.top)/u,ML=o.GraphicSheet.MeasureList;
 for(let i=0;i<ML.length;i++)for(const gm of ML[i]||[]){if(!gm||!gm.PositionAndShape)continue;const p=gm.PositionAndShape.AbsolutePosition,s=gm.PositionAndShape.Size;if(x>=p.x&&x<=p.x+s.width&&y>=p.y-3&&y<=p.y+s.height+3){
  const m=PL.SM.indexOf(gm.parentSourceMeasure);const mi=m>=0?m:i;if(navigator.vibrate)navigator.vibrate(15);setFrom(mi);tip(`Départ : mesure ${PL.SM[mi].MeasureNumber}`);fillSheet();return}}
 tip('Appui long sur une mesure pour y démarrer la lecture')}

/* ---- transport ---- */
function play(){const c=A();if(!c){tip('Audio indisponible sur cet appareil');return}if(!PL.items||!PL.items.length){tip('Aucune note à jouer dans cette partition');return}
 if(RM.mine)rmStop();else if(met.on)metStop();if(AS.on)asStop();
 const g=graph(c);g.master.gain.value=PL.cfg.vol;PL.bus=c.createGain();PL.bus.connect(g.master);const send=c.createGain();send.gain.value=.5;PL.bus.connect(send);send.connect(g.rev);
 PL.pgs=PL.cfg.parts.map(p=>{const n=c.createGain();n.gain.value=p.vol;n.connect(PL.bus);return n});
 if(PL.idx>=PL.items.length)PL.idx=firstIdx(PL.cfg.from);if(PL.loop){setLoop();const o=PL.items[PL.idx].oi;if(o<PL.oa||o>PL.ob)PL.idx=PL.lstart}
 PL.on=true;PL.endT=0;PL.vq=[];PL.start=PL.idx;PL.lastOi=-1;showAt(PL.idx);let T=c.currentTime+.12;
 if(PL.cfg.cin){const it=PL.items[PL.idx],ts=PL.SM[it.m].ActiveTimeSignature,num=ts&&ts.Numerator||4,den=ts&&ts.Denominator||4,spb=240/(it.bpm*PL.rate)/den,nb=num>4&&num%3===0?num/3:num,sb=spb*(num/nb);for(let k=0;k<nb;k++)tick(c,PL.bus,T+k*sb,k===0);T+=nb*sb;tip('Décompte…',nb*sb*1000)}
 PL.nextT=T;clearInterval(PL.timer);PL.timer=setInterval(sched,40);sched();cancelAnimationFrame(PL.raf);PL.raf=requestAnimationFrame(frame);uiPlay();lockOn()}
function sched(){const c=A();if(!c)return;while(PL.on&&!PL.endT&&PL.nextT<c.currentTime+.25){let i=PL.idx;
  if(PL.loop){const x=PL.items[i];if(!x||x.oi<PL.oa||x.oi>PL.ob){if(PL.lastOi===PL.ob&&PL.cfg.up&&PL.rate<1){PL.rate=Math.min(1,+(PL.rate+.05).toFixed(2));PL.vq.push({T:PL.nextT,rate:1})}i=PL.lstart}}
  if(i>=PL.items.length){PL.endT=PL.nextT;break}
  const it=PL.items[i],spw=240/(it.bpm*PL.rate),T=PL.nextT;
  if(it.beat>=0){if(PL.cfg.clk)tick(c,PL.bus,T,it.beat===0);if(it.beat===0)PL.vq.push({T,i})}
  if(it.s){for(const n of it.s.notes){const p=PL.cfg.parts[n.p];if(p&&p.on&&PL.pgs[n.p])voice(c,PL.pgs[n.p],p.ins,n.f,T,n.d*spw*(PL.cfg.expr===false?.97:n.k||.97),PL.cfg.expr===false?1:n.v||1)}PL.vq.push({T,i})}
  PL.lastOi=it.oi;PL.nextT=T+it.w*spw;PL.idx=i+1}}
function frame(){if(!PL.on)return;const c=A(),now=c.currentTime-(c.outputLatency||0);let last=null,rt=false;
 while(PL.vq.length&&PL.vq[0].T<=now){const q=PL.vq.shift();if(q.rate)rt=true;else last=q}
 if(last){const it=PL.items[last.i];PL.cur=last.i;if(it.s)cursorTo(it.s.i);if(it.m!==PL.m){PL.m=it.m;rt=true}}if(rt)uiPlay();
 if(PL.endT&&c.currentTime>PL.endT+.3){stop();tip('Fin du morceau');return}PL.raf=requestAnimationFrame(frame)}
function silence(){PL.on=false;clearInterval(PL.timer);cancelAnimationFrame(PL.raf);PL.vq=[];const b=PL.bus;if(b){const c=A();b.gain.setTargetAtTime(0,c.currentTime,.015);setTimeout(()=>{try{b.disconnect()}catch(e){}},500)}PL.bus=null;PL.pgs=[]}
function pause(){if(!PL.on)return;silence();PL.idx=PL.cur>=0?PL.cur:PL.start;uiPlay();saveCfg()}
function stop(quiet){const was=PL.on;silence();if(!PL.items)return;PL.idx=firstIdx(PL.cfg.from);PL.cur=-1;if(!quiet){showAt(PL.idx);if(was)saveCfg()}uiPlay()}
const toggle=()=>PL.on?pause():play();
function uiPlay(){if(!PL.items||!S.osmd){$('#pMes').textContent='';$('#pTv').textContent='—';return}const it=PL.items[clamp(PL.cur>=0?PL.cur:PL.idx,0,PL.items.length-1)],SM=PL.SM;
 $('#pGo').innerHTML=PL.on?'<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="3" y="2" width="4" height="14" rx="1" fill="currentColor"/><rect x="11" y="2" width="4" height="14" rx="1" fill="currentColor"/></svg>':'<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2l12 7-12 7z" fill="currentColor"/></svg>';$('#pGo').setAttribute('aria-label',PL.on?'Pause':'Jouer');
 $('#pTv').textContent='♩ '+Math.round(it.bpm*PL.rate);$('#pTv').title=`Tempo ${Math.round(PL.rate*100)} % (touche pour le saisir)`;
 const m=PL.m>=0?PL.m:it.m;$('#pMes').textContent=`Mes. ${SM[m].MeasureNumber} / ${SM[SM.length-1].MeasureNumber}`;
 $('#pLoop').setAttribute('aria-pressed',PL.loop);$('#pLoop').title=PL.loop?`Boucle mesures ${SM[PL.cfg.loop[0]].MeasureNumber}–${SM[PL.cfg.loop[1]].MeasureNumber}`:'Répéter un passage (boucle)'}
function setRate(r){PL.rate=clamp(+r.toFixed(2),.25,2);uiPlay();saveCfg();tip(`Tempo ${Math.round(PL.rate*100)} %`)}
$('#pGo').onclick=toggle;$('#pStop').onclick=()=>stop();$('#pTop').onclick=()=>{PL.cfg&&(PL.cfg.from=0);if(PL.on){pause();PL.idx=0;play()}else stop()};
$('#pSl').onclick=()=>PL.items&&setRate(PL.rate-.05);$('#pFa').onclick=()=>PL.items&&setRate(PL.rate+.05);
$('#pTv').onclick=()=>{if(!PL.items)return;const it=PL.items[clamp(PL.cur>=0?PL.cur:PL.idx,0,PL.items.length-1)],v=parseInt(prompt(`Tempo en noires par minute (original : ${Math.round(it.bpm)}) :`,Math.round(it.bpm*PL.rate)),10);if(v>0)setRate(v/it.bpm)};
$('#pLoop').onclick=()=>{if(!PL.items)return;PL.loop=!PL.loop;if(PL.loop){if(PL.m>=0&&(PL.m<PL.cfg.loop[0]||PL.m>PL.cfg.loop[1]))PL.cfg.loop=[PL.m,Math.min(PL.SM.length-1,PL.m+3)];setLoop();const SM=PL.SM;tip(`Boucle mesures ${SM[PL.cfg.loop[0]].MeasureNumber}–${SM[PL.cfg.loop[1]].MeasureNumber} (réglable dans 🎛)`,2600)}else tip('Boucle désactivée');uiPlay();fillSheet();saveCfg()};
function demo(i){const c=A();if(!c||PL.on)return;const g=graph(c),n=c.createGain();n.gain.value=PL.cfg.parts[i].vol;n.connect(g.master);const t=c.currentTime+.05;[261.63,329.63,392].forEach((f,k)=>voice(c,n,PL.cfg.parts[i].ins,PL.cfg.parts[i].ins==='basse'?f/4:f,t+k*.22,.3));setTimeout(()=>n.disconnect(),3000)}

window.LS={open:openScore,close:closeScore};
})();
