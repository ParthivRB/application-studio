'use strict';
/* ---------- essays: the primary, each school's secondaries, and reusable themes ---------- */
const THEMES={'Why this school':/why|mission|our (school|program)|interest in|at (our|the)/i,'Diversity and community':/divers|communit|background|different from|upbringing|identity/i,'Challenge and resilience':/challeng|adversit|obstacle|difficult|setback|fail/i,'Research':/research|scholarly|investigat/i,'Health equity and service':/equity|inequit|underserved|disparit|service|conditions of their life/i,'Gap year and timeline':/gap|growth year|since (college|graduation|submitting)|this year/i,'Teamwork and leadership':/team|leader|collaborat/i,'Asking for help and feedback':/help|feedback|mistake/i,'Anything else':/additional|anything else|further information|concerning/i};
const tagPrompt=t=>Object.entries(THEMES).filter(([,r])=>r.test(t)).map(([k])=>k);
const COMMON={'Why this school':'What draws you to our program, and what would you contribute?','Diversity and community':'What in your background will add to our community?','Challenge and resilience':'Describe a challenge you faced and what you learned.','Gap year and timeline':'What will you be doing between submitting and matriculating?','Health equity and service':'Describe your experience with an underserved community.','Anything else':'Is there anything else we should know?'};
const ESTAT=['Idea','Drafting','Revising','Final'];
/* tab: which desk. sel: the piece open in the editor ("id" or "id:field"). view: an old draft being compared. */
let ESS={tab:'primary',sel:null,sid:null,side:'history',view:null,ref:null};

const essays=()=>Store.all('essay');
const isCore=e=>!e.sid&&(e.core||/^Core answer:/.test(e.title));
const coreTheme=e=>e.core||(e.themes||[])[0];
function openDoc(sel){
  const [id]=sel.split(':'),d=Store.get(id);if(!d)return;
  ESS.sel=sel;ESS.view=null;ESS.ref=null;
  if(d.type==='exp'||!d.sid)ESS.tab=d.type==='essay'&&isCore(d)?'themes':'primary';
  else{ESS.tab='secondary';ESS.sid=d.sid}
}
function newEssay(part){
  const id=uid('essay');
  Store.set(id,{type:'essay',kind:'Secondary',title:'Untitled',sid:'',prompt:'',text:'',limit:'',unit:'characters',themes:[],status:'Drafting',versions:[],...part});
  openDoc(id);return id;
}
function limitFrom(text){const m=String(text).replace(/,/g,'').match(/(\d+)\s*(word|char)/i);return m?{limit:+m[1],unit:m[2].toLowerCase()==='word'?'words':'characters'}:{}}
/* what the editor is writing: an essay, or an activity description held on the experience itself */
function target(){
  const [id,field='text']=(ESS.sel||'').split(':'),d=Store.get(id);
  if(!d)return null;
  if(d.type==='exp')return {id,field,d,text:d[field]||'',limit:field==='mmeText'?LIMITS.mme:LIMITS.activity,unit:'characters',title:d.title};
  return {id,field:'text',d,text:d.text||'',limit:+d.limit||0,unit:d.unit||'characters',title:d.title};
}
const used=(text,unit)=>unit==='words'?words(text):text.length;
const countLine=t=>{const u=used(t.text,t.unit);
  return `<span>${t.text.length.toLocaleString()} characters · ${words(t.text).toLocaleString()} word${words(t.text)===1?'':'s'}</span><span class="${t.limit&&u>t.limit?'over-limit':''}">${t.limit?(u>t.limit?`${u-t.limit} ${t.unit} over the ${t.limit} limit`:`${(t.limit-u).toLocaleString()} ${t.unit} left of ${t.limit.toLocaleString()}`):'No limit set'}</span>`};
const gauge=(text,limit,unit='characters')=>{const u=used(text,unit);
  return `<div class="gauge${limit&&u>limit?' over':''}"><i style="width:${limit?Math.min(100,100*u/limit):u?100:0}%"></i></div><small class="${limit&&u>limit?'over-limit':''}">${u.toLocaleString()}${limit?' of '+(+limit).toLocaleString():''} ${unit}</small>`};
