'use strict';
const CATS=['Clinical employment','Clinical volunteering','Nonclinical volunteering','Research','Shadowing','Teaching and tutoring','Leadership','Extracurricular'];
const KIND={confirmed:'Confirmed',historical:'Last cycle',estimated:'Estimate',unpublished:'Not published',target:'Your target'};
const LIMITS={ps:5300,activity:700,mme:1325};
const words=t=>(t.trim().match(/\S+/g)||[]).length;

/* ---------- totals ---------- */
function hourTotals(){
  const out={all:{done:0,proj:0},clinical:{done:0,proj:0},by:Object.fromEntries(CATS.map(c=>[c,{done:0,proj:0}]))};
  Store.all('exp').forEach(e=>{
    const done=+e.hoursDone||0, end=e.end&&until(e.end)>0?e.end:e.ongoing?profile().submitTarget:null;
    const more=end&&+e.hoursPerWeek?Math.max(0,Math.round(until(end)/7*+e.hoursPerWeek)):0;
    [out.all,out.by[e.cat]||out.all,...(/^Clinical/.test(e.cat)?[out.clinical]:[])].forEach((t,i,a)=>{if(i&&a[i]===out.all)return;t.done+=done;t.proj+=done+more});
  });
  return out;
}
function money(){
  const p=profile(),L=listed(),n=L.length||+p.goal||30,lines=[];
  lines.push({label:`AMCAS application, ${n} schools`,amount:180+48*(n-1),how:'$180 first school, $48 each after (2027 fee; 2028 not published)',auto:1});
  const known=L.map(s=>num(fv(s,'secondaryFee'))).filter(x=>x!=null);
  const unk=n-known.length;
  lines.push({label:'Secondary fees',amount:known.reduce((a,b)=>a+b,0)+unk*(+p.secondaryGuess||0),how:`${known.length} from school sites, ${unk} assumed at $${p.secondaryGuess} each`,auto:1});
  if(L.some(s=>/^required/i.test(fv(s,'preview')||'')))lines.push({label:'AAMC PREview',amount:110,how:'$110 to schedule (2027 calendar)',auto:1});
  const costs=Store.all('cost');
  const total=lines.reduce((a,l)=>a+l.amount,0)+costs.reduce((a,c)=>a+(+c.amount||0),0);
  const paid=costs.reduce((a,c)=>a+(c.paid?+c.amount||0:0),0);
  return {lines,costs,total,paid};
}

