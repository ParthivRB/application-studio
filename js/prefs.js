'use strict';
const prefs=()=>Store.get('prefs')||{};
const setPrefs=part=>Store.patch('prefs',part,{type:'prefs'});
const OPTS={nav:['Navigation',[['side','Sidebar'],['rail','Slim sidebar'],['top','Top bar'],['bottom','Bottom bar']]],
  theme:['Light or dark',[['auto','Match computer'],['light','Light'],['dark','Dark']]],
  accent:['Colour',[['each','Each section its own'],['cobalt','Cobalt'],['moss','Moss'],['plum','Plum'],['coral','Coral'],['teal','Teal']]],
  art:['Artwork',[['full','Everywhere'],['quiet','Headers only'],['none','None']]],
  head:['Page headers',[['tall','Tall'],['short','Compact']]],
  size:['Text size',[['m','Normal'],['s','Small'],['l','Large']]],
  grain:['Paper grain',[['on','On'],['off','Off']]],
  motion:['Movement',[['on','On'],['off','Still']]]};
function applyPrefs(){
  const p=prefs(),d=document.documentElement;
  for(const [k,[,o]] of Object.entries(OPTS))d.dataset[k]=p[k]||o[0][0];
  if(d.dataset.theme==='auto')delete d.dataset.theme;
}
VIEWS.prefs=()=>{
  const p=prefs(),hide=p.hide||[],off=p.off||[];
  const pick=(k,[t,o])=>`<div class="setting"><b>${t}</b><div class="chips">${o.map(([v,l])=>`<button data-act="pref" data-k="${k}" data-v="${v}" aria-pressed="${(p[k]||o[0][0])===v}">${l}</button>`).join('')}</div></div>`;
  const toggle=(list,k,t,on)=>`<button data-act="flip" data-list="${list}" data-k="${k}" aria-pressed="${on}">${t}</button>`;
  return plate('Make it yours.','Move the navigation, change the colours, and keep only what you use. Changes apply as you press them.','eye',{imgStyle:'height:112%;right:8%;top:4%'})+
  `<div class="cols"><section class="panel s7"><h2>Layout and look</h2>${Object.entries(OPTS).map(([k,v])=>pick(k,v)).join('')}</section>
  <section class="panel s5 tint-sage"><h2>Home page</h2>
    <div class="setting"><b>Open the studio on</b><select data-pref="start" aria-label="Open the studio on">${NAV.map(([k,t])=>`<option value="${k}" ${(p.start||'today')===k?'selected':''}>${t}</option>`).join('')}</select></div>
    <div class="setting"><b>Panels on Today</b><div class="chips">${[['next','Next moves'],['ready','Readiness'],['coming','Coming up'],['stand','Where things stand']].map(([k,t])=>toggle('off',k,t,!off.includes(k))).join('')}</div></div>
    <div class="setting"><b>Countdown to</b><div class="chips">${[['submit','Submit target'],['amcas','AMCAS opening'],['own','My own date']].map(([v,l])=>`<button data-act="pref" data-k="count" data-v="${v}" aria-pressed="${(p.count||'submit')===v}">${l}</button>`).join('')}</div>
    ${p.count==='own'?`<div class="form"><label class="f">Name<input id="cl" data-pref="countLabel" value="${esc(p.countLabel||'')}" placeholder="my last final"></label><label class="f">Date<input type="date" id="cd" data-pref="countDate" value="${esc(p.countDate||'')}"></label></div>`:''}</div></section>
  <section class="panel s12"><h2>Sections in the navigation</h2><p><small>Hidden sections keep their data and can be turned back on here.</small></p><div class="chips">${NAV.filter(([k])=>k!=='today'&&k!=='prefs').map(([k,t])=>toggle('hide',k,t,!hide.includes(k))).join('')}</div>
    <p style="margin-top:18px"><button data-act="resetprefs">Reset settings</button> <a class="btn" href="#settings">Profile and backup</a></p></section></div>`;
};

/* quiet links at the foot of a page */
const AAMC='https://students-residents.aamc.org/';
const L_={msar:['MSAR',AAMC+'medical-school-admission-requirements'],amcas:['AMCAS',AAMC+'applying-medical-school-amcas'],preview:['PREview',AAMC+'aamc-preview'],casper:['Casper','https://acuityinsights.app/casper/'],mcat:['MCAT registration',AAMC+'register-mcat-exam/register-mcat-exam'],fap:['Fee assistance',AAMC+'fee-assistance-program'],choose:['Choose Your Medical School',AAMC+'applying-medical-school-amcas/amcas-choose-your-medical-school-tool'],letters:['AMCAS letters guide',AAMC+'how-apply-medical-school-amcas/section-6-amcas-application-letters-evaluation'],iv:['AAMC interview guide',AAMC+'interviewing-medical-school-admissions'],aid:['Financial aid',AAMC+'financial-aid'],fafsa:['FAFSA','https://studentaid.gov/'],lcme:['LCME directory','https://lcme.org/directory/accredited-u-s-programs/'],match:['Match data','https://www.nrmp.org/match-data-analytics/'],tmdsas:['TMDSAS','https://www.tmdsas.com/apply-now/deadlines.html']};
const FOOT={today:['amcas','msar','preview','fap'],schools:['msar','lcme','match'],school:['msar','amcas','match','aid'],list:['msar','fap','match'],tracker:['amcas','choose'],essays:['amcas'],timeline:['amcas','mcat','preview','casper','tmdsas','choose'],hours:['amcas'],letters:['letters'],interviews:['iv'],money:['fap','aid','fafsa'],notes:['mcat','amcas']};
const footLinks=view=>FOOT[view]?`<p class="quietlinks">${FOOT[view].map(k=>link(L_[k][1],L_[k][0])).join('')}</p>`:'';