const pill=st=>`<span class="tag ${st==='Final'?'good':st==='Revising'?'historical':st==='Drafting'?'warn':'unpublished'}">${st}</span>`;
const clip=(t,n=150)=>t.length>n?t.slice(0,n).trimEnd()+'…':t;

/* ---------- drafts: every piece keeps its own history ---------- */
const history=t=>(t.d.versions||[]).filter(v=>v.field===t.field);
function snapshot(t,name){
  const v=t.d.versions||[],last=history(t).at(-1);
  if(!t.text.trim())return false;
  if(last?.text===t.text){
    if(!name||last.name)return false;
    Store.patch(t.id,{versions:v.map(x=>x.at===last.at&&x.field===t.field?{...x,name}:x)});return true;
  }
  const all=[...v,{at:Date.now(),field:t.field,text:t.text,...(name?{name}:{})}];
  let spare=all.filter(x=>!x.name).length-40;   // named drafts are never trimmed
  Store.patch(t.id,{versions:all.filter(x=>x.name||spare--<=0)});return true;
}
/* word-level comparison of an old draft with what is on the page now */
function diff(a,b){
  const x=a.split(/(\s+)/),y=b.split(/(\s+)/),n=x.length,m=y.length;
  const L=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)L[i][j]=x[i]===y[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
  let i=0,j=0,out='',del='',add='';
  const flush=()=>{if(del.trim())out+=`<del>${esc(del)}</del>`;if(add)out+=add.trim()?`<ins>${esc(add)}</ins>`:esc(add);del=add=''};
  while(i<n||j<m){
    if(i<n&&j<m&&x[i]===y[j]){if(!x[i].trim()&&(del||add)){del+=x[i];add+=y[j]}else{flush();out+=esc(x[i])}i++;j++}
    else if(j>=m||(i<n&&L[i+1][j]>=L[i][j+1]))del+=x[i++];
    else add+=y[j++];
  }
  flush();return out;
}
const stamp=at=>new Date(at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});

