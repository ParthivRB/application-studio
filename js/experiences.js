'use strict';
/* ---------- experiences: totals, timeline, dated sessions and the people behind them ---------- */
let XTAB='overview';
const GROUPS_X=[['Shadowing',['Shadowing']],['Clinical',['Clinical volunteering','Clinical employment']],['Volunteering',['Nonclinical volunteering']],['Research',['Research']],['Teaching and leadership',['Teaching and tutoring','Leadership','Extracurricular']]];
const hrs=n=>(Math.round(n*100)/100).toLocaleString('en-US',{maximumFractionDigits:2});
const sum=l=>l.reduce((a,e)=>a+(+e.hoursDone||0),0);
const exps=()=>Store.all('exp');
const sessions=()=>exps().flatMap(e=>(e.log||[]).map((l,i)=>({...l,i,e}))).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
const firstDate=e=>[e.start,...(e.log||[]).map(l=>l.at)].filter(Boolean).sort()[0];

function overview(){
  const all=exps(),counted=all.filter(e=>!e.nocount),off=all.filter(e=>e.nocount),certs=Store.all('file').filter(f=>f.kind==='Certification');
  const groups=GROUPS_X.map(([t,cats])=>{const l=counted.filter(e=>cats.includes(e.cat)).sort((a,b)=>(+b.hoursDone||0)-(+a.hoursDone||0));return {t,l,total:sum(l)}});
  const row=(e,max)=>`<li><button class="xrow" data-act="edit" data-type="exp" data-id="${e.id}"><span class="xname">${esc(e.title)}<small>${esc(e.org||'')}</small></span><span class="xbar"><i style="width:${100*(+e.hoursDone||0)/max}%"></i></span><b>${+e.hoursDone?hrs(+e.hoursDone):'<small>add hours</small>'}</b></button></li>`;
  return `<div class="tiles">${groups.map(g=>`<div class="tile"><b>${g.total?hrs(g.total):'—'}</b><span>${g.t}</span><small>${g.l.length} ${g.l.length===1?'activity':'activities'}${g.l.length&&!g.total?', no hours yet':''}</small></div>`).join('')}</div>
  ${groups.filter(g=>g.l.length).map(g=>`<section class="panel xgroup"><div class="row between"><h2>${g.t}</h2><small>${g.total?hrs(g.total)+' hours':'no hours logged'}</small></div><ul>${g.l.map(e=>row(e,Math.max(1,...g.l.map(x=>+x.hoursDone||0)))).join('')}</ul></section>`).join('')||'<section class="panel"><h2>Nothing yet</h2><p>Add your first activity and it shows here.</p></section>'}
  <div class="cols">${certs.length?`<section class="panel s7"><h2>Certifications</h2><div class="chips" style="margin-top:12px">${certs.map(c=>`<button data-act="edit" data-type="file" data-id="${c.id}">${esc(c.title)}</button>`).join('')}</div></section>`:''}
  ${off.length?`<section class="panel s5"><h2>Not counted</h2><ul class="list">${off.map(e=>`<li><div class="grow"><b>${esc(e.title)}</b><br><small>${+e.hoursDone?hrs(+e.hoursDone)+' hours':'no hours'}</small></div><button class="quiet" data-act="edit" data-type="exp" data-id="${e.id}">Edit</button></li>`).join('')}</ul></section>`:''}</div>`;
}

