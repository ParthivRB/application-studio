'use strict';
let lastHash=null,typing=false,stale=false;
function render(){
  const r=route(),y=scrollY,same=lastHash===location.hash;
  const a=document.activeElement,id=a?.id,pos=a?.selectionStart;
  const board=$('.board')?.scrollLeft;
  applyPrefs();
  rail();document.body.dataset.v=r.view;$('#main').innerHTML=VIEWS[r.view]()+footLinks(r.view);
  document.title=(r.view==='school'&&BY[r.id]?label(BY[r.id]):NAV.find(n=>n[0]===r.view)?.[1]||'Today')+' · Application Studio';
  if(same){scrollTo(0,y);if(board&&$('.board'))$('.board').scrollLeft=board;if(id){const el=document.getElementById(id);if(el){el.focus({preventScroll:true});try{el.setSelectionRange(pos,pos)}catch(e){}}}}
  else{scrollTo(0,0);lastHash=location.hash}
  stale=false;
}
/* a change from another tab never yanks a field out from under the cursor */
function softRender(){if(document.activeElement?.matches('input,textarea'))stale=true;else render()}

const ACT={
  more:()=>$('#rail').classList.toggle('open'),
  theme:()=>{const d=document.documentElement,dark=d.dataset.theme?d.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;setPrefs({theme:dark?'light':'dark'});render()},
  pref:b=>{setPrefs({[b.dataset.k]:b.dataset.v});render()},
  flip:b=>{const {list,k}=b.dataset,l=prefs()[list]||[];setPrefs({[list]:l.includes(k)?l.filter(x=>x!==k):[...l,k]});render()},
  resetprefs:()=>{const keep={...prefs()};Store.set('prefs',{type:'prefs'});toast('Settings reset.',()=>Store.set('prefs',keep));render()},
  stab:b=>{SCHOOLTAB[b.dataset.id]=b.dataset.v;render()},
  step:b=>{setStatus(b.dataset.id,b.dataset.st);render()},
  addstep:b=>{const id=b.dataset.id;form('Add a step',[['t','What needs doing','wide']],{t:''},o=>{if(o.t.trim())setRec(id,{extra:[...(rec(id).extra||[]),{t:o.t.trim(),done:false}]})})},
  delstep:b=>{const id=b.dataset.id,l=rec(id).extra;setRec(id,{extra:l.filter((_,i)=>i!=b.dataset.i)});toast('Step removed.',()=>setRec(id,{extra:l}));render()},
  goessay:b=>{ESS={sel:b.dataset.id,tab:'write'};location.hash='essays'},
  mock:mockQuestion,
  fav:b=>{setRec(b.dataset.id,{fav:!rec(b.dataset.id).fav});render()},
  addlist:b=>{const id=b.dataset.id,r=rec(id);if(r.list){setRec(id,{list:false,status:''});CMP.delete(id);toast('Removed from your list.',()=>setRec(id,{list:true,status:r.status}))}else setRec(id,{list:true,status:r.status||'Shortlisted',history:[...(r.history||[]),{at:day(),status:'Shortlisted'}]});render()},
  toggle:b=>{F[b.dataset.k]=!F[b.dataset.k];F.n=40;render()},
  morerows:()=>{F.n+=40;render()},
  suggest:()=>{
    const want=Math.max(0,(+profile().goal||30)-listed().length);
    const pick=suggestList(+profile().goal||30).filter(s=>!rec(s.id).list).slice(0,want);
    const d=$('#dlg');
    d.innerHTML=`<h2>A starting list to review</h2><p class="soft">Ranked by your preference weights, residency access and, where verified, your numbers against the school’s. Schools without verified stats are not judged academically. Untick any you don’t want.</p><ul class="list">${pick.map(s=>{const f=fit(s);return `<li><input type="checkbox" checked value="${s.id}" id="c${s.id}"><label class="grow" for="c${s.id}"><b>${esc(label(s))}</b> <small>${s.st} · match ${f.pref}</small></label>${tierTag(f.tier)}</li>`}).join('')||'<li>Your list already meets your target.</li>'}</ul><div class="row" style="margin-top:14px"><button class="primary" id="ok">Add ticked schools</button><button id="no">Cancel</button></div>`;
    $('#no',d).onclick=()=>d.close();
    $('#ok',d).onclick=()=>{$$('input:checked',d).forEach(i=>setRec(i.value,{list:true,status:'Shortlisted',history:[{at:day(),status:'Shortlisted'}]}));d.close();render()};
    d.showModal();
  },
  record:b=>{const id=b.dataset.id;form('Record a value you checked',[['k','Which fact','select',Object.values(FIELDS)],['v','What the page says','area'],['u','Page address (https)','wide']],{k:Object.values(FIELDS)[0]},o=>{
    if(!o.v.trim()||!safeUrl(o.u)){toast('Add the value and an https source address.');return}
    const k=Object.keys(FIELDS).find(x=>FIELDS[x]===o.k);setRec(id,{custom:{...(rec(id).custom||{}),[k]:{v:o.v,u:o.u,at:day()}}})})},
  draft:b=>{const s=BY[b.dataset.id],q=s.prompts[+b.dataset.i];newEssay({title:`${label(s)} secondary ${+b.dataset.i+1}`,sid:s.id,prompt:q.text,themes:tagPrompt(q.text),...limitFrom(q.limit)});location.hash='essays'},
  newprompt:b=>{const id=b.dataset.id;form('Add a secondary prompt',[['prompt','Prompt, as the school words it','area'],['limit','Limit','number'],['unit','Unit','select',['characters','words']]],{unit:'characters'},o=>{if(!o.prompt.trim())return;newEssay({...o,title:`${label(BY[id])} secondary`,sid:id,themes:tagPrompt(o.prompt)});location.hash='essays'})},
  newessay:()=>{newEssay();render()},
  newps:()=>{newEssay({kind:'Personal statement',title:'AMCAS personal statement',limit:LIMITS.ps});render()},
  open:b=>{ESS={sel:b.dataset.sel,tab:'write'};typing=false;render()},
  overlap:()=>{ESS.tab=ESS.tab==='overlap'?'write':'overlap';render()},
  core:b=>{newEssay({title:`Core answer: ${b.dataset.t}`,kind:'Other statement',themes:[b.dataset.t]});render()},
  common:b=>{const [t,q]=COMMON[+b.dataset.i];newEssay({title:`Core answer: ${t}`,kind:'Other statement',prompt:q,themes:[t]});render()},
  'theme-tag':b=>{const t=target(),x=b.dataset.t,l=t.d.themes||[];Store.patch(t.id,{themes:l.includes(x)?l.filter(y=>y!==x):[...l,x]});render()},
  version:()=>{toast(snapshot(target())?'Version saved.':'No change since the last version.');render()},
  restore:b=>{const t=target(),v=t.d.versions.find(x=>x.at==b.dataset.at);snapshot(t);Store.patch(t.id,{[t.field]:v.text});toast('Restored. The text you replaced is in versions.');render()},
  reuse:b=>{const t=target(),o=Store.get(b.dataset.id);snapshot(t);Store.patch(t.id,{text:(t.text?t.text+'\n\n':'')+o.text});render()},
  delessay:()=>{const id=ESS.sel,keep={...Store.get(id)};Store.remove(id);ESS.sel=null;toast('Draft deleted.',()=>Store.set(id,keep));render()},
  add:b=>open(b.dataset.type),
  edit:b=>open(b.dataset.type,b.dataset.id),
  q:b=>{Store.set(uid('prep'),{type:'prep',title:b.dataset.q,note:''});render()},
  loghours:b=>{const id=b.dataset.id,e=Store.get(id);form(`Log hours: ${e.title}`,[['h','Hours to add','number']],{h:''},o=>{const n=+o.h;if(!n)return;Store.patch(id,{hoursDone:Math.max(0,(+e.hoursDone||0)+n),log:[...(e.log||[]),{at:day(),h:n}]});toast(`Added ${n} hours.`,()=>Store.set(id,e))})},
  secdate:b=>{const id=b.dataset.id,r=rec(id);form(`Secondary dates: ${label(BY[id])}`,[['received','Received','date'],['secDue','Due','date']],{received:r.received||'',secDue:r.secDue||''},o=>setRec(id,o))},
  trk:b=>{TRK=b.dataset.v;render()},
  tlg:b=>{TL.group=b.dataset.g;render()},
  tlhide:()=>{TL.hideDone=!TL.hideDone;render()},
  ics:exportICS,amcas:amcasExport,ghconnect:()=>Sync.connect(),ghnow:()=>Sync.now(true),ghoff:()=>Sync.off(),filepick:()=>AutoFile.pick(),fileresume:()=>AutoFile.resume(),fileoff:()=>AutoFile.off(),backup:()=>{backup();render()},csv
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)ACT[b.dataset.act]?.(b)});