/* ---------- reuse: a copy per school, never a shared text ---------- */
const STOP=new Set('about that this with your will have from what would please describe tell share how why you our the and for are was were been their they them than then into also other which when where school medical medicine'.split(' '));
const keys=t=>new Set((t.toLowerCase().match(/[a-z]{4,}/g)||[]).filter(w=>!STOP.has(w)));
function similar(prompt,themes,exclude,sid){
  const k=keys(prompt||'');
  return essays().filter(e=>e.id!==exclude&&e.text?.trim()&&(!sid||e.sid!==sid)).map(e=>{
    const shared=(e.themes||[]).filter(x=>themes.includes(x)&&x!=='Anything else').length;
    const o=keys(e.prompt||''),hit=[...k].filter(w=>o.has(w)).length,ratio=k.size&&o.size?hit/(k.size+o.size-hit):0;
    return {e,score:shared*2+ratio*5+(e.status==='Final'?.3:0)};
  }).filter(r=>r.score>=1.5).sort((a,b)=>b.score-a.score).map(r=>r.e);
}
const where=e=>e.sid&&BY[e.sid]?label(BY[e.sid]):isCore(e)?'Core answer':e.kind==='Personal statement'?'Personal statement':'Your draft';
/* schools named in the text that are not the one this essay is for */
function strays(t){
  if(t.d.type!=='essay'||!t.d.sid)return [];
  const ids=new Set([...listed().map(s=>s.id),...essays().map(e=>e.sid).filter(Boolean)]);ids.delete(t.d.sid);
  const own=label(BY[t.d.sid]).toLowerCase();
  return [...ids].map(id=>BY[id]&&label(BY[id])).filter(n=>n&&n.length>2&&!own.includes(n.toLowerCase())&&new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}\\b`,'i').test(t.text));
}

/* ---------- primary ---------- */
const acts=()=>Store.all('exp').filter(e=>e.include).sort((a,b)=>(a.order??99)-(b.order??99)||CATS.indexOf(a.cat)-CATS.indexOf(b.cat)||a.title.localeCompare(b.title));
const reorder=list=>list.forEach((e,i)=>{if(e.order!==i)Store.patch(e.id,{order:i})});
function pieceCard(e,limit){
  return `<li><div class="grow"><b>${esc(e.title)}</b> ${pill(e.status)}<p class="excerpt">${e.text?esc(clip(e.text,220)):'Nothing written yet.'}</p><div class="measure">${gauge(e.text||'',limit||+e.limit,e.unit)}</div></div><button data-act="open" data-sel="${e.id}">${e.text?'Keep writing':'Start writing'}</button></li>`;
}
function primaryDesk(){
  const es=essays(),ps=es.filter(e=>e.kind==='Personal statement'),other=es.filter(e=>!e.sid&&!isCore(e)&&e.kind!=='Personal statement');
  const inc=acts(),bench=Store.all('exp').filter(e=>!e.include),mme=inc.filter(e=>e.mme).length,done=inc.filter(e=>e.desc?.trim()).length;
  const row=(e,i)=>`<li data-act-row="${e.id}"><div class="slot">${i+1}</div><div class="grow"><b>${esc(e.title)}</b> ${e.mme?'<span class="tag warn">Most meaningful</span>':''}<br><small>${esc(e.cat)}${e.org?' · '+esc(e.org):''} · ${+e.hoursDone?(+e.hoursDone).toLocaleString()+' hours':'no hours yet'}</small>
    <div class="writes"><button class="write" data-act="open" data-sel="${e.id}:desc"><span>Description</span>${gauge(e.desc||'',LIMITS.activity)}</button>${e.mme?`<button class="write" data-act="open" data-sel="${e.id}:mmeText"><span>Most meaningful</span>${gauge(e.mmeText||'',LIMITS.mme)}</button>`:''}</div></div>
    <div class="tools"><button class="quiet" data-act="amove" data-id="${e.id}" data-d="-1" aria-label="Move ${esc(e.title)} up" ${i?'':'disabled'}>↑</button><button class="quiet" data-act="amove" data-id="${e.id}" data-d="1" aria-label="Move ${esc(e.title)} down" ${i<inc.length-1?'':'disabled'}>↓</button><button class="quiet" data-act="amme" data-id="${e.id}" aria-pressed="${!!e.mme}">Most meaningful</button><button class="quiet" data-act="edit" data-type="exp" data-id="${e.id}">Edit details</button><button class="quiet" data-act="ainc" data-id="${e.id}">Take off</button></div></li>`;
  return `<section class="panel"><div class="row between"><h2>Personal statement</h2>${ps.length?'':'<button class="primary" data-act="newps">Start personal statement</button>'}</div><ul class="list pieces">${ps.map(e=>pieceCard(e,+e.limit||LIMITS.ps)).join('')||'<li>One statement, 5,300 characters, sent to every school.</li>'}</ul></section>
  <section class="panel" style="margin-top:18px"><div class="row between"><h2>Work and activities</h2><button class="primary" data-act="add" data-type="exp">Add activity</button></div>
    <p class="soft">${inc.length} of 15 slots filled, ${mme} of 3 most meaningful, ${done} description${done===1?'':'s'} written. The order here is the order in your AMCAS export.</p>
    ${inc.length>15||mme>3?'<p class="note">AMCAS allows 15 activities and 3 most meaningful. Take some off.</p>':''}
    <ol class="list slots">${inc.map(row).join('')||'<li>No activities on your application yet.</li>'}</ol></section>
  ${bench.length?`<section class="panel tint-sage" style="margin-top:18px"><h2>Not on your application</h2><ul class="list">${bench.map(e=>`<li><div class="grow"><b>${esc(e.title)}</b><br><small>${esc(e.cat)}${e.org?' · '+esc(e.org):''}</small></div><button class="quiet" data-act="edit" data-type="exp" data-id="${e.id}">Edit details</button><button data-act="ainc" data-id="${e.id}">Put on application</button></li>`).join('')}</ul></section>`:''}
  <section class="panel" style="margin-top:18px"><div class="row between"><h2>Other statements</h2><button data-act="newother">New statement</button></div><ul class="list pieces">${other.map(e=>pieceCard(e)).join('')||'<li>Optional primary statements, such as the disadvantaged or institutional action explanations, go here.</li>'}</ul></section>`;
}

/* ---------- secondaries: one desk per school ---------- */
function schoolPieces(sid){
  const mine=essays().filter(e=>e.sid===sid),pub=BY[sid].prompts||[],taken=new Set();
  const out=pub.map((q,i)=>{const e=mine.find(x=>x.prompt===q.text&&!taken.has(x.id));if(e)taken.add(e.id);return {e,q,i}});
  return out.concat(mine.filter(e=>!taken.has(e.id)).map(e=>({e})));
}
function secondaryDesk(){
  const ids=[...new Set([...listed().map(s=>s.id),...essays().map(e=>e.sid).filter(id=>BY[id])])];
  if(!ids.length)return '<section class="panel"><h2>No schools yet</h2><p>Add schools to your list and each one gets its own essay folder here.</p><a class="btn primary" href="#list">Build your list</a></section>';
  const info=ids.map(id=>{const p=schoolPieces(id);return {id,s:BY[id],r:rec(id),p,fin:p.filter(x=>x.e?.status==='Final').length,begun:p.filter(x=>x.e).length}})
    .sort((a,b)=>(a.r.secDue||'9999').localeCompare(b.r.secDue||'9999')||label(a.s).localeCompare(label(b.s)));
  const cur=info.find(x=>x.id===ESS.sid)||info[0];ESS.sid=cur.id;
  const folders=info.map(x=>`<button data-act="esch" data-id="${x.id}" aria-pressed="${x.id===cur.id}"><b>${esc(label(x.s))}</b><span class="dots">${x.p.map(q=>`<i class="${q.e?q.e.status==='Final'?'fin':'on':''}"></i>`).join('')}</span><small>${x.p.length?`${x.fin} of ${x.p.length} final`:'no prompts yet'}${x.r.secDue?' · due '+fmt(x.r.secDue,{month:'short',day:'numeric'}):''}</small></button>`).join('');
  const card=({e,q,i})=>{
    const prompt=e?e.prompt:q.text,themes=e?e.themes||[]:tagPrompt(q.text);
    const like=(!e||!e.text?.trim())?similar(prompt,themes,e?.id,cur.id).slice(0,2):[];
    const lim=e?{limit:+e.limit,unit:e.unit}:limitFrom(q.limit);
    return `<article class="prompt${e?'':' blank'}"><div class="row between"><h3>${esc(e?e.title:`Prompt ${i+1}`)}</h3>${pill(e?e.status:'Idea')}</div>
      <p class="q">${prompt?esc(prompt):'<span class="soft">No prompt pasted yet.</span>'}</p>
      ${e?.text?`<p class="excerpt">${esc(clip(e.text,200))}</p><div class="measure">${gauge(e.text,lim.limit,lim.unit)}</div>`:lim.limit?`<small>Limit ${lim.limit.toLocaleString()} ${lim.unit}</small>`:q?.limit?`<small>${esc(q.limit)}</small>`:''}
      <div class="row" style="margin-top:10px">${e?`<button class="primary" data-act="open" data-sel="${e.id}">${e.text?'Keep writing':'Start writing'}</button>`:`<button class="primary" data-act="draft" data-id="${cur.id}" data-i="${i}">Write from scratch</button>`}${themes.map(t=>`<span class="tag">${t}</span>`).join('')}</div>
      ${like.length?`<div class="like"><small>You've answered something similar. Start from a copy:</small>${like.map(o=>`<button data-act="copyfrom" data-src="${o.id}" data-sid="${cur.id}" ${e?`data-into="${e.id}"`:`data-i="${i}"`}>${esc(where(o))}: ${esc(clip(o.title,34))}</button>`).join('')}</div>`:''}</article>`;
  };
  return `<div class="desk"><nav class="folders" aria-label="Schools">${folders}</nav><div>
    <div class="row between" style="margin-bottom:12px"><div><h2>${esc(label(cur.s))}</h2><small><a href="#school-${cur.id}">School page</a>${cur.r.received?' · secondary received '+fmt(cur.r.received):''}</small></div><span class="row"><button data-act="secdate" data-id="${cur.id}">${cur.r.secDue?'Due '+fmt(cur.r.secDue):'Set due date'}</button><button class="primary" data-act="newprompt" data-id="${cur.id}">Add a prompt</button></span></div>
    ${cur.s.prompts?.length?`<p class="note">The listed prompts were published for 2026-27. Check them against your own secondary. ${link(cur.s.promptsUrl,'Source')}</p>`:''}
    ${cur.p.map(card).join('')||'<section class="panel"><p>No published prompts for this school. When the secondary arrives, paste each prompt in with “Add a prompt”.</p></section>'}</div></div>`;
}

/* ---------- themes: one core answer, many separate school versions ---------- */
function themesDesk(){
  const es=essays(),open_=listed().flatMap(s=>schoolPieces(s.id).filter(x=>!x.e).map(x=>({sid:s.id,themes:tagPrompt(x.q.text)})));
  const rows=Object.keys(THEMES).map(t=>{
    const core=es.filter(e=>isCore(e)&&coreTheme(e)===t),school=es.filter(e=>e.sid&&(e.themes||[]).includes(t)),waiting=open_.filter(p=>p.themes.includes(t));
    return {t,core,school,waiting,n:school.length+waiting.length};
  }).sort((a,b)=>b.n-a.n);
  return `<p class="soft">Write one core answer for a theme, then start each school's essay from a copy of it. Copies are separate: editing one never changes another. Themes are matched by keywords, so check them.</p>
  <div class="themes">${rows.map(({t,core,school,waiting,n})=>`<section class="panel"><div class="row between"><h2>${t}</h2><small>${n?`${n} school prompt${n===1?'':'s'}`:'none yet'}</small></div>
    <div class="core">${core.map(e=>`<button data-act="open" data-sel="${e.id}"><span>Core answer</span><small>${e.text?esc(clip(e.text,110)):'Nothing written yet'}</small></button>`).join('')||`<button data-act="core" data-t="${t}"><span>Write the core answer</span><small>${COMMON[t]||'A base you can adapt for each school.'}</small></button>`}</div>
    ${school.length?`<ul class="list">${school.map(e=>`<li><div class="grow"><b>${esc(where(e))}</b><br><small>${esc(clip(e.title,60))}</small></div>${pill(e.status)}<button class="quiet" data-act="open" data-sel="${e.id}">Open</button></li>`).join('')}</ul>`:''}
    ${waiting.length?`<p><small>Not started: ${[...new Set(waiting.map(w=>label(BY[w.sid])))].map(esc).join(', ')}</small></p>`:''}</section>`).join('')}</div>`;
}

/* ---------- the editor ---------- */
function editorDesk(t){
  const e=t.d,isEssay=e.type==='essay',h=history(t).slice().reverse();
  let back,siblings=[];
  if(!isEssay){back='Primary';siblings=acts().map(x=>[x.id+':'+t.field,x.title]).filter(([s])=>t.field==='desc'||Store.get(s.split(':')[0]).mme)}
  else if(e.sid){back=label(BY[e.sid]);siblings=schoolPieces(e.sid).filter(x=>x.e).map(x=>[x.e.id,x.e.title])}
  else back=isCore(e)?'Themes':'Primary';
  const at=siblings.findIndex(([s])=>s===ESS.sel),step=(d,txt)=>siblings[at+d]?`<button data-act="open" data-sel="${siblings[at+d][0]}" title="${esc(siblings[at+d][1])}">${txt}</button>`:'';
  const old=ESS.view&&h.find(v=>v.at===ESS.view),src=isEssay&&e.from&&Store.get(e.from);
  const others=isEssay?similar(e.prompt,e.themes||[],t.id,e.sid).slice(0,6):[],ref=ESS.ref&&Store.get(ESS.ref),wrong=strays(t);

  const paper=old?`<div class="paperpad compare"><div class="row between"><h2>${esc(old.name||'Autosaved')} · ${stamp(old.at)}</h2><span class="row"><button class="primary" data-act="restore" data-at="${old.at}">Restore this draft</button><button data-act="eview" data-at="">Back to writing</button></span></div><p><small>Compared with what's on the page now: <ins>added since</ins>, <del>removed since</del>.</small></p><div class="prose">${diff(old.text,t.text)}</div></div>`
    :`<div class="paperpad">${isEssay?`<input class="title" data-ef="title" id="etitle" value="${esc(e.title)}" aria-label="Title">`:`<h2>${esc(e.title)}</h2><small>${t.field==='mmeText'?'Most meaningful remarks':'Activity description'}</small>`}${isEssay&&e.prompt?`<p class="q">${esc(e.prompt)}</p>`:''}<textarea id="editor" aria-label="Draft text" placeholder="Start writing." spellcheck="true">${esc(t.text)}</textarea></div><div class="meter glass" id="meter">${countLine(t)}</div>`;

  const histPane=`<button class="primary" data-act="version">Save as draft</button><p><small>Autosaves are kept when you start editing and every few minutes. Named drafts are never trimmed.</small></p><ul class="list">${h.map(v=>`<li><div class="grow"><b>${esc(v.name||'Autosaved')}</b><br><small>${stamp(v.at)} · ${words(v.text)} words</small></div><button class="quiet" data-act="eview" data-at="${v.at}" aria-pressed="${ESS.view===v.at}">Compare</button>${v.name?'':`<button class="quiet" data-act="vname" data-at="${v.at}">Name</button>`}</li>`).join('')||'<li><small>No earlier drafts yet.</small></li>'}</ul>`;
  const reusePane=!isEssay?`<p class="soft">Your notes for this activity:</p><p class="pre">${esc([e.wins,e.outputs].filter(Boolean).join('\n\n')||'None yet. Add them under Edit details.')}</p>`
    :`${src?`<p class="note">Started from ${esc(where(src))}. The two are separate.</p>`:''}${ref?`<div class="refbox"><div class="row between"><b>${esc(where(ref))}</b><button class="quiet" data-act="eref" data-id="">Close</button></div><p class="pre">${esc(ref.text)}</p><button data-act="reuse" data-id="${ESS.ref}">Add a copy to the end</button></div>`:''}
      <ul class="list">${others.map(o=>`<li><div class="grow"><b>${esc(where(o))}</b><br><small>${esc(clip(o.title,46))}</small></div><button class="quiet" data-act="eref" data-id="${o.id}">Read</button></li>`).join('')||'<li><small>Essays with a shared theme show up here once they have text.</small></li>'}</ul>`;
  const detailPane=isEssay?`<label class="f">Status<select data-ef="status">${ESTAT.map(x=>`<option ${x===e.status?'selected':''}>${x}</option>`).join('')}</select></label>
      <label class="f">School<select data-ef="sid"><option value="">None</option>${listed().concat(e.sid&&!rec(e.sid).list?[BY[e.sid]]:[]).map(s=>`<option value="${s.id}" ${s.id===e.sid?'selected':''}>${esc(label(s))}</option>`).join('')}</select></label>
      <div class="row" style="flex-wrap:nowrap"><label class="f">Limit<input type="number" data-ef="limit" id="lim" value="${esc(e.limit)}"></label><label class="f">Unit<select data-ef="unit">${['characters','words'].map(x=>`<option ${x===e.unit?'selected':''}>${x}</option>`).join('')}</select></label></div>
      <label class="f">Prompt<textarea rows="5" data-ef="prompt" id="prompt">${esc(e.prompt)}</textarea></label>
      <div><small>Themes</small><div class="chips">${Object.keys(THEMES).map(x=>`<button data-act="theme-tag" data-t="${x}" aria-pressed="${(e.themes||[]).includes(x)}">${x}</button>`).join('')}</div></div>
      <div><button class="quiet danger" data-act="delessay">Delete this essay</button></div>`
    :`<p class="soft">${t.field==='mmeText'?'1,325 characters, per the AAMC Work and Activities page.':'700 characters is the commonly cited limit. It was not on the AAMC pages checked, so confirm it in AMCAS.'} Say what you did, what changed, and what you learned.</p><button data-act="edit" data-type="exp" data-id="${t.id}">Edit hours, dates and contact</button>`;
  const side=ESS.side;
  return `<div class="row between ebar"><button data-act="eback">Back to ${esc(back)}</button><span class="row">${isEssay?pill(e.status):''}${step(-1,'Previous')}${step(1,'Next')}</span></div>
  ${wrong.length?`<p class="note"><b>Check the school name.</b> This essay is for ${esc(label(BY[e.sid]))} but mentions ${wrong.map(esc).join(', ')}.</p>`:''}
  <div class="writing"><div>${paper}</div><aside class="panel"><div class="chips">${[['history',`Drafts (${h.length})`],['reuse',isEssay?'Similar essays':'My notes'],['details','Details']].map(([k,l])=>`<button data-act="eside" data-v="${k}" aria-pressed="${side===k}">${l}</button>`).join('')}</div><div class="pane">${side==='history'?histPane:side==='reuse'?reusePane:detailPane}</div></aside></div>`;
}

