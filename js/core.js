'use strict';
const $=(s,e=document)=>e.querySelector(s), $$=(s,e=document)=>[...e.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=p=>p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const asDate=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d||1)};
const until=s=>Math.round((asDate(s)-asDate(day()))/864e5);
const fmt=(s,o={month:'short',day:'numeric',year:'numeric'})=>s?asDate(s).toLocaleDateString('en-US',o):'';
const num=v=>{const m=String(v??'').replace(/,/g,'').match(/\d+(\.\d+)?/);return m?+m[0]:null};
const safeUrl=u=>/^https:\/\//.test(u||'')?u:'';
const link=(u,t)=>safeUrl(u)?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`:'';

let DB_DATA=null, SCHOOLS=[], BY={};
const STATUSES=['Researching','Shortlisted','Primary submitted','Secondary received','Secondary in progress','Secondary submitted','Application complete','Interview invited','Interview completed','Waitlisted','Accepted','Rejected','Withdrawn'];

/* ---------- storage: this browser only, like any static site. Back up from Profile. ---------- */
const Store={
  docs:new Map(), KEY:'studio.v1', ok:true, changed:[],
  fresh:v=>v.type==='exp'&&v.periods?.length?{...v,hoursDone:hoursOf(v)}:v,   // ranged hours grow with the calendar
  get:id=>{const v=Store.docs.get(id);return v&&v.type!=='_gone'?Store.fresh(v):undefined},
  all(type){return [...this.docs].filter(([,v])=>v.type===type).map(([id,v])=>({...Store.fresh(v),id}))},
  load(){
    try{this.docs=new Map(Object.entries(JSON.parse(localStorage.getItem(this.KEY)||'{}')))}
    catch(e){this.ok=false}   // unreadable data is left untouched, never overwritten
  },
  persist(quiet){
    if(!this.ok){toast('Your saved data could not be read, so nothing is being written over it.');return false}
    try{localStorage.setItem(this.KEY,JSON.stringify(Object.fromEntries(this.docs)));if(!quiet)this.changed.forEach(f=>f());return true}
    catch(e){toast('This browser refused to save. Export a backup now.');return false}
  },
  set(id,data){const v={...data};delete v.id;v.at=Date.now();this.docs.set(id,v);const r=this.persist();paintSync();return r},
  patch(id,part,base){return this.set(id,{...(base||{}),...(this.get(id)||{}),...part})},
  remove(id){this.docs.set(id,{type:'_gone',at:Date.now()});this.persist();paintSync()}   // remembered, so sync doesn't bring it back
};
addEventListener('storage',e=>{if(e.key===Store.KEY){Store.load();softRender()}});
function paintSync(){
  const el=$('#sync');if(!el)return;
  const b=Store.get('backup')?.on;
  el.textContent=!Store.ok?'Saving is paused':'Saved in this browser'+(b?` · backup ${fmt(b,{month:'short',day:'numeric'})}`:' · no backup yet');
}

/* ---------- profile & school records ---------- */
const DEFAULT_PROFILE={name:'',gpa:'',mcat:'',state:'PA',submitTarget:'2027-05-28',goal:30,wEast:30,wUrban:25,wWarm:10,wResidency:25,wResearch:10,secondaryGuess:100};
const profile=()=>({...DEFAULT_PROFILE,...(Store.get('profile')||{})});
const saveProfile=p=>Store.patch('profile',{...p,type:'profile'});
const rec=sid=>Store.get('school_'+sid)||{};
const setRec=(sid,part)=>Store.patch('school_'+sid,part,{type:'school',sid,history:[]});
const listed=()=>SCHOOLS.filter(s=>rec(s.id).list);
function setStatus(sid,status){
  const r=rec(sid);if(r.status===status)return;
  const part={status,list:true,history:[...(r.history||[]),{at:day(),status}]};
  if(status==='Secondary received'&&!r.received)part.received=day();
  setRec(sid,part);
}
const label=s=>s.short||s.a1name||s.name;
/* a value you recorded yourself wins over the bundled one, and says so */
function fact(s,k){const c=rec(s.id).custom?.[k];if(c)return {v:c.v,u:c.u,mine:c.at};return s.f?.[k]||null}
const fv=(s,k)=>fact(s,k)?.v??null;

/* ---------- fit: transparent rules, never an admission probability ---------- */
function fit(s,p=profile()){
  const mm=num(fv(s,'medianMCAT')),am=num(fv(s,'meanMCAT')),mg=num(fv(s,'medianGPA')),ag=num(fv(s,'meanGPA'));
  const m=mm??am,g=mg??ag,you={m:+p.mcat||null,g:+p.gpa||null};
  let acad='unknown',acadText='This school’s GPA and MCAT are not confirmed here, so academics are not rated.';
  if(m&&g&&you.m&&you.g){
    const dm=you.m-m,dg=you.g-g;
    acad=dm>=1&&dg>=0?'above':dm>=-1&&dg>=-.08?'within':'below';
    const part=(mine,ref,kind,d)=>`${kind} ${mine} against a published ${d} of ${ref}`;
    acadText=`${part(you.m,m,'MCAT',mm?'median':'mean')}; ${part(you.g,g,'GPA',mg?'median':'mean')}.`;
  }
  const a=s.a1;let res='unknown';
  if(s.st===p.state)res='home';else if(a)res=a.matOOS>=50?'open':a.matOOS>=25?'moderate':a.matOOS>=10?'limited':'closed';
  const seats=a&&a.mat?Math.round(a.apps/a.mat):null;
  const resText={home:`In-state for you (${p.state}). ${a?a.matIS+'% of 2025-26 matriculants were in-state.':''}`,open:`Out-of-state friendly: ${a?.matOOS}% of matriculants came from outside ${s.st}.`,moderate:`Leans in-state: ${a?.matOOS}% of matriculants were out-of-state.`,limited:`Strong in-state preference: only ${a?.matOOS}% of matriculants were out-of-state.`,closed:`Very few out-of-state students: ${a?.matOOS}% of matriculants.`,unknown:'No AAMC residency figures for this school.'}[res];
  const research=!!fv(s,'research');
  const W={east:+p.wEast,urban:+p.wUrban,warm:+p.wWarm,res:+p.wResidency,research:+p.wResearch},tot=Object.values(W).reduce((x,y)=>x+y,0)||1;
  const pref=Math.round(100*(W.east*s.east+W.urban*s.urban+W.warm*s.warm+W.res*({home:1,open:1,moderate:.5,limited:.15,closed:0,unknown:.3}[res])+W.research*(research?1:0))/tot);
  let tier=acad==='unknown'?'Not rated':acad==='below'?'Reach':seats&&seats>=80&&acad!=='above'?'Reach':acad==='above'&&(!seats||seats<80)?'Strong numbers':'Competitive';
  if(res==='closed')tier='Residency barrier';
  const good=[],bad=[];
  if(acad==='above')good.push('Your GPA and MCAT are above the published figures.');
  if(acad==='within')good.push('Your numbers sit close to the published figures.');
  if(acad==='below')bad.push('At least one of your numbers is below the published figure.');
  if(res==='home')good.push('You apply as a state resident.');
  if(res==='open')good.push('Admits mostly or largely from out of state.');
  if(res==='limited'||res==='closed')bad.push(resText);
  if(s.urban&&s.east)good.push('Urban East Coast setting.');else{if(!s.urban)bad.push('Smaller city or suburb, not the urban setting you prefer.');if(!s.east)bad.push('Outside the East Coast.');}
  if(s.warm)good.push('Warmer climate.');
  if(research)good.push('Publishes research opportunities.');
  if(seats&&seats>=80)bad.push(`About ${seats} applications for every matriculant.`);
  if(/probation/i.test(s.status))bad.push(`LCME status: ${s.status}.`);
  if(/preliminary/i.test(s.status))bad.push('New program with preliminary accreditation.');
  if(/Uniformed/.test(s.name))bad.push('Military medical school: expect a service commitment and citizenship rules. Confirm on its site.');
  if(!s.f)bad.push('Requirements not yet verified from the school’s own site.');
  return {acad,acadText,res,resText,seats,pref,tier,good,bad};
}
function suggestList(n){
  const p=profile();
  return SCHOOLS.filter(s=>s.a1&&s.status==='Full'&&!/Uniformed/.test(s.name)&&!['limited','closed'].includes(fit(s,p).res))
    .map(s=>{const f=fit(s,p);return {s,score:f.pref+{above:18,within:12,below:-12,unknown:0}[f.acad]+(s.f?5:0)+(f.res==='home'?12:0)}})
    .sort((a,b)=>b.score-a.score).slice(0,n).map(x=>x.s);
}

/* ---------- ui helpers ---------- */
let toastTimer;
function toast(msg,undo){
  const t=$('#toast');t.textContent=msg;
  if(undo){const b=document.createElement('button');b.textContent='Undo';b.onclick=()=>{undo();t.textContent='';render()};t.append(b)}
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.textContent='',undo?7000:3500);
}
/* hours from date ranges: weekly average times the weeks gone by, plus other hours and logged sessions */
const periodHours=q=>{const to=q.to&&q.to<day()?q.to:day();return q.from&&+q.hpw>0&&q.from<=to?Math.round(((asDate(to)-asDate(q.from))/864e5+1)/7*+q.hpw):0};
const hoursOf=e=>Math.round(((+e.base||0)+e.periods.reduce((a,q)=>a+periodHours(q),0)+(e.log||[]).reduce((a,l)=>a+(+l.h||0),0))*100)/100;

/* generic add/edit dialog. fields: [key,label,type,options]. type 'head' starts a section. */
function form(title,fields,values,onSave,onDelete){
  const d=$('#dlg');
  const input=([k,l,t='text',o])=>{
    if(t==='head')return `<h3 class="sec">${esc(l)}</h3>`;
    if(t==='hours')return hoursBlock(values);
    const v=values[k]??'',wide=t==='area'||t==='wide'||k==='title';
    if(t==='check')return `<label class="sw"><span>${esc(l)}</span><input type="checkbox" role="switch" name="${k}" ${v?'checked':''}></label>`;
    const inner=t==='area'?`<textarea name="${k}" rows="3" ${o?`data-max="${o}"`:''}>${esc(v)}</textarea>`
      :t==='select'?`<select name="${k}">${o.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')}</select>`
      :`<input name="${k}" type="${t}" value="${esc(v)}" ${t==='number'?'step="any"':''}>`;
    return `<label class="f ${wide?'wide':''}"><span class="lab">${esc(l)}${o&&t==='area'?'<em></em>':''}</span>${inner}</label>`;
  };
  d.innerHTML=`<form method="dialog" class="sheet"><header><h2>${esc(title)}</h2><button type="button" class="quiet" data-x aria-label="Close">✕</button></header>
    <div class="form">${fields.map(input).join('')}</div>
    <footer><span>${onDelete?'<button type="button" class="quiet danger" data-del>Delete</button>':''}</span>
    <span class="row"><button type="button" data-x>Cancel</button><button class="primary">Save</button></span></footer></form>`;
  $$('[data-x]',d).forEach(b=>b.onclick=()=>d.close());
  if(onDelete)$('[data-del]',d).onclick=()=>{d.close();onDelete();render()};
  const f=$('form',d),grow=t=>{t.style.height='auto';t.style.height=Math.min(320,t.scrollHeight+2)+'px'};
  const count=t=>{const em=t.closest('label').querySelector('em');if(em){em.textContent=`${t.value.length} of ${(+t.dataset.max).toLocaleString()}`;em.classList.toggle('over-limit',t.value.length>+t.dataset.max)}};
  const hours=fields.some(x=>x[2]==='hours')&&wireHours(f,values);
  f.addEventListener('input',e=>{if(e.target.matches('textarea')){grow(e.target);if(e.target.dataset.max)count(e.target)}});
  f.onsubmit=e=>{
    e.preventDefault();const out={...values};
    for(const [k,,t] of fields){const el=t!=='head'&&t!=='hours'&&d.querySelector(`[name="${k}"]`);if(el)out[k]=t==='check'?el.checked:el.value}
    if(hours)hours.read(out);
    d.close();onSave(out);render();
  };
  d.showModal();
  $$('textarea',d).forEach(t=>{grow(t);if(t.dataset.max)count(t)});
  f.querySelector('.form').scrollTop=0;
}
const periodRow=(q={})=>`<div class="period"><label class="f"><span class="lab">From</span><input type="date" data-p="from" value="${esc(q.from||'')}"></label><label class="f"><span class="lab">To (blank = now)</span><input type="date" data-p="to" value="${esc(q.to||'')}"></label><label class="f"><span class="lab">Hours a week</span><input type="number" step="any" min="0" data-p="hpw" value="${esc(q.hpw||'')}"></label><b data-out></b><button type="button" class="quiet" data-rm aria-label="Remove this range">✕</button></div>`;
function hoursBlock(v){
  const range=!!v.periods?.length;
  return `<div class="hours wide"><div class="seg" role="group" aria-label="How to count hours"><button type="button" data-mode="total" aria-pressed="${!range}">Type a total</button><button type="button" data-mode="range" aria-pressed="${range}">Date range and weekly average</button></div>
    <div data-pane="total" class="pair" ${range?'hidden':''}><label class="f"><span class="lab">Hours completed</span><input type="number" step="any" name="hoursDone" value="${esc(v.hoursDone??'')}"></label><label class="f"><span class="lab">Hours a week from now</span><input type="number" step="any" name="hoursPerWeek" value="${esc(v.hoursPerWeek??'')}"></label></div>
    <div data-pane="range" ${range?'':'hidden'}><div class="periods">${(range?v.periods:[{from:v.start||'',to:v.end||'',hpw:v.hoursPerWeek||''}]).map(periodRow).join('')}</div>
      <button type="button" class="quiet" data-add>+ Add another range</button>
      <label class="f other"><span class="lab">Other hours, outside these ranges</span><input type="number" step="any" name="base" value="${esc(v.base??'')}"></label>
      <p class="sum" aria-live="polite"></p></div></div>`;
}
function wireHours(f,v){
  const box=$('.hours',f);let range=!!v.periods?.length;
  const logged=(v.log||[]).reduce((a,l)=>a+(+l.h||0),0);
  const rows=()=>$$('.period',box).map(r=>({el:r,from:$('[data-p=from]',r).value,to:$('[data-p=to]',r).value,hpw:$('[data-p=hpw]',r).value}));
  const total=()=>{
    let sum=0;for(const q of rows()){const h=periodHours(q);sum+=h;$('[data-out]',q.el).textContent=h?h.toLocaleString()+' h':''}
    const base=+$('[name=base]',box).value||0,all=Math.round((sum+base+logged)*100)/100;
    $('.sum',box).innerHTML=`<b>${all.toLocaleString()} hours</b> so far${logged?`, including ${logged.toLocaleString()} from logged sessions`:''}. ${rows().some(q=>!q.to)?'This keeps counting each week.':''}`;
  };
  box.addEventListener('click',e=>{
    const m=e.target.closest('[data-mode]');
    if(m){range=m.dataset.mode==='range';$$('[data-mode]',box).forEach(b=>b.setAttribute('aria-pressed',b===m));$$('[data-pane]',box).forEach(p=>p.hidden=p.dataset.pane!==m.dataset.mode);total();return}
    if(e.target.closest('[data-add]')){$('.periods',box).insertAdjacentHTML('beforeend',periodRow());return}
    if(e.target.closest('[data-rm]')){e.target.closest('.period').remove();total()}
  });
  box.addEventListener('input',total);total();
  return {read(out){
    const periods=range?rows().filter(q=>q.from&&+q.hpw>0).map(({from,to,hpw})=>({from,to,hpw:+hpw})):[];
    if(periods.length){
      const open=periods.find(q=>!q.to||q.to>=day());
      Object.assign(out,{periods,base:$('[name=base]',box).value,hoursPerWeek:open?open.hpw:'',ongoing:!!open||out.ongoing});
      out.start||=periods.map(q=>q.from).sort()[0];out.hoursDone=hoursOf(out);
    }else Object.assign(out,{periods:[],base:'',hoursDone:$('[name=hoursDone]',box).value,hoursPerWeek:$('[name=hoursPerWeek]',box).value});
  }};
}
/* add/edit/delete for a simple record type */
function editRecord(type,title,fields,id,defaults={}){
  const cur=id?Store.get(id):null;
  form((cur?'Edit ':'Add ')+title,fields,{...defaults,...cur},v=>Store.set(id||uid(type),{...v,type}),
    cur&&(()=>{const keep={...cur};Store.remove(id);toast('Deleted.',()=>Store.set(id,keep))}));
}
function saveFile(filename,data){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
