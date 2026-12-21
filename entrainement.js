/* Boîte à outils musique — entraînement et suivi de niveau
   Journal de pratique, suivi du tempo, exercices au micro (justesse, gammes, rythme),
   oreille et théorie, enregistreur, bilan par instrument. Données stockées sur l'appareil (IndexedDB). */
(()=>{
const M=window.MA;if(!M)return;
const {$,$$,A,piano,detect,store,opts,esc,dec,LET,ACC,KEYS,keyOf,spell,SCG,CH,SH,FL,show,tabHooks,met,setBpm,metStart,metStop,click,osmdLib,scoresAll,ST}=M;

/* ---------- styles ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
.subnav{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.subnav button{font:600 14px Archivo,system-ui,sans-serif;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:var(--soft);color:var(--ink);cursor:pointer}
.subnav button[aria-pressed=true]{background:var(--acc);color:var(--accInk);border-color:transparent}
.gbar{height:10px;background:var(--soft);border-radius:5px;overflow:hidden}.gbar i{display:block;height:100%;border-radius:5px;background:var(--acc)}
.comp{margin:12px 0}.comp .ct{display:flex;justify-content:space-between;gap:10px;font-size:15px;font-weight:600;margin-bottom:4px}.comp small{display:block;color:var(--mute);font-size:13px;margin-top:3px}
.lvl{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}.lvl b{font:800 34px/1.1 Archivo,sans-serif}.lvl span{color:var(--mute)}
.tclock{font:800 clamp(44px,13vw,64px)/1 Archivo,sans-serif;text-align:center;font-variant-numeric:tabular-nums;margin:6px 0 12px}
.ck{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}.ck label{display:inline-flex;align-items:center;gap:6px;background:var(--soft);border-radius:999px;padding:6px 12px;font-size:14px;cursor:pointer}
.ck input{width:18px;height:18px;min-height:0;margin:0;accent-color:var(--acc)}
.feel{display:flex;gap:6px}.feel button{font-size:22px;min-width:44px;min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--bg);cursor:pointer;filter:grayscale(1);opacity:.6}.feel button[aria-pressed=true]{filter:none;opacity:1;border-color:var(--acc)}
.slist{display:flex;flex-direction:column;gap:6px}.si{display:flex;gap:10px;align-items:flex-start;background:var(--soft);border-radius:10px;padding:8px 10px;font-size:14px}.si div{flex:1}.si b{font-size:15px}.si small{display:block;color:var(--mute)}
.si .x{min-width:36px;min-height:36px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer}
.cal{display:block;max-width:100%}.cal rect{rx:2px}
.wkc{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:130px;margin-top:8px}.wkc div{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:12px;color:var(--mute)}.wkc i{display:block;width:70%;background:var(--acc);border-radius:6px 6px 0 0;min-height:2px}.wkc b{font-size:11px;color:var(--ink)}
.chart{width:100%;max-width:560px;height:auto;display:block;margin:6px auto 0}
.tpi{background:var(--soft);border-radius:12px;padding:10px 12px;margin-top:10px}.tpi .row{margin:6px 0 0}.tpi input{width:90px}
.prg{height:12px;background:var(--soft);border-radius:6px;overflow:hidden;max-width:460px;margin:10px auto 0}.prg i{display:block;height:100%;width:0;background:var(--acc);transition:width .1s}
.ngrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:6px}.ngrid div{border-radius:8px;padding:6px 4px;text-align:center;font-size:12px;background:var(--soft);color:var(--mute)}.ngrid b{display:block;font-size:14px;color:var(--ink)}
.gmt th{font-size:13px;color:var(--mute);font-weight:600;text-align:left}.gmt td{vertical-align:top;padding:8px 6px}.gmt td:first-child{border-left:5px solid transparent}
.gmt b{font-size:16px}.gmt .nt{display:block;font-size:13px;color:var(--mute);margin-top:2px;line-height:1.35}.gmt select{min-height:38px;font-size:14px;padding:0 6px;max-width:130px}.gmt .mt{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.gmt .ac{display:flex;gap:4px}.gmt .ac button{min-width:38px;min-height:34px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer}
@media(max-width:600px){.gmt thead th:last-child{display:none}.gmt tr{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid var(--line)}.gmt.solo tr{grid-template-columns:1fr}.gmt td{border:0}.gmt td:last-child{grid-column:1/-1;padding-top:0}.gmt .mt select{flex:1;max-width:none}.gmt thead tr{border:0}}
.gmbar{display:flex;height:12px;border-radius:6px;overflow:hidden;background:var(--soft);margin:10px 0 4px}.gmbar i{display:block;height:100%}
.gmall{display:grid;grid-template-columns:minmax(96px,150px) 1fr auto;gap:6px 10px;align-items:center;font-size:14px}.gmall button{display:contents;cursor:pointer;color:inherit;font:inherit}
.gmall .dots{display:grid;grid-template-columns:repeat(12,1fr);gap:3px;max-width:420px}.gmall .dots i{height:16px;border-radius:3px;background:var(--soft);min-width:8px}.gmall span{text-align:left}.gmall span.n{color:var(--mute);font-variant-numeric:tabular-nums}.gmall .on{font-weight:700}
.kgrid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}.kgrid button{border:0;border-radius:8px;padding:6px 2px;font:600 13px Archivo,sans-serif;background:var(--soft);color:var(--ink);cursor:pointer}.kgrid small{display:block;font-weight:400;font-size:11px;color:var(--mute)}
.chips .chip.ok{background:color-mix(in srgb,#1f9d55 35%,transparent)}.chips .chip.bad{background:color-mix(in srgb,#b3261e 40%,transparent)}.chips .chip.cur{outline:3px solid var(--acc)}
.qq{min-height:90px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:20px;font-weight:600;padding:10px;background:var(--soft);border-radius:12px;margin:10px 0}
.qq .osmd{background:#fff;border-radius:8px;width:100%;max-width:340px}
.qans{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}.qans .btn{min-height:48px;font-weight:600}
.qans .btn.good{background:#1f9d55;color:#fff;border-color:transparent}.qans .btn.wrong{background:#b3261e;color:#fff;border-color:transparent}
.sess{position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:40;display:flex;align-items:center;gap:6px;background:#2f6b45;color:#fff;border-radius:999px;padding:6px 6px 6px 14px;box-shadow:0 4px 14px #0004;font:600 15px Archivo,sans-serif;font-variant-numeric:tabular-nums}
.sess button{min-height:38px;min-width:38px;border-radius:999px;border:0;background:#ffffff26;color:#fff;font:600 14px Archivo,sans-serif;cursor:pointer;padding:0 12px}
.sess[hidden]{display:none}
.rec audio{width:100%;margin-top:6px}
.vlvl{height:10px;background:var(--soft);border-radius:5px;overflow:hidden;max-width:460px;margin:0 auto}.vlvl i{display:block;height:100%;width:0;background:var(--acc)}
.gp[hidden]{display:none}
.good-t{color:var(--ok,#1f9d55)}.bad-t{color:#b3261e}
</style>`);

/* ---------- données ---------- */
const INS=['Piano','Saxophone','Basse'];
const SAX={alto:['Alto (Mi♭)',9],tenor:['Ténor (Si♭)',14],soprano:['Soprano (Si♭)',2],baryton:['Baryton (Mi♭)',21]};
const RANGE={Saxophone:[58,89],Basse:[28,60],Piano:[48,84]};
let inst=store.get('pg.inst','Saxophone');if(!INS.includes(inst))inst='Saxophone';
let saxT=store.get('pg.sax','alto');if(!SAX[saxT])saxT='alto';
const trans=()=>inst==='Saxophone'?SAX[saxT][1]:0; // note écrite = son réel + trans
const nname=(m,fl)=>(fl?FL:SH)[((m%12)+12)%12]+(Math.floor(m/12)-1);
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const sd=a=>{const m=avg(a);return Math.sqrt(avg(a.map(x=>(x-m)**2)))};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const DAY=864e5;
const dayKey=d=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const fmtMin=m=>{m=Math.round(m);return m>=60?Math.floor(m/60)+' h '+String(m%60).padStart(2,'0'):m+' min'};
const fmtDate=d=>new Date(d).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'});
const col=s=>s>=80?'#1f9d55':s>=50?'#c8902a':'#b3261e';
const STORES=['journal','tempos','resultats','prises'];
let dbp=null;
const pdb=()=>dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open('musique-progres',1);r.onupgradeneeded=()=>{for(const s of STORES)if(!r.result.objectStoreNames.contains(s))r.result.createObjectStore(s,{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
async function ptx(st,mode,fn){const db=await pdb();return new Promise((res,rej)=>{const t=db.transaction(st,mode),r=fn(t.objectStore(st));t.oncomplete=()=>res(r&&r.result);t.onerror=t.onabort=()=>rej(t.error)})}
const all=st=>ptx(st,'readonly',s=>s.getAll()).then(a=>a||[]).catch(()=>[]);
const put=(st,o,quiet)=>{if(!quiet){o.maj=Date.now();M.modif()}return ptx(st,'readwrite',s=>s.put(o))};
const del=(st,id,quiet)=>{if(!quiet)M.tomb(st,id);return ptx(st,'readwrite',s=>s.delete(id))};
M.progres={STORES,all,get:(st,id)=>ptx(st,'readonly',s=>s.get(id)),put,del};
const results=async(type,i=inst)=>(await all('resultats')).filter(r=>r.type===type&&(!i||r.inst===i)).sort((a,b)=>a.date-b.date);
async function saveResult(o){o.id=nid();o.date=Date.now();o.inst=o.inst||inst;await put('resultats',o);return o}

/* ---------- graphiques ---------- */
function lineChart(vals,{h=90,target=null,unit='',lo=null,hi=null}={}){
 if(vals.length<2)return'<p class="note">Le graphique apparaîtra après au moins deux mesures.</p>';
 const W=320,P=18,mn=lo??Math.min(...vals,target??Infinity),mx=hi??Math.max(...vals,target??-Infinity),rg=(mx-mn)||1,x=i=>P+i*(W-2*P)/(vals.length-1),y=v=>h-P-(v-mn)/rg*(h-2*P);
 const pts=vals.map((v,i)=>`${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
 return`<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="Évolution : de ${Math.round(vals[0])} à ${Math.round(vals[vals.length-1])}${unit}">${target!=null?`<line x1="${P}" x2="${W-P}" y1="${y(target)}" y2="${y(target)}" stroke="currentColor" stroke-dasharray="4 4" opacity=".45"/><text x="${W-P}" y="${y(target)-4}" font-size="10" text-anchor="end" fill="currentColor" opacity=".7">objectif ${target}${unit}</text>`:''}<polyline points="${pts}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/>${vals.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="var(--acc)"/>`).join('')}<text x="${P}" y="${h-3}" font-size="10" fill="currentColor" opacity=".7">${Math.round(vals[0])}${unit}</text><text x="${W-P}" y="${h-3}" font-size="10" text-anchor="end" fill="currentColor" opacity=".7">${Math.round(vals[vals.length-1])}${unit}</text></svg>`}

/* ---------- interface ---------- */
const sec=$('#p-progres');
const btnRow=(id,items)=>`<nav class="subnav" id="${id}">${items.map(([v,t],i)=>`<button data-v="${v}" aria-pressed="${i===0}">${t}</button>`).join('')}</nav>`;
sec.innerHTML=`
<div class="card">
<h2>Entraînement et progrès</h2>
<p class="sub">Ton journal de pratique, des exercices notés au micro et ton niveau par instrument. Tout est enregistré sur cet appareil, et sur tes autres appareils si tu es connecté à ton compte (👤 en haut).</p>
<div class="row"><label for="gInst">Instrument</label><select id="gInst">${opts(INS.map(i=>[i,i]),inst)}</select><select id="gSax" aria-label="Type de saxophone">${opts(Object.entries(SAX).map(([k,[n]])=>[k,'Sax '+n[0].toLowerCase()+n.slice(1)]),saxT)}</select></div>
${btnRow('gNav',[['bilan','Bilan'],['journal','Journal'],['gammes','Gammes'],['tempo','Tempo'],['micro','Exercices au micro'],['oreille','Oreille et théorie'],['prises','Enregistreur']])}
</div>

<div class="gp" id="g-bilan">
<div class="card"><h2>Niveau en <span class="gi"></span></h2><div id="bLevel"></div><div id="bComp"></div><p class="note">Le niveau est la moyenne des indicateurs déjà mesurés. Plus tu fais d'exercices, plus il est fiable.</p></div>
<div class="card"><h2>Suggestion du jour</h2><p id="bSug" style="font-size:17px"></p><button class="btn pri" id="bGo">C'est parti</button></div>
<div class="card"><h2>Aujourd'hui</h2><div class="grid" id="bToday"></div></div>
<div class="card"><h2>Répertoire</h2><p class="sub">Les partitions de l'onglet Partitions : statut et temps de lecture.</p><div id="bRep"></div></div>
<div class="card"><h2>Sauvegarde</h2><p class="sub">Exporte ta progression dans un fichier pour ne pas la perdre ou la passer sur un autre appareil.</p>
<div class="row"><button class="btn" id="bExp">⬇ Exporter</button><label><input type="checkbox" id="bExpRec" style="min-height:0;width:18px;height:18px;vertical-align:-3px"> inclure les enregistrements</label><label class="btn" for="bImp" tabindex="0">⬆ Importer</label><input type="file" id="bImp" accept=".json,application/json" hidden></div><div class="msg" id="bMsg" aria-live="polite"></div></div>
</div>

<div class="gp" id="g-journal" hidden>
<div class="card"><h2>Séance de pratique</h2><p class="sub">Lance le minuteur quand tu commences à jouer. Il continue même si tu changes d'onglet.</p>
<div class="tclock" id="jClock">0:00:00</div>
<div class="row" style="justify-content:center"><button class="btn pri" id="jStart">▶ Démarrer</button><button class="btn" id="jStop" disabled>■ Terminer</button></div>
<form id="jForm" hidden>
<p class="lbl">Ce que tu as travaillé</p><div class="ck" id="jCats">${['Gammes','Technique','Morceaux','Impro','Lecture','Oreille','Rythme','Son'].map(c=>`<label><input type="checkbox" value="${c}">${c}</label>`).join('')}</div>
<p class="lbl">Ressenti</p><div class="feel" id="jFeel">${['😣','😕','😐','🙂','🤩'].map((e,i)=>`<button type="button" data-v="${i+1}" aria-pressed="false" aria-label="Ressenti ${i+1} sur 5">${e}</button>`).join('')}</div>
<p class="lbl">Notes <span>(ce qui a marché, ce qui reste à travailler)</span></p><textarea id="jNotes"></textarea>
<div class="row" style="margin-top:10px"><label for="jMin">Durée</label><input type="number" id="jMin" min="1" max="600" style="width:90px"><span>min</span><button class="btn pri" type="submit">Enregistrer la séance</button><button class="btn" type="button" id="jCancel">Annuler</button></div>
</form>
<details style="margin-top:10px"><summary>Ajouter une séance passée</summary><div class="row" style="margin-top:8px"><input type="date" id="jDate"><input type="number" id="jMin2" min="1" max="600" value="30" style="width:90px" aria-label="Minutes"><span>min de <span class="gi"></span></span><button class="btn" id="jAdd">Ajouter</button></div></details>
</div>
<div class="card"><h2>Objectif quotidien</h2><div class="row"><label for="jGoal">Minutes par jour en <span class="gi"></span></label><input type="number" id="jGoal" min="5" max="600" step="5" style="width:90px"></div><div id="jToday"></div></div>
<div class="card"><h2>Régularité</h2><div class="grid" id="jStats"></div><div class="scroll" style="margin-top:12px"><div id="jCal"></div></div><p class="note">Chaque case est un jour des 17 dernières semaines (tous instruments). Plus c'est foncé, plus tu as joué. Touche une case pour voir le détail.</p><div id="jDay"></div></div>
<div class="card"><h2>Cette semaine en <span class="gi"></span></h2><div class="wkc" id="jWeek"></div><p class="desc" id="jWeekTot"></p></div>
<div class="card"><h2>Historique</h2><div class="slist" id="jList"></div></div>
</div>

<div class="gp" id="g-gammes" hidden>
<div class="card"><h2>Mes gammes en <span class="gi"></span></h2><p class="sub" id="gmSub"></p>
<div class="row"><label for="gmSc">Gamme</label><select id="gmSc"></select></div>
<div id="gmSum"></div>
<div class="scroll"><table class="gmt" id="gmTab"></table></div>
<p class="note">Niveaux : <b>Découverte</b> = avec la partition, lentement · <b>En cours</b> = lente, sans erreur · <b>À l'aise</b> = par cœur, tempo moyen · <b>Maîtrisée</b> = par cœur, rapide, sur toute la tessiture. 🔊 fait entendre la gamme (son réel), 🎤 lance l'exercice au micro.</p></div>
<div class="card"><h2>Vue d'ensemble</h2><p class="sub">Toutes les gammes, dans les 12 tonalités (cycle des quintes). Touche une ligne pour l'afficher.</p><div id="gmAll"></div></div>
</div>

<div class="gp" id="g-tempo" hidden>
<div class="card"><h2>Suivi du tempo</h2><p class="sub">Pour chaque exercice ou morceau, note le tempo que tu tiens proprement. Le graphique montre ta progression vers l'objectif.</p>
<div class="row"><input id="tpName" placeholder="Exercice ou morceau (ex. Gamme de Fa)" style="flex:1;min-width:200px"><input type="number" id="tpTarget" placeholder="Objectif" min="30" max="320" style="width:110px" aria-label="Objectif en BPM"><button class="btn pri" id="tpAdd">+ Ajouter</button></div>
<div id="tpList"></div></div>
<div class="card"><h2>Entraînement progressif</h2><p class="sub">Le métronome accélère tout seul, palier par palier, jusqu'à l'objectif. Quand ça devient difficile, reste au tempo actuel ; quand c'est propre, enregistre-le.</p>
<div class="row"><label for="prEx">Exercice</label><select id="prEx"></select></div>
<div class="row"><label for="prFrom">Départ</label><input type="number" id="prFrom" value="60" min="30" max="300" style="width:80px"><label for="prTo">Objectif</label><input type="number" id="prTo" value="120" min="30" max="320" style="width:80px"><label for="prStep">Palier +</label><input type="number" id="prStep" value="4" min="1" max="20" style="width:70px"><label for="prBars">toutes les</label><input type="number" id="prBars" value="4" min="1" max="32" style="width:70px"><label>mesures (4/4)</label></div>
<div class="bpm"><span id="prBpm">60</span> <small>BPM</small></div><div class="beats" id="prBeats">${'<span></span>'.repeat(4)}</div>
<p class="desc" id="prInfo" style="text-align:center"></p>
<div class="row" style="justify-content:center"><button class="btn pri" id="prGo">▶ Démarrer</button><button class="btn" id="prHold" disabled>⏸ Rester à ce tempo</button><button class="btn" id="prSave" disabled>✓ Propre : enregistrer ce tempo</button></div>
</div></div>

<div class="gp" id="g-micro" hidden>
<div class="card" id="mJus"><h2>Justesse : notes tenues</h2><p class="sub" id="juSub">Choisis une note (écrite), joue-la longuement et le plus stable possible : l'app mesure 3 secondes de son et note ta justesse.</p>
<div id="juBody"><div class="row"><select id="juNote" aria-label="Note à jouer"></select><button class="btn" id="juRnd">🎲 Au hasard</button><button class="btn" id="juWeak">Ma note la plus faible</button><button class="btn pri" id="juGo">🎤 Commencer</button></div>
<div class="tuner"><div class="tstr" id="juInfo"></div><div class="tnote" id="juTgt">–</div><div class="thz" id="juLive">&nbsp;</div><div class="meter"><div class="zone"></div><div class="needle" id="juNeedle"></div></div><div class="scale"><span>−50</span><span>−25</span><span>0</span><span>+25</span><span>+50</span></div><div class="prg"><i id="juPrg"></i></div></div>
<div class="out" id="juRes" hidden></div>
<p class="lbl">Tes notes <span>(dernier score par note : vert = bien, rouge = à travailler)</span></p><div class="ngrid" id="juGrid"></div>
<p class="lbl">Évolution <span>(score moyen par séance)</span></p><div id="juChart"></div></div></div>

<div class="card" id="mGam"><h2>Gammes au micro</h2><p class="sub">Joue la gamme note par note, en montant puis en descendant. L'app vérifie chaque note et sa justesse.</p>
<div class="row"><select id="gaKey" aria-label="Tonalité (écrite)"></select><select id="gaSc" aria-label="Gamme"></select><button class="btn pri" id="gaGo">🎤 Commencer</button></div>
<div class="chips" id="gaNotes"></div><div class="tdir" id="gaLive" style="text-align:center">&nbsp;</div><div class="out" id="gaRes" hidden></div>
<p class="lbl">Maîtrise dans les 12 tonalités <span>(meilleur score pour la gamme choisie — touche une case pour la choisir)</span></p><div class="kgrid" id="gaGrid"></div></div>

<div class="card" id="mRyt"><h2>Mise en place rythmique</h2><p class="sub">Après 4 temps de décompte, joue une note courte (ou tape dans tes mains) sur chaque temps ou chaque croche. L'app mesure ton avance ou ton retard.</p>
<div class="row"><label for="ryBpm">Tempo</label><input type="number" id="ryBpm" value="80" min="40" max="200" style="width:80px"><select id="rySub" aria-label="Subdivision"><option value="1">Noires</option><option value="2">Croches</option></select><select id="ryBars" aria-label="Nombre de mesures"><option value="2">2 mesures</option><option value="4" selected>4 mesures</option><option value="8">8 mesures</option></select><select id="ryMode" aria-label="Métronome"><option value="click">Avec le métronome (casque conseillé)</option><option value="silent">Métronome coupé après le décompte</option></select></div>
<div class="row"><button class="btn pri" id="ryGo">🎤 Commencer</button><button class="btn" id="ryCal">Calibrer la latence</button><span class="chip" id="ryLat"></span></div>
<div class="tdir" id="ryLive" style="text-align:center">&nbsp;</div><div id="ryViz"></div><div class="out" id="ryRes" hidden></div>
<p class="note">Calibrage : sans casque, volume assez fort, ne fais pas de bruit ; l'app écoute ses propres clics pour mesurer le retard du son de l'appareil. À refaire si tu changes d'appareil ou de haut-parleur. Avec un casque Bluetooth, le retard ne peut pas être mesuré.</p>
<p class="lbl">Évolution <span>(score par essai)</span></p><div id="ryChart"></div></div>
</div>

<div class="gp" id="g-oreille" hidden>
<div class="card"><h2>Oreille et théorie</h2><p class="sub">Séries de 10 questions. Avec 9 bonnes réponses ou plus, le niveau suivant se débloque.</p>
${btnRow('qCat',[['iv','Intervalles'],['ch','Accords'],['lec','Lecture de notes'],['tr','Transposition']])}
<div class="row" style="margin-top:12px"><select id="qLvl" aria-label="Niveau"></select><select id="qOpt" aria-label="Option"></select><span class="chip" id="qScore"></span></div>
<div class="qq" id="qQ">Touche « Commencer une série ».</div>
<div class="qans" id="qAns"></div>
<div class="tdir" id="qFb" style="text-align:center">&nbsp;</div>
<div class="row" style="justify-content:center"><button class="btn" id="qPlay" hidden>🔊 Réécouter</button><button class="btn pri" id="qNext">Commencer une série</button></div>
</div>
<div class="card"><h2>Tes résultats</h2><div id="qStats"></div></div>
</div>

<div class="gp" id="g-prises" hidden>
<div class="card"><h2>Enregistreur</h2><p class="sub">Enregistre-toi pour te réécouter. Garde des prises datées du même morceau : tu entendras tes progrès au fil des mois.</p>
<div class="row"><input id="rTitle" placeholder="Titre (ex. Autumn Leaves, impro en Fa)" style="flex:1;min-width:200px"><button class="btn pri" id="rGo">⏺ Enregistrer</button></div>
<div class="tclock" id="rClock">0:00</div><div class="vlvl"><i id="rLvl"></i></div><div class="msg" id="rMsg" aria-live="polite"></div></div>
<div class="card"><h2>Mes prises en <span class="gi"></span></h2><div class="slist rec" id="rList"></div></div>
</div>`;
document.body.insertAdjacentHTML('beforeend','<div class="sess" id="sess" hidden role="status"><span id="sessT"></span><button id="sessP" aria-label="Pause">⏸</button><button id="sessS">Terminer</button></div>');

/* ---------- navigation ---------- */
let panel=store.get('pg.panel','bilan');if(!['bilan','journal','gammes','tempo','micro','oreille','prises'].includes(panel))panel='bilan';
function setPanel(v,anchor){panel=v;store.set('pg.panel',v);$$('#gNav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));$$('.gp').forEach(g=>g.hidden=g.id!=='g-'+v);stopAll();refresh();if(anchor)setTimeout(()=>$('#'+anchor).scrollIntoView({behavior:'smooth',block:'start'}),60)}
function goto(v,anchor){if(document.body.dataset.tab!=='progres'){location.hash='progres';show('progres')}setPanel(v,anchor)}
$('#gNav').onclick=e=>{const b=e.target.closest('button');if(b)setPanel(b.dataset.v)};
function syncInst(){$('#gSax').hidden=inst!=='Saxophone';$$('.gi').forEach(e=>e.textContent=inst.toLowerCase())}
$('#gInst').onchange=e=>{inst=e.target.value;store.set('pg.inst',inst);syncInst();stopAll();fillMicro();refresh()};
$('#gSax').onchange=e=>{saxT=e.target.value;store.set('pg.sax',saxT);stopAll();fillMicro();refresh()};
function refresh(){if(document.body.dataset.tab!=='progres')return;({bilan:drawBilan,journal:drawJournal,gammes:drawGammes,tempo:drawTempo,micro:drawMicro,oreille:drawQuizStats,prises:drawRec})[panel]()}
tabHooks.push(t=>{if(t!=='progres')stopAll();else setTimeout(refresh,0)});

/* =================== JOURNAL =================== */
let TM=null;try{TM=JSON.parse(store.get('pg.timer','null'))}catch(e){}
const saveTM=()=>store.set('pg.timer',JSON.stringify(TM));
const elapsed=()=>TM?TM.acc+(TM.start?Date.now()-TM.start:0):0;
const hms=ms=>{const s=Math.floor(ms/1000);return Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
function tick(){const e=elapsed();$('#jClock').textContent=hms(e);const s=$('#sess');s.hidden=!TM||!$('#jForm').hidden;if(TM){$('#sessT').textContent=(TM.start?'● ':'⏸ ')+TM.inst+' '+hms(e);$('#sessP').textContent=TM.start?'⏸':'▶';$('#sessP').setAttribute('aria-label',TM.start?'Pause':'Reprendre')}
 $('#jStart').textContent=!TM?'▶ Démarrer':TM.start?'⏸ Pause':'▶ Reprendre';$('#jStop').disabled=!TM}
setInterval(tick,1000);
function tmToggle(){if(!TM)TM={inst,start:Date.now(),acc:0,t0:Date.now()};else if(TM.start){TM.acc+=Date.now()-TM.start;TM.start=null}else TM.start=Date.now();saveTM();tick()}
function tmFinish(){if(!TM)return;if(TM.start){TM.acc+=Date.now()-TM.start;TM.start=null;saveTM()}goto('journal');$('#jForm').hidden=false;$('#jMin').value=Math.max(1,Math.round(TM.acc/60000));$$('#jCats input').forEach(c=>c.checked=false);$$('#jFeel button').forEach(b=>b.setAttribute('aria-pressed','false'));$('#jNotes').value='';tick();setTimeout(()=>$('#jForm').scrollIntoView({behavior:'smooth',block:'center'}),80)}
$('#jStart').onclick=tmToggle;$('#sessP').onclick=tmToggle;$('#jStop').onclick=tmFinish;$('#sessS').onclick=tmFinish;
$('#jFeel').onclick=e=>{const b=e.target.closest('button');if(!b)return;$$('#jFeel button').forEach(x=>x.setAttribute('aria-pressed',x===b))};
$('#jCancel').onclick=()=>{if(confirm('Abandonner cette séance sans l\'enregistrer ?')){TM=null;store.set('pg.timer','null');$('#jForm').hidden=true;tick()}};
$('#jForm').onsubmit=async e=>{e.preventDefault();const f=$('#jFeel [aria-pressed=true]');
 await put('journal',{id:nid(),inst:TM?TM.inst:inst,start:TM?TM.t0:Date.now(),min:clamp(+$('#jMin').value||1,1,600),cats:$$('#jCats input:checked').map(c=>c.value),feel:f?+f.dataset.v:0,notes:$('#jNotes').value.trim(),src:'minuteur'});
 TM=null;store.set('pg.timer','null');$('#jForm').hidden=true;tick();drawJournal()};
$('#jDate').value=dayKey(Date.now());$('#jDate').max=dayKey(Date.now());
$('#jAdd').onclick=async()=>{const d=$('#jDate').value;if(!d)return;const t=new Date(d+'T18:00').getTime();await put('journal',{id:nid(),inst,start:t,min:clamp(+$('#jMin2').value||30,1,600),cats:[],feel:0,notes:'',src:'manuel'});drawJournal()};
$('#jGoal').onchange=e=>{store.set('pg.goal.'+inst,clamp(+e.target.value||20,5,600));drawJournal()};
const goal=i=>+store.get('pg.goal.'+i,20)||20;
function streak(j){const days=new Set(j.map(s=>dayKey(s.start)));let n=0,d=Date.now();if(!days.has(dayKey(d)))d-=DAY;while(days.has(dayKey(d))){n++;d-=DAY}return n}
async function drawJournal(){const j=(await all('journal')).sort((a,b)=>b.start-a.start),today=dayKey(Date.now()),mine=j.filter(s=>s.inst===inst);
 $('#jGoal').value=goal(inst);
 const tmin=mine.filter(s=>dayKey(s.start)===today).reduce((a,s)=>a+s.min,0),g=goal(inst);
 $('#jToday').innerHTML=`<div class="comp"><div class="ct"><span>Aujourd'hui : ${fmtMin(tmin)} sur ${fmtMin(g)}</span><span>${Math.min(100,Math.round(tmin/g*100))} %</span></div><div class="gbar"><i style="width:${Math.min(100,tmin/g*100)}%"></i></div></div>${tmin>=g?'<p class="good-t" style="font-weight:700">✓ Objectif du jour atteint !</p>':''}`;
 const m30=j.filter(s=>Date.now()-s.start<30*DAY),daysPlayed=new Set(m30.map(s=>dayKey(s.start))).size;
 $('#jStats').innerHTML=[[streak(j)+' j','Série en cours'],[fmtMin(m30.reduce((a,s)=>a+s.min,0)),'Sur 30 jours'],[daysPlayed+' / 30','Jours joués'],[fmtMin(j.reduce((a,s)=>a+s.min,0)),'Au total']].map(([v,l])=>`<div class="tile">${l}<b>${v}</b></div>`).join('');
 // calendrier
 const per={};j.forEach(s=>{const k=dayKey(s.start);per[k]=(per[k]||0)+s.min});
 const now=new Date();now.setHours(12,0,0,0);const wd=(now.getDay()+6)%7,start=now.getTime()-(16*7+wd)*DAY,C=13,G=3;let cells='';
 for(let i=0;i<17*7;i++){const t=start+i*DAY;if(t>now.getTime()+DAY/2)break;const k=dayKey(t),v=per[k]||0,w=Math.floor(i/7),d=i%7,op=v?clamp(.25+v/90*.75,.25,1):0;cells+=`<rect x="${20+w*(C+G)}" y="${d*(C+G)}" width="${C}" height="${C}" fill="${v?'var(--acc)':'var(--soft)'}" ${v?`fill-opacity="${op.toFixed(2)}"`:''} data-k="${k}" style="cursor:pointer"><title>${fmtDate(t)} : ${v?fmtMin(v):'pas de pratique'}</title></rect>`}
 $('#jCal').innerHTML=`<svg class="cal" width="${20+17*(C+G)}" height="${7*(C+G)}" role="img" aria-label="Calendrier de pratique">${['L','','M','','V','','D'].map((l,d)=>`<text x="0" y="${d*(C+G)+10}" font-size="10" fill="currentColor" opacity=".6">${l}</text>`).join('')}${cells}</svg>`;
 // semaine
 const mon=now.getTime()-wd*DAY,wv=[0,1,2,3,4,5,6].map(d=>mine.filter(s=>dayKey(s.start)===dayKey(mon+d*DAY)).reduce((a,s)=>a+s.min,0)),mx=Math.max(g,...wv);
 $('#jWeek').innerHTML=wv.map((v,d)=>`<div><b>${v?Math.round(v):''}</b><i style="height:${v/mx*100}%"></i>${['lun','mar','mer','jeu','ven','sam','dim'][d]}</div>`).join('');
 const wk=j.filter(s=>s.start>=mon-DAY/2),byI=INS.map(i=>[i,wk.filter(s=>s.inst===i).reduce((a,s)=>a+s.min,0)]).filter(x=>x[1]);
 $('#jWeekTot').textContent=byI.length?'Cette semaine : '+byI.map(([i,v])=>`${i} ${fmtMin(v)}`).join(' · '):'Pas encore de pratique cette semaine.';
 $('#jList').innerHTML=j.length?j.slice(0,30).map(s=>`<div class="si"><div><b>${s.inst} · ${fmtMin(s.min)}</b>${s.feel?' '+['😣','😕','😐','🙂','🤩'][s.feel-1]:''}<small>${fmtDate(s.start)}${s.cats&&s.cats.length?' · '+s.cats.join(', '):''}${s.src==='lecture'?' · lecture de partition':''}</small>${s.notes?`<small>${esc(s.notes)}</small>`:''}</div><button class="x" data-id="${s.id}" aria-label="Supprimer cette séance">🗑</button></div>`).join(''):'<p class="note">Aucune séance pour l\'instant. Lance le minuteur ci-dessus.</p>';
 tick()}
$('#jList').onclick=async e=>{const b=e.target.closest('button[data-id]');if(b&&confirm('Supprimer cette séance ?')){await del('journal',b.dataset.id);drawJournal()}};
$('#jCal').onclick=async e=>{const r=e.target.closest('rect[data-k]');if(!r)return;const k=r.dataset.k,j=(await all('journal')).filter(s=>dayKey(s.start)===k);$('#jDay').innerHTML=`<p class="lbl">${fmtDate(new Date(k+'T12:00'))}</p>`+(j.length?j.map(s=>`<div class="si"><div><b>${s.inst} · ${fmtMin(s.min)}</b><small>${s.cats&&s.cats.length?s.cats.join(', '):''}${s.notes?' — '+esc(s.notes):''}</small></div></div>`).join(''):'<p class="note">Pas de pratique ce jour-là.</p>')};
/* lecture de partition → journal (appelé par la liseuse) */
window.MP={async logReading(r,ms){if(TM)return 0;const m=Math.round(ms/60000);if(m<1)return 0;await put('journal',{id:nid(),inst:INS.includes(r.inst)?r.inst:inst,start:Date.now()-ms,min:m,cats:['Lecture','Morceaux'],feel:0,notes:'Partition : '+r.name,src:'lecture'});return m}};

/* =================== TEMPO =================== */
const PR={on:false,hold:false,bars:0,bpm:60,ex:''};
async function drawTempo(){const t=(await all('tempos')).filter(x=>x.inst===inst).sort((a,b)=>a.created-b.created);
 $('#tpList').innerHTML=t.length?t.map(x=>{const best=x.recs.length?Math.max(...x.recs.map(r=>r.bpm)):0,pc=x.target?Math.min(100,best/x.target*100):0;return`<div class="tpi" data-id="${x.id}"><div class="ct" style="display:flex;justify-content:space-between;gap:8px"><b>${esc(x.name)}</b><span>${best?`<b>${best}</b> BPM`:'pas encore noté'}${x.target?` / objectif ${x.target}`:''}</span></div>${x.target?`<div class="gbar" style="margin-top:6px"><i style="width:${pc}%"></i></div>`:''}${lineChart(x.recs.map(r=>r.bpm),{target:x.target||null,unit:''})}<div class="row"><input type="number" min="20" max="320" value="${met.bpm}" aria-label="Tempo tenu (BPM)"><button class="btn pri" data-a="rec">Noter ce tempo</button><button class="btn" data-a="met">Au métronome</button><button class="btn" data-a="del" aria-label="Supprimer">🗑</button></div>${x.recs.length?`<small style="color:var(--mute)">Dernier : ${x.recs[x.recs.length-1].bpm} BPM le ${fmtDate(x.recs[x.recs.length-1].d)}</small>`:''}</div>`}).join(''):'<p class="note">Ajoute un exercice ou un morceau, puis note le tempo que tu tiens proprement.</p>';
 const cur=$('#prEx').value;$('#prEx').innerHTML='<option value="">(sans exercice)</option>'+t.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');if(t.some(x=>x.id===cur))$('#prEx').value=cur}
$('#tpAdd').onclick=async()=>{const n=$('#tpName').value.trim();if(!n){$('#tpName').focus();return}await put('tempos',{id:nid(),inst,name:n,target:clamp(+$('#tpTarget').value||0,0,320),recs:[],created:Date.now()});$('#tpName').value='';$('#tpTarget').value='';drawTempo()};
$('#tpList').onclick=async e=>{const b=e.target.closest('button[data-a]');if(!b)return;const box=b.closest('.tpi'),x=(await all('tempos')).find(o=>o.id===box.dataset.id);if(!x)return;
 if(b.dataset.a==='rec'){const v=clamp(+box.querySelector('input').value||0,20,320);x.recs.push({d:Date.now(),bpm:v});await put('tempos',x);drawTempo()}
 else if(b.dataset.a==='met'){$('#prEx').value=x.id;const best=x.recs.length?Math.max(...x.recs.map(r=>r.bpm)):60;$('#prFrom').value=Math.max(40,best-10);$('#prTo').value=x.target||best+20;$('#prBpm').textContent=$('#prFrom').value;$('#prGo').scrollIntoView({behavior:'smooth',block:'center'})}
 else if(b.dataset.a==='del'&&confirm(`Supprimer « ${x.name} » et son historique ?`)){await del('tempos',x.id);drawTempo()}};
function prInfo(){const to=+$('#prTo').value,left=+$('#prBars').value-PR.bars%(+$('#prBars').value||4);$('#prInfo').textContent=!PR.on?'':PR.hold?'Tempo bloqué. Relance la progression avec « Continuer ».':PR.bpm>=to?'Objectif atteint ! Reste à ce tempo tant que c\'est propre.':`Prochain palier dans ${left} mesure${left>1?'s':''}`}
$('#prGo').onclick=()=>{if(PR.on){prStop();return}const from=clamp(+$('#prFrom').value||60,30,300);PR.on=true;PR.hold=false;PR.bars=0;PR.bpm=from;met.beats=4;$('#sig').value='4';M.drawBeats();setBpm(from);
 met.onBar=()=>{if(!PR.on)return;PR.bars++;const n=clamp(+$('#prBars').value||4,1,32),to=clamp(+$('#prTo').value||120,30,320);if(!PR.hold&&PR.bars>1&&(PR.bars-1)%n===0&&PR.bpm<to){PR.bpm=Math.min(to,PR.bpm+clamp(+$('#prStep').value||4,1,20));setBpm(PR.bpm)}$('#prBpm').textContent=met.bpm;prInfo()};
 met.onFlash=b=>{$$('#prBeats span').forEach((s,i)=>s.classList.toggle('on',i===b))};met.onStop=()=>{if(PR.on)prStop(true)};
 metStart();$('#prBpm').textContent=from;$('#prGo').textContent='⏹ Arrêter';$('#prHold').disabled=false;$('#prSave').disabled=false;$('#prHold').textContent='⏸ Rester à ce tempo';prInfo()};
function prStop(fromMet){if(!PR.on)return;PR.on=false;met.onBar=null;met.onFlash=null;met.onStop=null;if(!fromMet)metStop();$$('#prBeats span').forEach(s=>s.classList.remove('on'));$('#prGo').textContent='▶ Démarrer';$('#prHold').disabled=true;prInfo()}
$('#prHold').onclick=()=>{PR.hold=!PR.hold;$('#prHold').textContent=PR.hold?'▶ Continuer à accélérer':'⏸ Rester à ce tempo';prInfo()};
$('#prSave').onclick=async()=>{const id=$('#prEx').value,v=met.bpm;if(!id){alert('Choisis d\'abord un exercice (ou ajoute-le dans « Suivi du tempo »).');return}const x=(await all('tempos')).find(o=>o.id===id);if(!x)return;x.recs.push({d:Date.now(),bpm:v});await put('tempos',x);$('#prInfo').textContent=`✓ ${v} BPM enregistré pour « ${x.name} ».`;drawTempo()};

/* =================== MICRO =================== */
const MIC={stream:null,src:null,an:null,buf:null,user:null};
async function micOpen(){const c=A();if(!c||!navigator.mediaDevices)throw new Error('micro');if(MIC.stream&&MIC.stream.active)return MIC;
 MIC.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
 MIC.src=c.createMediaStreamSource(MIC.stream);const hp=c.createBiquadFilter(),lp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=22;lp.type='lowpass';lp.frequency.value=2200;
 MIC.an=c.createAnalyser();MIC.an.fftSize=8192;MIC.src.connect(hp);hp.connect(lp);lp.connect(MIC.an);MIC.buf=new Float32Array(MIC.an.fftSize);return MIC}
function micClose(){if(MIC.stream)MIC.stream.getTracks().forEach(t=>t.stop());try{MIC.src&&MIC.src.disconnect()}catch(e){}MIC.stream=MIC.src=MIC.an=null}
const micErr='Le micro n\'est pas accessible (accès refusé, ou page ouverte dans une vue qui bloque le micro).';
/* lecture de hauteur en continu ; cb(mf|null, clarity) en midi réel */
function pitchLoop(cb){let on=true,last=0;const c=A();const f=t=>{if(!on)return;requestAnimationFrame(f);if(t-last<45)return;last=t;MIC.an.getFloatTimeDomainData(MIC.buf);const r=detect(MIC.buf,c.sampleRate,1500);cb(r&&r.f>=26&&r.f<=1500?69+12*Math.log2(r.f/440):null,r)};requestAnimationFrame(f);return()=>{on=false}}
let stopEx=null;
function stopAll(){if(stopEx){const f=stopEx;stopEx=null;f()}if(PR.on)prStop();if(REC.mr&&REC.mr.state==='recording')REC.mr.stop();else micClose()}

/* ---- justesse ---- */
const JU={run:false};
function fillMicro(){const [a,b]=RANGE[inst],t=trans();
 $('#juNote').innerHTML=Array.from({length:b-a+1},(_,i)=>a+i).map(m=>`<option value="${m}">${nname(m,[1,3,6,8,10].includes(m%12)&&[3,8,10].includes(m%12))}${t?` (son réel ${nname(m-t,[3,8,10].includes((m-t)%12))})`:''}</option>`).join('');
 $('#juNote').value=String(inst==='Basse'?33:inst==='Piano'?60:67);
 $('#gaKey').innerHTML=KEYS.map(k=>`<option value="${k.pc}">${k.name}${t?' (écrit)':''}</option>`).join('');$('#gaKey').value=store.get('pg.gakey','0');
 const scs=Object.keys(SCX);$('#gaSc').innerHTML=opts(scs.map(s=>[s,s]),store.get('pg.gasc','Majeure'));
 const piano_=inst==='Piano';$('#juBody').hidden=piano_;$('#juSub').textContent=piano_?'Le piano a une justesse fixe : cet exercice concerne le saxophone et la basse. Choisis un autre instrument en haut de la page.':'Choisis une note (écrite), joue-la longuement et le plus stable possible : l\'app mesure 3 secondes de son et note ta justesse.'}
async function drawMicro(){await Promise.all([drawJusGrid(),drawGaGrid(),drawRyChart()]);const l=+store.get('pg.lat','');$('#ryLat').textContent=l?`Latence : ${Math.round(l*1000)} ms (calibrée)`:'Latence : estimée'}
async function drawJusGrid(){if(inst==='Piano')return;const rs=await results('justesse'),last={};rs.forEach(r=>last[r.note]=r);const [a,b]=RANGE[inst];
 $('#juGrid').innerHTML=Array.from({length:b-a+1},(_,i)=>a+i).map(m=>{const r=last[m];return`<div style="${r?`background:color-mix(in srgb,${col(r.score)} 30%,transparent);color:var(--ink)`:''}"><b>${nname(m,[3,8,10].includes(m%12))}</b>${r?Math.round(r.score)+' · '+(r.cents>0?'+':'')+Math.round(r.cents)+'¢':'–'}</div>`}).join('');
 const byDay={};rs.forEach(r=>{const k=dayKey(r.date);(byDay[k]=byDay[k]||[]).push(r.score)});$('#juChart').innerHTML=lineChart(Object.values(byDay).map(avg),{lo:0,hi:100})}
$('#juRnd').onclick=()=>{const o=$('#juNote').options;$('#juNote').selectedIndex=Math.floor(Math.random()*o.length)};
$('#juWeak').onclick=async()=>{const rs=await results('justesse'),last={};rs.forEach(r=>last[r.note]=r);const [a,b]=RANGE[inst];let pick=null;for(let m=a;m<=b;m++)if(!last[m]){pick=m;break}if(pick==null){const w=Object.values(last).sort((x,y)=>x.score-y.score)[0];pick=w&&w.note}if(pick!=null)$('#juNote').value=String(pick)};
$('#juGo').onclick=async()=>{if(JU.run){stopAll();return}stopAll();const w=+$('#juNote').value,tgt=w-trans();
 try{await micOpen()}catch(e){$('#juInfo').textContent=micErr;return}
 JU.run=true;$('#juGo').textContent='⏹ Arrêter';$('#juRes').hidden=true;$('#juTgt').textContent=nname(w,[3,8,10].includes(w%12)).replace(/-?\d+$/,'');$('#juInfo').textContent=`Joue ${nname(w,[3,8,10].includes(w%12))}${trans()?' (écrit)':''} et tiens-la`;
 const vals=[];let shown=0,acc=0,lastT=performance.now();const NEED=3000;
 const stop=pitchLoop(mf=>{const now=performance.now(),dt=now-lastT;lastT=now;if(mf==null){$('#juLive').innerHTML='&nbsp;';return}
  const c=(mf-tgt)*100;if(Math.abs(c)>60){const pl=Math.round(mf)+trans();$('#juLive').textContent=`Tu joues ${nname(pl,[3,8,10].includes(pl%12))} : ce n'est pas la note demandée`;return}
  vals.push(c);acc+=dt;shown+=(c-shown)*.35;$('#juNeedle').style.left=(50+clamp(shown,-50,50))+'%';$('#juLive').textContent=`${c>0?'+':''}${Math.round(c)} cents`;$('#juPrg').style.width=Math.min(100,acc/NEED*100)+'%';
  if(acc>=NEED)finish()});
 async function finish(){stopEx=null;stop();micClose();JU.run=false;$('#juGo').textContent='🎤 Recommencer';const v=vals.slice(Math.floor(vals.length*.15)),m=avg(v),s=sd(v),score=clamp(100-Math.abs(m)*2-s*2,0,100);
  await saveResult({type:'justesse',note:w,cents:m,std:s,score});
  $('#juRes').hidden=false;$('#juRes').innerHTML=`<span style="color:${col(score)}">Score ${Math.round(score)}/100</span><br><small style="font-weight:400">Écart moyen ${m>0?'+':''}${dec(m)} cents (${Math.abs(m)<=5?'juste':m<0?'trop bas : pousse un peu plus l\'air ou remonte le bec':'trop haut : détends la mâchoire ou enfonce moins le bec'}${inst==='Basse'?'':''}) · stabilité ±${dec(s)} cents ${s<=4?'(très stable)':s<=10?'(correcte)':'(instable : soutiens le souffle)'}</small>`.replace(inst==='Basse'?/ : pousse.*?bec| : détends.*?bec/g:/$^/,'');
  drawJusGrid()}
 stopEx=()=>{stop();micClose();JU.run=false;$('#juGo').textContent='🎤 Commencer';$('#juPrg').style.width='0'}};

/* ---- gammes ---- */
const SCX={...SCG['Gammes usuelles'],...SCG['Modes']};
/* ---- mes gammes : maîtrise par tonalité, notes écrites (saxophone) et son réel ---- */
const GM_LV=[['','—'],[1,'Découverte'],[2,'En cours'],[3,'À l\'aise'],[4,'Maîtrisée']],GM_COL=['','#b3261e','#d9822b','#c8b52a','#1f9d55'];
const QUINTES=[0,7,2,9,4,11,6,1,8,3,10,5];
const MINEUR=/^(Mineure|Pentatonique mineure|Blues|Dorien|Phrygien|Locrien)/;
const MINK=[[0,0],[0,1],[1,0],[2,-1],[2,0],[3,0],[3,1],[4,0],[4,1],[5,0],[6,-1],[6,0]].map(([l,a])=>({l,a,pc:([0,2,4,5,7,9,11][l]+a+12)%12,name:LET[l]+ACC[a]}));
const tonique=(pc,sc)=>(MINEUR.test(sc)?MINK:KEYS).find(k=>k.pc===((pc%12)+12)%12);
const gmNotes=(pc,sc)=>{const k=tonique(pc,sc);return SCX[sc].map(([x,st])=>spell(k,x,st).name)};
let gmSc=store.get('pg.gmsc','Majeure');if(!SCX[gmSc])gmSc='Majeure';
const gmData=()=>{try{return JSON.parse(store.get('pg.gm','{}'))||{}}catch(e){return{}}};
const gmKey=(sc,pc)=>`${inst}|${sc}|${pc}`;
$('#gmSc').innerHTML=Object.entries(SCG).filter(([g])=>g==='Gammes usuelles'||g==='Modes').map(([g,o])=>`<optgroup label="${g}">${Object.keys(o).map(n=>`<option${n===gmSc?' selected':''}>${n}</option>`).join('')}</optgroup>`).join('');
$('#gmSc').onchange=e=>{gmSc=e.target.value;store.set('pg.gmsc',gmSc);drawGammes()};
function gmBar(lv){const n=lv.length,c=[0,0,0,0,0];lv.forEach(v=>c[v||0]++);return`<div class="gmbar" aria-hidden="true">${[4,3,2,1].map(i=>c[i]?`<i style="width:${c[i]/n*100}%;background:${GM_COL[i]}"></i>`:'').join('')}</div><small class="note" style="margin:0">${c[4]} maîtrisée${c[4]>1?'s':''} · ${c[3]} à l'aise · ${c[2]} en cours · ${c[1]} en découverte · ${c[0]} pas encore travaillée${c[0]>1?'s':''} (sur ${n})</small>`}
function drawGammes(){const t=trans(),sax=inst==='Saxophone',d=gmData(),nom=sax?'Sax '+SAX[saxT][0][0].toLowerCase()+SAX[saxT][0].slice(1):inst;
 $('#gmSub').innerHTML=sax?`Pour chaque gamme : les notes <b>écrites</b> pour ton ${esc(nom[0].toLowerCase()+nom.slice(1))} (ce que tu lis et ce que tu doigtes) et les notes en <b>son réel</b> (ce qu'on entend, comme au piano). Choisis ton niveau de maîtrise pour chaque tonalité : la maîtrise est rangée par tonalité écrite.`:'Choisis ton niveau de maîtrise pour chaque tonalité.';
 const rows=QUINTES.map(w=>{const c=((w-t)%12+12)%12,lv=+d[gmKey(gmSc,w)]||0,kw=tonique(w,gmSc),kc=tonique(c,gmSc);
  return`<tr data-pc="${w}"><td style="border-left-color:${GM_COL[lv]||'transparent'}"><b>${kw.name}${sax?'':''}</b><span class="nt">${gmNotes(w,gmSc).join(' ')}</span></td>${sax?`<td><b>${kc.name}</b><span class="nt">${gmNotes(c,gmSc).join(' ')}</span></td>`:''}<td><div class="mt"><select data-pc="${w}" aria-label="Maîtrise de ${esc(kw.name)} ${esc(gmSc.toLowerCase())}">${GM_LV.map(([v,l])=>`<option value="${v}"${(+v||0)===lv?' selected':''}>${l}</option>`).join('')}</select><div class="ac"><button data-a="play" aria-label="Écouter ${esc(kw.name)} ${esc(gmSc.toLowerCase())}">🔊</button><button data-a="mic" aria-label="S'exercer au micro">🎤</button></div></div></td></tr>`}).join('');
 $('#gmTab').classList.toggle('solo',!sax);$('#gmTab').innerHTML=`<thead><tr><th>${sax?'Écrit · '+esc(nom):'Gamme · notes'}</th>${sax?'<th>Son réel</th>':''}<th>Maîtrise</th></tr></thead><tbody>${rows}</tbody>`;
 $('#gmSum').innerHTML=gmBar(QUINTES.map(w=>+d[gmKey(gmSc,w)]||0));
 const all=Object.keys(SCX);let tot=0,mt=0;
 $('#gmAll').innerHTML=`<div class="gmall">${all.map(sc=>{const lv=QUINTES.map(w=>+d[gmKey(sc,w)]||0),m=lv.filter(v=>v>=4).length,w=lv.filter(v=>v>0).length;tot+=12;mt+=m;
  return`<button data-sc="${esc(sc)}" aria-label="${esc(sc)} : ${m} maîtrisées sur 12"><span class="${sc===gmSc?'on':''}">${esc(sc)}</span><span class="dots">${lv.map((v,i)=>`<i title="${tonique(QUINTES[i],sc).name}" style="${v?'background:'+GM_COL[v]:''}"></i>`).join('')}</span><span class="n">${m}/12</span></button>`}).join('')}</div><p class="note">${mt} gamme${mt>1?'s':''} maîtrisée${mt>1?'s':''} sur ${tot}. Couleurs : rouge = découverte, orange = en cours, jaune = à l'aise, vert = maîtrisée.</p>`}
$('#gmTab').onchange=e=>{const sel=e.target.closest('select[data-pc]');if(!sel)return;const d=gmData(),k=gmKey(gmSc,+sel.dataset.pc);if(+sel.value)d[k]=+sel.value;else delete d[k];store.set('pg.gm',JSON.stringify(d));drawGammes()};
$('#gmTab').onclick=e=>{const b=e.target.closest('button[data-a]');if(!b)return;const w=+b.closest('tr').dataset.pc,t=trans();
 if(b.dataset.a==='play'){const base=inst==='Basse'?36:inst==='Piano'?60:62,wt=base+((w-base)%12+12)%12,root=wt-t,up=SCX[gmSc].map(([x])=>root+x),seq=[...up,root+12,...up.slice().reverse()];seq.forEach((m,i)=>piano(m,i*.32))}
 else{const o=[...$('#gaSc').options].some(x=>x.value===gmSc);if(o)$('#gaSc').value=gmSc,store.set('pg.gasc',gmSc);$('#gaKey').value=String(w);store.set('pg.gakey',String(w));goto('micro','mGam')}};
$('#gmAll').onclick=e=>{const b=e.target.closest('button[data-sc]');if(!b)return;gmSc=b.dataset.sc;$('#gmSc').value=gmSc;store.set('pg.gmsc',gmSc);drawGammes();$('#g-gammes').scrollIntoView({behavior:'smooth',block:'start'})};
function scaleSeq(root,sc){const k=keyOf(root),up=SCX[sc].map(([s,st])=>spell(k,s,st));const top={...up[0],semi:12};const seq=[...up,top,...up.slice().reverse()];return seq}
$('#gaKey').onchange=e=>{store.set('pg.gakey',e.target.value);showSeq()};$('#gaSc').onchange=e=>{store.set('pg.gasc',e.target.value);showSeq();drawGaGrid()};
function showSeq(st){const seq=scaleSeq(+$('#gaKey').value,$('#gaSc').value);$('#gaNotes').innerHTML=seq.map((n,i)=>`<span class="chip ${st?st[i]||'':''}">${n.name}</span>`).join('')}
async function drawGaGrid(){const rs=await results('gamme'),sc=$('#gaSc').value,best={};rs.filter(r=>r.scale===sc).forEach(r=>best[r.key]=Math.max(best[r.key]||0,r.score));
 $('#gaGrid').innerHTML=KEYS.map(k=>`<button data-k="${k.pc}" style="${best[k.pc]!=null?`background:color-mix(in srgb,${col(best[k.pc])} 32%,transparent)`:''}">${k.name}<small>${best[k.pc]!=null?Math.round(best[k.pc])+' %':'–'}</small></button>`).join('');showSeq()}
$('#gaGrid').onclick=e=>{const b=e.target.closest('button');if(!b)return;$('#gaKey').value=b.dataset.k;store.set('pg.gakey',b.dataset.k);showSeq()};
$('#gaGo').onclick=async()=>{if(stopEx){stopAll();return}const root=+$('#gaKey').value,sc=$('#gaSc').value,seq=scaleSeq(root,sc),t=trans();
 try{await micOpen()}catch(e){$('#gaLive').textContent=micErr;return}
 const st=seq.map(()=>''),cents=[];let i=0,err=0,cand=null,cnt=0,lastNote=null,t0=0;st[0]='cur';showSeq(st);$('#gaRes').hidden=true;$('#gaGo').textContent='⏹ Arrêter';$('#gaLive').textContent=`Joue ${seq[0].name}${t?' (écrit)':''}…`;
 const stop=pitchLoop(mf=>{if(mf==null){cnt=0;cand=null;lastNote=null;return}const m=Math.round(mf);if(m!==cand){cand=m;cnt=1;return}if(++cnt!==3||m===lastNote)return;lastNote=m;if(!t0)t0=performance.now();
  const wpc=((m+t)%12+12)%12,want=(seq[i].pc%12+12)%12;
  if(wpc===want){cents.push(Math.abs((mf-m)*100));st[i]='ok';i++;if(i>=seq.length){showSeq(st);finish();return}st[i]='cur';$('#gaLive').textContent=`✓ ${seq[i-1].name} — maintenant ${seq[i].name}`}
  else{err++;const nm=(FL[wpc]===SH[wpc]?SH[wpc]:(keyOf(root).name.includes('♭')||[5,10,3,8,1].includes(root)?FL[wpc]:SH[wpc]));$('#gaLive').innerHTML=`<span class="bad-t">✗ ${nm}</span> — on attend ${seq[i].name}`;st[i]='cur bad';setTimeout(()=>{if(st[i]==='cur bad'){st[i]='cur';showSeq(st)}},500)}
  showSeq(st)});
 async function finish(){stopEx=null;stop();micClose();$('#gaGo').textContent='🎤 Recommencer';const n=seq.length,dur=(performance.now()-t0)/1000,ac=avg(cents),score=clamp(100*n/(n+err)-Math.max(0,ac-10)*.5,0,100);
  await saveResult({type:'gamme',key:root,scale:sc,errors:err,n,cents:ac,time:dur,score});
  $('#gaRes').hidden=false;$('#gaRes').innerHTML=`<span style="color:${col(score)}">Score ${Math.round(score)} %</span><br><small style="font-weight:400">${n} notes, ${err} erreur${err>1?'s':''}, justesse moyenne ±${dec(ac)} cents, ${dec(dur)} s.${score>=90?' Gamme maîtrisée !':''}</small>`;$('#gaLive').innerHTML='&nbsp;';drawGaGrid()}
 stopEx=()=>{stop();micClose();$('#gaGo').textContent='🎤 Commencer';$('#gaLive').innerHTML='&nbsp;';showSeq()}};

/* ---- rythme ---- */
const WK=`class O extends AudioWorkletProcessor{constructor(){super();this.a=0;this.l=-1}process(i){const c=i[0]&&i[0][0];if(c){let e=0;for(let k=0;k<c.length;k++)e+=c[k]*c[k];e=Math.sqrt(e/c.length);const t=currentFrame/sampleRate;if(e>.015&&e>this.a*2.2+.004&&t-this.l>.08){this.l=t;this.port.postMessage({t:t,e:e})}this.a=this.a*.85+e*.15}return true}}registerProcessor('onsets',O);`;
let wkReady=null;
async function onsetNode(){const c=A();if(!c.audioWorklet)throw new Error('worklet');if(!wkReady)wkReady=c.audioWorklet.addModule(URL.createObjectURL(new Blob([WK],{type:'application/javascript'})));await wkReady;
 const n=new AudioWorkletNode(c,'onsets'),g=c.createGain();g.gain.value=0;MIC.src.connect(n);n.connect(g);g.connect(c.destination);const list=[];n.port.onmessage=e=>list.push(e.data);return{list,close(){try{MIC.src&&MIC.src.disconnect(n);n.disconnect();g.disconnect()}catch(e){}}}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function latency(){const l=+store.get('pg.lat','');if(l)return l;const c=A();return (c.outputLatency||0)+(c.baseLatency||0)+.02}
$('#ryCal').onclick=async()=>{if(stopEx)stopAll();const c=A();try{await micOpen()}catch(e){$('#ryLive').textContent=micErr;return}
 let on;try{on=await onsetNode()}catch(e){$('#ryLive').textContent='Ce navigateur ne permet pas la détection rythmique.';micClose();return}
 $('#ryLive').textContent='Calibrage… silence s\'il te plaît';const t0=c.currentTime+.5,ticks=Array.from({length:8},(_,i)=>t0+i*.5);ticks.forEach(t=>click(t,true));
 await sleep(5000);on.close();micClose();const d=[];ticks.forEach(t=>{const o=on.list.find(x=>x.t>=t&&x.t<=t+.35);if(o)d.push(o.t-t)});
 if(d.length<5){$('#ryLive').textContent='Calibrage impossible : monte le volume, enlève le casque, puis réessaie.';return}
 d.sort((a,b)=>a-b);const l=d[d.length>>1];store.set('pg.lat',l.toFixed(4));$('#ryLive').textContent=`✓ Latence mesurée : ${Math.round(l*1000)} ms`;drawMicro()};
$('#ryGo').onclick=async()=>{if(stopEx){stopAll();return}const c=A(),bpm=clamp(+$('#ryBpm').value||80,40,200),sub=+$('#rySub').value,bars=+$('#ryBars').value,mode=$('#ryMode').value,beat=60/bpm;
 try{await micOpen()}catch(e){$('#ryLive').textContent=micErr;return}
 let on;try{on=await onsetNode()}catch(e){$('#ryLive').textContent='Ce navigateur ne permet pas la détection rythmique.';micClose();return}
 let alive=true;stopEx=()=>{alive=false;on.close();micClose();$('#ryGo').textContent='🎤 Commencer';$('#ryLive').innerHTML='&nbsp;'};$('#ryGo').textContent='⏹ Arrêter';$('#ryRes').hidden=true;$('#ryViz').innerHTML='';
 const t0=c.currentTime+.6,start=t0+4*beat,n=bars*4,step=beat/sub,exp=Array.from({length:n*sub},(_,i)=>start+i*step);
 for(let i=0;i<4;i++)click(t0+i*beat,i===0);if(mode==='click')for(let i=0;i<n;i++)click(start+i*beat,i%4===0);
 const t1=performance.now();for(let i=0;i<4;i++)setTimeout(()=>{if(alive)$('#ryLive').textContent='Décompte : '+(i+1)},(t0-c.currentTime)*1000+i*beat*1000);
 setTimeout(()=>{if(alive)$('#ryLive').textContent=mode==='click'?'Joue !':'Joue ! (le métronome se tait : garde le tempo)'},(start-c.currentTime)*1000);
 await sleep((start+n*beat-c.currentTime+.5)*1000);if(!alive)return;stopEx=null;on.close();micClose();$('#ryGo').textContent='🎤 Recommencer';
 const lat=latency(),ons=on.list.map(o=>o.t-lat).filter(t=>t>start-step/2&&t<start+n*beat),used=new Set(),dev=[];let miss=0;
 exp.forEach(e=>{let bi=-1,bd=1e9;ons.forEach((t,j)=>{const d=Math.abs(t-e);if(!used.has(j)&&d<bd&&d<step*.45){bd=d;bi=j}});if(bi<0){miss++;dev.push(null)}else{used.add(bi);dev.push((ons[bi]-e)*1000)}});
 const ok=dev.filter(d=>d!=null),extra=ons.length-used.size;
 if(ok.length<exp.length*.3){$('#ryLive').textContent='Pas assez de notes entendues : rapproche-toi du micro et joue des notes bien détachées.';return}
 const m=avg(ok),s=sd(ok),inT=ok.filter(d=>Math.abs(d)<=30).length/exp.length*100,score=clamp(100-(Math.abs(m)+s)*.9-miss/exp.length*60-extra*2,0,100);
 await saveResult({type:'rythme',bpm,sub,mode,mean:m,std:s,miss,extra,inTime:inT,score});
 $('#ryLive').innerHTML='&nbsp;';
 const W=320,H=110,mid=H/2,sc=v=>clamp(v,-120,120)/120*(H/2-8),bw=(W-20)/dev.length;
 $('#ryViz').innerHTML=`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Écart de chaque note"><rect x="10" y="${mid-sc(30)}" width="${W-20}" height="${sc(30)*2}" fill="#1f9d55" opacity=".15"/><line x1="10" x2="${W-10}" y1="${mid}" y2="${mid}" stroke="currentColor" opacity=".5"/>${dev.map((d,i)=>d==null?`<text x="${10+i*bw+bw/2}" y="${mid+4}" font-size="10" text-anchor="middle" fill="#b3261e">×</text>`:`<rect x="${10+i*bw+bw*.15}" width="${bw*.7}" y="${d>0?mid-sc(d):mid}" height="${Math.max(1,Math.abs(sc(d)))}" fill="${Math.abs(d)<=30?'#1f9d55':Math.abs(d)<=60?'#c8902a':'#b3261e'}"/>`).join('')}<text x="12" y="10" font-size="10" fill="currentColor" opacity=".7">en retard</text><text x="12" y="${H-3}" font-size="10" fill="currentColor" opacity=".7">en avance</text></svg>`;
 $('#ryRes').hidden=false;$('#ryRes').innerHTML=`<span style="color:${col(score)}">Score ${Math.round(score)}/100</span><br><small style="font-weight:400">Tendance : ${Math.abs(m)<10?'bien centré':m>0?`en retard de ${Math.round(m)} ms`:`en avance de ${Math.round(-m)} ms`} · régularité ±${Math.round(s)} ms · ${Math.round(inT)} % des notes à moins de 30 ms${miss?` · ${miss} note${miss>1?'s':''} manquée${miss>1?'s':''}`:''}${extra?` · ${extra} note${extra>1?'s':''} en trop`:''}.</small>`;drawRyChart()};
async function drawRyChart(){const rs=await results('rythme');$('#ryChart').innerHTML=lineChart(rs.slice(-30).map(r=>r.score),{lo:0,hi:100})}

/* =================== OREILLE =================== */
const IVN={1:'Seconde mineure',2:'Seconde majeure',3:'Tierce mineure',4:'Tierce majeure',5:'Quarte juste',6:'Triton',7:'Quinte juste',8:'Sixte mineure',9:'Sixte majeure',10:'Septième mineure',11:'Septième majeure',12:'Octave'};
const IVL={1:[2,4,5,7,12],2:[2,3,4,5,7,9,12],3:[1,2,3,4,5,6,7,8,9,10,11,12]};
const CHL={1:['Majeur','Mineur (m)'],2:['Majeur','Mineur (m)','Diminué (°)','Augmenté (+)','7 (dominante)'],3:['Majeur','Mineur (m)','Diminué (°)','Augmenté (+)','7 (dominante)','Maj7 (7M)','m7','m7♭5 (ø)','°7','sus4']};
const TRI=[['sax alto',9,1],['sax ténor',2,1],['trompette en Si♭',2,1],['clarinette en Si♭',2,2],['sax baryton',9,2],['cor en Fa',7,2],['clarinette en La',3,3],['sax soprano',2,2]];
const ACCN={0:0,7:1,5:1,2:2,10:2,9:3,3:3,4:4,8:4,11:5,1:5,6:6};
const QOPT={iv:[['asc','Montant'],['desc','Descendant'],['harm','Harmonique (ensemble)'],['mix','Mélangé']],ch:[['plaq','Plaqué'],['arp','Arpégé']],lec:[['G','Clé de sol'],['F','Clé de fa'],['GF','Les deux clés']],tr:[['dir','Son réel → écrit'],['inv','Écrit → son réel'],['mix','Les deux']]};
const QN={iv:'Intervalles',ch:'Accords',lec:'Lecture de notes',tr:'Transposition'};
let qcat=store.get('pg.qcat','iv');if(!QN[qcat])qcat='iv';
const Q={on:false,n:0,ok:0,cur:null,answered:false,osmd:null};
const qlvl=c=>clamp(+store.get('pg.ql.'+c,1)||1,1,3);
function syncQ(){$$('#qCat button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===qcat));const ul=+store.get('pg.qmax.'+qcat,1)||1;
 $('#qLvl').innerHTML=[1,2,3].map(l=>`<option value="${l}" ${l>ul?'disabled':''}>Niveau ${l}${l>ul?' 🔒':''}</option>`).join('');$('#qLvl').value=String(Math.min(qlvl(qcat),ul));
 const def=qcat==='lec'?(inst==='Basse'?'F':inst==='Piano'?'GF':'G'):QOPT[qcat][0][0];$('#qOpt').innerHTML=opts(QOPT[qcat],store.get('pg.qo.'+qcat,def));
 $('#qScore').textContent=Q.on?`Question ${Math.min(Q.n+1,10)}/10 · ${Q.ok} ✓`:'Série de 10 questions'}
$('#qCat').onclick=e=>{const b=e.target.closest('button');if(!b)return;qcat=b.dataset.v;store.set('pg.qcat',qcat);qReset();syncQ()};
$('#qLvl').onchange=e=>{store.set('pg.ql.'+qcat,e.target.value);qReset();syncQ()};
$('#qOpt').onchange=e=>{store.set('pg.qo.'+qcat,e.target.value)};
function qReset(){Q.on=false;Q.n=Q.ok=0;Q.cur=null;$('#qQ').textContent='Touche « Commencer une série ».';$('#qAns').innerHTML='';$('#qFb').innerHTML='&nbsp;';$('#qPlay').hidden=true;$('#qNext').textContent='Commencer une série'}
const rnd=a=>a[Math.floor(Math.random()*a.length)],shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function noteXML(step,alter,oct,clef){return`<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name print-object="no">x</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key print-object="no"><fifths>0</fifths></key><time print-object="no"><beats>4</beats><beat-type>4</beat-type></time><clef><sign>${clef}</sign><line>${clef==='F'?4:2}</line></clef></attributes><note><pitch><step>${step}</step>${alter?`<alter>${alter}</alter>`:''}<octave>${oct}</octave></pitch><duration>4</duration><type>whole</type>${alter?`<accidental>${alter>0?'sharp':'flat'}</accidental>`:''}</note></measure></part></score-partwise>`}
async function qMake(){const lv=+$('#qLvl').value,o=$('#qOpt').value;let q;
 if(qcat==='iv'){const iv=rnd(IVL[lv]),r=rnd([52,53,55,57,58,60,62]),mode=o==='mix'?rnd(['asc','desc','harm']):o;q={text:`Quel intervalle ? <small style="font-weight:400">(${({asc:'montant',desc:'descendant',harm:'harmonique'})[mode]})</small>`,ans:IVN[iv],choices:IVL[lv].map(i=>IVN[i]),play(){const a=r,b=mode==='desc'?r-iv:r+iv;if(mode==='harm'){piano(a);piano(b)}else{piano(a);piano(b,.75)}}}}
 else if(qcat==='ch'){const ty=rnd(CHL[lv]),r=rnd([48,50,52,53,55,57]),notes=CH[ty].map(([s])=>r+s);q={text:'Quel accord ?',ans:ty,choices:CHL[lv],play(){notes.forEach((m,i)=>piano(m,o==='arp'?i*.32:0))}}}
 else if(qcat==='lec'){const clef=o==='GF'?rnd(['G','F']):o,rg=clef==='G'?(lv===1?[30,38]:[26,41]):(lv===1?[18,26]:[14,30]),d=rg[0]+Math.floor(Math.random()*(rg[1]-rg[0]+1)),l=d%7,oct=Math.floor(d/7),alt=lv===3&&Math.random()<.45?rnd([-1,1]):0;
  // d : index diatonique (Do0 = 0) ; Sol : Mi4 = 30 … Fa5 = 38 ; Fa : Sol2 = 18 … La3 = 26
  const name=LET[l]+ACC[alt],midi=12*(oct+1)+[0,2,4,5,7,9,11][l]+alt;let ch=LET.slice();if(lv===3){const s=new Set([name]);[LET[l]+ACC[-alt||1],LET[l]+ACC[alt?0:-1],LET[(l+1)%7]+ACC[alt],LET[(l+6)%7]+ACC[alt]].forEach(x=>s.size<4&&s.add(x));ch=shuffle([...s])}
  q={osmd:noteXML('CDEFGAB'[l],alt,oct,clef),ans:name,choices:ch,clef,play(){piano(midi)},after:true}}
 else{const dir=o==='mix'?rnd(['dir','inv']):o,ins=rnd(TRI.filter(x=>x[2]<=lv)),maxAcc=lv===1?2:lv===2?4:6,k=rnd(KEYS.filter(x=>ACCN[x.pc]<=maxAcc)),res=keyOf(k.pc+(dir==='dir'?ins[1]:-ins[1])).name,s=new Set([res]);while(s.size<4)s.add(rnd(KEYS).name);
  q={text:dir==='dir'?`Morceau en <b>${k.name}</b> (son réel) :<br>dans quelle tonalité lit le ${ins[0]} ?`:`Le ${ins[0]} lit en <b>${k.name}</b> :<br>quelle est la tonalité en son réel ?`,ans:res,choices:shuffle([...s])}}
 return q}
async function qAsk(){if(Q.loading)return;Q.loading=true;try{await qAsk_()}finally{Q.loading=false}}
async function qAsk_(){Q.answered=false;$('#qFb').innerHTML='&nbsp;';const q=Q.cur=await qMake();$('#qPlay').hidden=!q.play||q.after;
 if(q.osmd){const O=await osmdLib();$('#qQ').innerHTML='<div class="osmd"></div>';const div=$('#qQ .osmd');Q.osmd=new O.OpenSheetMusicDisplay(div,{autoResize:false,backend:'svg',drawTitle:false,drawPartNames:false,drawMeasureNumbers:false,drawTimeSignatures:false});await Q.osmd.load(q.osmd);Q.osmd.zoom=1.5;Q.osmd.render()}
 else $('#qQ').innerHTML=q.text;
 $('#qAns').innerHTML=q.choices.map(c=>`<button class="btn" data-c="${esc(c)}">${esc(c)}</button>`).join('');if(q.play&&!q.after)setTimeout(()=>q.play(),150);syncQ();$('#qNext').textContent='Passer'}
$('#qPlay').onclick=()=>Q.cur&&Q.cur.play&&Q.cur.play();
$('#qAns').onclick=e=>{const b=e.target.closest('button');if(!b||!Q.cur||Q.answered)return;Q.answered=true;const ok=b.dataset.c===Q.cur.ans;Q.n++;if(ok)Q.ok++;
 b.classList.add(ok?'good':'wrong');if(!ok)$$('#qAns button').forEach(x=>{if(x.dataset.c===Q.cur.ans)x.classList.add('good')});
 $('#qFb').innerHTML=ok?'<span class="good-t">✓ Bravo</span>':`<span class="bad-t">✗ C'était : ${esc(Q.cur.ans)}</span>`;if(Q.cur.after&&Q.cur.play)Q.cur.play();if(Q.cur.play&&!Q.cur.after)$('#qPlay').hidden=false;
 syncQ();if(Q.n>=10){qEnd();return}$('#qNext').textContent='Question suivante';if(ok)setTimeout(()=>{if(Q.answered&&Q.on&&Q.n<10)qAsk()},900)};
$('#qNext').onclick=()=>{if(Q.loading)return;if(!Q.on){Q.on=true;Q.n=Q.ok=0;qAsk();return}if(!Q.answered){Q.n++;syncQ();if(Q.n>=10){qEnd();return}}qAsk()};
async function qEnd(){const lv=+$('#qLvl').value;Q.on=false;await saveResult({type:'quiz',inst:'',cat:qcat,level:lv,ok:Q.ok,total:10,score:Q.ok*10});
 let msg=`Série terminée : <b>${Q.ok}/10</b>.`;const ul=+store.get('pg.qmax.'+qcat,1)||1;
 if(Q.ok>=9&&lv===ul&&ul<3){store.set('pg.qmax.'+qcat,ul+1);store.set('pg.ql.'+qcat,ul+1);msg+=` 🎉 Niveau ${ul+1} débloqué !`}else if(Q.ok>=9&&lv<3)msg+=' Passe au niveau suivant !';else if(Q.ok<=5)msg+=' Refais une série à ce niveau.';
 $('#qQ').innerHTML=msg;$('#qAns').innerHTML='';$('#qPlay').hidden=true;$('#qNext').textContent='Nouvelle série';syncQ();drawQuizStats()}
async function quizScores(){const rs=(await all('resultats')).filter(r=>r.type==='quiz').sort((a,b)=>a.date-b.date),out={};
 for(const c of Object.keys(QN)){const mine=rs.filter(r=>r.cat===c);if(!mine.length)continue;const ul=+store.get('pg.qmax.'+c,1)||1,top=mine.filter(r=>r.level===Math.max(...mine.map(x=>x.level))).slice(-3),acc=avg(top.map(r=>r.ok/r.total)),lvl=top[0].level;
  out[c]={lvl,ul,acc,n:mine.length,score:clamp((lvl-1)*33.3+acc*33.4,0,100),hist:mine.slice(-20).map(r=>r.score)}}return out}
async function drawQuizStats(){syncQ();const s=await quizScores();$('#qStats').innerHTML=Object.keys(QN).map(c=>{const x=s[c];return`<div class="comp"><div class="ct"><span>${QN[c]}</span><span>${x?`niveau ${x.lvl} · ${Math.round(x.acc*100)} %`:'pas encore fait'}</span></div><div class="gbar"><i style="width:${x?x.score:0}%;background:${x?col(x.score):'var(--acc)'}"></i></div>${x?`<small>${x.n} série${x.n>1?'s':''} · niveau max débloqué : ${x.ul}</small>`:''}</div>`}).join('')}

/* =================== ENREGISTREUR =================== */
const REC={mr:null,chunks:[],t0:0,timer:0};
$('#rGo').onclick=async()=>{if(REC.mr&&REC.mr.state==='recording'){REC.mr.stop();return}stopAll();
 try{await micOpen()}catch(e){$('#rMsg').textContent=micErr;return}
 if(!window.MediaRecorder){$('#rMsg').textContent='L\'enregistrement n\'est pas disponible dans ce navigateur.';micClose();return}
 const mime=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg'].find(m=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(m))||'';
 REC.mr=new MediaRecorder(MIC.stream,mime?{mimeType:mime}:{});REC.chunks=[];REC.mr.ondataavailable=e=>{if(e.data.size)REC.chunks.push(e.data)};
 REC.mr.onstop=async()=>{clearInterval(REC.timer);const dur=(Date.now()-REC.t0)/1000,blob=new Blob(REC.chunks,{type:REC.mr.mimeType||mime||'audio/webm'});REC.mr=null;micClose();$('#rGo').textContent='⏺ Enregistrer';$('#rLvl').style.width='0';
  if(dur<1||!blob.size){$('#rMsg').textContent='Enregistrement trop court.';return}
  await put('prises',{id:nid(),inst,title:$('#rTitle').value.trim()||'Prise du '+fmtDate(Date.now()),date:Date.now(),dur,blob,mime:blob.type});$('#rMsg').textContent='✓ Prise enregistrée.';drawRec()};
 REC.t0=Date.now();REC.mr.start(1000);$('#rGo').textContent='⏹ Arrêter';$('#rMsg').textContent='Enregistrement en cours…';const buf=new Float32Array(2048);
 REC.timer=setInterval(()=>{const s=Math.floor((Date.now()-REC.t0)/1000);$('#rClock').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(MIC.an){MIC.an.getFloatTimeDomainData(buf);let p=0;for(const v of buf)p=Math.max(p,Math.abs(v));$('#rLvl').style.width=Math.min(100,p*140)+'%'}},100)};
let recUrls=[];
async function drawRec(){const ps=(await all('prises')).filter(p=>p.inst===inst).sort((a,b)=>b.date-a.date);recUrls.forEach(u=>URL.revokeObjectURL(u));recUrls=[];
 $('#rList').innerHTML=ps.length?ps.map(p=>{const u=URL.createObjectURL(p.blob);recUrls.push(u);const ext=(p.mime||'').includes('mp4')?'m4a':(p.mime||'').includes('ogg')?'ogg':'webm';return`<div class="si"><div><b>${esc(p.title)}</b><small>${fmtDate(p.date)} · ${Math.floor(p.dur/60)}:${String(Math.round(p.dur%60)).padStart(2,'0')}</small><audio controls preload="none" src="${u}"></audio></div><div style="display:flex;flex-direction:column;gap:4px"><a class="x btn" style="display:grid;place-items:center;padding:0" href="${u}" download="${esc(p.title)}.${ext}" aria-label="Télécharger">⬇</a><button class="x" data-a="ren" data-id="${p.id}" aria-label="Renommer">✎</button><button class="x" data-a="del" data-id="${p.id}" aria-label="Supprimer">🗑</button></div></div>`}).join(''):'<p class="note">Aucune prise pour cet instrument.</p>'}
$('#rList').onclick=async e=>{const b=e.target.closest('button[data-a]');if(!b)return;const p=(await all('prises')).find(x=>x.id===b.dataset.id);if(!p)return;
 if(b.dataset.a==='del'&&confirm(`Supprimer « ${p.title} » ?`)){await del('prises',p.id);drawRec()}else if(b.dataset.a==='ren'){const n=prompt('Nouveau titre :',p.title);if(n&&n.trim()){p.title=n.trim();await put('prises',p);drawRec()}}};

/* =================== BILAN =================== */
async function components(i){const [j,t,r]=await Promise.all([all('journal'),all('tempos'),all('resultats')]),now=Date.now(),out=[];r.sort((a,b)=>a.date-b.date);
 const g=goal(i),m14=j.filter(s=>s.inst===i&&now-s.start<14*DAY).reduce((a,s)=>a+s.min,0);
 out.push({k:'pratique',name:'Régularité (14 derniers jours)',score:j.some(s=>s.inst===i)?clamp(m14/(g*14)*100,0,100):null,detail:`${fmtMin(m14)} sur ${fmtMin(g*14)} visés`,go:['journal']});
 if(i!=='Piano'){const js=r.filter(x=>x.type==='justesse'&&x.inst===i).slice(-15);out.push({k:'justesse',name:'Justesse',score:js.length?avg(js.map(x=>x.score)):null,detail:js.length?`écart moyen ${dec(avg(js.map(x=>Math.abs(x.cents))))} cents sur les ${js.length} dernières notes`:'',go:['micro','mJus']})}
 const gs=r.filter(x=>x.type==='gamme'&&x.inst===i),best={};gs.forEach(x=>{const k=x.scale+'|'+x.key;best[k]=Math.max(best[k]||0,x.score)});const n90=Object.values(best).filter(v=>v>=90).length;
 out.push({k:'gammes',name:'Gammes maîtrisées',score:gs.length?clamp(n90/24*100,0,100):null,detail:`${n90} gamme${n90>1?'s':''} à 90 % ou plus (objectif : 24, par exemple les 12 majeures et les 12 mineures)`,go:['micro','mGam']});
 const te=t.filter(x=>x.inst===i&&x.target&&x.recs.length);out.push({k:'tempo',name:'Tempo',score:te.length?avg(te.map(x=>Math.min(1,Math.max(...x.recs.map(q=>q.bpm))/x.target)*100)):null,detail:te.length?te.map(x=>`${x.name} ${Math.max(...x.recs.map(q=>q.bpm))}/${x.target}`).slice(0,3).join(' · '):'',go:['tempo']});
 const ry=r.filter(x=>x.type==='rythme'&&x.inst===i).slice(-10);out.push({k:'rythme',name:'Mise en place rythmique',score:ry.length?avg(ry.map(x=>x.score)):null,detail:ry.length?`écart moyen ${Math.round(avg(ry.map(x=>Math.abs(x.mean))))} ms, régularité ±${Math.round(avg(ry.map(x=>x.std)))} ms`:'',go:['micro','mRyt']});
 const qs=await quizScores(),qv=Object.values(qs);out.push({k:'oreille',name:'Oreille et théorie (tous instruments)',score:qv.length?avg(qv.map(x=>x.score)):null,detail:qv.length?Object.entries(qs).map(([c,x])=>`${QN[c]} niv. ${x.lvl}`).join(' · '):'',go:['oreille'],qs});
 return {comps:out,j,t,r,best}}
const LV=[[25,'Débutant'],[50,'Intermédiaire'],[75,'Avancé'],[101,'Expert']];
let sugGo=null;
async function drawBilan(){syncInst();const {comps,j,t,r,best}=await components(inst),meas=comps.filter(c=>c.score!=null),tot=meas.length?avg(meas.map(c=>c.score)):null;
 $('#bLevel').innerHTML=tot==null?'<p class="lvl"><b>À découvrir</b><span>Fais quelques exercices pour obtenir ton niveau.</span></p>':`<div class="lvl"><b style="color:var(--acc)">${LV.find(([v])=>tot<v)[1]}</b><span>${Math.round(tot)}/100 · ${meas.length} indicateur${meas.length>1?'s':''} sur ${comps.length}</span></div><div class="gbar" style="margin-top:8px;height:14px"><i style="width:${tot}%"></i></div>`;
 $('#bComp').innerHTML=comps.map(c=>`<div class="comp"><div class="ct"><span>${c.name}</span><span>${c.score==null?'<span style="color:var(--mute);font-weight:400">pas encore mesuré</span>':Math.round(c.score)+'/100'}</span></div><div class="gbar"><i style="width:${c.score||0}%;background:${c.score==null?'var(--acc)':col(c.score)}"></i></div>${c.detail?`<small>${esc(c.detail)}</small>`:''}</div>`).join('');
 // suggestion du jour : indicateur jamais mesuré, sinon le plus faible (variation selon le jour)
 const un=comps.filter(c=>c.score==null),pick=un.length?un[new Date().getDate()%un.length]:comps.slice().sort((a,b)=>a.score-b.score)[0];let txt='';
 if(pick.k==='pratique')txt=`Fais une séance de ${goal(inst)} minutes avec le minuteur et note ce que tu as travaillé.`;
 else if(pick.k==='justesse'){const js=r.filter(x=>x.type==='justesse'&&x.inst===inst),last={};js.forEach(x=>last[x.note]=x);const w=Object.values(last).sort((a,b)=>a.score-b.score).slice(0,2).map(x=>nname(x.note,[3,8,10].includes(x.note%12)));txt=w.length?`Travaille la justesse sur 5 notes tenues, en commençant par tes notes les plus faibles : ${w.join(' et ')}.`:'Fais l\'exercice de justesse sur 5 notes tenues de ton registre médium.'}
 else if(pick.k==='gammes'){const sc='Majeure',k=KEYS.find(k=>!(best[sc+'|'+k.pc]>=90))||KEYS[0];txt=`Joue la gamme de ${k.name} majeure au micro${inst==='Saxophone'?' (tonalité écrite)':''}, en montant et en descendant.`}
 else if(pick.k==='tempo'){const te=t.filter(x=>x.inst===inst&&x.target).map(x=>[x,x.recs.length?Math.max(...x.recs.map(q=>q.bpm)):0]).sort((a,b)=>a[1]/a[0].target-b[1]/b[0].target)[0];txt=te?`Monte le tempo de « ${te[0].name} » avec l'entraînement progressif : ${te[1]?`il te manque ${te[0].target-te[1]} BPM`:'note ton premier tempo'}.`:'Ajoute un exercice ou un morceau avec un objectif de tempo, puis note le tempo que tu tiens.'}
 else if(pick.k==='rythme')txt='Fais l\'exercice de mise en place rythmique à 80 BPM en croches, métronome coupé après le décompte.';
 else{const qs=pick.qs||{},cats=Object.keys(QN),w=cats.find(c=>!qs[c])||cats.sort((a,b)=>qs[a].score-qs[b].score)[0];txt=`Fais une série de 10 questions en ${QN[w].toLowerCase()}.`;pick.go=['oreille',null,w]}
 $('#bSug').textContent=txt;sugGo=pick.go;
 // aujourd'hui
 const today=dayKey(Date.now()),tm=j.filter(s=>s.inst===inst&&dayKey(s.start)===today).reduce((a,s)=>a+s.min,0),wk=j.filter(s=>s.inst===inst&&Date.now()-s.start<7*DAY).reduce((a,s)=>a+s.min,0),ex=r.filter(x=>dayKey(x.date)===today).length;
 $('#bToday').innerHTML=[[fmtMin(tm)+' / '+fmtMin(goal(inst)),'Pratique du jour'],[streak(j)+' j','Série en cours'],[fmtMin(wk),'Sur 7 jours'],[ex,'Exercices notés aujourd\'hui']].map(([v,l])=>`<div class="tile">${l}<b>${v}</b></div>`).join('');
 // répertoire
 let sc=[];try{sc=(await scoresAll()).filter(x=>x.inst===inst||(!INS.includes(x.inst)))}catch(e){}
 const cnt=k=>sc.filter(x=>x.status===k).length;$('#bRep').innerHTML=sc.length?`<div class="grid">${Object.entries(ST).map(([k,l])=>`<div class="tile">${l}<b>${cnt(k)}</b></div>`).join('')}</div><div class="slist" style="margin-top:10px">${sc.filter(x=>x.time).sort((a,b)=>b.time-a.time).slice(0,5).map(x=>`<div class="si"><div><b>${esc(x.name)}</b><small>${x.status?ST[x.status]+' · ':''}⏱ ${M.fmtDur(x.time)} de lecture</small></div></div>`).join('')}</div><p class="note">Change le statut d'une partition depuis la liseuse (menu « Statut »).</p>`:'<p class="note">Aucune partition pour cet instrument. Importe-les dans l\'onglet Partitions.</p>'}
$('#bGo').onclick=()=>{if(!sugGo)return;const [p,a,cat]=sugGo;if(cat){qcat=cat;store.set('pg.qcat',cat)}goto(p,a);if(p==='journal'&&!TM)setTimeout(()=>$('#jStart').focus(),100)};
/* export / import */
$('#bExp').onclick=async()=>{const data={format:'musique-progres',version:1,date:new Date().toISOString(),reglages:{},donnees:{}};
 try{for(let k=0;k<localStorage.length;k++){const key=localStorage.key(k);if(key.startsWith('pg.')&&key!=='pg.timer')data.reglages[key]=localStorage.getItem(key)}}catch(e){}
 const withRec=$('#bExpRec').checked;for(const s of STORES){let rows=await all(s);if(s==='prises'){if(!withRec)continue;rows=await Promise.all(rows.map(async p=>({...p,blob:await new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.readAsDataURL(p.blob)})})))}data.donnees[s]=rows}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download=`musique-progression-${dayKey(Date.now())}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 $('#bMsg').textContent='✓ Fichier exporté. Garde-le dans un endroit sûr (Drive, e-mail…).'};
$('#bImp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const d=JSON.parse(await f.text());if(d.format!=='musique-progres')throw 0;let n=0;
  for(const s of STORES){for(const row of d.donnees[s]||[]){if(!row||!row.id)continue;if(s==='prises'&&typeof row.blob==='string')row.blob=await (await fetch(row.blob)).blob();await put(s,row);n++}}
  for(const [k,v] of Object.entries(d.reglages||{}))if(k.startsWith('pg.')&&k!=='pg.timer')store.set(k,v);
  $('#bMsg').textContent=`✓ ${n} éléments importés.`;drawBilan()}catch(err){$('#bMsg').textContent='Ce fichier n\'est pas une sauvegarde de progression valide.'}};
$('label[for=bImp]').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#bImp').click()}};

/* ---------- démarrage ---------- */
addEventListener('musique-sync',()=>refresh());
syncInst();fillMicro();syncQ();setPanel(panel);tick();
})();
