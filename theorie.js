/* Boîte à outils musique — onglet Théorie
   Exercices de théorie musicale par séries de 10 questions, en quatre domaines :
   rythme, harmonie, oreille et lecture. Les résultats vont dans la même base que les progrès
   (type « quiz »), donc ils sont synchronisés et comptent dans le bilan de chaque instrument. */
(()=>{
const M=window.MA;if(!M||!M.progres)return;
const {$,$$,A,piano,store,opts,esc,LET,ACC,KEYS,keyOf,spell,SCG,CH,osmdLib,tabHooks,show}=M;
const P=M.progres;

document.head.insertAdjacentHTML('beforeend',`<style>
.tgrid[hidden]{display:none}.tgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin-bottom:14px}
.ttile{display:flex;flex-direction:column;gap:6px;text-align:left;background:var(--card,var(--bg));color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:14px 16px;font:inherit;cursor:pointer;min-height:118px}
.ttile:hover{border-color:var(--acc)}.ttile b{font:700 17px Archivo,system-ui,sans-serif}.ttile small{color:var(--mute);font-size:14px;line-height:1.35;flex:1}
.ttile .tl{display:flex;justify-content:space-between;font-size:13px;font-weight:600;color:var(--mute)}.ttile .tl em{font-style:normal;color:var(--ink)}
.ttile.lien{background:var(--soft);border-style:dashed}
.tqh{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.tqh h2{margin:0;flex:1;min-width:160px}
.dots10{display:flex;gap:5px;justify-content:center;margin:12px 0 4px}.dots10 i{width:12%;max-width:26px;height:8px;border-radius:4px;background:var(--soft)}
.dots10 i.ok{background:#1f9d55}.dots10 i.ko{background:#b3261e}.dots10 i.cur{background:var(--acc)}
.qans.big{grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}.qans.big .btn{padding:6px;background:#fff;min-height:70px}.qans.big .btn .osmd{width:100%;pointer-events:none}
.qans.big .btn.good{outline:4px solid #1f9d55;background:#fff}.qans.big .btn.wrong{outline:4px solid #b3261e;background:#fff}
.qq small{display:block;font-size:14px;font-weight:400;color:var(--mute);margin-top:4px}
.tres{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.tres .chip{font-size:13px}
@media(prefers-color-scheme:dark){body[data-tab=theorie]{--acc:#a68be0;--accInk:#160d26;--root:#a68be0}}
</style>`);

/* ---------- outils ---------- */
const rnd=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const col=s=>s>=80?'#1f9d55':s>=50?'#c8902a':'#b3261e';
const uniq=(ans,pool,n=4)=>{const s=new Set([ans]);for(const x of shuffle(pool.slice()))if(s.size<n)s.add(x);return shuffle([...s])};

/* ---------- rythme : figures (durées en douzièmes de noire) ---------- */
const FIG={
 'ronde':{u:48,type:'whole'},'blanche pointée':{u:36,type:'half',dot:1},'blanche':{u:24,type:'half'},'noire pointée':{u:18,type:'quarter',dot:1},
 'noire':{u:12,type:'quarter'},'croche pointée':{u:9,type:'eighth',dot:1},'croche':{u:6,type:'eighth'},'double-croche':{u:3,type:'16th'},
 'pause':{u:48,type:'whole',rest:1},'demi-pause':{u:24,type:'half',rest:1},'soupir':{u:12,type:'quarter',rest:1},'demi-soupir':{u:6,type:'eighth',rest:1},'quart de soupir':{u:3,type:'16th',rest:1}};
const ART={'ronde':'une','blanche pointée':'une','blanche':'une','noire pointée':'une','noire':'une','croche pointée':'une','croche':'une','double-croche':'une','pause':'une','demi-pause':'une','soupir':'un','demi-soupir':'un','quart de soupir':'un'};
const un=n=>ART[n]+' '+n;
const FRAC={0:'',3:'¼',4:'⅓',6:'½',8:'⅔',9:'¾'};
function temps(u){const e=Math.floor(u/12),r=u%12,f=FRAC[r];if(f==null)return u/12+' temps';if(!e)return f+(r===6?' temps':' de temps');return e+' temps'+(f?' '+f:'')}
const fig=n=>({...FIG[n],n});
const TRIO=[{u:4,type:'eighth',tup:'start'},{u:4,type:'eighth'},{u:4,type:'eighth',tup:'stop'}];

function noteEl(x){
 const d=x.u;let s=`<note>${x.rest?'<rest/>':'<pitch><step>B</step><octave>4</octave></pitch>'}<duration>${d}</duration><type>${x.type}</type>${x.dot?'<dot/>':''}`;
 if(x.tup!==undefined||x.u===4)s+='<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>';
 if(!x.rest)s+='<stem>up</stem>';
 if(x.tup==='start'||x.tup==='stop')s+=`<notations><tuplet type="${x.tup}" bracket="yes" show-number="actual"/></notations>`;
 return s+'</note>'}
/* mesures : tableau de listes de figures ; temps : [battements, unité] ou null (chiffrage caché) */
function rythmeXML(mesures,{temps:tm=null,armure=null,cle='perc'}={}){
 const att=`<attributes><divisions>12</divisions><key${armure==null?' print-object="no"><fifths>0</fifths>':`><fifths>${armure}</fifths>`}</key>${tm?`<time><beats>${tm[0]}</beats><beat-type>${tm[1]}</beat-type></time>`:'<time print-object="no"><beats>4</beats><beat-type>4</beat-type></time>'}${cle==='perc'?'<clef print-object="no"><sign>G</sign><line>2</line></clef>':'<clef><sign>G</sign><line>2</line></clef>'}</attributes>`;
 return`<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name print-object="no">x</part-name></score-part></part-list><part id="P1">${mesures.map((m,i)=>`<measure number="${i+1}">${i?'':att}${m.map(noteEl).join('')}</measure>`).join('')}</part></score-partwise>`}
async function dessiner(div,xml,zoom=1.2){const O=await osmdLib();const o=new O.OpenSheetMusicDisplay(div,{autoResize:false,backend:'svg',drawTitle:false,drawPartNames:false,drawMeasureNumbers:false,autoBeam:true,drawingParameters:'compacttight'});await o.load(xml);o.zoom=zoom;o.render();return o}

/* sons */
function bip(t,f,d,v=.25,type='triangle'){const c=A();if(!c)return;const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.setValueAtTime(v,t+Math.max(.012,d-.04));g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g).connect(c.destination);o.start(t);o.stop(t+d+.03)}
function jouerRythme(fs,bpm,decompte=4){const c=A();if(!c)return;const q=60/bpm,t0=c.currentTime+.15;
 for(let i=0;i<decompte;i++)bip(t0+i*q,i?1100:1500,.05,.18,'square');
 let t=t0+decompte*q;for(const x of fs){const d=x.u/12*q;if(!x.rest)bip(t,784,Math.max(.07,d*.82),.3);t+=d}}

/* cellules de dictée rythmique (une ou deux noires de long) */
const C=n=>FIG[n]?fig(n):null;
const CELL={
 1:[[['noire']],[['croche','croche']],[['blanche']],[['soupir']],[['noire','soupir']]],
 2:[[['noire pointée','croche']],[['croche pointée','double-croche']],[['demi-soupir','croche']],[['double-croche','double-croche','double-croche','double-croche']],[['croche','demi-soupir']]],
 3:[[['double-croche','double-croche','croche']],[['croche','double-croche','double-croche']],[['TRIO']],[['croche','noire','croche']],[['double-croche','croche','double-croche']]]};
const cellsFor=lv=>[1,2,3].filter(l=>l<=lv).flatMap(l=>CELL[l].map(c=>c[0]));
const cellU=c=>c.reduce((a,n)=>a+(n==='TRIO'?12:FIG[n].u),0);
const expand=cs=>cs.flatMap(c=>c.flatMap(n=>n==='TRIO'?TRIO.map(x=>({...x})):[fig(n)]));
function mesureAleatoire(lv,total=48){const pool=cellsFor(lv);let reste=total,out=[];let essais=0;
 while(reste>0&&essais++<200){const c=rnd(pool),u=cellU(c);if(u<=reste){out.push(c);reste-=u}}
 // au moins une cellule du niveau choisi
 if(lv>1&&!out.some(c=>CELL[lv].some(x=>x[0]===c))){const nv=CELL[lv].map(x=>x[0]).filter(c=>cellU(c)===12);if(nv.length){const i=out.findIndex(c=>cellU(c)===12);if(i>=0)out[i]=rnd(nv)}}
 return out}
const cle=cs=>cs.map(c=>c.join('+')).join('|');

/* ---------- harmonie ---------- */
const SUF={'Majeur':'','Mineur (m)':'m','7 (dominante)':'7','Maj7 (7M)':'7M','m7':'m7','m7♭5 (ø)':'m7♭5','Diminué (°)':'°','Augmenté (+)':'+','°7':'°7','sus4':'sus4'};
const ACL={1:['Majeur','Mineur (m)'],2:['Majeur','Mineur (m)','Diminué (°)','Augmenté (+)','7 (dominante)'],3:['Majeur','Mineur (m)','Diminué (°)','Augmenté (+)','7 (dominante)','Maj7 (7M)','m7','m7♭5 (ø)']};
const accordNotes=(k,ty)=>CH[ty].map(([s,st])=>spell(k,s,st).name);
const MAJ=[0,2,4,5,7,9,11],ROM=['I','II','III','IV','V','VI','VII'],FN=['tonique','sous-dominante','médiante','sous-dominante','dominante','relatif mineur','sensible'];
const QTRI=['','m','m','','','m','°'],QTET=['7M','m7','m7','7M','7','m7','m7♭5'];
const MAJN=['Do♭','Sol♭','Ré♭','La♭','Mi♭','Si♭','Fa','Do','Sol','Ré','La','Mi','Si','Fa♯','Do♯'],MINN=['La♭','Mi♭','Si♭','Fa','Do','Sol','Ré','La','Mi','Si','Fa♯','Do♯','Sol♯','Ré♯','La♯'];
const altLabel=f=>f===0?'Aucune altération':Math.abs(f)+(f>0?' dièse':' bémol')+(Math.abs(f)>1?'s':'');
const fifthsOf=k=>{const i=MAJN.indexOf(k.name);return i<0?null:i-7};
const tonaliteMaj=maxAlt=>rnd(KEYS.filter(k=>{const f=fifthsOf(k);return f!=null&&Math.abs(f)<=maxAlt}));

/* ---------- oreille ---------- */
const IVN={1:'Seconde mineure',2:'Seconde majeure',3:'Tierce mineure',4:'Tierce majeure',5:'Quarte juste',6:'Triton',7:'Quinte juste',8:'Sixte mineure',9:'Sixte majeure',10:'Septième mineure',11:'Septième majeure',12:'Octave'};
const IVL={1:[2,4,5,7,12],2:[2,3,4,5,7,9,12],3:[1,2,3,4,5,6,7,8,9,10,11,12]};
const CHL={1:['Majeur','Mineur (m)'],2:['Majeur','Mineur (m)','Diminué (°)','Augmenté (+)','7 (dominante)'],3:['Majeur','Mineur (m)','Diminué (°)','Augmenté (+)','7 (dominante)','Maj7 (7M)','m7','m7♭5 (ø)','°7','sus4']};
const SC=Object.assign({},...Object.values(SCG));
const GML={1:['Majeure','Mineure naturelle'],2:['Majeure','Mineure naturelle','Mineure harmonique','Mineure mélodique','Pentatonique majeure','Pentatonique mineure'],3:['Majeure','Mineure naturelle','Mineure harmonique','Mineure mélodique','Pentatonique majeure','Pentatonique mineure','Blues','Dorien','Mixolydien','Lydien','Phrygien']};

/* ---------- lecture ---------- */
const TRI=[['le sax alto',9,1],['le sax ténor',2,1],['la trompette en Si♭',2,1],['la clarinette en Si♭',2,2],['le sax baryton',9,2],['le cor en Fa',7,2],['la clarinette en La',3,3],['le sax soprano',2,2]];
const ACCN={0:0,7:1,5:1,2:2,10:2,9:3,3:3,4:4,8:4,11:5,1:5,6:6};
function noteXML(step,alter,oct,clef){return`<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name print-object="no">x</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key print-object="no"><fifths>0</fifths></key><time print-object="no"><beats>4</beats><beat-type>4</beat-type></time><clef><sign>${clef}</sign><line>${clef==='F'?4:2}</line></clef></attributes><note><pitch><step>${step}</step>${alter?`<alter>${alter}</alter>`:''}<octave>${oct}</octave></pitch><duration>4</duration><type>whole</type>${alter?`<accidental>${alter>0?'sharp':'flat'}</accidental>`:''}</note></measure></part></score-partwise>`}
function armureXML(f,clef='G'){return`<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name print-object="no">x</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>${f}</fifths></key><time print-object="no"><beats>4</beats><beat-type>4</beat-type></time><clef><sign>${clef}</sign><line>${clef==='F'?4:2}</line></clef></attributes><note><rest measure="yes"/><duration>4</duration></note></measure></part></score-partwise>`}

/* ---------- exercices ---------- */
const DOM=[['rythme','🥁 Rythme'],['harmonie','🎹 Harmonie'],['oreille','👂 Oreille'],['lecture','📖 Lecture']];
const EX={
 rv:{d:'rythme',n:'Valeurs de notes',desc:'Combien de temps dure une figure de note ou de silence (la noire vaut 1 temps).',
  o:[['n','Notes'],['s','Notes et silences']],
  gen(lv,o){
   if(lv<3){const pool=lv===1?['ronde','blanche','noire','croche','double-croche']:['ronde','blanche pointée','blanche','noire pointée','noire','croche pointée','croche','double-croche'];
    const rests=o==='s'?(lv===1?['pause','demi-pause','soupir','demi-soupir']:['pause','demi-pause','soupir','demi-soupir','quart de soupir']):[];
    const n=rnd(pool.concat(rests)),ans=temps(FIG[n].u),all=[...new Set(pool.concat(rests).map(x=>temps(FIG[x].u)))];
    return{xml:rythmeXML([[fig(n)]]),text:`Combien de temps dure ${ART[n]==='un'?'ce silence':'cette figure'} ?<small>${esc(n)}</small>`,ans,choices:uniq(ans,all)}}
   const pool=['blanche','noire pointée','noire','croche pointée','croche','double-croche'].concat(o==='s'?['soupir','demi-soupir']:[]);
   let fs=[],tri=Math.random()<.3;if(tri)fs=TRIO.map(x=>({...x}));const k=tri?1+Math.floor(Math.random()*2):2+Math.floor(Math.random()*2);for(let i=0;i<k;i++)fs.push(fig(rnd(pool)));
   shuffle(fs);if(tri){fs=fs.filter(x=>x.u!==4);fs.splice(Math.floor(Math.random()*(fs.length+1)),0,...TRIO.map(x=>({...x})))}
   const u=fs.reduce((a,x)=>a+x.u,0),ans=temps(u),pool2=[u-6,u-3,u+3,u+6,u-12,u+12,u+4,u-4].filter(x=>x>0&&FRAC[x%12]!=null).map(temps);
   return{xml:rythmeXML([fs]),text:'Quelle est la durée totale ?',ans,choices:uniq(ans,pool2)}}},
 rm:{d:'rythme',n:'Compléter la mesure',desc:'Trouve la figure qui manque pour remplir la mesure.',
  o:[['n','Avec une note'],['s','Avec un silence']],
  gen(lv,o){const sigs=lv===1?[[4,4],[3,4],[2,4]]:lv===2?[[4,4],[3,4],[2,4],[6,8]]:[[4,4],[3,4],[2,4],[6,8],[3,8],[12,8]];const ts=rnd(sigs),T=ts[0]*(ts[1]===4?12:6);
   const notes=lv===1?['ronde','blanche','noire','croche']:['ronde','blanche pointée','blanche','noire pointée','noire','croche','double-croche'];
   const rests={'ronde':'pause','blanche':'demi-pause','noire':'soupir','croche':'demi-soupir','double-croche':'quart de soupir'};
   const silence=o==='s';const cand=(silence?Object.values(rests):notes).filter(n=>FIG[n].u<T&&FIG[n].u>=(lv===1?6:3));
   const manque=rnd(cand),mu=FIG[manque].u;let reste=T-mu,fs=[];const fill=lv===1?['blanche','noire','croche']:ts[1]===8?['noire pointée','noire','croche']:['blanche','noire','croche','double-croche'];
   while(reste>0){const ok=fill.filter(n=>FIG[n].u<=reste);const n=ok.length?rnd(ok):'double-croche';fs.push(fig(n));reste-=FIG[n].u}
   shuffle(fs);
   const choix=uniq(un(manque),(silence?Object.values(rests):notes).filter(n=>n!==manque).map(un));
   return{xml:rythmeXML([fs],{temps:ts}),text:`Il manque ${silence?'un silence':'une note'} à la fin de la mesure : ${silence?'lequel':'laquelle'} ?<small>Mesure à ${ts[0]}/${ts[1]}</small>`,ans:un(manque),choices:choix}}},
 rd:{d:'rythme',n:'Dictée rythmique',desc:'Écoute une mesure à 4 temps après le décompte et retrouve le rythme écrit.',
  o:[['72','Lent (72)'],['90','Moyen (90)'],['110','Rapide (110)']],
  gen(lv,o){const bpm=+o||80,cs=mesureAleatoire(lv),key=cle(cs),vars=new Map([[key,cs]]);let essais=0;
   while(vars.size<(lv===1?3:4)&&essais++<100){const v=cs.slice(),i=Math.floor(Math.random()*v.length),u=cellU(v[i]),alt=cellsFor(lv).filter(c=>cellU(c)===u&&cle([c])!==cle([v[i]]));if(!alt.length)continue;v[i]=rnd(alt);vars.set(cle(v),v)}
   const list=shuffle([...vars.entries()]);const fs=expand(cs);
   return{text:'Écoute, puis choisis le rythme entendu.<small>4 clics de décompte, puis la mesure</small>',ans:key,choices:list.map(x=>x[0]),
    rendu:list.map(([k,v])=>[k,rythmeXML([expand(v)])]),play(){jouerRythme(fs,bpm)}}}},
 ac:{d:'harmonie',n:'Construction d\'accords',desc:'Les notes d\'un accord à partir de son nom, ou le nom à partir des notes.',
  o:[['mix','Les deux'],['dir','Nom → notes'],['inv','Notes → nom']],
  gen(lv,o){const tys=ACL[lv],ty=rnd(tys),racines=lv===1?KEYS.filter(k=>k.a===0):KEYS,k=rnd(racines),nm=k.name+SUF[ty],notes=accordNotes(k,ty).join(' – '),mode=o==='mix'?rnd(['dir','inv']):o;
   if(mode==='dir'){const autres=tys.filter(t=>t!==ty).map(t=>accordNotes(k,t).join(' – '));return{text:`Quelles sont les notes de <b>${esc(nm)}</b> ?`,ans:notes,choices:uniq(notes,autres)}}
   const autres=tys.filter(t=>t!==ty).map(t=>k.name+SUF[t]);return{text:`Quel accord forment ces notes ?<br><b>${esc(notes)}</b>`,ans:nm,choices:uniq(nm,autres),play(){CH[ty].forEach(([s],i)=>piano(48+k.pc+s,i*.05))},after:true}}},
 dg:{d:'harmonie',n:'Degrés et fonctions',desc:'Les accords de la gamme majeure : quel accord sur quel degré (I, IV, V…).',
  o:[['tri','Accords de 3 sons'],['tet','Accords de 4 sons (7e)']],
  gen(lv,o){const K=tonaliteMaj(lv===1?1:lv===2?3:7),qual=o==='tet'?QTET:QTRI,ac=ROM.map((r,d)=>spell(K,MAJ[d],d).name+qual[d]);
   const d=lv===1?rnd([0,3,4]):Math.floor(Math.random()*7),inv=lv===3&&Math.random()<.5;
   if(inv)return{text:`En <b>${K.name} majeur</b>, sur quel degré est l'accord <b>${esc(ac[d])}</b> ?`,ans:ROM[d],choices:lv===3?ROM.slice():uniq(ROM[d],ROM)};
   return{text:`En <b>${K.name} majeur</b>, quel accord est sur le degré <b>${ROM[d]}</b> ?<small>${FN[d]}</small>`,ans:ac[d],choices:uniq(ac[d],ac)}}},
 ar:{d:'harmonie',n:'Armures',desc:'Le nombre de dièses ou de bémols de chaque tonalité, et la tonalité d\'une armure.',
  o:[['maj','Tonalités majeures'],['min','Tonalités mineures'],['mix','Les deux']],
  gen(lv,o){const max=lv===1?3:lv===2?5:7,f=Math.floor(Math.random()*(2*max+1))-max,mode=o==='mix'?rnd(['maj','min']):o,names=mode==='maj'?MAJN:MINN,ton=names[f+7]+(mode==='maj'?' majeur':' mineur');
   if(lv===1||(lv===3&&Math.random()<.3)){const ans=altLabel(f),pool=[f-1,f+1,-f,f-2,f+2].filter(x=>Math.abs(x)<=7&&x!==f).map(altLabel);return{text:`Combien d'altérations à l'armure de <b>${ton}</b> ?`,ans,choices:uniq(ans,pool)}}
   const pool=[f-1,f+1,-f,f-2,f+2].filter(x=>Math.abs(x)<=7&&x!==f).map(x=>names[x+7]+(mode==='maj'?' majeur':' mineur'));
   return{xml:armureXML(f,lv===3&&Math.random()<.4?'F':'G'),text:`Quelle tonalité ${mode==='maj'?'majeure':'mineure'} ?`,ans:ton,choices:uniq(ton,pool),zoom:1.6}}},
 iv:{d:'oreille',n:'Intervalles',desc:'Reconnais l\'écart entre deux notes jouées.',
  o:[['asc','Montant'],['desc','Descendant'],['harm','Harmonique (ensemble)'],['mix','Mélangé']],
  gen(lv,o){const iv=rnd(IVL[lv]),r=rnd([52,53,55,57,58,60,62]),mode=o==='mix'?rnd(['asc','desc','harm']):o;
   return{text:`Quel intervalle ?<small>${({asc:'montant',desc:'descendant',harm:'harmonique'})[mode]}</small>`,ans:IVN[iv],choices:IVL[lv].map(i=>IVN[i]),play(){const a=r,b=mode==='desc'?r-iv:r+iv;if(mode==='harm'){piano(a);piano(b)}else{piano(a);piano(b,.75)}}}}},
 ch:{d:'oreille',n:'Accords à l\'oreille',desc:'Reconnais la couleur d\'un accord : majeur, mineur, septième…',
  o:[['plaq','Plaqué'],['arp','Arpégé']],
  gen(lv,o){const ty=rnd(CHL[lv]),r=rnd([48,50,52,53,55,57]),notes=CH[ty].map(([s])=>r+s);return{text:'Quel accord ?',ans:ty,choices:CHL[lv],play(){notes.forEach((m,i)=>piano(m,o==='arp'?i*.32:0))}}}},
 gm:{d:'oreille',n:'Gammes et modes',desc:'Reconnais une gamme jouée : majeure, mineures, pentatoniques, modes.',
  o:[['asc','Montante'],['both','Montante puis descendante']],
  gen(lv,o){const nm=rnd(GML[lv]),r=rnd([55,57,58,60,62]),st=SC[nm].map(([s])=>r+s).concat(r+12),seq=o==='both'?st.concat(st.slice(0,-1).reverse()):st;
   return{text:'Quelle gamme ?',ans:nm,choices:GML[lv],play(){seq.forEach((m,i)=>piano(m,i*.3))}}}},
 lec:{d:'lecture',n:'Lecture de notes',desc:'Nomme la note affichée sur la portée.',
  o:[['G','Clé de sol'],['F','Clé de fa'],['GF','Les deux clés']],
  defOpt:()=>{const i=store.get('pg.inst','');return i==='Basse'?'F':i==='Piano'?'GF':'G'},
  gen(lv,o){const clef=o==='GF'?rnd(['G','F']):o,rg=clef==='G'?(lv===1?[30,38]:[26,41]):(lv===1?[18,26]:[14,30]),d=rg[0]+Math.floor(Math.random()*(rg[1]-rg[0]+1)),l=d%7,oct=Math.floor(d/7),alt=lv===3&&Math.random()<.45?rnd([-1,1]):0;
   const name=LET[l]+ACC[alt],midi=12*(oct+1)+MAJ[l]+alt;let ch=LET.slice();if(lv===3){const s=new Set([name]);[LET[l]+ACC[-alt||1],LET[l]+ACC[alt?0:-1],LET[(l+1)%7]+ACC[alt],LET[(l+6)%7]+ACC[alt]].forEach(x=>s.size<4&&s.add(x));ch=shuffle([...s])}
   return{xml:noteXML('CDEFGAB'[l],alt,oct,clef),zoom:1.5,ans:name,choices:ch,play(){piano(midi)},after:true}}},
 tr:{d:'lecture',n:'Transposition',desc:'Passe d\'une tonalité en son réel à la tonalité écrite d\'un instrument transpositeur.',
  o:[['dir','Son réel → écrit'],['inv','Écrit → son réel'],['mix','Les deux']],
  gen(lv,o){const dir=o==='mix'?rnd(['dir','inv']):o,ins=rnd(TRI.filter(x=>x[2]<=lv)),maxAcc=lv===1?2:lv===2?4:6,k=rnd(KEYS.filter(x=>ACCN[x.pc]<=maxAcc)),res=keyOf(k.pc+(dir==='dir'?ins[1]:-ins[1])).name;
   return{text:dir==='dir'?`Morceau en <b>${k.name}</b> (son réel) :<br>dans quelle tonalité lit ${ins[0]} ?`:`${ins[0][0].toUpperCase()+ins[0].slice(1)} lit en <b>${k.name}</b> :<br>quelle est la tonalité en son réel ?`,ans:res,choices:uniq(res,KEYS.map(x=>x.name))}}}
};
const CATS=Object.keys(EX);

/* ---------- résultats ---------- */
const lvMax=c=>clamp(+store.get('pg.qmax.'+c,1)||1,1,3);
const lvCur=c=>Math.min(clamp(+store.get('pg.ql.'+c,1)||1,1,3),lvMax(c));
async function scores(){const rs=(await P.all('resultats')).filter(r=>r.type==='quiz').sort((a,b)=>a.date-b.date),out={};
 for(const c of CATS){const mine=rs.filter(r=>r.cat===c);if(!mine.length)continue;const top=mine.filter(r=>r.level===Math.max(...mine.map(x=>x.level))).slice(-3),acc=avg(top.map(r=>r.ok/r.total)),lvl=top[0].level;
  out[c]={lvl,ul:lvMax(c),acc,n:mine.length,score:clamp((lvl-1)*33.3+acc*33.4,0,100)}}return out}

/* ---------- interface ---------- */
const sec=$('#p-theorie');
let dom=store.get('pg.tdom','rythme');if(!DOM.some(d=>d[0]===dom))dom='rythme';
sec.innerHTML=`<div class="card" id="tHead"><h2>Théorie musicale</h2><p class="sub">Des séries de 10 questions. Avec 9 bonnes réponses, le niveau suivant se débloque. Tes résultats apparaissent dans le tableau de bord (onglet Progrès).</p>
<nav class="subnav strip" id="tDom">${DOM.map(([v,t])=>`<button data-v="${v}" aria-pressed="${v===dom}">${t}</button>`).join('')}</nav></div>
<div class="tgrid" id="tList"></div>
<div class="card" id="tQuiz" hidden>
<div class="tqh"><button class="btn" id="tBack">← Exercices</button><h2 id="tTitle"></h2></div>
<p class="sub" id="tDesc"></p>
<div class="row"><select id="qLvl" aria-label="Niveau"></select><select id="qOpt" aria-label="Variante"></select></div>
<div class="dots10" id="qDots" aria-hidden="true"></div><p class="lbl" id="qScore" style="text-align:center;margin:0"></p>
<div class="qq" id="qQ"></div><div class="qans" id="qAns"></div>
<div class="tdir" id="qFb" style="text-align:center">&nbsp;</div>
<div class="row" style="justify-content:center"><button class="btn" id="qPlay" hidden>🔊 Réécouter</button><button class="btn pri" id="qNext">Commencer une série</button></div>
</div>`;

const Q={on:false,n:0,ok:0,cur:null,answered:false,res:[],cat:null,tok:0};
async function drawList(){$$('#tDom button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===dom));const s=await scores();
 let h=CATS.filter(c=>EX[c].d===dom).map(c=>{const x=s[c],e=EX[c];return`<button class="ttile" data-c="${c}"><b>${e.n}</b><small>${e.desc}</small><span class="tl"><span>${x?`Niveau ${x.lvl}`:'Pas encore fait'}</span><em>${x?Math.round(x.acc*100)+' %':''}</em></span><div class="gbar"><i style="width:${x?x.score:0}%;background:${x?col(x.score):'var(--acc)'}"></i></div></button>`}).join('');
 if(dom==='rythme')h+=`<button class="ttile lien" data-go="micro"><b>🎤 Mise en place au micro</b><small>Joue ou tape sur chaque temps : l'app mesure ton avance ou ton retard. Exercice noté par instrument, dans la page de ton instrument.</small><span class="tl"><span>Ouvrir →</span></span></button>`;
 if(dom==='lecture')h+=`<button class="ttile lien" data-go="gammes"><b>🎼 Mes gammes</b><small>Les gammes de ton instrument, en notes écrites et en sons réels, avec ton niveau de maîtrise. Dans la page de ton instrument.</small><span class="tl"><span>Ouvrir →</span></span></button>`;
 $('#tList').innerHTML=h}
$('#tDom').onclick=e=>{const b=e.target.closest('button');if(!b)return;dom=b.dataset.v;store.set('pg.tdom',dom);fermer();drawList()};
$('#tList').onclick=e=>{const b=e.target.closest('.ttile');if(!b)return;if(b.dataset.go){P.goto&&P.goto(b.dataset.go,b.dataset.go==='micro'?'mRyt':null);return}ouvrir(b.dataset.c)};
function ouvrir(c){Q.cat=c;const e=EX[c];$('#tTitle').textContent=e.n;$('#tDesc').textContent=e.desc;$('#tList').hidden=true;$('#tHead').hidden=true;$('#tQuiz').hidden=false;reset();syncQ();scrollTo({top:0,behavior:'smooth'})}
function fermer(){Q.on=false;Q.tok++;$('#tQuiz').hidden=true;$('#tList').hidden=false;$('#tHead').hidden=false}
$('#tBack').onclick=()=>{fermer();drawList()};
function syncQ(){const c=Q.cat;if(!c)return;const e=EX[c],ul=lvMax(c);
 $('#qLvl').innerHTML=[1,2,3].map(l=>`<option value="${l}" ${l>ul?'disabled':''}>Niveau ${l}${l>ul?' 🔒':''}</option>`).join('');$('#qLvl').value=String(lvCur(c));
 $('#qOpt').innerHTML=opts(e.o,store.get('pg.qo.'+c,e.defOpt?e.defOpt():e.o[0][0]));$('#qOpt').hidden=e.o.length<2;
 $('#qDots').innerHTML=Array.from({length:10},(_,i)=>`<i class="${Q.res[i]===true?'ok':Q.res[i]===false?'ko':Q.on&&i===Q.n?'cur':''}"></i>`).join('');
 $('#qScore').textContent=Q.on?`Question ${Math.min(Q.n+1,10)} sur 10 · ${Q.ok} bonne${Q.ok>1?'s':''} réponse${Q.ok>1?'s':''}`:''}
$('#qLvl').onchange=e=>{store.set('pg.ql.'+Q.cat,e.target.value);reset();syncQ()};
$('#qOpt').onchange=e=>{store.set('pg.qo.'+Q.cat,e.target.value);if(Q.on){reset();syncQ()}};
function reset(){Q.on=false;Q.n=Q.ok=0;Q.res=[];Q.cur=null;Q.tok++;$('#qQ').innerHTML='Touche « Commencer une série ».';$('#qAns').innerHTML='';$('#qAns').className='qans';$('#qFb').innerHTML='&nbsp;';$('#qPlay').hidden=true;$('#qNext').textContent='Commencer une série'}
async function ask(){if(Q.loading)return;Q.loading=true;try{await ask_()}catch(e){console.error(e);$('#qQ').textContent='Question impossible à afficher, passe à la suivante.'}finally{Q.loading=false}}
async function ask_(){const tok=++Q.tok;Q.answered=false;$('#qFb').innerHTML='&nbsp;';const q=Q.cur=EX[Q.cat].gen(+$('#qLvl').value,$('#qOpt').value);$('#qPlay').hidden=!q.play||q.after;
 if(q.xml){$('#qQ').innerHTML=`<div>${q.text?`<div style="margin-bottom:8px">${q.text}</div>`:''}<div class="osmd"></div></div>`;await dessiner($('#qQ .osmd'),q.xml,q.zoom||1.3)}else $('#qQ').innerHTML=`<div>${q.text}</div>`;
 if(tok!==Q.tok)return;
 const big=!!q.rendu;$('#qAns').className='qans'+(big?' big':'');
 $('#qAns').innerHTML=q.choices.map((c,i)=>`<button class="btn" data-c="${esc(c)}" aria-label="${big?'Rythme '+(i+1):esc(c)}">${big?'<div class="osmd"></div>':esc(c)}</button>`).join('');
 if(big){const bs=$$('#qAns button');for(let i=0;i<q.rendu.length;i++){if(tok!==Q.tok)return;await dessiner(bs[i].querySelector('.osmd'),q.rendu[i][1],1)}}
 if(q.play&&!q.after)setTimeout(()=>{if(tok===Q.tok)q.play()},200);syncQ();$('#qNext').textContent='Passer'}
$('#qPlay').onclick=()=>Q.cur&&Q.cur.play&&Q.cur.play();
$('#qAns').onclick=e=>{const b=e.target.closest('button');if(!b||!Q.cur||Q.answered||!Q.on)return;Q.answered=true;const ok=b.dataset.c===Q.cur.ans;Q.res[Q.n]=ok;Q.n++;if(ok)Q.ok++;
 b.classList.add(ok?'good':'wrong');if(!ok)$$('#qAns button').forEach(x=>{if(x.dataset.c===Q.cur.ans)x.classList.add('good')});
 $('#qFb').innerHTML=ok?'<span class="good-t">✓ Bravo</span>':`<span class="bad-t">✗ ${Q.cur.rendu?'La bonne réponse est encadrée en vert':'C\'était : '+esc(Q.cur.ans)}</span>`;
 if(Q.cur.after&&Q.cur.play)Q.cur.play();if(Q.cur.play&&!Q.cur.after)$('#qPlay').hidden=false;
 syncQ();if(Q.n>=10){fin();return}$('#qNext').textContent='Question suivante';if(ok){const t=Q.tok;setTimeout(()=>{if(t===Q.tok&&Q.answered&&Q.on&&Q.n<10)ask()},900)}};
$('#qNext').onclick=()=>{if(Q.loading)return;if(!Q.on){Q.on=true;Q.n=Q.ok=0;Q.res=[];ask();return}if(!Q.answered){Q.res[Q.n]=false;Q.n++;syncQ();if(Q.n>=10){fin();return}}ask()};
async function fin(){const c=Q.cat,lv=+$('#qLvl').value;Q.on=false;Q.tok++;await P.saveResult({type:'quiz',inst:'',cat:c,level:lv,ok:Q.ok,total:10,score:Q.ok*10});
 let msg=`Série terminée : <b>${Q.ok}/10</b>.`;const ul=lvMax(c);
 if(Q.ok>=9&&lv===ul&&ul<3){store.set('pg.qmax.'+c,ul+1);store.set('pg.ql.'+c,ul+1);msg+=`<br>🎉 Niveau ${ul+1} débloqué !`}else if(Q.ok>=9&&lv<3)msg+='<br>Passe au niveau suivant !';else if(Q.ok>=9)msg+='<br>Excellent, niveau maximum !';else if(Q.ok<=5)msg+='<br>Refais une série à ce niveau.';
 $('#qQ').innerHTML=`<div>${msg}</div>`;$('#qAns').innerHTML='';$('#qAns').className='qans';$('#qPlay').hidden=true;$('#qNext').textContent='Nouvelle série';syncQ()}

tabHooks.push(t=>{if(t==='theorie'){if($('#tQuiz').hidden)drawList();else syncQ()}else if(Q.on){Q.tok++}});
if(document.body.dataset.tab==='theorie')drawList();
addEventListener('musique-sync',()=>{if(document.body.dataset.tab==='theorie'&&$('#tQuiz').hidden)drawList()});

M.theorie={scores,cats:()=>CATS.slice(),domains:()=>DOM.map(([d,n])=>[d,n,CATS.filter(c=>EX[c].d===d)]),name:c=>EX[c]?EX[c].n:c,open(c){location.hash='theorie';show('theorie');if(c&&EX[c]){dom=EX[c].d;store.set('pg.tdom',dom);drawList();ouvrir(c)}}};
})();