/* ---------- timeline ---------- */
const MONTHS='january february march april may june july august september october november december'.split(' ');
function parseDate(text){
  const m=String(text).match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})(?:,\s*(\d{4}))?/i);
  if(!m)return null;
  const mo=MONTHS.findIndex(x=>x.startsWith(m[1].toLowerCase()));
  return {mo,d:+m[2],y:m[3]?+m[3]:null};
}
const URLS={preview:'https://students-residents.aamc.org/aamc-preview/register-aamc-preview-exam',choose:'https://students-residents.aamc.org/applying-medical-school-amcas/amcas-choose-your-medical-school-tool',tmdsas:'https://www.tmdsas.com/apply-now/deadlines.html',roch:'https://www.urmc.rochester.edu/education/md/admissions/apply.aspx',letters:'https://students-residents.aamc.org/how-apply-medical-school-amcas/section-6-amcas-application-letters-evaluation'};
function timeline(){
  const p=profile(),L=listed(),ev=[];
  const add=(key,date,title,kind,group,note='',url='')=>ev.push({key,date,title,kind,group,note,url});
  add('letters-ask','2027-02-15','Ask letter writers','target','Letters','AMCAS holds up to 10 letters and accepts them from the day it opens.',URLS.letters);
  add('committee','2027-02-01','Check whether your college offers a committee letter or packet','target','Letters');
  add('preview-reg','2027-02-01','PREview registration opens','confirmed','Tests','AAMC says February 2027; exact day not given.',URLS.preview);
  [['04-14','05-18'],['05-04','06-08'],['06-02','07-07'],['06-23','07-27'],['07-21','08-24'],['08-17','09-21'],['09-08','10-12'],['10-06','11-09']].forEach(([d,s],i)=>add(i?'preview-'+i:'preview-take',`2027-${d}`,`PREview sitting ${i+1} (scores ${fmt('2027-'+s,{month:'short',day:'numeric'})})`,'confirmed','Tests','Two-day window starting this date. Take one.',URLS.preview));
  add('casper-take',null,'Take Casper, if a school on your list requires it','unpublished','Tests','2027 test dates and fee were not published when checked.');
  add('ps','2027-04-15','Personal statement final','target','Primary');
  add('activities','2027-04-30','Work and Activities and Most Meaningful final','target','Primary');
  add('transcript','2027-05-01','Request transcripts from every college attended','target','Primary','Have it sent once AMCAS gives you the transcript request form.');
  add('amcas-open','2027-05-04','AMCAS 2028 application opens','estimated','Primary','Early May, based on past cycles. AAMC had not published 2028 dates.');
  add('amcas-submit',p.submitTarget,'Submit your primary','target','Primary');
  add('amcas-first','2027-05-27','First day to submit AMCAS','estimated','Primary','Rochester cites May 28, 2026 for the 2027 cycle.',URLS.roch);
  add('citizen','2027-06-30','Update citizenship status once naturalized','target','Primary','Only after it is granted.');
  add('amcas-send','2027-06-25','First applications sent to schools','estimated','Primary');
  add('secondaries','2027-07-01','Secondaries begin arriving','estimated','Secondaries','Aim to return each within 14 days.');
  add('interviews','2027-08-15','Interview season, August to March','estimated','Interviews');
  add('fafsa','2027-10-01','FAFSA for 2028-29 opens','estimated','Money','Usual opening; confirm on studentaid.gov.','https://studentaid.gov/');
  add('plan','2028-02-19','“Plan to Enroll” opens in Choose Your Medical School','historical','Decisions','AAMC page states Feb. 19 without a year.',URLS.choose);
  add('commit','2028-04-30','Narrow to one school (April 30)','historical','Decisions','',URLS.choose);
  add('matric','2028-06-01','Immunizations, titers, background check, CPR and final transcript','estimated','Matriculation','Each school sets its own list and dates.');
  if(L.some(s=>s.st==='TX'))[['2027-05-01','TMDSAS application available'],['2027-05-15','TMDSAS submission opens'],['2027-10-01','TMDSAS deadline']].forEach(([d,t],i)=>add('tmdsas'+i,d,t,'historical','Primary','2027 entry-year pattern; 2028 not checked.',URLS.tmdsas));
  L.forEach(s=>{[['primaryDeadline','primary deadline'],['secondaryDeadline','secondary deadline']].forEach(([k,t])=>{
    const f=fact(s,k),d=f&&parseDate(f.v);if(!d)return;
    const y=d.mo>=4?2027:2028;
    add(s.id+k,day(new Date(y,d.mo,d.d)),`${label(s)} ${t}`,'historical','School deadlines',`As published last cycle: “${f.v}”`,f.u);
  })});
  Store.all('task').forEach(t=>add(t.id,t.due||null,t.title,'target','Your reminders',t.note||''));
  return ev.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
}
const TL={group:'',hideDone:false};
VIEWS.timeline=()=>{
  const all=timeline(),groups=[...new Set(all.map(e=>e.group))];
  const ev=all.filter(e=>(!TL.group||e.group===TL.group)&&!(TL.hideDone&&Store.get('tl_'+e.key)?.done));
  const months={};ev.forEach(e=>{const k=e.date?fmt(e.date,{month:'long',year:'numeric'}):'Date not published';(months[k]??=[]).push(e)});
  return plate('The cycle, month by month.','Every date says how much to trust it. School deadlines appear once a school is on your list.','plant',{field:'var(--butter)',strip:'var(--spruce)',imgStyle:'height:130%;right:18%;top:-8%',actions:`<button class="primary" data-act="add" data-type="task">Add a reminder</button><button data-act="ics">Export to calendar</button>`})+
  `<div class="row" style="margin-bottom:12px">${Object.entries(KIND).map(([k,t])=>`<span class="tag ${k}">${t}</span>`).join('')}</div>
  <div class="row chips" style="margin-bottom:16px"><button data-act="tlg" data-g="" aria-pressed="${!TL.group}">Everything</button>${groups.map(g=>`<button data-act="tlg" data-g="${esc(g)}" aria-pressed="${TL.group===g}">${esc(g)}</button>`).join('')}<button data-act="tlhide" aria-pressed="${TL.hideDone}">Hide done</button></div>
  ${Object.entries(months).map(([m,list])=>`<section class="panel" style="margin-bottom:14px"><h2>${m}</h2><ul class="list">${list.map(e=>{const done=Store.get(e.key.startsWith('task_')?e.key:'tl_'+e.key)?.done;const late=!done&&e.date&&until(e.date)<0;return `<li><input type="checkbox" data-done="${e.key}" ${done?'checked':''} aria-label="Mark done: ${esc(e.title)}"><div class="when">${e.date?`<b>${asDate(e.date).getDate()}</b>`:'<b>?</b>'}</div><div class="grow"><b style="${done?'text-decoration:line-through;opacity:.6':''}">${esc(e.title)}</b> <span class="tag ${e.kind}">${KIND[e.kind]}</span> ${late?'<span class="tag bad">Past due</span>':''}<br><small>${esc(e.note)} ${link(e.url,'Source')}</small></div>${e.key.startsWith('task_')?`<button class="quiet" data-act="edit" data-type="task" data-id="${e.key}">Edit</button>`:''}</li>`}).join('')}</ul></section>`).join('')}`;
};
function exportICS(){
  const clean=t=>t.replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,' ');
  const ev=timeline().filter(e=>e.date).map(e=>`BEGIN:VEVENT\r\nUID:${e.key}@studio\r\nDTSTAMP:${day().replace(/-/g,'')}T000000Z\r\nDTSTART;VALUE=DATE:${e.date.replace(/-/g,'')}\r\nSUMMARY:${clean(`[${KIND[e.kind]}] ${e.title}`)}\r\nEND:VEVENT`).join('\r\n');
  saveFile('application-timeline.ics',`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Application Studio//EN\r\n${ev}\r\nEND:VCALENDAR\r\n`);
}