function spans(){
  const now=day(),end=profile().submitTarget||now,rows=exps().filter(e=>!e.nocount&&firstDate(e));
  if(!rows.length)return '<section class="panel"><h2>No dates yet</h2><p>Give an activity a start date, or log a dated session, and it appears on the timeline.</p></section>';
  const t=d=>asDate(d).getTime(),lo=Math.min(...rows.map(e=>t(firstDate(e)))),hi=Math.max(t(end),t(now));
  const a=new Date(lo),from=new Date(a.getFullYear(),a.getMonth(),1).getTime();
  const W=900,L=270,R=14,X=v=>L+(v-from)/(hi-from)*(W-L-R);
  let o='',y=30;
  const body=GROUPS_X.map(([g,cats])=>{
    const l=rows.filter(e=>cats.includes(e.cat)).sort((p,q)=>firstDate(p).localeCompare(firstDate(q)));if(!l.length)return '';
    let s=txt(0,y+6,g,'group');y+=22;
    for(const e of l){
      const dated=(e.log||[]).filter(x=>x.at),start=firstDate(e),stop=e.end||(e.ongoing?now:dated.map(x=>x.at).sort().at(-1)||start);
      s+=txt(L-12,y+4,e.title.length>36?e.title.slice(0,35)+'…':e.title,'tick','end')+`<line class="grid" x1="${L}" x2="${W-R}" y1="${y}" y2="${y}"/>`;
      if(e.start)s+=`<rect class="span" x="${X(t(start))}" y="${y-5}" width="${Math.max(6,X(t(stop))-X(t(start)))}" height="10" rx="5" data-tip="${esc(`${e.title}|${fmt(start,{month:'short',year:'numeric'})} to ${e.ongoing?'now':fmt(stop,{month:'short',year:'numeric'})} · ${hrs(+e.hoursDone||0)} h`)}"/>`;
      if(e.ongoing&&t(end)>t(now))s+=`<line class="ahead" x1="${X(t(now))}" x2="${X(t(end))}" y1="${y}" y2="${y}"/>`;
      s+=dated.map(x=>`<circle class="sess" cx="${X(t(x.at))}" cy="${y}" r="5" data-tip="${esc(`${x.what||e.title}|${fmt(x.at)} · ${hrs(x.h)} h`)}"/>`).join('');
      y+=24;
    }
    y+=8;return s;
  }).join('');
  const span=(hi-from)/2629746000,step=span>30?6:span>14?3:1;
  for(let m=new Date(from);m.getTime()<=hi;m.setMonth(m.getMonth()+step))o+=`<line class="grid" x1="${X(m.getTime())}" x2="${X(m.getTime())}" y1="16" y2="${y}"/>`+txt(X(m.getTime()),10,m.toLocaleDateString('en-US',{month:'short',year:'2-digit'}),'tick','middle');
  o+=`<line class="today" x1="${X(t(now))}" x2="${X(t(now))}" y1="16" y2="${y}"/>`+txt(X(t(now)),y+16,'Today','name','middle');
  return `<section class="panel"><h2>When it happened</h2>${chart(W,y+24,'Timeline of your activities',o+body)}<p><small>Bars run from start to finish, dots are logged sessions, and the dashed line carries ongoing work to your submit date. The list under All records has the same information as text.</small></p></section>`;
}