VIEWS.essays=()=>{
  const t=target();
  if(t)return editorDesk(t);
  ESS.sel=null;
  const es=essays(),sec=es.filter(e=>e.sid),fin=sec.filter(e=>e.status==='Final').length;
  return plate('Say it well once.',`${sec.length} secondary essay${sec.length===1?'':'s'} started, ${fin} final. Your primary, each school and your reusable themes have their own desk.`,'brain',{field:'var(--slate)',strip:'var(--sage)',imgStyle:'width:72%;right:4%;top:8%'})+
  `<div class="row chips tabs">${[['primary','Primary'],['secondary','Secondaries by school'],['themes','Reusable themes']].map(([k,l])=>`<button data-act="etab" data-v="${k}" aria-pressed="${ESS.tab===k}">${l}</button>`).join('')}</div>`+
  (ESS.tab==='secondary'?secondaryDesk():ESS.tab==='themes'?themesDesk():primaryDesk());
};

const go=()=>{if(location.hash==='#essays')render();else location.hash='essays'};
function startPrompt(sid,i){
  const s=BY[sid],q=s.prompts[i],old=essays().find(e=>e.sid===sid&&e.prompt===q.text);
  if(old){openDoc(old.id);return old.id}
  return newEssay({title:`${label(s)} secondary ${i+1}`,sid,prompt:q.text,themes:tagPrompt(q.text),...limitFrom(q.limit)});
}
const ESSAY_ACT={
  goessay:b=>{openDoc(b.dataset.id);go()},
  open:b=>{openDoc(b.dataset.sel);go();scrollTo(0,0)},
  etab:b=>{ESS.tab=b.dataset.v;render()},
  esch:b=>{ESS.sid=b.dataset.id;render()},
  eback:()=>{ESS.sel=ESS.view=ESS.ref=null;render()},
  eside:b=>{ESS.side=b.dataset.v;render()},
  eview:b=>{ESS.view=+b.dataset.at||null;render()},
  eref:b=>{ESS.ref=b.dataset.id||null;render()},
  draft:b=>{startPrompt(b.dataset.id,+b.dataset.i);go()},
  copyfrom:b=>{
    const {src,sid,into,i}=b.dataset,o=Store.get(src),id=into||startPrompt(sid,+i);
    openDoc(id);const t=target();snapshot(t);
    Store.patch(id,{text:o.text,from:src,status:'Drafting'});ESS.side='reuse';ESS.ref=null;go();
    toast(`Copied. Now make it about ${label(BY[sid])}.`);
  },
  newprompt:b=>{const id=b.dataset.id;form('Add a secondary prompt',[['prompt','Prompt, as the school words it','area'],['limit','Limit','number'],['unit','Unit','select',['characters','words']]],{unit:'characters'},o=>{if(!o.prompt.trim())return;const n=essays().filter(e=>e.sid===id).length+1;newEssay({...o,title:`${label(BY[id])} secondary ${n}`,sid:id,themes:tagPrompt(o.prompt)});location.hash='essays'})},
  newps:()=>{newEssay({kind:'Personal statement',title:'AMCAS personal statement',limit:LIMITS.ps});render()},
  newother:()=>{newEssay({kind:'Other statement',title:'Untitled statement'});render()},
  core:b=>{const t=b.dataset.t;newEssay({title:`Core answer: ${t}`,core:t,kind:'Other statement',prompt:COMMON[t]||'',themes:[t]});render()},
  'theme-tag':b=>{const t=target(),x=b.dataset.t,l=t.d.themes||[];Store.patch(t.id,{themes:l.includes(x)?l.filter(y=>y!==x):[...l,x]});render()},
  version:()=>{
    const t=target(),n=history(t).filter(v=>v.name).length+1;
    if(!t.text.trim()){toast('Write something first.');return}
    form('Save this draft',[['name','Name it','wide']],{name:`Draft ${n}`},o=>toast(snapshot(target(),o.name.trim()||`Draft ${n}`)?'Draft saved.':'This text is already saved as a named draft.'));
  },
  vname:b=>{const t=target(),at=+b.dataset.at;form('Name this draft',[['name','Name','wide']],{name:''},o=>{if(o.name.trim())Store.patch(t.id,{versions:t.d.versions.map(v=>v.at===at&&v.field===t.field?{...v,name:o.name.trim()}:v)})})},
  restore:b=>{const t=target(),v=history(t).find(x=>x.at==b.dataset.at);snapshot(t);Store.patch(t.id,{[t.field]:v.text});ESS.view=null;toast('Restored. The text you replaced is in drafts.');render()},
  reuse:b=>{const t=target(),o=Store.get(b.dataset.id);snapshot(t);Store.patch(t.id,{[t.field]:(t.text?t.text+'\n\n':'')+o.text});ESS.view=ESS.ref=null;render()},
  delessay:()=>{const id=ESS.sel,keep={...Store.get(id)};Store.remove(id);ESS.sel=null;toast('Essay deleted.',()=>Store.set(id,keep));render()},
  amove:b=>{const l=acts(),i=l.findIndex(e=>e.id===b.dataset.id),j=i+ +b.dataset.d;if(l[j]){[l[i],l[j]]=[l[j],l[i]];reorder(l);render()}},
  amme:b=>{const e=Store.get(b.dataset.id);if(!e.mme&&acts().filter(x=>x.mme).length>=3){toast('Three are already most meaningful. Unmark one first.');return}Store.patch(b.dataset.id,{mme:!e.mme});render()},
  ainc:b=>{const id=b.dataset.id,e=Store.get(id);
    if(!e.include&&acts().length>=15){toast('All 15 slots are full. Take one off first.');return}
    const before=acts().filter(x=>x.id!==id);
    Store.patch(id,{include:!e.include});
    reorder(e.include?before:[...before,{...Store.get(id),id}]);
    toast(e.include?'Taken off your application.':'Added to your application.',()=>Store.set(id,e));render()}
};
/* keep the text as it was before this sitting, then again every few minutes of typing */
let session={key:'',at:0};
function writeDraft(value){
  let t=target();const key=ESS.sel;
  if(session.key!==key||Date.now()-session.at>3e5){snapshot(t);session={key,at:Date.now()};t=target()}
  Store.patch(t.id,{[t.field]:value});$('#meter').innerHTML=countLine(target());
}