/* ---------- tracker ---------- */
let TRK='board';
const statusSelect=(s,cur)=>`<select data-status="${s.id}" aria-label="Status for ${esc(label(s))}">${STATUSES.map(x=>`<option ${x===cur?'selected':''}>${x}</option>`).join('')}</select>`;
VIEWS.tracker=()=>{
  const tracked=SCHOOLS.filter(s=>rec(s.id).list||rec(s.id).status).map(s=>({s,r:rec(s.id),st:rec(s.id).status||'Shortlisted'}));
  const inbox=tracked.filter(x=>['Secondary received','Secondary in progress'].includes(x.st)).sort((a,b)=>dueDate(a.r).localeCompare(dueDate(b.r)));
  const head=plate('Where each one stands.',`${tracked.length} schools tracked. ${inbox.length} secondar${inbox.length===1?'y':'ies'} waiting on you.`,'heartplate',{ink:true,field:'var(--sage)',strip:'var(--butter)',imgStyle:'width:70%;left:22%;top:-40%'})+
  `<div class="row chips" style="margin-bottom:14px">${[['board','Board'],['table','Table'],['inbox',`Secondary inbox (${inbox.length})`]].map(([k,t])=>`<button data-act="trk" data-v="${k}" aria-pressed="${TRK===k}">${t}</button>`).join('')}</div>`;
  if(!tracked.length)return head+'<section class="panel"><h2>Nothing tracked yet</h2><p>Add schools to your list and they appear here.</p><a class="btn primary" href="#list">Build your list</a></section>';
  if(TRK==='inbox')return head+`<section class="panel">${inbox.length?`<ul class="list">${inbox.map(({s,r,st})=>`<li><div class="when"><b>${until(dueDate(r))}</b><span>days left</span></div><div class="grow"><a href="#school-${s.id}"><b>${esc(label(s))}</b></a><br><small>Received ${fmt(r.received)} · ${r.secDue?'due':'14-day target'} ${fmt(dueDate(r))}</small></div><button class="quiet" data-act="secdate" data-id="${s.id}">Set dates</button>${statusSelect(s,st)}</li>`).join('')}</ul>`:'<p>No secondaries waiting. Mark a school “Secondary received” and it lands here, soonest first.</p>'}</section>`;
  if(TRK==='table')return head+`<section class="panel"><div class="scroll"><table><thead><tr><th>School</th><th>Status</th><th>Last change</th><th>Secondary due</th><th>Notes</th></tr></thead><tbody>${tracked.map(({s,r,st})=>`<tr><td><a href="#school-${s.id}"><b>${esc(label(s))}</b></a></td><td>${statusSelect(s,st)}</td><td>${r.history?.length?fmt(r.history.at(-1).at):'—'}</td><td><button class="quiet" data-act="secdate" data-id="${s.id}">${r.secDue?fmt(r.secDue):'Set'}</button></td><td><small>${esc((r.notes||'').slice(0,90))}</small></td></tr>`).join('')}</tbody></table></div></section>`;
  return head+`<div class="board">${STATUSES.map(col=>{const items=tracked.filter(x=>x.st===col);return `<div class="col" data-col="${col}"><h3>${col}<small>${items.length}</small></h3>${items.map(({s,r,st})=>`<div class="card" draggable="true" data-card="${s.id}"><a href="#school-${s.id}"><b>${esc(label(s))}</b></a><br><small>${esc(s.city)}, ${s.st}</small>${statusSelect(s,st)}</div>`).join('')}</div>`}).join('')}</div>`;
};

/* ---------- essay studio ---------- */
const THEMES={'Why this school':/why|mission|our (school|program)|interest in|at (our|the)/i,'Diversity and community':/divers|communit|background|different from|upbringing|identity/i,'Challenge and resilience':/challeng|adversit|obstacle|difficult|setback|fail/i,'Research':/research|scholarly|investigat/i,'Health equity and service':/equity|inequit|underserved|disparit|service|conditions of their life/i,'Gap year and timeline':/gap|growth year|since (college|graduation|submitting)|this year/i,'Teamwork and leadership':/team|leader|collaborat/i,'Asking for help and feedback':/help|feedback|mistake/i,'Anything else':/additional|anything else|further information|concerning/i};
const tagPrompt=t=>Object.entries(THEMES).filter(([,r])=>r.test(t)).map(([k])=>k);
const COMMON=[['Why this school','What draws you to our program, and what would you contribute?'],['Diversity and community','What in your background will add to our community?'],['Challenge and resilience','Describe a challenge you faced and what you learned.'],['Gap year and timeline','What will you be doing between submitting and matriculating?'],['Health equity and service','Describe your experience with an underserved community.'],['Anything else','Is there anything else we should know?']];
const KINDS=['Personal statement','Secondary','Other statement'];
let ESS={sel:null,tab:'write'};
function newEssay(part){
  const id=uid('essay');
  Store.set(id,{type:'essay',kind:'Secondary',title:'Untitled',sid:'',prompt:'',text:'',limit:'',unit:'characters',themes:[],status:'Drafting',versions:[],...part});
  ESS={sel:id,tab:'write'};return id;
}
function limitFrom(text){const m=String(text).replace(/,/g,'').match(/(\d+)\s*(word|char)/i);return m?{limit:+m[1],unit:m[2].toLowerCase()==='word'?'words':'characters'}:{}}
/* what the editor is writing: an essay, or an activity description held on the experience itself */
function target(){
  const [id,field='text']=(ESS.sel||'').split(':'),d=Store.get(id);
  if(!d)return null;
  if(d.type==='exp')return {id,field,d,text:d[field]||'',limit:field==='mmeText'?LIMITS.mme:LIMITS.activity,unit:'characters',title:d.title+(field==='mmeText'?' (most meaningful)':'')};
  return {id,field:'text',d,text:d.text||'',limit:+d.limit||0,unit:d.unit||'characters',title:d.title};
}
const countLine=t=>{const c=t.text.length,w=words(t.text),used=t.unit==='words'?w:c;
  return `<span>${c.toLocaleString()} characters · ${w.toLocaleString()} words</span><span class="${t.limit&&used>t.limit?'over-limit':''}">${t.limit?(used>t.limit?`${used-t.limit} ${t.unit} over the ${t.limit} limit`:`${(t.limit-used).toLocaleString()} ${t.unit} left of ${t.limit.toLocaleString()}`):'No limit set'}</span>`};