let XACT='';
function monthly(l){
  const by={};l.filter(x=>x.at).forEach(x=>{const k=x.at.slice(0,7);by[k]=(by[k]||0)+ +x.h});
  const keys=Object.keys(by).sort();if(keys.length<2)return '';
  const months=[];for(let d=asDate(keys[0]+'-01'),end=keys.at(-1);;d.setMonth(d.getMonth()+1)){const k=day(d).slice(0,7);months.push(k);if(k>=end)break}
  const W=900,H=170,L=34,B=24,max=Math.max(...Object.values(by)),step=(W-L)/months.length,bw=Math.min(34,step-2),Y=v=>H-B-v/max*(H-B-20);
  let o=`<line class="grid" x1="${L}" x2="${W}" y1="${H-B}" y2="${H-B}"/><line class="grid" x1="${L}" x2="${W}" y1="${Y(max)}" y2="${Y(max)}"/>`+txt(L-6,Y(max)+4,hrs(max),'tick','end');
  months.forEach((k,i)=>{const v=by[k]||0,x=L+i*step+(step-bw)/2,name=asDate(k+'-01').toLocaleDateString('en-US',{month:'short',year:'2-digit'});
    if(v){const h=H-B-Y(v),r=Math.min(4,h);o+=`<path class="bars" d="M${x} ${H-B}v${-(h-r)}q0 ${-r} ${r} ${-r}h${bw-2*r}q${r} 0 ${r} ${r}v${h-r}z" data-tip="${esc(`${name}|${hrs(v)} hours`)}"/>`}
    if(months.length<=12||i%3===0)o+=txt(x+bw/2,H-6,name,'tick','middle')});
  return chart(W,H,'Logged hours by month',o);
}
function logbook(){
  const every=sessions(),ids=[...new Set(every.map(s=>s.e.id))];
  if(!ids.includes(XACT))XACT='';
  const l=XACT?every.filter(s=>s.e.id===XACT):every,total=l.reduce((a,x)=>a+ +x.h,0);let month=null;
  return `<section class="panel"><div class="row between"><h2>Session log</h2><button class="primary" data-act="session" ${XACT?`data-id="${XACT}"`:''}>Log a session</button></div>
  <div class="chips" style="margin-top:14px">${[['','Everything'],...ids.map(id=>[id,Store.get(id).title])].map(([id,t])=>`<button data-act="xact" data-v="${id}" aria-pressed="${XACT===id}">${esc(t)}</button>`).join('')}</div>
  ${l.length?`<p class="readout"><b>${hrs(total)} hours</b> across ${l.length} ${l.length===1?'entry':'entries'}.</p>${monthly(l)}`:''}
  <ul class="list">${l.map(s=>{const m=s.at?fmt(s.at,{month:'long',year:'numeric'}):'No date yet',head=m!==month?`<li class="month">${month=m}</li>`:'';
    return head+`<li><div class="when"><b>${s.at?asDate(s.at).getDate():'—'}</b><span>${s.at?fmt(s.at,{month:'short'}):'undated'}</span></div><div class="grow"><b>${esc(s.what||s.e.title)}</b><br><small>${esc(s.e.title)}${s.who?' · '+esc(s.who):''}</small></div><b>${hrs(s.h)} h</b><button class="quiet" data-act="session" data-id="${s.e.id}" data-i="${s.i}">Edit</button></li>`}).join('')||'<li>No sessions yet. Log each shadowing day or shift and your totals add up here.</li>'}</ul></section>`;
}

function peopleList(){
  const m=new Map();
  const add=(name,email,from)=>{
    name=(name||'').trim();email=(email||'').trim();if(!name&&!email)return;
    const key=(email||name).toLowerCase(),p=m.get(key)||[...m.values()].find(x=>name&&x.name.toLowerCase()===name.toLowerCase())||{name:name||email,email,from:new Set()};
    p.email||=email;if(from)p.from.add(from);if(![...m.values()].includes(p))m.set(key,p);
  };
  for(const e of exps()){
    add(e.supervisor,/@/.test(e.contact||'')?e.contact:'',e.title);
    String(e.people||'').split('\n').forEach(line=>{const [n,mail]=line.split(',');add(n,mail,e.title)});
    (e.log||[]).forEach(x=>add(x.who,x.email,e.title));
  }
  const letters=Store.all('letter');
  letters.forEach(l=>add(l.title,l.email,''));
  return [...m.values()].map(p=>({...p,letter:letters.find(l=>(p.email&&l.email===p.email)||l.title.toLowerCase()===p.name.toLowerCase())})).sort((a,b)=>!!b.letter-!!a.letter||a.name.localeCompare(b.name));
}
function people(){
  const l=peopleList();
  return `<section class="panel"><h2>People</h2><p class="soft">Supervisors and contacts from your activities, sessions and letter list.</p><ul class="people">${l.map(p=>`<li><div class="face">${esc(p.name.replace(/^Dr\.\s*/,'')[0]||'?')}</div><div class="grow"><b>${esc(p.name)}</b>${p.email?`<br><a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`:''}<br><small>${esc([...p.from].join(', ')||'Letter list')}</small></div>${p.letter?`<button data-act="edit" data-type="letter" data-id="${p.letter.id}">Letter: ${esc(p.letter.status)}</button>`:`<button class="quiet" data-act="asletter" data-name="${esc(p.name)}" data-email="${esc(p.email)}">Add as letter writer</button>`}</li>`).join('')||'<li>No one yet.</li>'}</ul></section>`;
}

