'use strict';
/* the browser's calendar can't be styled, so date fields open this one. Typing in the field still works. */
(()=>{
  const MONTHS=[...Array(12)].map((_,i)=>new Date(2000,i,1).toLocaleDateString('en-US',{month:'long'}));
  let box=null,field=null,cur=null,focusDay=null;
  const close=refocus=>{if(!box)return;box.remove();box=null;if(refocus&&field.isConnected)field.focus();field=null};
  const pick=v=>{
    const f=field;close(true);
    f.value=v;f.dispatchEvent(new Event('input',{bubbles:true}));f.dispatchEvent(new Event('change',{bubbles:true}));
  };
  function draw(){
    const y=cur.getFullYear(),m=cur.getMonth(),start=new Date(y,m,1-new Date(y,m,1).getDay()),now=day(),sel=field.value;
    const years=[];for(let n=Math.min(2015,y);n<=Math.max(2035,y);n++)years.push(n);
    let cells='';
    for(let i=0;i<42;i++){
      const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),v=day(d);
      cells+=`<button type="button" data-day="${v}" class="${d.getMonth()!==m?'out ':''}${v===now?'now':''}" aria-pressed="${v===sel}" aria-label="${fmt(v,{weekday:'long',month:'long',day:'numeric',year:'numeric'})}" tabindex="${v===focusDay?0:-1}">${d.getDate()}</button>`;
    }
    box.innerHTML=`<header><button type="button" data-step="-1" aria-label="Previous month">‹</button><select data-m aria-label="Month">${MONTHS.map((n,i)=>`<option value="${i}" ${i===m?'selected':''}>${n}</option>`).join('')}</select><select data-y aria-label="Year">${years.map(n=>`<option ${n===y?'selected':''}>${n}</option>`).join('')}</select><button type="button" data-step="1" aria-label="Next month">›</button></header>
      <div class="days">${['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=>`<span>${d}</span>`).join('')}${cells}</div>
      <footer><button type="button" class="quiet" data-clear>Clear</button><button type="button" data-today>Today</button></footer>`;
  }
  const show=(y,m)=>{cur=new Date(y,m,1);focusDay=day(cur);draw()};
  function place(){
    const r=field.getBoundingClientRect(),h=box.offsetHeight,w=box.offsetWidth;
    box.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
    box.style.top=Math.max(8,r.bottom+h+8<innerHeight?r.bottom+6:r.top-h-6)+'px';
  }
  function open(el){
    close();field=el;
    focusDay=el.value||day();cur=asDate(focusDay);cur.setDate(1);
    box=document.createElement('div');box.className='cal';box.setAttribute('role','dialog');box.setAttribute('aria-label','Choose a date');
    (el.closest('dialog')||document.body).append(box);   // inside an open window, or it could not be clicked
    draw();place();$(`[data-day="${focusDay}"]`,box)?.focus({preventScroll:true});
    box.addEventListener('click',e=>{
      e.stopPropagation();const b=e.target.closest('button');if(!b)return;
      if(b.dataset.step){show(cur.getFullYear(),cur.getMonth()+ +b.dataset.step);$(`[data-step="${b.dataset.step}"]`,box).focus()}
      else if(b.dataset.day)pick(b.dataset.day);
      else if('clear'in b.dataset)pick('');
      else if('today'in b.dataset)pick(day());
    });
    box.addEventListener('change',e=>{e.stopPropagation();show(+$('[data-y]',box).value,+$('[data-m]',box).value)});
    box.addEventListener('input',e=>e.stopPropagation());
    box.addEventListener('keydown',e=>{
      const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
      if(!step||!e.target.dataset.day)return;
      e.preventDefault();const d=asDate(e.target.dataset.day);d.setDate(d.getDate()+step);
      focusDay=day(d);cur=new Date(d.getFullYear(),d.getMonth(),1);draw();$(`[data-day="${focusDay}"]`,box).focus();
    });
  }
  document.addEventListener('click',e=>{
    if(e.target.matches?.('input[type=date]')){e.preventDefault();open(e.target)}
    else if(box&&!box.contains(e.target))close();
  },true);
  document.addEventListener('keydown',e=>{
    if(box&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true)}
    else if(e.target.matches?.('input[type=date]')&&(e.key===' '||(e.altKey&&e.key==='ArrowDown'))){e.preventDefault();open(e.target)}
    else if(box&&e.key==='Tab'&&!box.contains(e.target))close();
  },true);
  addEventListener('hashchange',()=>close());
  addEventListener('scroll',()=>{if(box)field.isConnected?place():close()},true);   // follow the field
  addEventListener('resize',()=>close());
})();
