'use strict';
const ICON={today:'M4 11l8-7 8 7v9h-5v-6H9v6H4z',schools:'M12 4l10 5-10 5L2 9zM6 12v5c3 3 9 3 12 0v-5',list:'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.700 6.600 19.600l1.100-6L3.200 9.400l6.100-.8z',tracker:'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v12h-4z',essays:'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',timeline:'M5 6h14v14H5zM5 10h14M9 3v5M15 3v5',hours:'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4l3 2',letters:'M4 6h16v12H4zM4 7l8 6 8-6',interviews:'M4 5h16v11H10l-5 4v-4H4z',money:'M4 7h16v11H4zM12 10a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',notes:'M6 3h9l3 3v15H6zM9 10h6M9 14h6',sources:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',settings:'M12 4a4 4 0 100 8 4 4 0 000-8zM5 20c1-4 4-6 7-6s6 2 7 6',more:'M5 12h.01M12 12h.01M19 12h.01',prefs:'M12 9a3 3 0 100 6 3 3 0 000-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1'};
const svg=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const NAV=[['today','Today'],['schools','Schools'],['list','My list'],['tracker','Tracker'],['essays','Essays'],['timeline','Timeline'],['hours','Experiences'],['letters','Letters'],['interviews','Interviews'],['money','Money'],['notes','Notes & files'],['sources','Data & sources'],['settings','Profile & backup'],['prefs','Settings']];
const MAIN=['today','schools','tracker','essays'];
const VIEWS={};
const route=()=>{const h=location.hash.slice(1)||'today';const m=h.match(/^school-(s\d+)$/);return m?{view:'school',id:m[1]}:{view:VIEWS[h]?h:'today'}};
function rail(){
  const r=route().view,cur=r==='school'?'schools':r;
  $('#rail').innerHTML=`<a class="brand" href="#today" aria-label="Application Studio, home"><img src="art/logo.png" alt=""><span>Application<br>Studio</span></a>`+NAV.filter(([k])=>!(prefs().hide||[]).includes(k)).map(([k,t])=>`<a href="#${k}" class="${MAIN.includes(k)?'':'extra'}" ${k===cur?'aria-current="page"':''}>${svg(k)}<span>${t}</span></a>`).join('')+
  `<button class="nav more" data-act="more" aria-label="More sections">${svg('more')}<span>More</span></button><div class="gap"></div><button class="nav quiet search" data-act="theme" title="Switch light or dark">Light / dark</button><div class="sync" id="sync"></div>`;
  paintSync();
}
/* collage header: words on paper, an engraving over flat colour fields */
function plate(title,sub,art,{field='var(--slate)',strip='var(--butter)',imgStyle='height:118%;right:12%;top:-6%',ink=false,extra='',actions=''}={}){
  return `<header class="plate ${extra.hero?'hero':''}"><div class="words">${extra.pre||''}<h1>${title}</h1><p>${sub}</p>${actions?`<div class="row" style="margin-top:20px">${actions}</div>`:''}</div>
  <div class="art"><img src="art/${art}.webp" alt="" class="${ink?'ink':''}" style="${imgStyle}">${extra.over||''}</div></header>`;
}
const bar=(pct,proj)=>`<div class="bar"><i style="width:${Math.min(100,pct)}%"></i>${proj?`<i class="p" style="width:${Math.max(0,Math.min(100-pct,proj))}%"></i>`:''}</div>`;

/* ---------- Today ---------- */
function readiness(){
  const p=profile(),es=Store.all('essay'),ex=Store.all('exp'),lt=Store.all('letter'),L=listed();
  const ps=es.find(e=>e.kind==='Personal statement');
  const psPct=!ps?0:ps.status==='Final'?1:ps.status==='Revising'?.65:ps.text?.length>300?.4:.1;
  const act=ex.filter(e=>e.include&&(e.desc||'').length>100).length;
  const mme=ex.filter(e=>e.mme&&(e.mmeText||'').length>200).length;
  const got=lt.filter(l=>['Uploaded','Received by AMCAS'].includes(l.status)).length;
  return [
    ['Personal statement',psPct,ps?ps.status:'Not started','#essays'],
    ['Activity descriptions',Math.min(1,act/Math.max(1,Math.min(15,ex.length||8))),`${act} written`,'#hours'],
    ['Most meaningful',mme/3,`${mme} of 3`,'#hours'],
    ['Letters in',Math.min(1,got/4),`${got} uploaded`,'#letters'],
    ['School list',Math.min(1,L.length/(+p.goal||30)),`${L.length} of ${p.goal}`,'#list']];
}
function actions(){
  const p=profile(),es=Store.all('essay'),ex=Store.all('exp'),lt=Store.all('letter'),L=listed(),out=[];
  const add=(w,t,why,href)=>out.push({w,t,why,href});
  L.forEach(s=>{const r=rec(s.id);if(['Secondary received','Secondary in progress'].includes(r.status)){const d=dueDate(r);add(100-until(d),`Finish the ${label(s)} secondary`,`${until(d)<0?'Past':'Due'} ${fmt(d)}.`,'#tracker')}});
  Store.all('task').filter(t=>!t.done&&t.due&&until(t.due)<=14).forEach(t=>add(90-until(t.due),t.title,`${until(t.due)<0?'Overdue since':'Due'} ${fmt(t.due)}.`,'#timeline'));
  if(L.length<(+p.goal||30))add(52,'Build your school list',`${L.length} of ${p.goal} chosen. Secondaries, fees and essays all follow from it.`,'#list');
  const ps=es.find(e=>e.kind==='Personal statement');
  if(!ps||ps.status!=='Final')add(ps?58:62,ps?'Revise your personal statement':'Start your personal statement',`5,300 characters. Aim to finish before AMCAS opens.`,'#essays');
  if(lt.filter(l=>l.status!=='Planned').length<4)add(60,'Ask your letter writers','Asking in January or February gives writers time before spring finals.','#letters');
  if(!ex.length)add(59,'Add your experiences','Hours, dates and supervisors are easiest to record now.','#hours');
  else{const noH=ex.filter(e=>!+e.hoursDone).length;if(noH)add(55,`Log hours for ${noH} experience${noH>1?'s':''}`,'Totals are empty until you enter them.','#hours')}
  if(L.some(s=>/required/i.test(fv(s,'preview')||'')&&!/^not/i.test(fv(s,'preview')))&&!Store.get('tl_preview-take')?.done)add(57,'Plan your PREview date','A school on your list requires it. 2027 sittings run April to October.','#timeline');
  if(L.some(s=>/required/i.test(fv(s,'casper')||'')&&!/^not/i.test(fv(s,'casper')))&&!Store.get('tl_casper-take')?.done)add(50,'Plan your Casper test','A school on your list requires it. Dates are set by Acuity Insights.','#timeline');
  if(!p.mcatDate)add(48,'Record your MCAT test date','Schools limit how old a score may be.','#settings');
  if(until('2027-07-01')>0&&!Store.get('tl_citizen')?.done)add(30,'Keep citizenship status current','You expect citizenship by June 2027. Enter it on AMCAS only once granted, and check schools’ rules for residents until then.','#timeline');
  return out.sort((a,b)=>b.w-a.w);
}
function countCard(p,toSub,toOpen){
  const q=prefs(),own=q.count==='own'&&q.countDate,open=q.count==='amcas';
  const n=own?until(q.countDate):open?toOpen:toSub;
  return `<div class="count glass"><b>${n>0?n:0}</b>days to ${own?esc(q.countLabel||'your date'):open?'AMCAS opening':'your submit target'}<br><small>${own?fmt(q.countDate):open?'Early May 2027 (estimate)':`${fmt(p.submitTarget)} · AMCAS likely opens in ${toOpen>0?toOpen+' days':'now'} (estimate)`}</small></div>`;
}
const dueDate=r=>r.secDue||day(new Date(asDate(r.received||day()).getTime()+14*864e5));
VIEWS.today=()=>{
  const p=profile(),L=listed(),acts=actions(),rd=readiness();
  const ready=Math.round(100*rd.reduce((a,x)=>a+x[1],0)/rd.length);
  const toOpen=until('2027-05-04'),toSub=until(p.submitTarget);
  const up=timeline().filter(e=>e.date&&until(e.date)>=0&&!Store.get('tl_'+e.key)?.done).slice(0,5);
  const es=Store.all('essay'),fin=es.filter(e=>e.status==='Final').length,h=hourTotals(),m=money(),lt=Store.all('letter');
  const hi=new Date().getHours(),greet=hi<12?'Good morning':hi<18?'Good afternoon':'Good evening';
  const first=acts[0];
  const html=plate('The road<br>to medicine.',`${greet}${p.name?', '+esc(p.name.split(' ')[0]):''}. ${first?`Today, start here: <strong>${esc(first.t.charAt(0).toLowerCase()+first.t.slice(1))}</strong>.`:'Nothing urgent today.'}`,'heartflower',
    {imgStyle:'height:100%;left:18%;top:0',extra:{hero:1,over:`${countCard(p,toSub,toOpen)}`},
    actions:`<a class="btn primary" href="${first?first.href:'#timeline'}">${first?'Do it now':'See timeline'}</a><a class="btn" href="#schools">Explore schools</a>`})+
  `<div class="cols">
   <section class="panel s7"><h2>Next moves</h2><ul class="list">${acts.slice(0,5).map(a=>`<li><div class="grow"><b><a href="${a.href}">${esc(a.t)}</a></b><br><small>${esc(a.why)}</small></div></li>`).join('')||'<li>You are caught up.</li>'}</ul></section>
   <section class="panel s5 tint-sage"><div class="row between"><h2>Readiness</h2><span class="num">${ready}%</span></div><p class="soft">The heart fills with colour as you record your work. It measures progress, not your chances.</p><div class="bloom" style="--empty:${100-ready}%" role="img" aria-label="Readiness ${ready} percent"><img src="art/heartflower.webp" alt=""><img src="art/heartflower.webp" alt=""></div>
     ${rd.map(([t,v,n,href])=>`<div style="margin-top:12px"><div class="row between"><a href="${href}">${t}</a><small>${esc(n)}</small></div>${bar(v*100)}</div>`).join('')}</section>
   <section class="panel s5 tint-butter"><h2>Coming up</h2><ul class="list">${up.map(e=>`<li><div class="when"><b>${asDate(e.date).getDate()}</b><span>${fmt(e.date,{month:'short'})} ’${String(asDate(e.date).getFullYear()).slice(2)}</span></div><div class="grow">${esc(e.title)}<br><span class="tag ${e.kind}">${KIND[e.kind]}</span></div></li>`).join('')}</ul><a href="#timeline">Full timeline</a></section>
   <section class="panel s7"><h2>Where things stand</h2>
     <div class="cols" style="margin:14px 0 0">
       <div class="s6"><a href="#list">School list</a><div class="num">${L.length}<small> of ${p.goal}</small></div>${bar(100*L.length/(p.goal||30))}</div>
       <div class="s6"><a href="#essays">Essays final</a><div class="num">${fin}<small> of ${es.length} drafts</small></div>${bar(es.length?100*fin/es.length:0)}</div>
       <div class="s6"><a href="#hours">Clinical hours</a><div class="num">${h.clinical.done}<small> done, ${h.clinical.proj} projected</small></div></div>
       <div class="s6"><a href="#hours">All experience hours</a><div class="num">${h.all.done}<small> done, ${h.all.proj} projected</small></div></div>
       <div class="s6"><a href="#letters">Letters uploaded</a><div class="num">${lt.filter(l=>['Uploaded','Received by AMCAS'].includes(l.status)).length}<small> of ${lt.length} tracked</small></div></div>
       <div class="s6"><a href="#money">Estimated cycle cost</a><div class="num">$${m.total.toLocaleString()}</div><small>$${m.paid.toLocaleString()} paid</small></div>
     </div></section>
  </div>`;
  return trimPanels(html);
};
function trimPanels(html){
  const off=prefs().off||[];if(!off.length)return html;
  const t=document.createElement('template');t.innerHTML=html;
  const all=[...t.content.querySelectorAll('.cols>section')].slice(0,4),keys=['next','ready','coming','stand'];
  all.forEach((el,i)=>{if(off.includes(keys[i])){el.remove();const mate=all[i^1];if(!off.includes(keys[i^1]))mate.className=mate.className.replace(/\bs\d+\b/,'s12')}});
  const d=document.createElement('div');d.append(t.content);return d.innerHTML;
}

/* ---------- Atlas ---------- */
const F={q:'',st:'',own:'',res:'',urban:false,warm:false,east:false,verified:false,fav:false,sort:'pref',n:40};
function atlasRows(){
  const p=profile(),q=F.q.toLowerCase();
  let r=SCHOOLS.map(s=>({s,f:fit(s,p)})).filter(({s,f})=>(!q||(s.name+' '+s.short+' '+s.city+' '+s.st).toLowerCase().includes(q))&&(!F.st||s.st===F.st)&&(!F.own||s.own===F.own)&&(!F.res||(F.res==='open'?['home','open','moderate'].includes(f.res):f.res==='home'))&&(!F.urban||s.urban)&&(!F.warm||s.warm)&&(!F.east||s.east)&&(!F.verified||s.f)&&(!F.fav||rec(s.id).fav));
  const key={pref:x=>-x.f.pref,name:x=>label(x.s),mcat:x=>-(num(fv(x.s,'medianMCAT'))??num(fv(x.s,'meanMCAT'))??0),gpa:x=>-(num(fv(x.s,'medianGPA'))??num(fv(x.s,'meanGPA'))??0),oos:x=>-(x.s.a1?.matOOS??-1),seats:x=>x.f.seats??1e9}[F.sort];
  return r.sort((a,b)=>{const x=key(a),y=key(b);return x<y?-1:x>y?1:label(a.s).localeCompare(label(b.s))});
}
const stat=(s,k)=>{const md=fv(s,'median'+k),mn=fv(s,'mean'+k);return md?`${num(md)} <small>median</small>`:mn?`${num(mn)} <small>mean</small>`:'<small>unconfirmed</small>'};
const tierTag=t=>`<span class="tag ${t==='Strong numbers'?'good':t==='Competitive'?'historical':t==='Reach'?'warn':t==='Residency barrier'?'bad':'unpublished'}">${t}</span>`;
function atlasTable(){
  const r=atlasRows();
  return `<p class="soft">${r.length} of ${SCHOOLS.length} schools</p><div class="scroll"><table><thead><tr><th><span class="skip">Favorite</span></th><th>School</th><th>MCAT</th><th>GPA</th><th>Out-of-state share</th><th>Academic read</th><th>Preference match</th><th></th></tr></thead><tbody>${r.slice(0,F.n).map(({s,f})=>`<tr>
  <td><button class="star" data-act="fav" data-id="${s.id}" aria-pressed="${!!rec(s.id).fav}" aria-label="Favorite ${esc(label(s))}">${rec(s.id).fav?'★':'☆'}</button></td>
  <td><a href="#school-${s.id}"><b>${esc(label(s))}</b></a><br><small>${esc(s.city)}, ${s.st} · ${s.own}</small></td>
  <td>${stat(s,'MCAT')}</td><td>${stat(s,'GPA')}</td><td>${s.a1?s.a1.matOOS+'%':'<small>none</small>'}</td><td>${tierTag(f.tier)}</td><td>${f.pref}</td>
  <td><button data-act="addlist" data-id="${s.id}" aria-pressed="${!!rec(s.id).list}">${rec(s.id).list?'On list':'Add'}</button></td></tr>`).join('')}</tbody></table></div>
  ${r.length>F.n?`<button data-act="morerows">Show ${Math.min(40,r.length-F.n)} more</button>`:''}${r.length?'':'<p>No school matches these filters. Clear one to widen the search.</p>'}`;
}
VIEWS.schools=()=>{
  const states=[...new Set(SCHOOLS.map(s=>s.st))].sort();
  const chk=(k,t)=>`<button data-act="toggle" data-k="${k}" aria-pressed="${F[k]}">${t}</button>`;
  return plate('Every MD school.',`All ${SCHOOLS.length} programs in the LCME directory. Numbers link to where they came from; anything not verified says so.`,'eye',{field:'var(--sage)',strip:'var(--slate)',imgStyle:'height:112%;right:6%;top:4%'})+
  `<div class="filters glass row"><input type="search" id="q" placeholder="Search school, city or state" value="${esc(F.q)}" aria-label="Search schools">
  <select data-f="st" aria-label="State"><option value="">All states</option>${states.map(s=>`<option ${F.st===s?'selected':''}>${s}</option>`).join('')}</select>
  <select data-f="own" aria-label="Type"><option value="">Public and private</option>${['public','private','state-related'].map(s=>`<option ${F.own===s?'selected':''}>${s}</option>`).join('')}</select>
  <select data-f="res" aria-label="Residency"><option value="">Any residency</option><option value="open" ${F.res==='open'?'selected':''}>Realistic for ${esc(profile().state)} resident</option><option value="home" ${F.res==='home'?'selected':''}>In my state</option></select>
  <select data-f="sort" aria-label="Sort by">${[['pref','Sort: preference match'],['name','Sort: name'],['mcat','Sort: MCAT'],['gpa','Sort: GPA'],['oos','Sort: out-of-state share'],['seats','Sort: fewest applicants per seat']].map(([v,t])=>`<option value="${v}" ${F.sort===v?'selected':''}>${t}</option>`).join('')}</select>
  ${chk('urban','Urban')}${chk('east','East Coast')}${chk('warm','Warm')}${chk('verified','School-site verified')}${chk('fav','Favorites')}</div><section class="panel" id="atlas">${atlasTable()}</section>`;
};

/* ---------- School page ---------- */
const FIELDS={medianGPA:'Median GPA',meanGPA:'Mean GPA',medianMCAT:'Median MCAT',meanMCAT:'Mean MCAT',classSize:'Class size',applications:'Applications',interviews:'Interviews',profileLabel:'Which class these describe',
 prerequisites:'Prerequisites',citizenship:'Citizenship and residency',preview:'AAMC PREview',casper:'Casper',
 primaryDeadline:'Primary deadline',secondaryDeadline:'Secondary deadline',cycleLabel:'Cycle these dates belong to',secondaryFee:'Secondary fee',
 tuitionInState:'Tuition (in-state or single rate)',tuitionOutState:'Tuition (out-of-state)',coaInState:'Cost of attendance (in-state or single)',coaOutState:'Cost of attendance (out-of-state)',costYear:'Cost year',aid:'Scholarships and aid',
 curriculum:'Curriculum',grading:'Grading',research:'Research',clinical:'Clinical affiliations',match:'Residency match',campus:'Location and campus'};
const GROUPS=[['Class profile',['medianGPA','meanGPA','medianMCAT','meanMCAT','classSize','applications','interviews','profileLabel']],['Requirements',['prerequisites','citizenship','preview','casper']],['Deadlines and fee',['primaryDeadline','secondaryDeadline','cycleLabel','secondaryFee']],['Cost and aid',['tuitionInState','tuitionOutState','coaInState','coaOutState','costYear','aid']],['Program',['curriculum','grading','research','clinical','match','campus']]];
function factRow(s,k){
  const x=fact(s,k);if(!x)return '';
  const src=x.mine?`<small>Recorded by you ${fmt(x.mine)}. ${link(x.u,'Your source')}</small>`:`<small>${link(x.u,'School source')} · checked Dec 31, 2026</small>`;
  return `<div class="fact"><dt>${FIELDS[k]}</dt><dd>${esc(x.v)}<br>${src}</dd></div>`;
}
const SCHOOLTAB={};
const promptList=s=>((s.prompts||[]).length?`<p><span class="tag historical">Published for 2026-27, not yet your cycle</span></p><ul class="list">${s.prompts.map((q,i)=>`<li><div class="grow">${esc(q.text)}<br><small>${esc(q.limit)}</small></div><button data-act="draft" data-id="${s.id}" data-i="${i}">Draft</button></li>`).join('')}</ul><small>${link(s.promptsUrl,'Source')} · wording may be shortened or paraphrased; confirm on the portal.</small>`:'<p>No prompts verified. Paste them in once you receive the secondary.</p>')+`<p><button data-act="newprompt" data-id="${s.id}">Add a prompt</button></p>`;
const STEPS=[['Primary','Primary submitted',['Primary submitted']],['Secondary','Secondary received',['Secondary received','Secondary in progress','Secondary submitted']],['Complete','Application complete',['Application complete']],['Interview','Interview invited',['Interview invited','Interview completed']],['Decision',null,['Waitlisted','Accepted','Rejected','Withdrawn']]];
const CHECKS=['Read the mission and requirements','Added to my AMCAS school list','Secondary received','Secondary essays finished','Secondary fee paid or waived','Letters assigned in AMCAS','PREview or Casper sent, if required','Application shows complete','Thank-you note after interview','Update letter, if the school welcomes one'];
function myApplication(s,r){
  const at=STEPS.findIndex(x=>x[2].includes(r.status)),checks=r.checks||{},extra=r.extra||[];
  const total=CHECKS.length+extra.length,done=CHECKS.filter(c=>checks[c]).length+extra.filter(x=>x.done).length;
  const inp=(k,t,type='date',ph='')=>`<label class="f">${t}<input type="${type}" id="sf_${k}" data-sf="${k}" data-id="${s.id}" value="${esc(r[k]||'')}" placeholder="${ph}"></label>`;
  const es=Store.all('essay').filter(e=>e.sid===s.id);
  const web=safeUrl(r.portal||'');
  const out=[['Admissions site',fv(s,'admissionsUrl')],['Prompt source',s.promptsUrl],['Your application portal',web]].filter(x=>safeUrl(x[1]||''));
  return `<section class="panel steps-panel"><ol class="steps">${STEPS.map(([t,st],i)=>`<li class="${i<at?'past':i===at?'now':''}">${st?`<button data-act="step" data-id="${s.id}" data-st="${st}" aria-current="${i===at?'step':'false'}">${t}</button>`:`<span>${i===at?esc(r.status):t}</span>`}</li>`).join('')}</ol>
    <div class="row"><label class="f" style="min-width:230px">Status<select data-status="${s.id}">${['',...STATUSES].map(x=>`<option value="${x}" ${x===(r.status||'')?'selected':''}>${x||'Not tracking'}</option>`).join('')}</select></label>
    ${(r.history||[]).length?`<small>${[...r.history].reverse().slice(0,4).map(h=>`${esc(h.status)}, ${fmt(h.at,{month:'short',day:'numeric'})}`).join(' &nbsp; ')}</small>`:'<small>Pick a status, or press a step, to start tracking.</small>'}</div></section>
  <div class="cols">
  <section class="panel s7"><div class="row between"><h2>Checklist</h2><small>${done} of ${total}</small></div>${bar(100*done/total)}
    <ul class="list checks">${CHECKS.map((c,i)=>`<li><input type="checkbox" id="ck${i}" data-check="${esc(c)}" data-id="${s.id}" ${checks[c]?'checked':''}><label class="grow" for="ck${i}">${c}</label></li>`).join('')}${extra.map((x,i)=>`<li><input type="checkbox" id="cx${i}" data-extra="${i}" data-id="${s.id}" ${x.done?'checked':''}><label class="grow" for="cx${i}">${esc(x.t)}</label><button class="quiet" data-act="delstep" data-id="${s.id}" data-i="${i}">Remove</button></li>`).join('')}</ul>
    <p><button data-act="addstep" data-id="${s.id}">Add your own step</button></p></section>
  <section class="panel s5 tint-slate"><h2>Dates and portal</h2><div class="form">${inp('received','Secondary received')}${inp('secDue','Secondary due')}${inp('secSent','Secondary submitted')}${inp('idate','Interview')}${inp('decided','Decision')}${inp('login','Portal username','text','No passwords')}</div>${inp('portal','Portal address','url','https://')}</section>
  <section class="panel s7"><h2>Notes</h2><label class="f">Why this school, mission fit, people you’ve talked to<textarea rows="6" data-note="${s.id}" id="note">${esc(r.notes||'')}</textarea></label><label class="f" style="margin-top:12px">Interview: format, questions to ask, how it went<textarea rows="5" data-sf="inotes" data-id="${s.id}" id="sf_inotes">${esc(r.inotes||'')}</textarea></label></section>
  <section class="panel s5 tint-butter"><h2>Essays for ${esc(label(s))}</h2><ul class="list">${es.map(e=>`<li><div class="grow"><b>${esc(e.title)}</b><br><small>${esc(e.status)} · ${words(e.text||'')} words</small></div><button data-act="goessay" data-id="${e.id}">Open</button></li>`).join('')||'<li>No drafts yet.</li>'}</ul>${promptList(s)}</section>
  </div>
  ${out.length?`<p class="quietlinks">${out.map(([t,u])=>link(u,t)).join('')}</p>`:''}`;
}
VIEWS.school=()=>{
  const s=BY[route().id];if(!s)return VIEWS.schools();
  const f=fit(s),r=rec(s.id),a=s.a1;
  const missing=Object.keys(FIELDS).filter(k=>!fact(s,k));
  const url=fv(s,'admissionsUrl');
  const find=`https://www.google.com/search?q=${encodeURIComponent(s.name+' MD admissions')}`;
  const tab=SCHOOLTAB[s.id]||(r.list||r.status?'mine':'info');
  return `<p><a href="#schools">All schools</a></p>`+plate(esc(label(s)),`${esc(s.name)}<br>${esc(s.city)}, ${s.st} · ${s.own} · LCME accreditation: ${esc(s.status)}`,'heartplate',{ink:true,field:'var(--butter)',strip:'var(--sage)',imgStyle:'width:78%;left:18%;top:-22%',
    actions:`<button class="primary" data-act="addlist" data-id="${s.id}">${r.list?'Remove from my list':'Add to my list'}</button><button data-act="fav" data-id="${s.id}" aria-pressed="${!!r.fav}">${r.fav?'★ Favorite':'☆ Favorite'}</button>${url?`<a class="btn" href="${esc(safeUrl(url))}" target="_blank" rel="noopener">Official admissions site</a>`:`<a class="btn" href="${esc(find)}" target="_blank" rel="noopener">Search for admissions site</a>`}`})+
  `<div class="row chips tabs">${[['mine','My application'],['info','About the school'],['nums','Numbers']].map(([k,t])=>`<button data-act="stab" data-id="${s.id}" data-v="${k}" aria-pressed="${tab===k}">${t}</button>`).join('')}</div>`+
  (tab==='mine'?myApplication(s,r):tab==='nums'?schoolCharts(s):`<div class="cols">
  <section class="panel s7"><div class="row between"><h2>Fit for you</h2>${tierTag(f.tier)}</div><p>${esc(f.acadText)}</p><p>${esc(f.resText)}</p><p><b>Preference match ${f.pref} of 100</b> <small>from your weights for East Coast, urban, climate, residency and research. Not a chance of admission.</small></p>
   <div class="cols" style="margin:10px 0 0"><div class="s6"><h3>Strengths</h3><ul>${f.good.map(x=>`<li>${esc(x)}</li>`).join('')||'<li>None identified from verified data.</li>'}</ul></div><div class="s6"><h3>Concerns</h3><ul>${f.bad.map(x=>`<li>${esc(x)}</li>`).join('')||'<li>None identified from verified data.</li>'}</ul></div></div>
   <small>Mission fit is yours to judge: record it in your notes.</small></section>
  <section class="panel s5 tint-slate"><h2>Admissions, 2025-26</h2>${a?`<div class="cols" style="margin:14px 0 0"><div class="s6"><div class="num">${a.apps.toLocaleString()}</div>applications</div><div class="s6"><div class="num">${a.mat}</div>matriculants</div><div class="s6"><div class="num">${a.appIS}%</div>of applications in-state</div><div class="s6"><div class="num">${a.matIS}%</div>of matriculants in-state</div></div><p><small>${link('https://www.aamc.org/media/86591/download?attachment','AAMC FACTS Table A-1')} · historical, fall 2025 entry. ${a.women}% of matriculants were women. The table does not report acceptances.</small></p>`:'<p>AAMC’s 2025-26 table has no row for this program.</p>'}</section>
  <section class="panel s7"><div class="row between"><h2>What’s verified</h2><button data-act="record" data-id="${s.id}">Record a value you checked</button></div>
   ${GROUPS.map(([t,ks])=>{const rows=ks.map(k=>factRow(s,k)).join('');return rows?`<h3 style="margin-top:20px">${t}</h3><dl>${rows}</dl>`:''}).join('')||'<p>Nothing from this school’s own site has been verified yet. Open its admissions page, then record what you find.</p>'}
   <h3 style="margin-top:22px">Unconfirmed</h3><p class="soft">${missing.map(k=>FIELDS[k]).join(', ')||'Nothing missing.'}</p></section>
  <section class="s5" style="display:grid;gap:18px;align-content:start">
   <div class="panel tint-butter"><h2>Secondary prompts</h2>${promptList(s)}</div>
  </section></div>`);
};

/* ---------- My list and compare ---------- */
const CMP=new Set();
let LISTTAB='list';
VIEWS.list=()=>{
  const p=profile(),L=listed().map(s=>({s,f:fit(s,p)})).sort((a,b)=>b.f.pref-a.f.pref);
  const n=t=>L.filter(x=>x.f.tier===t).length;
  const g=DB_DATA.grid,gi=+p.mcat>517?9:[486,490,494,498,502,506,510,514,518].findIndex(c=>+p.mcat<c);
  const band=+p.gpa>3.79?'Greater than 3.79':null,rate=band&&gi>=0?g.rows[band][gi]:null;
  const cmp=[...CMP].map(i=>BY[i]).filter(Boolean);
  const rows=[['Academic read',s=>tierTag(fit(s).tier)],['Preference match',s=>fit(s).pref],['MCAT',s=>stat(s,'MCAT')],['GPA',s=>stat(s,'GPA')],['Out-of-state matriculants',s=>s.a1?s.a1.matOOS+'%':'—'],['Applications per matriculant',s=>fit(s).seats??'—'],['Class size',s=>esc(fv(s,'classSize')||'unconfirmed')],['Cost of attendance',s=>esc(fv(s,'coaOutState')&&s.st!==p.state?fv(s,'coaOutState'):fv(s,'coaInState')||'unconfirmed')],['Secondary fee',s=>esc(fv(s,'secondaryFee')||'unconfirmed')],['PREview',s=>esc(fv(s,'preview')||'unconfirmed')],['Casper',s=>esc(fv(s,'casper')||'unconfirmed')],['Setting',s=>`${s.urban?'Urban':'Smaller city'}, ${s.own}`]];
  return plate('Your list.',`${L.length} of ${p.goal} schools. ${n('Strong numbers')} strong numbers, ${n('Competitive')} competitive, ${n('Reach')} reach, ${n('Not rated')} not rated.`,'plant',{field:'var(--spruce)',strip:'var(--sage)',imgStyle:'height:122%;right:14%;top:-4%',
    actions:`<button class="primary" data-act="suggest">Suggest a starting list</button><a class="btn" href="#schools">Add schools</a>`})+
  `<div class="row chips tabs">${[['list','Schools'],['sit','Where you sit']].map(([k,t])=>`<button data-act="ltab" data-v="${k}" aria-pressed="${LISTTAB===k}">${t}</button>`).join('')}</div>`+
  (LISTTAB==='sit'?listPlot():(rate?`<p class="note">Nationally, applicants with your GPA and MCAT band were accepted to at least one MD school ${rate}% of the time (2023-24 to 2025-26, ${link('https://www.aamc.org/media/86721/download?attachment','AAMC Table A-23')}). That is a group average across all MD schools, not your odds at any school.</p>`:'')+
  (L.length?`<section class="panel"><div class="scroll"><table><thead><tr><th>Compare</th><th>School</th><th>Academic read</th><th>Why it may fit</th><th>Watch</th><th></th></tr></thead><tbody>${L.map(({s,f})=>`<tr><td><input type="checkbox" data-cmp="${s.id}" ${CMP.has(s.id)?'checked':''} aria-label="Compare ${esc(label(s))}"></td><td><a href="#school-${s.id}"><b>${esc(label(s))}</b></a><br><small>${s.st} · match ${f.pref}</small></td><td>${tierTag(f.tier)}</td><td><small>${esc(f.good[0]||'—')}</small></td><td><small>${esc(f.bad[0]||'—')}</small></td><td><button class="quiet" data-act="addlist" data-id="${s.id}">Remove</button></td></tr>`).join('')}</tbody></table></div></section>`:`<section class="panel"><h2>No schools yet</h2><p>Ask for a suggested list to review, or add schools from the atlas.</p></section>`)+
  (cmp.length>1?`<section class="panel" style="margin-top:18px"><h2>Side by side</h2><div class="scroll"><table><thead><tr><th></th>${cmp.map(s=>`<th>${esc(label(s))}</th>`).join('')}</tr></thead><tbody>${rows.map(([t,fn])=>`<tr><th>${t}</th>${cmp.map(s=>`<td>${fn(s)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`:L.length?'<p class="soft">Tick two to four schools to compare them side by side.</p>':''));
};