function records(){
  const ex=exps().sort((a,b)=>CATS.indexOf(a.cat)-CATS.indexOf(b.cat)),h=hourTotals();
  return `<section class="panel"><h2>All records</h2><ul class="list">${ex.map(e=>`<li><div class="grow"><b>${esc(e.title)}</b> ${e.mme?'<span class="tag warn">Most meaningful</span>':''}${e.nocount?'<span class="tag unpublished">Not counted</span>':''}<br><small>${esc(e.cat)}${e.org?' · '+esc(e.org):''} · ${+e.hoursDone?hrs(+e.hoursDone)+' hours':'hours not logged'}${e.start?' · '+fmt(e.start,{month:'short',year:'numeric'})+' to '+(e.end?fmt(e.end,{month:'short',year:'numeric'}):e.ongoing?'now':'?'):''}</small></div><button data-act="session" data-id="${e.id}">Log hours</button><button class="quiet" data-act="edit" data-type="exp" data-id="${e.id}">Edit</button></li>`).join('')||'<li>No experiences yet.</li>'}</ul>
  <p><small>${hrs(h.all.done)} counted hours so far, ${hrs(h.all.proj)} projected if your weekly hours continue to your submit date.</small></p></section>`;
}

VIEWS.hours=()=>{
  const ex=exps(),h=hourTotals(),inc=ex.filter(e=>e.include).length,mme=ex.filter(e=>e.mme).length;
  return plate('What you’ve done.',`${hrs(h.all.done)} hours completed. ${inc} of 15 AMCAS slots filled, ${mme} of 3 most meaningful.`,'skeleton',{ink:true,field:'var(--butter)',strip:'var(--slate)',imgStyle:'height:155%;right:26%;top:-10%',actions:`<button class="primary" data-act="add" data-type="exp">Add experience</button><button data-act="session">Log a session</button><button data-act="amcas">Export AMCAS summaries</button>`})+
  (inc>15||mme>3?'<p class="note">AMCAS allows 15 experiences and 3 most meaningful. Trim the extras.</p>':'')+
  `<div class="row chips tabs">${[['overview','Overview'],['spans','Timeline'],['log','Session log'],['people','People'],['records','All records']].map(([k,t])=>`<button data-act="xtab" data-v="${k}" aria-pressed="${XTAB===k}">${t}</button>`).join('')}</div>`+
  ({overview,spans,log:logbook,people,records}[XTAB])();
};

/* one dialog for adding, editing and removing a dated session; hours stay in step */
function sessionForm(id,i){
  const ex=exps();if(!ex.length){toast('Add an experience first.');return}
  const names=ex.map(e=>e.title),cur=i!=null?Store.get(id).log[i]:null;
  const change=(eid,fn)=>{const e=Store.get(eid),log=[...(e.log||[])],delta=fn(log);Store.patch(eid,{log,hoursDone:Math.max(0,Math.round(((+e.hoursDone||0)+delta)*100)/100)})};
  form(cur?'Edit session':'Log a session',[['act','Activity','select',names],['at','Date','date'],['h','Hours','number'],['what','What you did or saw (no patient names)','wide'],['who','Who you were with'],['email','Their email']],
    {act:Store.get(id)?.title||names[0],at:day(),h:'',what:'',who:'',email:'',...cur},
    v=>{
      const n=+v.h,to=ex.find(e=>e.title===v.act).id,entry={at:v.at,h:n,what:v.what,who:v.who,email:v.email};
      if(!(n>0)){toast('Enter the hours as a number above zero.');return}
      if(cur)change(id,l=>{l.splice(i,1);return -cur.h});
      change(to,l=>{l.push(entry);return n});
    },cur&&(()=>{const keep=Store.get(id);change(id,l=>{l.splice(i,1);return -cur.h});toast('Session removed.',()=>Store.set(id,keep))}));
}
const EXP_ACT={
  xtab:b=>{XTAB=b.dataset.v;render()},
  xact:b=>{XACT=b.dataset.v;render()},
  session:b=>sessionForm(b.dataset.id,b.dataset.i!=null?+b.dataset.i:null),
  asletter:b=>{Store.set(uid('letter'),{type:'letter',title:b.dataset.name,email:b.dataset.email,kind:'Other',status:'Planned',due:'2027-06-01'});toast('Added to Letters.');render()}
};
