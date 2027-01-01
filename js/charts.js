'use strict';
/* ---------- charts: published numbers and your own records only, nothing simulated ---------- */
const withStats=()=>SCHOOLS.map(s=>({s,g:num(fv(s,'medianGPA')??fv(s,'meanGPA')),m:num(fv(s,'medianMCAT')??fv(s,'meanMCAT'))})).filter(d=>d.g&&d.m);
const chart=(w,h,label,body)=>`<svg class="viz" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
const txt=(x,y,t,cls='',anchor='start')=>`<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${esc(t)}</text>`;
const tip=t=>`<title>${esc(t)}</title>`;

/* how you like your charts: saved with your other settings */
const YOU={Rose:'#e0457b',Tangerine:'#ee6c2b',Violet:'#8b63e6',Cyan:'#12a3bd',Gold:'#d99a00'};
const PANELS={plot:'GPA and MCAT',who:'Who enrolls',narrow:'How it narrows',crowd:'How crowded',band:'National band'};
const chartPrefs=()=>({show:'all',names:'this',scale:'fit',avg:false,you:'Rose',hide:[],...(prefs().chart||{})});
const setChart=p=>setPrefs({chart:{...chartPrefs(),...p}});
let PICK=null,WHATIF={};
const SHOW={all:['All schools',()=>true],list:['My list',s=>rec(s.id).list],east:['East Coast',s=>s.east],urban:['Urban',s=>s.urban]};

/* one dot per school, never per applicant */
function plotSvg(sid){
  const c=chartPrefs(),every=withStats(),d=every.filter(x=>x.s.id===sid||SHOW[c.show][1](x.s)),p=profile();
  const me={g:+p.gpa,m:+p.mcat},what={g:+WHATIF.g||me.g,m:+WHATIF.m||me.m},moved=me.g&&me.m&&(what.g!==me.g||what.m!==me.m);
  const avg=c.avg?[['PA matriculants',DB_DATA.matriculants.pa],['U.S. matriculants',DB_DATA.matriculants.us]].map(([t,a])=>({t,g:a.gpa,m:a.mcat})):[];
  const all=[...d,...avg,...(me.g&&me.m?[me,what]:[])];
  if(!all.length)return '<p>No school in this filter has published both figures.</p>';
  const W=760,H=430,L=46,B=40,T=30,R=18,full=c.scale==='full';
  const x0=full?3:Math.floor(Math.min(...all.map(a=>a.g))*10-.2)/10,y0=full?495:Math.floor((Math.min(...all.map(a=>a.m))-1)/5)*5,y1=full?528:Math.ceil((Math.max(...all.map(a=>a.m))+1)/5)*5;
  const X=g=>L+(g-x0)/(4.02-x0)*(W-L-R),Y=m=>H-B-(m-y0)/(y1-y0)*(H-B-T);
  const dia=(x,y,r)=>`M${x} ${y-r}l${r} ${r}-${r} ${r}-${r}-${r}z`;
  const boxes=[];   // names are placed only where they don't collide
  const name=(x,y,t,force)=>{const w=t.length*7.2,left=x+w+14>W,bx=left?x-w-12:x+12,box=[bx,y-9,bx+w,y+5];
    if(!force&&boxes.some(b=>box[0]<b[2]&&box[2]>b[0]&&box[1]<b[3]&&box[3]>b[1]))return '';
    boxes.push(box);return txt(left?x-12:x+12,y+4,t,'name',left?'end':'start')};
  let o='';
  for(let m=Math.ceil(y0/5)*5;m<=y1;m+=5)o+=`<line class="grid" x1="${L}" x2="${W-R}" y1="${Y(m)}" y2="${Y(m)}"/>`+txt(L-9,Y(m)+4,m,'tick','end');
  for(let g=Math.round(x0*10);g<=40;g+=full?2:1)o+=txt(X(g/10),H-B+19,(g/10).toFixed(1),'tick','middle');
  o+=txt(W-R,H-4,'GPA','tick','end')+txt(4,13,'MCAT','tick');
  if(me.g&&me.m){const x=X(what.g),y=Y(what.m);o+=`<line class="cross" x1="${L}" x2="${W-R}" y1="${y}" y2="${y}"/><line class="cross" x1="${x}" x2="${x}" y1="${T}" y2="${H-B}"/>`}
  let names='';
  avg.forEach(a=>boxes.push([X(a.g)-7,Y(a.m)-7,X(a.g)+7,Y(a.m)+7]));
  if(me.g&&me.m)names+=name(X(me.g),Y(me.m),'You',true);
  if(moved)names+=name(X(what.g),Y(what.m),'What if',true);
  const here=d.find(x=>x.s.id===sid);
  if(here)names+=name(X(here.g),Y(here.m),label(here.s),true);
  o+=d.map(a=>{const cls=a.s.id===sid?'here':rec(a.s.id).list?'mine':'other',x=X(a.g),y=Y(a.m);
    return `<g class="dot${PICK===a.s.id?' picked':''}" data-act="pick" data-id="${a.s.id}" data-tip="${esc(`${label(a.s)}|GPA ${a.g} · MCAT ${a.m}`)}" tabindex="0" role="button" aria-label="${esc(`${label(a.s)}, GPA ${a.g}, MCAT ${a.m}`)}"><circle class="hit" cx="${x}" cy="${y}" r="13"/><circle class="${cls}" cx="${x}" cy="${y}" r="${cls==='here'?8.5:6}"/></g>`}).join('');
  o+=avg.map(a=>`<g data-tip="${esc(`${a.t}, average|GPA ${a.g} · MCAT ${a.m}`)}"><rect class="avg" x="${X(a.g)-5.5}" y="${Y(a.m)-5.5}" width="11" height="11" rx="2"/></g>`+'').join('');
  if(c.names!=='this')names+=d.filter(a=>a.s.id!==sid&&(c.names==='all'||rec(a.s.id).list)).map(a=>name(X(a.g),Y(a.m),label(a.s))).join('');
  if(me.g&&me.m)o+=`<g data-tip="${esc(`You|GPA ${me.g} · MCAT ${me.m}`)}"><circle class="halo" cx="${X(me.g)}" cy="${Y(me.m)}" r="17"/><path class="you" d="${dia(X(me.g),Y(me.m),10)}"/></g>`;
  if(moved)o+=`<path class="whatif" d="${dia(X(what.g),Y(what.m),10)}" data-tip="${esc(`What if|GPA ${what.g} · MCAT ${what.m}`)}"/>`;
  const atOrBelow=d.filter(a=>a.g<=what.g&&a.m<=what.m).length;
  return chart(W,H,'Published GPA and MCAT by school, with yours marked',o+names)+
    (me.g&&me.m?`<p class="readout">${moved?'With those numbers you would be':'You are'} at or above both published figures at <b>${atOrBelow} of ${d.length}</b> schools shown.</p>`:'<p class="readout">Add your GPA and MCAT under Profile &amp; backup to see your point.</p>');
}
function pickCard(){
  const a=withStats().find(x=>x.s.id===PICK),p=profile();
  if(!a)return '<p class="soft pickhint">Press any dot to see that school beside you.</p>';
  const gap=(mine,ref,d)=>{if(!mine)return '';const v=+(mine-ref).toFixed(d);return v===0?'same as yours':`yours is ${Math.abs(v)} ${v>0?'higher':'lower'}`};
  return `<div class="pickcard"><div><h3>${esc(label(a.s))}</h3><small>${esc(a.s.city)}, ${a.s.st}</small></div><div><b>${a.g}</b><small>GPA, ${gap(+p.gpa,a.g,2)}</small></div><div><b>${a.m}</b><small>MCAT, ${gap(+p.mcat,a.m,1)}</small></div><span class="row"><button data-act="addlist" data-id="${a.s.id}">${rec(a.s.id).list?'Remove from list':'Add to list'}</button><a class="btn" href="#school-${a.s.id}">Open school</a></span></div>`;
}
const seg=(key,cur,opts)=>`<span class="seg">${opts.map(([v,t])=>`<button data-act="copt" data-k="${key}" data-v="${v}" aria-pressed="${String(cur)===String(v)}">${t}</button>`).join('')}</span>`;
function statsPlot(s){
  const c=chartPrefs(),p=profile(),sid=s?.id||'';
  const slide=(k,t,min,max,step)=>`<label class="slide"><span>${t} <b id="w_${k}">${WHATIF[k]||p[k==='g'?'gpa':'mcat']}</b></span><input type="range" id="wif_${k}" data-wif="${k}" data-sid="${sid}" min="${min}" max="${max}" step="${step}" value="${WHATIF[k]||p[k==='g'?'gpa':'mcat']}"></label>`;
  return `<div class="controls"><label>Show ${seg('show',c.show,Object.entries(SHOW).map(([k,v])=>[k,v[0]]))}</label><label>Names ${seg('names',c.names,[['this',s?'This school':'Only you'],['list','My list'],['all','All']])}</label><label>Scale ${seg('scale',c.scale,[['fit','Close up'],['full','Full']])}</label>
    <button class="chip" data-act="copt" data-k="avg" data-v="${c.avg?'':'1'}" aria-pressed="${!!c.avg}">Matriculant averages</button>
    <label>Your colour <span class="swatches">${Object.entries(YOU).map(([n,h])=>`<button data-act="copt" data-k="you" data-v="${n}" aria-pressed="${c.you===n}" aria-label="${n}" style="--c:${h}"></button>`).join('')}</span></label></div>
    <div id="plotsvg">${plotSvg(sid)}</div>
    <div class="legend"><span><i class="k you"></i>You</span>${s?'<span><i class="k here"></i>This school</span>':''}<span><i class="k mine"></i>On your list</span><span><i class="k other"></i>Other schools</span>${c.avg?'<span><i class="k avg"></i>Matriculant average</span>':''}</div>
    ${pickCard()}
    ${p.gpa&&p.mcat?`<details class="whatbox" ${WHATIF.g||WHATIF.m?'open':''}><summary>Try different numbers</summary><div class="row">${slide('g','GPA',3,4,.01)}${slide('m','MCAT',495,528,1)}<button class="quiet" data-act="wreset">Reset</button></div><small>Only moves a marker here. Your profile is not changed.</small></details>`:''}
    <p><small>Each dot is a school’s published mean or median (${withStats().length} schools have both), from whichever class year it labels.${s&&!withStats().some(x=>x.s.id===sid)?` ${esc(label(s))} has not published both, so it is not marked.`:''}</small></p>`;
}
function hundred(s){
  const a=s.a1,out=Math.round(a.matOOS),mine=s.st===profile().state;
  let o='';
  for(let i=0;i<100;i++){const inState=i>=out;o+=`<circle class="${inState===mine?'here':'other'}" cx="${11+(i%20)*22}" cy="${11+Math.floor(i/20)*22}" r="8" data-tip="${inState?'In-state':'Out-of-state'}"/>`}
  const yours=mine?100-out:out;
  o=o.replace(/<circle class="here"/,'<circle class="me"');
  return chart(440,110,`${yours} of 100 matriculants come from your group`,o)+`<p><span class="key here"></span><b>${yours} of every 100</b> matriculants were ${mine?'in-state, like you':'from out of state, like you'}. <small>The coloured ring marks your group.</small><br><span class="key other"></span>${100-yours} were ${mine?'out-of-state':'in-state'}.</p>`;
}
function narrowing(s){
  const a=s.a1,raw=String(fv(s,'interviews')||''),m=raw.match(/([\d,]{3,})(?= (?:applicants )?(?:interviewed|invited))|(?:About|Around) ([\d,]+) (?:invited|interviewed)/i);
  const iv=m?num(m[1]||m[2]):null;
  const row=(t,n,sub)=>`<div class="narrow"><span>${t}</span><div><i style="width:${Math.max(.8,100*n/a.apps)}%"></i></div><b>${n.toLocaleString()}</b><small>${sub}</small></div>`;
  return row('Applied',a.apps,'AAMC, 2025 entry')+(iv?row('Interviewed',iv,'School site, its labelled year'):`<div class="narrow"><span>Interviewed</span><small class="missing">No count published here</small></div>`)+row('Enrolled',a.mat,'AAMC, 2025 entry')+
    `<p><small>Offers are not in any table used here.${iv?' The interview count may describe a different year from the other two.':''}</small></p>`;
}
function crowd(s){
  const d=SCHOOLS.filter(x=>x.a1?.mat).map(x=>({x,v:x.a1.apps/x.a1.mat})),here=d.find(a=>a.x.id===s.id);
  const max=Math.ceil(Math.max(...d.map(a=>a.v))/20)*20,W=560,X=v=>12+v/max*(W-24),bins={};
  let o='',top=0;
  const dots=d.sort((a,b)=>a.v-b.v).map(a=>{const k=Math.round(X(a.v)/9),n=bins[k]=(bins[k]||0)+1;top=Math.max(top,n);return {...a,cx:k*9,n}});
  const H=top*8.5+44,base=H-24;
  o+=`<line class="grid" x1="8" x2="${W-8}" y1="${base}" y2="${base}"/>`;
  for(let v=0;v<=max;v+=20)o+=txt(X(v),H-7,v,'tick','middle');
  o+=dots.map(a=>`<circle class="${a.x.id===s.id?'here':'other'}" cx="${a.cx}" cy="${base-a.n*8.5+2}" r="${a.x.id===s.id?6:4}" data-tip="${esc(`${label(a.x)}|${Math.round(a.v)} applications per student enrolled`)}"/>`).join('');
  return chart(W,H,'Applications per matriculant at every school',o)+`<p><small><span class="key here"></span>${esc(label(s))}: about <b>${Math.round(here.v)}</b> applications for each student who enrolled. The other dots are the remaining ${d.length-1} schools.</small></p>`;
}
/* AAMC Table A-23: national, every MD school together */
function grid(){
  const g=DB_DATA.grid,p=profile(),mc=+p.mcat,gp=+p.gpa;
  const bands=['Greater than 3.79','3.60-3.79','3.40-3.59','3.20-3.39','3.00-3.19'],cols=[3,4,5,6,7,8,9];
  const col=mc>517?9:[486,490,494,498,502,506,510,514,518].findIndex(c=>mc<c),row=gp?bands.findIndex((b,i)=>gp>=[3.795,3.595,3.395,3.195,2.995][i]):-1;
  return `<div class="scroll"><table class="heat"><thead><tr><th>GPA \\ MCAT</th>${cols.map(c=>`<th>${g.cols[c]}</th>`).join('')}</tr></thead><tbody>${bands.map((b,i)=>`<tr><th>${b.replace('Greater than ','Above ')}</th>${cols.map(c=>{const v=g.rows[b][c],me=i===row&&c===col;return `<td style="--v:${typeof v==='number'?v:0}%" class="${me?'me':''}"${me?' aria-label="Your band"':''}>${typeof v==='number'?Math.round(v):'—'}</td>`}).join('')}</tr>`).join('')}</tbody></table></div>
  <p><small>Percent of applicants accepted to at least one MD school, 2023-24 to 2025-26. The outlined cell is your band. This is every school combined, not your odds at any one. ${link('https://www.aamc.org/media/86721/download?attachment','AAMC Table A-23')}</small></p>`;
}
function schoolCharts(s){
  const c=chartPrefs(),on=k=>!c.hide.includes(k),panel=(k,cls,body)=>on(k)?`<section class="panel ${cls}"><h2>${k==='plot'?'Where you sit':k==='band'?'Your band, nationally':PANELS[k]}</h2>${body}</section>`:'';
  return `<div class="row chips showbar"><small>Charts</small>${Object.entries(PANELS).map(([k,t])=>`<button data-act="cpanel" data-k="${k}" aria-pressed="${on(k)}">${t}</button>`).join('')}</div><div class="cols" style="--you:${YOU[c.you]}">
  ${panel('plot','s12',statsPlot(s))}
  ${s.a1?panel('who','s5',hundred(s))+panel('narrow','s7',narrowing(s))+panel('crowd','s12',crowd(s)):'<section class="panel s12"><h2>Who enrolls</h2><p>AAMC’s 2025-26 table has no row for this program.</p></section>'}
  ${panel('band','s12',grid())}</div>`;
}
const listPlot=()=>`<section class="panel" style="margin-top:18px;--you:${YOU[chartPrefs().you]}"><h2>Where you sit</h2>${statsPlot(null)}</section>`;

const CHART_ACT={
  copt:b=>{const {k,v}=b.dataset;setChart({[k]:k==='avg'?!!v:v});render()},
  cpanel:b=>{const h=chartPrefs().hide,k=b.dataset.k;setChart({hide:h.includes(k)?h.filter(x=>x!==k):[...h,k]});render()},
  pick:b=>{PICK=PICK===b.dataset.id?null:b.dataset.id;render()},
  wreset:()=>{WHATIF={};render()}
};
document.addEventListener('input',e=>{
  const d=e.target.dataset;if(!d?.wif)return;
  WHATIF[d.wif]=+e.target.value;$('#w_'+d.wif).textContent=e.target.value;$('#plotsvg').innerHTML=plotSvg(d.sid);
});
document.addEventListener('keydown',e=>{const g=e.target.closest?.('g[data-act]');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();CHART_ACT[g.dataset.act](g)}});
/* one quiet tooltip for every mark */
const tipBox=document.body.appendChild(Object.assign(document.createElement('div'),{id:'tip',hidden:true}));
document.addEventListener('pointermove',e=>{
  const m=e.target.closest?.('[data-tip]');tipBox.hidden=!m;if(!m)return;
  const [a,b]=m.dataset.tip.split('|');tipBox.innerHTML=b?`<b>${esc(a)}</b><br>${esc(b)}`:esc(a);
  tipBox.style.left=Math.min(e.clientX+14,innerWidth-tipBox.offsetWidth-8)+'px';tipBox.style.top=Math.max(8,e.clientY-tipBox.offsetHeight-12)+'px';
});
addEventListener('hashchange',()=>{PICK=null;WHATIF={};tipBox.hidden=true});

/* ---------- your cycle, from application to acceptance ---------- */
function cycleFlow(){
  const L={};
  const add=(a,b)=>{L[a+'>'+b]=(L[a+'>'+b]||0)+1};
  let n=0;
  for(const s of SCHOOLS){
    const r=rec(s.id),seen=new Set([...(r.history||[]).map(h=>h.status),r.status]),has=(...x)=>x.some(y=>seen.has(y));
    const iv=has('Interview invited','Interview completed','Waitlisted','Accepted');
    const sent=iv||!!r.secSent||has('Secondary submitted','Application complete');
    const got=sent||has('Secondary received','Secondary in progress');
    if(!(got||has('Primary submitted','Rejected')))continue;
    n++;
    const now=r.status,end=now==='Rejected'?'Rejected':now==='Withdrawn'?'Withdrawn':null;
    if(!got){add('Applied',end||'No secondary yet');continue}
    add('Applied','Secondary');
    if(!sent){add('Secondary',end||'Still writing');continue}
    add('Secondary','Submitted');
    if(!iv){add('Submitted',end||'Waiting to hear');continue}
    add('Submitted','Interview');
    add('Interview',now==='Accepted'?'Accepted':now==='Waitlisted'?'Waitlisted':end||'Awaiting decision');
  }
  if(!n)return '<section class="panel"><h2>Your cycle</h2><p>This draws itself as you go. Mark a school “Primary submitted” and its path starts here: secondary, interview, decision.</p></section>';
  const links=Object.entries(L).map(([k,v])=>{const [a,b]=k.split('>');return {a,b,v}});
  const COL={Applied:0,Secondary:1,Submitted:2,Interview:3,Accepted:4,Waitlisted:4,'Awaiting decision':4};
  const ORDER=['Applied','Secondary','Submitted','Interview','Accepted','Waitlisted','Awaiting decision','Waiting to hear','Still writing','No secondary yet','Rejected','Withdrawn'];
  const N={};
  for(const l of links){for(const k of [l.a,l.b])N[k]??={k,in:0,out:0,oy:0,iy:0};N[l.a].out+=l.v;N[l.b].in+=l.v}
  for(const l of links)if(!(l.b in COL))COL[l.b]=COL[l.a]+1;
  /* a drop-off name reached from two stages sits after the later one */
  for(const l of links)COL[l.b]=Math.max(COL[l.b],COL[l.a]+1);
  const W=900,H=340,k=(H-100)/n,used=[];
  const nodes=Object.values(N).sort((a,b)=>ORDER.indexOf(a.k)-ORDER.indexOf(b.k));
  for(const d of nodes){const c=COL[d.k];d.v=Math.max(d.in,d.out);d.h=Math.max(3,d.v*k);d.x=10+c*((W-150)/4);d.y=used[c]??20;used[c]=d.y+d.h+30}
  const tone=b=>b==='Accepted'?'win':['Rejected','Withdrawn','No secondary yet','Still writing'].includes(b)?'lost':['Waiting to hear','Awaiting decision','Waitlisted'].includes(b)?'wait':'on';
  links.sort((p,q)=>ORDER.indexOf(p.b)-ORDER.indexOf(q.b));
  const paths=links.map(l=>{
    const a=N[l.a],b=N[l.b],w=l.v*k,y=a.y+a.oy,z=b.y+b.iy,x=a.x+8,m=(x+b.x)/2;a.oy+=w;b.iy+=w;
    return `<path class="flow ${tone(l.b)}" d="M${x} ${y}C${m} ${y} ${m} ${z} ${b.x} ${z}v${w}C${m} ${z+w} ${m} ${y+w} ${x} ${y+w}z">${tip(`${l.a} to ${l.b}: ${l.v}`)}</path>`}).join('');
  const marks=nodes.map(d=>`<rect class="node ${tone(d.k)}" x="${d.x}" y="${d.y}" width="8" height="${d.h}" rx="3"/>`+txt(d.x+14,d.y+Math.max(12,d.h/2),d.k,'name')+txt(d.x+14,d.y+Math.max(12,d.h/2)+15,d.v,'tick')).join('');
  return `<section class="panel"><h2>Your cycle</h2>${chart(W,Math.max(H,...used),`Application flow for ${n} schools`,paths+marks)}
    <div class="scroll"><details><summary>As a table</summary><table><thead><tr><th>From</th><th>To</th><th>Schools</th></tr></thead><tbody>${links.map(l=>`<tr><td>${l.a}</td><td>${l.b}</td><td>${l.v}</td></tr>`).join('')}</tbody></table></details></div>
    <p><small>Built from the status history on each school. A school you reject or withdraw from shows at the last stage it reached.</small></p></section>`;
}
