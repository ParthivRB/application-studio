'use strict';
/* Two optional automatic backups. Neither sends anything until you turn it on. */
const liveDocs=()=>Object.fromEntries([...Store.docs].filter(([,v])=>v.type!=='_gone'));
const typingNow=()=>document.activeElement?.matches('textarea,input:not([type=checkbox]):not([type=file]),[contenteditable]');
const when=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const redraw=()=>{if(document.body.dataset.v==='settings'&&!typingNow())render()};

/* ---------- 1. sync through your own private GitHub repo ---------- */
const Sync={
  KEY:'studio.sync', FILE:'application-studio-data.json', busy:false, again:false, timer:null, error:'',
  cfg(){try{return JSON.parse(localStorage.getItem(this.KEY)||'null')}catch(e){return null}},
  save(c){c?localStorage.setItem(this.KEY,JSON.stringify(c)):localStorage.removeItem(this.KEY)},
  api(c,path,opt={}){return fetch(`https://api.github.com/repos/${c.repo}${path}`,{...opt,cache:'no-store',headers:{Authorization:`Bearer ${c.token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}})},
  enc(t){let s='';new TextEncoder().encode(t).forEach(b=>s+=String.fromCharCode(b));return btoa(s)},
  dec(b){return new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g,'')),c=>c.charCodeAt(0)))},
  /* refuses any repo that is not private: these are personal records */
  async check(c){
    const r=await this.api(c,'');
    if(!r.ok)throw new Error(r.status===401?'GitHub refused the token.':'That repo could not be opened with this token.');
    if((await r.json()).private!==true)throw new Error('That repo is public. Choose a private one.');
  },
  async pull(c){
    const r=await this.api(c,'/contents/'+this.FILE);
    if(r.status===404)return {sha:null,docs:{}};
    if(!r.ok)throw new Error('GitHub said '+r.status);
    const j=await r.json();
    let b64=j.content;
    if(!b64){const g=await this.api(c,'/git/blobs/'+j.sha);if(!g.ok)throw new Error('GitHub said '+g.status);b64=(await g.json()).content}   // files over 1 MB
    return {sha:j.sha,docs:JSON.parse(this.dec(b64)).docs||{}};
  },
  /* record by record, the newer copy wins; a draft edited in both places keeps the other text as a version */
  merge(remote,since){
    const out=new Map(Store.docs);let changed=false;
    for(const [id,r] of Object.entries(remote)){
      const l=out.get(id);
      if(l&&(l.at||0)>=(r.at||0))continue;
      let v=r;
      if(l?.type==='essay'&&r.type==='essay'&&since&&l.at>since&&l.text&&l.text!==r.text)v={...r,versions:[...(r.versions||[]),{at:l.at,field:'text',text:l.text}].slice(-30)};
      out.set(id,v);changed=true;
    }
    if(changed){Store.docs=out;Store.persist(true);AutoFile.schedule()}
    return changed;
  },
  schedule(){if(!this.cfg())return;clearTimeout(this.timer);this.timer=setTimeout(()=>this.now(),2500)},
  async now(manual){
    const c=this.cfg();if(!c||!Store.ok)return;
    if(this.busy){this.again=true;return}
    this.busy=true;
    try{
      await this.check(c);
      const rem=await this.pull(c);
      if(typingNow()&&!manual){this.schedule();return}   // never change text under the cursor
      const changed=this.merge(rem.docs,c.last);
      const mine=JSON.stringify([...Store.docs].sort()), theirs=JSON.stringify(Object.entries(rem.docs).sort());
      if(mine!==theirs){
        const r=await this.api(c,'/contents/'+this.FILE,{method:'PUT',body:JSON.stringify({message:'Sync application records',content:this.enc(JSON.stringify({app:'application-studio',v:1,docs:Object.fromEntries(Store.docs)})),sha:rem.sha||undefined})});
        if(r.status===409||r.status===422)this.again=true;
        else if(!r.ok)throw new Error(r.status===403||r.status===404?'GitHub refused the write. The token needs Contents: read and write.':'GitHub said '+r.status);
      }
      if(!this.cfg())return;   // disconnected while this was running
      this.save({...c,last:Date.now()});this.error='';
      if(changed)softRender();
    }catch(e){this.error=navigator.onLine===false?'Offline. It will sync when you are back online.':e.message||String(e)}
    finally{this.busy=false;paintSync();redraw();if(this.again){this.again=false;this.schedule()}}
  },
  async connect(){
    const repo=$('#ghrepo').value.trim().replace(/^https:\/\/github\.com\//,'').replace(/\.git$|\/$/g,''),token=$('#ghtok').value.trim();
    if(!/^[\w.-]+\/[\w.-]+$/.test(repo)||!token){toast('Enter the repo as username/name, and paste the token.');return}
    try{await this.check({repo,token})}catch(e){toast(e.message);return}
    this.save({repo,token});document.activeElement?.blur();await this.now(true);render();
    toast(this.error||'Sync is on.');
  },
  off(){this.save(null);this.error='';render();toast('Disconnected. Your records stay here and in the repo.')}
};

/* ---------- 2. keep a backup file up to date in a folder you choose ---------- */
const AutoFile={
  ok:'showSaveFilePicker' in window, handle:null, state:'off', last:0, timer:null,
  db(mode,fn){return new Promise((res,rej)=>{const o=indexedDB.open('studio-files',1);o.onupgradeneeded=()=>o.result.createObjectStore('h');o.onerror=()=>rej(o.error);o.onsuccess=()=>{const q=fn(o.result.transaction('h',mode).objectStore('h'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)}})},
  async init(){
    if(!this.ok)return;
    try{this.handle=await this.db('readonly',s=>s.get('backup'));if(this.handle){this.state=await this.handle.queryPermission({mode:'readwrite'})==='granted'?'on':'paused';if(this.state==='on')this.write();paintSync();redraw()}}catch(e){}
  },
  async pick(){
    try{
      this.handle=await showSaveFilePicker({suggestedName:'application-studio-backup.json',types:[{description:'Backup',accept:{'application/json':['.json']}}]});
    }catch(e){return}   // closed the picker
    this.state='on';await this.db('readwrite',s=>s.put(this.handle,'backup'));await this.write();render();
  },
  async resume(){if(await this.handle.requestPermission({mode:'readwrite'})==='granted'){this.state='on';await this.write()}render()},
  async off(){this.handle=null;this.state='off';await this.db('readwrite',s=>s.delete('backup'));render()},
  schedule(){if(this.state!=='on')return;clearTimeout(this.timer);this.timer=setTimeout(()=>this.write(),1500)},
  async write(){
    if(this.state!=='on'||!Store.ok)return;
    try{
      const w=await this.handle.createWritable();
      await w.write(JSON.stringify({app:'application-studio',v:1,docs:liveDocs()},null,1));await w.close();
      this.last=Date.now();
    }catch(e){this.state='paused'}
    paintSync();redraw();
  }
};
Store.changed.push(()=>Sync.schedule(),()=>AutoFile.schedule());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)Sync.now()});
addEventListener('online',()=>Sync.now());

paintSync=function(){
  const el=$('#sync');if(!el)return;
  const c=Sync.cfg(),b=Store.get('backup')?.on;
  el.textContent=!Store.ok?'Saving is paused':Sync.error?'Saved here · GitHub sync needs attention':AutoFile.state==='paused'?'Saved here · file backup is paused':c?.last?`Synced ${when(c.last)}`:AutoFile.state==='on'?'Saved here and to your backup file':b?`Saved here · exported ${fmt(b,{month:'short',day:'numeric'})}`:'Saved in this browser · no backup yet';
};

function autoPanels(){
  const c=Sync.cfg();
  const gh=c?`<p>Connected to <strong>${esc(c.repo)}</strong>. Changes upload a few seconds after you make them, and other computers pick them up when you open the app.</p>${Sync.error?`<p class="note">${esc(Sync.error)}</p>`:`<p><small>${c.last?'Last synced '+when(c.last)+'.':'Not synced yet.'}</small></p>`}<div class="row"><button class="primary" data-act="ghnow">Sync now</button><button data-act="ghoff">Disconnect this computer</button></div>`
  :`<p>The same setup Tally uses. Your records go to a private repo only you can see.</p><ol><li><a href="https://github.com/new" target="_blank" rel="noopener">Make a repo</a> named <code>studio-data</code> and choose Private.</li><li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Make a fine-grained token</a> limited to that repo, with Contents set to read and write.</li><li>Paste both here.</li></ol>
  <div class="form"><label class="f">Repo<input type="text" id="ghrepo" placeholder="username/studio-data" autocomplete="off" spellcheck="false"></label><label class="f">Token<input type="password" id="ghtok" placeholder="github_pat_…" autocomplete="off"></label></div><button class="primary" data-act="ghconnect">Connect</button><p><small>The token is kept in this browser only. Revoke it on GitHub if you lose this computer.</small></p>`;
  const file=!AutoFile.ok?'<p>This browser can’t write to a file on its own. Open the studio in Chrome or Edge for this option, or use GitHub sync.</p>'
    :AutoFile.state==='off'?'<p>Pick a file once, ideally in iCloud Drive or Google Drive. The studio rewrites it after every change. No account or token.</p><button class="primary" data-act="filepick">Choose backup file</button>'
    :`<p>${AutoFile.state==='on'?`Writing to <strong>${esc(AutoFile.handle.name)}</strong>${AutoFile.last?', last at '+when(AutoFile.last):''}.`:`Paused. The browser needs your OK to keep writing to <strong>${esc(AutoFile.handle.name)}</strong>.`}</p><div class="row">${AutoFile.state==='paused'?'<button class="primary" data-act="fileresume">Resume</button>':''}<button data-act="filepick">Change file</button><button data-act="fileoff">Turn off</button></div>`;
  return `<section class="panel s7 tint-slate"><h2>Automatic GitHub sync</h2>${gh}</section><section class="panel s5 tint-butter"><h2>Automatic backup file</h2>${file}</section>`;
}