function overlap(){
  const es=Store.all('essay').filter(e=>e.sid),L=listed();
  const prompts=[...es.map(e=>({sid:e.sid,themes:e.themes||[],done:e.status==='Final'})),...L.flatMap(s=>(s.prompts||[]).filter(q=>!es.some(e=>e.prompt===q.text)).map(q=>({sid:s.id,themes:tagPrompt(q.text),done:false})))];
  const rows=Object.keys(THEMES).map(t=>{const hit=prompts.filter(p=>p.themes.includes(t));return {t,hit,schools:[...new Set(hit.map(p=>BY[p.sid]&&label(BY[p.sid])))]}}).filter(r=>r.hit.length).sort((a,b)=>b.hit.length-a.hit.length);
  return `<section class="panel"><h2>Overlapping prompts</h2><p class="soft">Write one strong core answer per theme, then rewrite it for each school. Themes are matched by keywords, so check each one.</p>
  ${rows.length?`<div class="scroll"><table><thead><tr><th>Theme</th><th>Prompts</th><th>Finished</th><th>Schools</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${r.t}</b></td><td>${r.hit.length}</td><td>${r.hit.filter(p=>p.done).length}</td><td><small>${esc(r.schools.join(', '))}</small></td><td><button data-act="core" data-t="${r.t}">Write core answer</button></td></tr>`).join('')}</tbody></table></div>`:'<p>No prompts yet. Add schools with published prompts to your list, or paste prompts in from a school page.</p>'}
  <h3 style="margin-top:24px">Common themes worth pre-writing</h3><p><small>These are typical secondary themes, not any particular school’s wording.</small></p><ul class="list">${COMMON.map(([t,q],i)=>`<li><div class="grow"><b>${t}</b><br><small>${q}</small></div><button data-act="common" data-i="${i}">Start a draft</button></li>`).join('')}</ul></section>`;
}
VIEWS.essays=()=>{
  const es=Store.all('essay').sort((a,b)=>(a.kind!=='Personal statement')-(b.kind!=='Personal statement')||a.title.localeCompare(b.title));
  const ex=Store.all('exp'),t=target();
  const btn=(sel,title,sub)=>`<button data-act="open" data-sel="${sel}" aria-pressed="${ESS.tab==='write'&&ESS.sel===sel}">${esc(title)}<br><small style="color:inherit;opacity:.75">${esc(sub)}</small></button>`;
  const head=plate('Say it well once.','Your personal statement, activity descriptions and every secondary, with live counts and saved versions.','brain',{field:'var(--slate)',strip:'var(--sage)',imgStyle:'width:72%;right:4%;top:8%',actions:`<button class="primary" data-act="newessay">New draft</button>${es.some(e=>e.kind==='Personal statement')?'':'<button data-act="newps">Start personal statement</button>'}<button data-act="overlap" aria-pressed="${ESS.tab==='overlap'}">Prompt overlap</button>`});
  const side=`<aside class="drafts">${es.map(e=>btn(e.id,e.title,`${e.sid&&BY[e.sid]?label(BY[e.sid])+' · ':''}${e.status}`)).join('')||'<p class="soft">No drafts yet.</p>'}
    <h3 style="margin:18px 0 8px">Work and activities</h3>${ex.map(e=>btn(e.id+':desc',e.title,`${(e.desc||'').length} of ${LIMITS.activity}`)+(e.mme?btn(e.id+':mmeText','↳ Most meaningful',`${(e.mmeText||'').length} of ${LIMITS.mme}`):'')).join('')||'<p class="soft">Add experiences to draft their descriptions here.</p>'}</aside>`;
  if(ESS.tab==='overlap')return head+`<div class="studio" style="grid-template-columns:270px minmax(0,1fr)">${side}${overlap()}</div>`;
  if(!t)return head+`<div class="studio">${side}<div class="paperpad"><h2>Pick a draft, or start one</h2><p class="soft">Everything saves as you type.</p></div><aside></aside></div>`;
  const e=t.d,isEssay=e.type==='essay';
  const themes=isEssay?e.themes||[]:[];
  const related=themes.length?es.filter(o=>o.id!==t.id&&o.text&&(o.themes||[]).some(x=>themes.includes(x))):[];
  const meta=isEssay?`<div class="panel"><label class="f">Status<select data-ef="status">${['Idea','Drafting','Revising','Final'].map(x=>`<option ${x===e.status?'selected':''}>${x}</option>`).join('')}</select></label>
    <label class="f" style="margin-top:10px">Kind<select data-ef="kind">${KINDS.map(x=>`<option ${x===e.kind?'selected':''}>${x}</option>`).join('')}</select></label>
    <label class="f" style="margin-top:10px">School<select data-ef="sid"><option value="">None</option>${listed().concat(e.sid&&!rec(e.sid).list?[BY[e.sid]]:[]).map(s=>`<option value="${s.id}" ${s.id===e.sid?'selected':''}>${esc(label(s))}</option>`).join('')}</select></label>
    <div class="row" style="margin-top:10px;flex-wrap:nowrap"><label class="f">Limit<input type="number" data-ef="limit" id="lim" value="${esc(e.limit)}"></label><label class="f">Unit<select data-ef="unit">${['characters','words'].map(x=>`<option ${x===e.unit?'selected':''}>${x}</option>`).join('')}</select></label></div>
    <label class="f" style="margin-top:10px">Prompt<textarea rows="4" data-ef="prompt" id="prompt">${esc(e.prompt)}</textarea></label>
    <p><small>Themes</small></p><div class="chips">${Object.keys(THEMES).map(x=>`<button data-act="theme-tag" data-t="${x}" aria-pressed="${themes.includes(x)}">${x}</button>`).join('')}</div></div>`
    :`<div class="panel"><h3>${t.field==='mmeText'?'Most meaningful':'Activity description'}</h3><p><small>${t.field==='mmeText'?'1,325 characters, per the AAMC Work and Activities page.':'700 characters is the commonly cited limit; it was not on the AAMC pages checked, so confirm it in AMCAS.'} Say what you did, what changed, and what you learned.</small></p></div>`;
  return head+`<div class="studio">${side}<div><div class="paperpad">${isEssay?`<input class="title" data-ef="title" id="etitle" value="${esc(e.title)}" aria-label="Title">`:`<h2>${esc(t.title)}</h2>`}${isEssay&&e.prompt?`<p class="soft">${esc(e.prompt)}</p>`:''}<textarea id="editor" aria-label="Draft text" placeholder="Start writing." spellcheck="true">${esc(t.text)}</textarea></div><div class="meter glass" id="meter">${countLine(t)}</div></div>
  <aside style="display:grid;gap:14px">${meta}
    <div class="panel"><div class="row between"><h3>Versions</h3><button data-act="version">Save version</button></div><ul class="list">${(e.versions||[]).filter(v=>v.field===t.field).slice().reverse().map(v=>`<li><div class="grow"><small>${new Date(v.at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})} · ${v.text.length} chars</small><br><small>${esc(v.text.slice(0,70))}…</small></div><button class="quiet" data-act="restore" data-at="${v.at}">Restore</button></li>`).join('')||'<li><small>A version is kept each time you return to edit a draft, and whenever you press Save version.</small></li>'}</ul></div>
    ${related.length?`<div class="panel tint-butter"><h3>Reuse material</h3><ul class="list">${related.slice(0,4).map(o=>`<li><div class="grow"><b>${esc(o.title)}</b><br><small>${esc(o.text.slice(0,90))}…</small></div><button class="quiet" data-act="reuse" data-id="${o.id}">Append</button></li>`).join('')}</ul></div>`:''}
    ${isEssay?`<div><button class="quiet danger" data-act="delessay">Delete draft</button></div>`:''}</aside></div>`;
};
function snapshot(t){
  if(!t.text.trim())return false;
  const v=t.d.versions||[];
  if(v.filter(x=>x.field===t.field).at(-1)?.text===t.text)return false;
  Store.patch(t.id,{versions:[...v,{at:Date.now(),field:t.field,text:t.text}].slice(-30)});return true;
}

/* ---------- experiences ---------- */
const EXP_FIELDS=[['title','Experience name'],['cat','Category','select',CATS],['org','Organization'],['role','Your title'],['start','Start date','date'],['end','End date (blank if ongoing)','date'],['ongoing','Still doing this','check'],['hoursDone','Hours completed','number'],['hoursPerWeek','Hours per week from now','number'],['supervisor','Supervisor or contact'],['contact','Contact email or phone'],['include','Include on AMCAS','check'],['mme','Most meaningful','check'],['desc','Description (AMCAS)','area'],['mmeText','Most meaningful remarks','area'],['outputs','Publications, posters, presentations','area'],['wins','Accomplishments and stories worth remembering','area']];
VIEWS.hours=()=>{
  const ex=Store.all('exp'),h=hourTotals(),max=Math.max(1,...CATS.map(c=>h.by[c].proj));
  const inc=ex.filter(e=>e.include).length,mme=ex.filter(e=>e.mme).length;
  return plate('What you’ve done.',`${h.all.done.toLocaleString()} hours completed, ${h.all.proj.toLocaleString()} projected. ${inc} of 15 AMCAS slots filled, ${mme} of 3 most meaningful.`,'skeleton',{ink:true,field:'var(--butter)',strip:'var(--slate)',imgStyle:'height:155%;right:26%;top:-10%',actions:`<button class="primary" data-act="add" data-type="exp">Add experience</button><button data-act="amcas">Export AMCAS summaries</button>`})+
  (inc>15||mme>3?'<p class="note">AMCAS allows 15 experiences and 3 most meaningful. Trim the extras.</p>':'')+
  `<div class="cols"><section class="panel s5"><h2>Hours by category</h2>${CATS.map(c=>`<div style="margin-top:13px"><div class="row between"><span>${c}</span><small>${h.by[c].done} done · ${h.by[c].proj} projected</small></div>${bar(100*h.by[c].done/max,100*(h.by[c].proj-h.by[c].done)/max)}</div>`).join('')}<p><small>Projected adds your weekly hours up to the end date, or to your submit target if ongoing.</small></p></section>
  <section class="panel s7"><h2>Records</h2><ul class="list">${ex.sort((a,b)=>CATS.indexOf(a.cat)-CATS.indexOf(b.cat)).map(e=>`<li><div class="grow"><b>${esc(e.title)}</b> ${e.mme?'<span class="tag warn">Most meaningful</span>':''}<br><small>${esc(e.cat)}${e.org?' · '+esc(e.org):''} · ${+e.hoursDone?e.hoursDone+' hours':'hours not logged'}${e.start?' · since '+fmt(e.start,{month:'short',year:'numeric'}):''}</small></div><button data-act="loghours" data-id="${e.id}">Log hours</button><button class="quiet" data-act="edit" data-type="exp" data-id="${e.id}">Edit</button></li>`).join('')||'<li>No experiences yet. Add your research, EMT, hospice, shadowing and teaching work.</li>'}</ul></section></div>`;
};
function amcasExport(){
  saveFile('amcas-work-and-activities.txt',Store.all('exp').filter(e=>e.include).map((e,i)=>`${i+1}. ${e.title}${e.mme?'  [Most meaningful]':''}\nType: ${e.cat}\nOrganization: ${e.org||''}\nContact: ${e.supervisor||''} ${e.contact||''}\nDates: ${e.start||''} to ${e.end||'present'}\nHours: ${e.hoursDone||0} completed\n\n${e.desc||''}\n${e.mme?'\nMost meaningful:\n'+(e.mmeText||''):''}`).join('\n\n----------\n\n'));
}

/* ---------- simple record pages ---------- */
const SPECS={
  exp:['experience',EXP_FIELDS,{cat:CATS[0],include:true}],
  task:['reminder',[['title','What'],['due','Date','date'],['note','Note','area']],{}],
  letter:['letter writer',[['title','Name'],['kind','Type','select',['Science faculty','Non-science faculty','Research PI','Physician','Supervisor','Committee letter','Letter packet','Other']],['role','Role or course'],['status','Status','select',['Planned','Asked','Agreed','Materials sent','Uploaded','Received by AMCAS','Declined']],['asked','Asked on','date'],['due','Needed by','date'],['email','Email'],['note','Notes, talking points shared','area']],{status:'Planned',due:'2027-06-01'}],
  cost:['expense',[['title','What'],['kind','Category','select',['Application fee','Test','Transcript','Interview travel','Interview clothing','Deposit','Other']],['amount','Amount ($)','number'],['date','Date','date'],['paid','Paid','check']],{}],
  schol:['scholarship',[['title','Name'],['amount','Amount'],['due','Deadline','date'],['status','Status','select',['Researching','Eligible','Applying','Submitted','Awarded','Not awarded']],['url','Link (https)'],['note','Eligibility and notes','area']],{status:'Researching'}],
  file:['document',[['title','Document'],['kind','Type','select',['Transcript','Score report','CV','Green card','Naturalization certificate','Immunization record','Certification','Other']],['where','Where it lives (folder or https link)','wide'],['expires','Expires','date'],['note','Notes','area']],{}],
  memo:['note',[['title','Title'],['note','Note','area']],{}],
  prep:['practice question',[['title','Question','wide'],['note','Your answer outline and stories to use','area']],{}]
};
const open=(type,id)=>editRecord(type,SPECS[type][0],SPECS[type][1],id,SPECS[type][2]);
const rows=(type,line,empty)=>{const l=Store.all(type);return `<ul class="list">${l.map(x=>`<li>${line(x)}<button class="quiet" data-act="edit" data-type="${type}" data-id="${x.id}">Edit</button></li>`).join('')||`<li>${empty}</li>`}</ul>`};
const addBtn=(type,t,cls='primary')=>`<button class="${cls}" data-act="add" data-type="${type}">${t}</button>`;

VIEWS.letters=()=>{
  const l=Store.all('letter'),n=s=>l.filter(x=>s.includes(x.status)).length;
  return plate('Who speaks for you.',`${n(['Uploaded','Received by AMCAS'])} uploaded, ${n(['Asked','Agreed','Materials sent'])} in progress, ${n(['Planned'])} planned. AMCAS holds up to 10, and letters must be resubmitted each cycle.`,'profile',{field:'var(--spruce)',strip:'var(--butter)',imgStyle:'height:112%;right:16%;top:6%',actions:addBtn('letter','Add a writer')})+
  `<section class="panel">${rows('letter',x=>`<div class="grow"><b>${esc(x.title)}</b> <span class="tag ${['Uploaded','Received by AMCAS'].includes(x.status)?'good':'warn'}">${esc(x.status)}</span><br><small>${esc(x.kind)}${x.role?' · '+esc(x.role):''}${x.due?' · needed '+fmt(x.due):''}</small></div>`,'No writers yet. A common mix is two science faculty, one non-science faculty and your research PI, but check each school’s rules.')}</section>
  <section class="panel tint-butter" style="margin-top:18px"><h3>When you ask, send</h3><ul><li>Your CV and transcript</li><li>A personal statement draft</li><li>Two or three moments you worked together</li><li>The AMCAS letter request form with your AAMC ID</li><li>A date, set about a month before you need it</li></ul></section>`;
};
const QUESTIONS=['Why medicine?','Why our school?','Tell me about yourself.','Describe an ethical dilemma you faced.','Tell me about your research and your role in it.','A time you failed.','A time you cared for someone very different from you.','What is a major problem in U.S. health care?','How do you handle stress?','What will you do if you are not accepted this cycle?'];
function mockQuestion(){
  const all=[...new Set([...QUESTIONS,...Store.all('prep').map(p=>p.title)])],q=all[Math.floor(Math.random()*all.length)];
  const d=$('#dlg');let t=120,timer=null;
  d.innerHTML=`<h2>${esc(q)}</h2><p class="soft">Take a breath, then answer out loud. Two minutes.</p><div class="num" id="clock">2:00</div><div class="row" style="margin-top:14px"><button class="primary" id="go">Start timer</button><button id="next">Another question</button><button id="no">Close</button></div>`;
  const stop=()=>clearInterval(timer);
  $('#go',d).onclick=()=>{stop();t=120;timer=setInterval(()=>{t--;$('#clock',d).textContent=`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;if(t<=0)stop()},1000)};
  $('#next',d).onclick=()=>{stop();mockQuestion()};
  $('#no',d).onclick=()=>d.close();
  d.onclose=()=>{if(d.open)return;stop()};
  if(!d.open)d.showModal();
}
VIEWS.interviews=()=>{
  const inv=SCHOOLS.filter(s=>['Interview invited','Interview completed'].includes(rec(s.id).status));
  const have=Store.all('prep').map(p=>p.title);
  return plate('Be ready to talk.','School notes beside your own practice answers.','profile',{field:'var(--sage)',strip:'var(--slate)',imgStyle:'height:112%;right:14%;top:6%',actions:addBtn('prep','Add a question')+'<button data-act="mock">Practice a random question</button>'})+
  `<div class="cols"><section class="panel s6"><h2>Your interviews</h2>${inv.map(s=>{const r=rec(s.id);return `<h3 style="margin-top:18px"><a href="#school-${s.id}">${esc(label(s))}</a></h3><label class="f">Interview date<input type="date" data-sf="idate" data-id="${s.id}" id="d${s.id}" value="${esc(r.idate)}"></label><label class="f" style="margin-top:8px">Notes: format, people, why this school, questions to ask<textarea rows="5" data-sf="inotes" data-id="${s.id}" id="n${s.id}">${esc(r.inotes)}</textarea></label>`}).join('')||'<p>Mark a school “Interview invited” and its prep page appears here.</p>'}</section>
  <section class="panel s6 tint-sage"><h2>Practice answers</h2>${rows('prep',x=>`<div class="grow"><b>${esc(x.title)}</b><br><small>${esc((x.note||'Not answered yet').slice(0,120))}</small></div>`,'Pick a question below.')}<h3 style="margin-top:18px">Common questions</h3><div class="chips">${QUESTIONS.filter(q=>!have.includes(q)).map(q=>`<button data-act="q" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></section></div>`;
};
VIEWS.money=()=>{
  const m=money();
  return plate('What it will cost.',`About $${m.total.toLocaleString()} for the cycle, $${m.paid.toLocaleString()} paid so far. Interview travel only counts once you add it.`,'heartflower',{field:'var(--butter)',strip:'var(--sage)',imgStyle:'height:120%;right:16%;top:-8%',actions:addBtn('cost','Add expense')+addBtn('schol','Add scholarship','')})+
  `<div class="cols"><section class="panel s7"><h2>Estimate</h2><ul class="list">${m.lines.map(l=>`<li><div class="grow"><b>${l.label}</b><br><small>${l.how}</small></div><b>$${l.amount.toLocaleString()}</b></li>`).join('')}</ul><h3 style="margin-top:20px">Your expenses</h3>${rows('cost',x=>`<div class="grow"><b>${esc(x.title)}</b><br><small>${esc(x.kind)}${x.date?' · '+fmt(x.date):''} · ${x.paid?'paid':'not paid'}</small></div><b>$${(+x.amount||0).toLocaleString()}</b>`,'Nothing added yet.')}<p><small>The <a href="https://students-residents.aamc.org/fee-assistance-program/what-are-benefits-fee-assistance-program" target="_blank" rel="noopener">AAMC Fee Assistance Program</a> waives AMCAS fees for up to 20 schools if you qualify. Apply before you submit; benefits are not retroactive.</small></p></section>
  <section class="panel s5 tint-slate"><h2>Scholarships</h2>${rows('schol',x=>`<div class="grow"><b>${esc(x.title)}</b> <span class="tag">${esc(x.status)}</span><br><small>${esc(x.amount)}${x.due?' · due '+fmt(x.due):''} ${link(x.url,'Open')}</small></div>`,'Track school merit awards and outside scholarships here.')}</section></div>`;
};
VIEWS.notes=()=>plate('Notes and files.','Keep thoughts and a register of where every document lives.','plant',{field:'var(--slate)',strip:'var(--butter)',imgStyle:'height:125%;right:18%;top:-6%',actions:addBtn('memo','New note')+addBtn('file','Add document','')})+
  `<div class="cols"><section class="panel s6"><h2>Notes</h2>${rows('memo',x=>`<div class="grow"><b>${esc(x.title)}</b><br><small style="white-space:pre-wrap">${esc((x.note||'').slice(0,240))}</small></div>`,'No notes yet.')}</section>
  <section class="panel s6 tint-sage"><h2>Documents</h2><p><small>A register, not an upload: files stay where you keep them.</small></p>${rows('file',x=>`<div class="grow"><b>${esc(x.title)}</b><br><small>${esc(x.kind)}${x.expires?' · expires '+fmt(x.expires):''}<br>${safeUrl(x.where)?link(x.where,'Open'):esc(x.where)}</small></div>`,'List your transcript, score report, green card and certifications.')}</section></div>`;

/* ---------- data and sources ---------- */
const BLOCKED=['Johns Hopkins (refused automated reading)','Michigan (refused)','UNC (refused)','NYU Grossman (connection reset)','Einstein (timed out)','Geisinger (bot check)'];
VIEWS.sources=()=>{
  const n=SCHOOLS.length,a=SCHOOLS.filter(s=>s.a1).length,v=SCHOOLS.filter(s=>s.f).length;
  const cov=Object.entries(FIELDS).map(([k,t])=>[t,SCHOOLS.filter(s=>fact(s,k)).length]);
  const age=-until(DB_DATA.built);
  return plate('Know what to trust.',`Data collected December 31, 2026${age>0?`, ${age} days ago`:''}. ${age>120?'It is getting old: recheck dates before relying on them.':'Recheck every deadline once 2028-cycle pages go up.'}`,'eye',{field:'var(--spruce)',strip:'var(--sage)',imgStyle:'height:112%;right:8%;top:4%'})+
  `<div class="cols"><section class="panel s4"><div class="num">${n}</div>programs from the ${link('https://lcme.org/directory/accredited-u-s-programs/','LCME directory')} (updated Nov 13, 2026)</section><section class="panel s4 tint-sage"><div class="num">${a}</div>with 2025-26 applications and matriculants from ${link('https://www.aamc.org/data-reports/students-residents/data/facts-applicants-and-matriculants','AAMC FACTS')}</section><section class="panel s4 tint-butter"><div class="num">${v}</div>with details read from the school’s own website</section>
  <section class="panel s7"><h2>Coverage by field</h2>${cov.map(([t,c])=>`<div style="margin-top:10px"><div class="row between"><span>${t}</span><small>${c} of ${n}</small></div>${bar(100*c/n)}</div>`).join('')}</section>
  <section class="panel s5"><h2>Limits of this data</h2><ul><li>No 2028-cycle school deadlines or prompts were available. Those shown are from the cycle each school labels, mostly 2026-27.</li><li>Acceptances per school are not in any public table used here.</li><li>Values were read by an automated page reader. Open the source before acting on one.</li><li>AAMC’s paid MSAR has fields this studio does not.</li><li>City-size, climate and public/private labels are editorial classifications, not official data.</li></ul><h3 style="margin-top:16px">Sites that could not be read</h3><ul>${BLOCKED.map(x=>`<li>${x}</li>`).join('')}</ul><p><small>AAMC tables are used for personal, noncommercial study, with attribution. Engravings are public-domain works from ${link('https://wellcomecollection.org/','Wellcome Collection')}.</small></p></section>
  <section class="panel s12"><h2>Matriculant averages, 2025-26</h2><p>Pennsylvania residents who matriculated averaged MCAT ${DB_DATA.matriculants.pa.mcat} and GPA ${DB_DATA.matriculants.pa.gpa} (${DB_DATA.matriculants.pa.n} students). Nationally: ${DB_DATA.matriculants.us.mcat} and ${DB_DATA.matriculants.us.gpa}. These are means, not thresholds. ${link('https://www.aamc.org/media/86706/download?attachment','AAMC Table A-20')}</p></section></div>`;
};

/* ---------- profile and backup ---------- */
const PF=[['name','Your name'],['gpa','GPA','number'],['mcat','MCAT','number'],['mcatDate','MCAT test date','date'],['state','State of residence (two letters)'],['goal','Schools you plan to apply to','number'],['submitTarget','Primary submit target','date'],['secondaryGuess','Assumed secondary fee when unknown ($)','number']];
const WF=[['wEast','East Coast'],['wUrban','Urban'],['wWarm','Warm climate'],['wResidency','Residency access'],['wResearch','Published research']];
VIEWS.settings=()=>{
  const p=profile(),b=Store.get('backup')?.on;
  const inp=([k,t,type='text'])=>`<label class="f">${t}<input id="p_${k}" data-pf="${k}" type="${type}" ${type==='number'?'step="any"':''} value="${esc(p[k])}"></label>`;
  return plate('You, and your copy.','These numbers drive fit, cost and countdowns. Everything stays in this browser.','profile',{field:'var(--slate)',strip:'var(--sage)',imgStyle:'height:112%;right:14%;top:6%'})+
  `<div class="cols"><section class="panel s7"><h2>Profile</h2><div class="form">${PF.map(inp).join('')}</div><h3>What matters to you</h3><p><small>Weights for the preference match. Any numbers work; only their ratio counts.</small></p><div class="form">${WF.map(([k,t])=>inp([k,t,'number'])).join('')}</div></section>
  <section class="panel s5 tint-sage"><h2>Backup and restore</h2><p>${b?`Last backup ${fmt(b)}.`:'No backup yet.'} Clearing this browser’s data erases your records, so turn on one of the automatic options below.</p><div class="row"><button class="primary" data-act="backup">Export backup</button><label class="btn">Import a backup<input type="file" accept=".json" id="import" hidden></label></div><p><button data-act="csv">Export school list as CSV</button></p></section>${autoPanels()}</div>`;
};
function backup(){
  Store.set('backup',{type:'meta',on:day()});
  saveFile(`application-studio-backup-${day()}.json`,JSON.stringify({app:'application-studio',v:1,docs:liveDocs()},null,1));
}
function importBackup(file){
  file.text().then(t=>{
    const j=JSON.parse(t);
    if(j.app!=='application-studio'||typeof j.docs!=='object')throw 0;
    const before=new Map(Store.docs);
    Object.entries(j.docs).forEach(([k,v])=>{if(v&&typeof v==='object'&&v.type!=='_gone')Store.docs.set(k,{...v,at:Date.now()})});
    Store.persist();render();
    toast(`Imported ${Object.keys(j.docs).length} records.`,()=>{Store.docs=before;Store.persist()});
  }).catch(()=>toast('That file is not a studio backup.'));
}
function csv(){
  const q=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  saveFile('school-list.csv',[['School','State','Status','Academic read','Preference match','Out-of-state matriculant %','Secondary due','Notes'],...listed().map(s=>{const f=fit(s),r=rec(s.id);return [s.name,s.st,r.status||'',f.tier,f.pref,s.a1?.matOOS,r.secDue,r.notes]})].map(r=>r.map(q).join(',')).join('\n'));
}