document.addEventListener('input',e=>{
  const el=e.target,d=el.dataset;
  if(el.id==='q'){F.q=el.value;F.n=40;$('#atlas').innerHTML=atlasTable()}
  else if(el.id==='editor'){
    const t=target();
    if(!typing){typing=true;snapshot(t)}   // keep the text as it was before this editing session
    Store.patch(t.id,{[t.field]:el.value});$('#meter').innerHTML=countLine(target());
  }
  else if(d.ef&&!el.matches('select')){Store.patch(ESS.sel,{[d.ef]:el.value});if(d.ef==='limit')$('#meter').innerHTML=countLine(target())}
  else if(d.note)setRec(d.note,{notes:el.value});
  else if(d.sf)setRec(d.id,{[d.sf]:el.value});
  else if(d.pf)saveProfile({[d.pf]:d.pf==='state'?el.value.toUpperCase().slice(0,2):el.value});
});
document.addEventListener('change',e=>{
  const el=e.target,d=el.dataset;
  if(d.f){F[d.f]=el.value;F.n=40;render()}
  else if(d.status){if(el.value)setStatus(d.status,el.value);else setRec(d.status,{status:'',list:false});render()}
  else if(d.ef&&el.matches('select')){Store.patch(ESS.sel,{[d.ef]:el.value});render()}
  else if(d.cmp){el.checked?CMP.add(d.cmp):CMP.delete(d.cmp);if(CMP.size>4){CMP.delete(d.cmp);toast('Compare up to four.')}render()}
  else if(d.check){setRec(d.id,{checks:{...(rec(d.id).checks||{}),[d.check]:el.checked}});render()}
  else if(d.extra){setRec(d.id,{extra:rec(d.id).extra.map((x,i)=>i==d.extra?{...x,done:el.checked}:x)});render()}
  else if(d.pref){setPrefs({[d.pref]:el.value});render()}
  else if(d.done){const k=d.done.startsWith('task_')?d.done:'tl_'+d.done;Store.patch(k,{done:el.checked},{type:'check'});render()}
  else if(el.id==='import'&&el.files[0])importBackup(el.files[0]);
});
document.addEventListener('focusout',()=>setTimeout(()=>{if(stale)softRender()},0));
let dragging=null;
document.addEventListener('dragstart',e=>{dragging=e.target.closest?.('[data-card]')?.dataset.card;if(dragging)e.dataTransfer.setData('text/plain',dragging)});
document.addEventListener('dragover',e=>{const c=e.target.closest?.('[data-col]');if(c&&dragging){e.preventDefault();$$('.col.over').forEach(x=>x.classList.remove('over'));c.classList.add('over')}});
document.addEventListener('drop',e=>{const c=e.target.closest?.('[data-col]');if(c&&dragging){e.preventDefault();setStatus(dragging,c.dataset.col);dragging=null;render()}});
addEventListener('hashchange',()=>{typing=false;$('#rail').classList.remove('open');render()});

(async()=>{
  try{
    const res=await fetch('data/schools.json');if(!res.ok)throw new Error(res.status);
    DB_DATA=await res.json();
  }catch(e){$('#main').innerHTML='<p class="loading">The school database did not load. Open this app through a web server (or its GitHub Pages address), then reload.</p>';return}
  SCHOOLS=DB_DATA.schools;BY=Object.fromEntries(SCHOOLS.map(s=>[s.id,s]));
  Store.load();
  if(!location.hash&&prefs().start&&prefs().start!=='today')history.replaceState(null,'','#'+prefs().start);
  render();
  AutoFile.init();Sync.now();
  navigator.storage?.persist?.().catch(()=>{});
})();
/* the engravings lean gently toward the pointer */
addEventListener('pointermove',e=>{const s=document.documentElement.style;s.setProperty('--mx',(e.clientX/innerWidth-.5).toFixed(2));s.setProperty('--my',(e.clientY/innerHeight-.5).toFixed(2))},{passive:true});
