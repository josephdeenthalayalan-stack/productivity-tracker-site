(()=>{
const C=window.TRACKER_CONFIG,$=id=>document.getElementById(id),demo=new URLSearchParams(location.search).has('demo');
const SK='wdm_session',PAGE=40;
let all=[],view=[],shown=0,cat='w';
const CLOSED=/^(delivered|cancelled|duplicate|in-query|on-hold)$/i;
const CATS={w:['Currently working',x=>!CLOSED.test(stOf(x))],d:['Delivered',x=>/^delivered$/i.test(stOf(x))],x:['Cancelled / Duplicate / On-Hold',x=>/^(cancelled|duplicate|on-hold)$/i.test(stOf(x))],q:['In-Query',x=>/^in-query$/i.test(stOf(x))]};
function stOf(r){return String((r.payload&&r.payload.status)||'').trim();}
function todayKey(){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;}
function addDay(k,n){const q=k.split('-').map(Number),t=new Date(Date.UTC(q[0],q[1]-1,q[2]+n));return t.getUTCFullYear()+'-'+String(t.getUTCMonth()+1).padStart(2,'0')+'-'+String(t.getUTCDate()).padStart(2,'0');}
function tile(n,l,c){return '<div class="tile '+c+'"><div class="n">'+n+'</div><div class="l">'+esc(l)+'</div></div>';}
function dueTiles(){const t=todayKey(),lv=new Set(C.LEAVE_DAYS||[]),f1=addDay(t,1);let nx=f1,g=0;while(lv.has(nx)&&g++<60)nx=addDay(nx,1);let o=0,d=0,m=0;for(const r of all){if(CLOSED.test(stOf(r)))continue;const k=dkey((r.payload||{}).customerDue);if(!k)continue;if(k<t)o++;else if(k===t)d++;else if(k>=f1&&k<=nx)m++;}
 const q=nx.split('-').map(Number),dt=new Date(Date.UTC(q[0],q[1]-1,q[2])),wd=dt.toLocaleDateString('en-GB',{weekday:'short',timeZone:'UTC'}),dm=dt.toLocaleDateString('en-GB',{day:'2-digit',month:'short',timeZone:'UTC'});
 return tile(o,'Overdue','t-over')+tile(d,'Today due','t-today')+tile(m,'Tomorrow due · '+wd+' '+dm+(nx>f1?' (leave days skipped)':''),'t-tom');}
function drawCats(){$('cats').innerHTML=Object.keys(CATS).map(k=>'<button type="button" class="cat'+(k===cat?' on':'')+'" data-c="'+k+'">'+esc(CATS[k][0])+' ('+all.filter(CATS[k][1]).length+')</button>').join('');}
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MON={Jan:1,Feb:2,Mar:3,Apr:4,May:5,Jun:6,Jul:7,Aug:8,Sep:9,Oct:10,Nov:11,Dec:12};
function date(v){const m=/^([A-Za-z]{3}) (\d{1,2}), (\d{4})$/.exec(String(v||'').trim());return m&&MON[m[1]]?String(m[2]).padStart(2,'0')+'-'+m[1]+'-'+m[3]:(v||'Not entered');}
const sess={get(){try{return JSON.parse(sessionStorage.getItem(SK));}catch{return null;}},set(s){sessionStorage.setItem(SK,JSON.stringify(s));},clear(){sessionStorage.removeItem(SK);}};
const H=t=>({apikey:C.ANON_KEY,Authorization:'Bearer '+(t||C.ANON_KEY),'Content-Type':'application/json'});
async function signIn(id,pw){
 if(demo){await new Promise(r=>setTimeout(r,300));if(pw==='demo')return {ok:true,session:{access_token:'d',refresh_token:'d'},role:new URLSearchParams(location.search).get('role')||'lead'};return {ok:false,code:'INVALID_CREDENTIALS'};}
 let r;try{r=await fetch(C.SUPABASE_URL+'/functions/v1/dynamic-responder',{method:'POST',headers:H(),body:JSON.stringify({employee_id:id,password:pw})});}catch{return {ok:false,code:'NETWORK'};}
 let b={};try{b=await r.json();}catch{}return b&&typeof b==='object'?b:{ok:false};}
async function refresh(){const s=sess.get();if(!s||!s.refresh_token)return false;
 try{const r=await fetch(C.SUPABASE_URL+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:H(),body:JSON.stringify({refresh_token:s.refresh_token})});
  if(!r.ok)return false;const n=await r.json();sess.set({access_token:n.access_token,refresh_token:n.refresh_token,role:s.role});return true;}catch{return false;}}
async function fetchLeaveDays(){
 if(demo)return;
 try{const r=await fetch(C.SUPABASE_URL+'/rest/v1/leave_days?select=day&order=day.asc',{headers:H(sess.get().access_token)});
  if(!r.ok)return;const rows=await r.json();
  const days=rows.map(x=>String(x.day||'').trim()).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x));
  if(days.length)C.LEAVE_DAYS=days;}catch(e){}}
async function fetchAll(){
 if(demo){const r=await fetch('demo-data.json');return await r.json();}
 const out=[];for(let from=0;;from+=1000){
  const url=C.SUPABASE_URL+'/rest/v1/assignments?select=source_row,work_id,job_id,payload&order=source_row.desc';
  let r=await fetch(url,{headers:{...H(sess.get().access_token),Range:from+'-'+(from+999),'Range-Unit':'items'}});
  if(r.status===401&&await refresh())r=await fetch(url,{headers:{...H(sess.get().access_token),Range:from+'-'+(from+999),'Range-Unit':'items'}});
  if(r.status===401)throw new Error('AUTH');if(!r.ok&&r.status!==206)throw new Error('LOAD');
  const rows=await r.json();out.push(...rows);if(rows.length<1000)break;}
 return out;}
// ---- timers (Step 2, group A) - same layout, labels and colours as the current dashboard ----
const PAUSE_REASONS=['Break','Breakfast/Lunch','Meeting','QRM','Query Solving','Checking Email','Permission','Miscellaneous','Training','Shift over','Hold'];
const JOB_TYPES=['MS Review','Revised MS','RP Update','MS Review (QC)','Revised MS (QC)','RP Update (QC)','Data Entry','Support Task'];
const MANUAL_TYPES=['Support Task','BL Task','Meeting','Miscellaneous'];
let TSTATE=null;
function myName(){const s=sess.get();return (s&&s.displayName)||'';}
async function dashCall(action,params){
 if(demo)return mockDash(action,params||{});
 const go=async()=>fetch(C.SUPABASE_URL+'/functions/v1/dashboard-api',{method:'POST',headers:H(sess.get().access_token),body:JSON.stringify({action:action,params:params||{}})});
 let r;try{r=await go();}catch(e){return{ok:false,code:'NETWORK'};}
 if(r.status===401&&await refresh()){try{r=await go();}catch(e){return{ok:false,code:'NETWORK'};}}
 try{return await r.json();}catch(e){return{ok:false,code:'BAD_RESPONSE'}}}
function mockDash(action,p){
 const day=new Date().toISOString().slice(0,10);
 if(action==='dashboard')return Promise.resolve({ok:true,date:day,reportDate:day,teamMembers:1,dues:{overdue:40,today:0,tomorrow:0},complexityPending:0,countConflicts:0});
 if(action==='teamActivity')return Promise.resolve({ok:true,date:p.date||day,members:[{employeeId:'101',name:'Member 06',pages:12,spec:40,workMinutes:89,otherMinutes:14,incomplete:0,sessions:[{job:'4706947 / JOB-1001 _ Oct 22, 2026',type:'MS Review',pages:12,specs:40,start:'09:12 am',end:'10:41 am',minutes:89,isBreak:false,comment:'',category:'',ts:'Completed',cat:'MS Review'},{job:'Tea break',type:'Break',pages:null,specs:null,start:'10:41 am',end:'10:55 am',minutes:14,isBreak:true,comment:'Tea break',category:'',ts:'Completed',cat:'Break'}],productivity:100,low:false,live:false},{employeeId:'102',name:'Member 14',pages:8,spec:26,workMinutes:57,otherMinutes:62,incomplete:0,productivity:78.3,low:true,live:false,sessions:[{job:'4703555 / JOB-1002 _ Sep 28, 2026',type:'RP Update',pages:8,specs:26,start:'09:05 am',end:'10:02 am',minutes:57,isBreak:false,comment:'',category:'',ts:'Completed',cat:'RP Update'}]}]});
 if(action==='setReportDate')return Promise.resolve({ok:true,reportDate:p.date});
 return Promise.resolve({ok:false,code:'BAD_REQUEST'});}
async function assignCall(action,params){
 if(demo)return demoAssign(action,params||{});
 const go=async()=>fetch(C.SUPABASE_URL+'/functions/v1/assign-api',{method:'POST',headers:H(sess.get().access_token),body:JSON.stringify({action:action,params:params||{}})});
 let r;try{r=await go();}catch(e){return{ok:false,code:'NETWORK'};}
 if(r.status===401&&await refresh()){try{r=await go();}catch(e){return{ok:false,code:'NETWORK'};}}
 return await r.json().catch(()=>({ok:false,code:'BAD_RESPONSE'}));}
function demoAssign(action,p){
 const r=all.find(x=>x.work_id===p.work_id);if(!r)return Promise.resolve({ok:false,code:'NOT_FOUND'});
 const pl=r.payload,strip=n=>String(n).replace(/\s*\(QC\)\s*$/i,'').trim();
 if(action==='assign'){const qc=/\(QC\)$/i.test(p.member);if(qc){pl.qc=strip(p.member);pl.status='YTQC';}else{pl.prod=strip(p.member);if(pl.status!=='YTQC'&&pl.status!=='WIP - QC')pl.status='YTS';}}
 if(action==='unassign'){if(p.role==='qc')delete pl.qc;else delete pl.prod;}
 if(action==='setDue')pl.customerDue=p.date;
 if(action==='setStatus'){if(pl.status===p.status)return Promise.resolve({ok:true,notice:'Already '+p.status+'.'});const was=pl.status;pl.status=p.status;if(p.status==='Delivered')pl.deliveredOn=new Date().toISOString().slice(0,10);else if(was==='Delivered')delete pl.deliveredOn;}
 if(action==='setQcLead')pl.qc=strip(p.name);
 if(action==='splitUp'){const cur=String(pl.split||'').trim();const line=cur?p.name+' : '+p.chapter:p.name+' - Chapter '+p.chapter;pl.split=cur?cur+'\n'+line:line;}
 return Promise.resolve({ok:true,notice:'Done (demo)'});}
async function timerCall(action,params){
 if(demo)return mockTimer(action,params||{});
 const go=async()=>fetch(C.SUPABASE_URL+'/functions/v1/timer-action',{method:'POST',headers:H(sess.get().access_token),body:JSON.stringify({action:action,params:params||{}})});
 let r;try{r=await go();}catch(e){return{ok:false,code:'NETWORK'};}
 if(r.status===401&&await refresh()){try{r=await go();}catch(e){return{ok:false,code:'NETWORK'};}}
 if(r.status===401){sess.clear();showLogin('Session ended. Please sign in again.');return{ok:false,code:'AUTH'};}
 let b={};try{b=await r.json();}catch(e){}
 return b&&typeof b==='object'?b:{ok:false,code:'SERVER_ERROR'};}
function mockTimer(action,p){
 const KEY='wdm_demo_timer';const now=Date.now();
 let st=JSON.parse(sessionStorage.getItem(KEY)||'null')||{status:'idle',pl:[]};
 const save=()=>sessionStorage.setItem(KEY,JSON.stringify(st));
 const pub=s=>({status:s.status,job:s.job||'',jobType:s.jobType||'',startedAt:s.startedAt||0,pl:s.pl||[],onBreak:!!(s.brk&&s.brk.entryId),brkStartedAt:s.brk?s.brk.startedAt:0});
 const ok=b=>Promise.resolve(Object.assign({ok:true},b));
 const bad=(c,m)=>Promise.resolve({ok:false,code:c,message:m});
 const dname=new URLSearchParams(location.search).get('name')||'Joseph';
 if(action==='state')return ok({state:pub(st),serverNow:now,displayName:dname});
 if(action==='start'){if(st.status!=='idle')return bad('ACTIVE_JOB','Finish your active job first.');if(!p.jobType)return bad('BAD_REQUEST','Choose a job type.');
  st={status:'running',job:p.job,jobType:p.jobType,startedAt:now,workId:p.workId||'',pl:(st.pl||[]).filter(x=>x.job!==p.job),brk:null};save();
  return ok({state:pub(st),flip:p.workId?{workId:p.workId,from:'YTS',to:'WIP - prod.'}:null});}
 if(action==='pause'){if(st.status!=='running')return bad('NO_RUNNING','No running job.');if(!p.reason)return bad('BAD_REQUEST','Choose a pause reason.');
  const nb=/^(shift over|hold)$/i.test(p.reason);const pl=(st.pl||[]).filter(x=>x.job!==st.job).concat([{job:st.job,jobType:st.jobType,workId:st.workId||''}]);
  st={status:'idle',pl:pl,brk:nb?null:{entryId:'b'+now,startedAt:now}};save();return ok({state:pub(st),noBreak:nb});}
 if(action==='resume'){if(st.status!=='idle')return bad('ACTIVE_JOB','Finish your active job first.');const ent=(st.pl||[]).find(x=>x.job===p.job);if(!ent)return bad('NOT_PAUSED','This title is not paused. Refresh.');
  st={status:'running',job:ent.job,jobType:ent.jobType,startedAt:now,workId:ent.workId||'',pl:st.pl.filter(x=>x.job!==p.job),brk:null};save();return ok({state:pub(st)});}
 if(action==='stop'||action==='finish'){if(action==='stop'&&st.status!=='running')return bad('NO_ACTIVE','No active job.');
  if(action==='finish'){const ent=(st.pl||[]).find(x=>x.job===p.job);if(!ent)return bad('NOT_PAUSED','This title is not paused. Refresh.');st={status:'idle',pl:st.pl.filter(x=>x.job!==p.job),brk:null};}
  else st={status:'idle',pl:st.pl||[],brk:null};save();return ok({state:pub(st)});}
 if(action==='stopinfo')return ok({prior:0});
 if(action==='delete'){st={status:'idle',pl:st.pl||[],brk:null};save();return ok({state:pub(st)});}
 return bad('BAD_REQUEST','Unknown action.');}
function licKindUI(t){t=String(t||'').replace(/\s*\(QC\)\s*$/i,'').trim().toLowerCase();return (t==='meeting'||t==='miscellaneous'||t==='email')?'meeting':t==='ms review'?'ms':t==='revised ms'?'rev':t==='rp update'?'rp':(t==='data entry'||t==='support task'||t==='bl task')?'fixed':'none';}
const LIC_NAMES=['First Use','Pickup','New Photo Research','Preselected Asset - Negotiated Licensing','Preselected Asset - PV Licensing','Data Entry Author Created','Data Entry Sourced','Data Entry Query','Fair Use Evaluation','Public Domain/CC Verification','RP UPDATE SPEC COUNT','Revised MS'];
function licGrid(title){return '<p class="small muted" style="margin:10px 0 4px"><strong>'+title+'</strong></p><textarea id="lic-paste" rows="3" style="width:100%;font-size:12px" placeholder="Copy the cells from your Line Item Count sheet and paste here" oninput="licParseUI()"></textarea><p class="small muted" style="margin:2px 0 4px">12 text cells, then 12 photo cells, in the sheet order. A Text and Photo column pair also works.</p><div id="lic-rb"></div>';}
function licCells(raw){const rows=String(raw||'').replace(/\r/g,'').split('\n').map(r=>r.split(/\t|,|;/).map(x=>x.trim())).filter(r=>r.some(x=>x!==''));const num=x=>x===''||x==='-'?0:Number(x.replace(/,/g,''));const isNum=x=>x===''||x==='-'||/^\d[\d,]*$/.test(x);if(rows.length===12&&rows.every(r=>r.filter(isNum).length>=2)){const c=rows.map(r=>r.filter(isNum).slice(-2));return{t:c.map(r=>num(r[0])),p:c.map(r=>num(r[1]))};}let tok=[];rows.forEach(r=>r.forEach(x=>{if(isNum(x))tok.push(num(x));}));if(tok.length!==24)return{error:'Expected 24 cells (12 text and 12 photo), found '+tok.length+'.'};return{t:tok.slice(0,12),p:tok.slice(12)};}
function licParseUI(){const el=$('lic-paste'),rb=$('lic-rb');if(!el||!rb)return;const v=el.value;if(!v.trim()){rb.innerHTML='';window.__lic=null;return;}const r=licCells(v);if(r.error){window.__lic=null;rb.innerHTML='<p class="small" style="color:#b91c1c">'+esc(r.error)+'</p>';return;}window.__lic=r;rb.innerHTML='<div style="display:grid;grid-template-columns:1fr 52px 52px;gap:1px 8px;font-size:12px"><span class="muted">Read back</span><span class="muted">Text</span><span class="muted">Photo</span>'+LIC_NAMES.map((n,i)=>'<span>'+esc(n)+'</span><span>'+r.t[i]+'</span><span>'+r.p[i]+'</span>').join('')+'</div>';}
function licNewToggle(){const b=$('lic-newbox');if(b)b.style.display=$('lic-new').value==='yes'?'block':'none';}
function licSpec(){if($('specs'))return $('specs').value;if($('lic-ra'))return $('lic-ra').value||'0';if($('lic-rt')||$('lic-rp'))return String((Number($('lic-rt')&&$('lic-rt').value||0))+(Number($('lic-rp')&&$('lic-rp').value||0)));return '';}
function licRead(){const k=licKindUI(window.__dlgT);if(k!=='ms'&&k!=='rev'&&k!=='rp')return null;const ra=Number($('lic-ra')?$('lic-ra').value:0)||0,rt=Number($('lic-rt')?$('lic-rt').value:0)||0,rp=Number($('lic-rp')?$('lic-rp').value:0)||0;if(k==='ms'&&$('lic-ra')&&!$('lic-paste'))return{t:Array(12).fill(''),p:Array(12).fill(''),seg:String(ra),segT:'',segP:'',total:'',changes:''};let t=Array(12).fill(''),p=Array(12).fill('');if(k==='rp'){t[10]=String(rt);p[10]=String(rp);return{t:t,p:p,seg:String(rt+rp),segT:String(rt),segP:String(rp),total:'',changes:''};}const need=k==='ms'||($('lic-new')&&$('lic-new').value==='yes');if($('lic-paste')&&need){if(!window.__lic)throw new Error('Paste the line item count from your sheet first (12 text and 12 photo cells).');t=window.__lic.t.map(String);p=window.__lic.p.map(String);}const ms=k==='ms';return{t:t,p:p,seg:String(ms?ra:rt+rp),segT:ms?'':String(rt),segP:ms?'':String(rp),total:'',changes:$('lic-changes')?$('lic-changes').value:''};}
function val(id){const el=$(id);return el?el.value:'';}
function countsHtml(mode,jobType){
 const k=licKindUI(jobType),pause=mode==='pause';
 const pages='<label>Page count done in this '+(pause?'part':'last part')+'</label><input id="pages" type="number" min="0">';
 const pg='<div class="row"><div style="flex:1"><label>No. of pages</label><input id="pages" type="number" min="0"></div><div style="flex:1"><label>No. of assets</label><input id="specs" type="number" min="0"></div></div>';
 const tp=w=>'<div class="row"><div style="flex:1"><label>No. of text assets'+w+'</label><input id="lic-rt" type="number" min="0" step="1"></div><div style="flex:1"><label>No. of photo assets'+w+'</label><input id="lic-rp" type="number" min="0" step="1"></div></div>';
 const auto=cxBox();if(k==='meeting')return '<p class="small muted">No counts are needed for this task.</p>';
 if(mode==='finish'){const note='<p class="small muted">Pages and assets were recorded when you paused. Nothing more to add.</p>';
  if(k==='ms')return licGrid('Line item count for the whole title (paste)')+auto;
  if(k==='rev')return '<label>No. of corrections</label><input id="lic-changes" type="number" min="0" step="1"><label>Any new asset?</label><select id="lic-new" onchange="licNewToggle()"><option value="no">No</option><option value="yes">Yes</option></select><div id="lic-newbox" style="display:none">'+licGrid('Line item count of the new assets (paste)')+'</div>'+auto;
  return note+((k==='rp'||k==='fixed')?cxBox():'');}
 if(k==='ms')return pause?pages+'<label>No. of assets (Spec count) done in this part</label><input id="lic-ra" type="number" min="0" step="1">':pages+'<label>No. of assets (Spec count) done in this last part</label><input id="lic-ra" type="number" min="0" step="1">'+licGrid('Line item count for the whole title (paste)')+'<p class="small muted">Pause + Stop assets are matched to First Use + Pickup from the paste.</p>'+auto;
 if(k==='rev')return pause?'<label>No. of pages reviewed in this part</label><input id="pages" type="number" min="0">'+tp(' reviewed in this part'):'<label>No. of pages reviewed in this last part</label><input id="pages" type="number" min="0">'+tp(' reviewed in this last part')+'<label>No. of corrections</label><input id="lic-changes" type="number" min="0" step="1"><label>Any new asset?</label><select id="lic-new" onchange="licNewToggle()"><option value="no">No</option><option value="yes">Yes</option></select><div id="lic-newbox" style="display:none">'+licGrid('Line item count of the new assets (paste)')+'</div>'+auto;
 if(k==='rp')return tp('')+(pause?'':cxBox());
 if(k==='fixed')return pg+(pause?'':cxBox());
 return pg;}
function cxBox(){return '<div id="cx-box" style="margin-top:10px"><label>Complexity</label><select id="cx-pick" onchange="cxRefresh()"><option value="">Choose complexity</option><option>Easy</option><option>Moderate</option><option>Complex</option></select><p class="small muted" id="cx-hint" style="margin:4px 0"></p><div id="cx-why" style="display:none"><label>Reason for this complexity</label><textarea id="cx-reason" rows="3" style="width:100%" placeholder="Why is this title Moderate or Complex?"></textarea><p class="small muted">Goes to your lead for approval. Counted as Moderate until your lead decides.</p></div></div>';}
function cxHtml(){return '';}
function cxTotal(){const n=v=>{v=Number(v);return isFinite(v)?v:0};return n(window.__cxPrior)+n(licSpec());}
function cxRefresh(){const sel=$('cx-pick');if(!sel)return;const t=cxTotal(),mx=t>70?2:t>30?1:0,lab=sel.previousElementSibling;[...sel.options].forEach((o,i)=>{if(i>0)o.disabled=(i-1)>mx});if(mx===0){sel.selectedIndex=1;sel.style.display='none';if(lab)lab.style.display='none';}else{sel.style.display='';if(lab)lab.style.display='';if(sel.selectedIndex-1>mx)sel.selectedIndex=0;}const h=$('cx-hint');if(h)h.textContent=mx===0?'Complexity: Easy (30 or fewer assets).':'Assets on this title: '+t+'. '+(mx===1?'Easy or Moderate (31 to 70).':'Easy, Moderate or Complex (more than 70).')+' Moderate or Complex goes to your lead for approval.';const w=$('cx-why');if(w)w.style.display=(sel.value==='Moderate'||sel.value==='Complex')?'block':'none';}
function cxLoad(job){window.__cxPrior=0;setTimeout(cxRefresh,0);if(!job)return;timerCall('stopinfo',{job:job}).then(r=>{window.__cxPrior=Number(r&&r.prior)||0;cxRefresh();}).catch(()=>{});}
document.addEventListener('input',e=>{if(e.target&&/^(specs|lic-ra|lic-rt|lic-rp)$/.test(e.target.id))cxRefresh();});
window.cxRefresh=cxRefresh;window.licParseUI=licParseUI;window.licNewToggle=licNewToggle;
function toast(msg){let t=$('toast');if(!t){t=document.createElement('div');t.id='toast';document.body.appendChild(t);}t.textContent=msg;t.className='show';clearTimeout(t.__h);t.__h=setTimeout(()=>{t.className='';},6000);}
function jobStr(r){const p=r.payload||{};return r.work_id+' / '+r.job_id+' / '+(p.title||'Title not entered');}
function modal(html,actions){
 const root=$('modal');
 root.innerHTML='<div class="modal-back"><div class="modal" role="dialog" aria-modal="true">'+html+'<p class="merr small" id="merr"></p><div class="modal-actions"><button class="outline" id="mcancel" type="button">Cancel</button>'+actions.map((x,i)=>'<button type="button" class="'+(x.primary?'primary':'soft')+'" data-mi="'+i+'">'+esc(x.label)+'</button>').join('')+'</div></div></div>';
 root.hidden=false;
 root.querySelector('.modal-back').addEventListener('click',e=>{if(e.target.classList.contains('modal-back'))closeModal();});
 root.querySelector('#mcancel').onclick=closeModal;
 actions.forEach((x,i)=>{root.querySelector('[data-mi="'+i+'"]').onclick=async e=>{const b=e.target;b.disabled=true;const me=$('merr');if(me)me.textContent='';try{const keep=await x.run();if(!keep)closeModal();}finally{b.disabled=false;}};});}
function closeModal(){const r=$('modal');r.hidden=true;r.innerHTML='';}
function merr(m){const el=$('merr');if(el)el.textContent=m;else alert(m);}
function actId(){return (crypto.randomUUID?crypto.randomUUID():String(Date.now())+'x'+Math.random()).replace(/-/g,'');}
async function runTimer(action,params){
 params=params||{};if(!params.actionId)params.actionId=actId();
 const r=await timerCall(action,params);
 if(r&&r.ok){if(r.flip){const row=all.find(x=>x.work_id===r.flip.workId);if(row&&row.payload)row.payload.status=r.flip.to;}TSTATE=r.state;renderBar();filter();if(r.notice)setTimeout(()=>toast(r.notice),150);return true;}
 merr(r&&r.message?r.message:r&&r.code==='NETWORK'?'No connection. Try again.':'Something went wrong. Try again.');return false;}
async function loadTimer(){const r=await timerCall('state',{});if(r&&r.ok){if(r.displayName){const s=sess.get()||{};s.displayName=r.displayName;sess.set(s);}TSTATE=r.state;renderBar();filter();renderLead();}}
function startedTxt(ms){return ms?new Date(ms).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'}):'earlier';}
const DEL_SVG='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';
function renderBar(){const sessNow=sess.get()||{};
 if(String(sessNow.role||'')==='lead'){$('timerbar').innerHTML='';return;}
 
 const bar=$('timerbar');if(!bar)return;
 let inner='';
 if(TSTATE&&TSTATE.status==='running'){
  inner='<div class="row between"><div><div class="statusline"><span class="dot"></span><strong>In progress</strong></div><p>'+esc(TSTATE.job)+'</p><p class="muted small">Started '+startedTxt(TSTATE.startedAt)+'</p></div><div class="row"><button class="soft" data-act="pause" type="button">Pause</button><button class="outline" data-act="stop" type="button">Stop</button><button class="outline del-btn" title="Delete this task" aria-label="Delete this task" data-act="delete" type="button">'+DEL_SVG+'</button></div></div>';
 }else{
  const plst=(TSTATE&&TSTATE.pl)||[];
  inner='<div class="empty">No title running right now.</div>'
   +(plst.length?'<div style="margin-top:10px">'+plst.map(e=>'<div class="row between" style="padding:8px 0;border-top:1px solid #f6eced"><div><span class="badge amber">Paused</span> <strong style="font-size:13px">'+esc(e.job)+'</strong><p class="muted small" style="margin:2px 0 0">'+esc(e.jobType||'')+'</p></div><div class="row"><button class="primary" data-act="resume" data-job="'+esc(e.job)+'" type="button">Resume</button><button class="outline" data-act="finish" data-job="'+esc(e.job)+'" type="button">Finish</button></div></div>').join('')+'</div>':'')
   +'<div class="row" style="margin-top:10px"><button class="soft" data-act="addtask" type="button">Add task</button></div>';
 }
 bar.innerHTML='<div class="card full"><h2>Current work</h2>'+inner+'</div>';}
function nm(x){return String(x||'').replace(/\s*\(QC\)\s*$/i,'').trim();}
function leadActions(r){
 if(!sess.get()||sess.get().role!=='lead')return '';
 const b=(act,label)=>'<button class="outline" data-act="'+act+'" data-wid="'+esc(r.work_id)+'" type="button" style="min-height:0;padding:5px 10px;font-size:12px">'+label+'</button>';
 return '<div class="row tactions">'+b('assign','Assign')+b('unassign','Unassign')+b('due','Change due')+b('status','Set status')+b('qclead','QC lead')+b('split','Split up')+'</div>';}
function cardActions(r){
 const lead=leadActions(r);
 const p=r.payload||{};const n=nm(myName());if(!n||CLOSED.test(stOf(r)))return lead;
 const mine=nm(p.prod)===n||nm(p.qc)===n||String(p.split||'').split('\n').some(l=>nm(String(l).split(/\s*[-:]\s*/)[0])===n);
 if(!mine)return lead;
 const paused=(TSTATE&&TSTATE.pl||[]).find(x=>x.workId===r.work_id);
 const dis=TSTATE&&TSTATE.status!=='idle'?' disabled':'';
 if(paused)return lead+'<div class="row tactions"><span class="badge amber">Paused</span><button class="primary" data-act="resume" data-wid="'+esc(r.work_id)+'" type="button"'+dis+'>Resume</button><button class="outline" data-act="finish" data-wid="'+esc(r.work_id)+'" type="button"'+dis+'>Finish</button></div>';
 return lead+'<div class="row tactions"><button class="primary" data-act="start" data-wid="'+esc(r.work_id)+'" type="button"'+dis+'>Start</button></div>';}
function pausedType(r){const e=(TSTATE&&TSTATE.pl||[]).find(x=>x.workId===r.work_id);return e?e.jobType:'';}
function startDialog(r){
 modal('<h2>Start title</h2><p class="muted">'+esc(jobStr(r))+'</p><label>Job type</label><select id="jobType"><option value="">Choose</option>'+JOB_TYPES.map(t=>'<option>'+t+'</option>').join('')+'</select>',
 [{label:'Start now',primary:true,run:async()=>!(await runTimer('start',{job:jobStr(r),jobType:$('jobType').value,workId:r.work_id}))}]);}
function addTaskDialog(){
 modal('<h2>Add task</h2><p class="muted">For work that is not an assigned title. The timer starts when you add it.</p><label>Task type</label><select id="atType"><option value="">Choose</option>'+MANUAL_TYPES.map(t=>'<option>'+t+'</option>').join('')+'</select><label>Title</label><input id="atTitle" type="text" maxlength="120" placeholder="Choose a type first">',
 [{label:'Add and start',primary:true,run:async()=>{const t=$('atType').value,title=$('atTitle').value.trim().replace(/\s+/g,' ');
  if(!t){merr('Choose the task type.');return true;}
  if(!title){merr(t==='Meeting'?'Enter what meeting it was.':t==='BL Task'?'Enter the title name.':'Enter the task title.');return true;}
  const job=t==='BL Task'?title:t+' - '+title;return !(await runTimer('start',{job:job,jobType:t,manual:true}));}}]);}
function pauseDialog(){window.__dlgT=TSTATE&&TSTATE.jobType;window.__lic=null;
 modal('<h2>Pause work</h2><label>Reason</label><select id="reason"><option value="">Choose reason</option>'+PAUSE_REASONS.map(r=>'<option>'+r+'</option>').join('')+'</select><p class="small muted" id="noBrkNote" hidden>No break entry is made. The title stays paused and carries to your next shift or day. Resume or Finish it later.</p>'+countsHtml('pause',TSTATE&&TSTATE.jobType),
 [{label:'Pause now',primary:true,run:async()=>{let lic;try{lic=licRead();}catch(e){merr(e.message);return true;}return !(await runTimer('pause',{reason:val('reason'),pages:val('pages'),spec:licSpec(),lic:lic}));}}]);
 setTimeout(()=>{const r=$('reason');if(r)r.onchange=()=>{$('noBrkNote').hidden=!/^(Shift over|Hold)$/.test(r.value);};},0);}
function stopDialog(){window.__dlgT=TSTATE&&TSTATE.jobType;window.__lic=null;
 modal('<h2>Stop work</h2><p class="muted">Finish the current title segment.</p>'+countsHtml('stop',TSTATE&&TSTATE.jobType),
 [{label:'Stop now',primary:true,run:async()=>{let lic;try{lic=licRead();}catch(e){merr(e.message);return true;}return !(await runTimer('stop',{pages:val('pages'),spec:licSpec(),lic:lic,categoryPick:val('cx-pick'),categoryReason:val('cx-reason')}));}}]);
 cxLoad(TSTATE&&TSTATE.job);}
function finishDialog(r){const job=jobStr(r),pt=pausedType(r);window.__dlgT=pt;window.__lic=null;
 modal('<h2>Finish title</h2><p class="muted">'+esc(job)+'</p>'+countsHtml('finish',pt),
 [{label:'Finish now',primary:true,run:async()=>{let lic;try{lic=licRead();}catch(e){merr(e.message);return true;}return !(await runTimer('finish',{job:job,pages:val('pages'),spec:licSpec(),lic:lic,categoryPick:val('cx-pick'),categoryReason:val('cx-reason')}));}}]);
 cxLoad(job);}
function finishPaused(job){const ent=(TSTATE&&TSTATE.pl||[]).find(x=>x.job===job);const pt=ent?ent.jobType:'';window.__dlgT=pt;window.__lic=null;
 modal('<h2>Finish title</h2><p class="muted">'+esc(job)+'</p>'+countsHtml('finish',pt),
 [{label:'Finish now',primary:true,run:async()=>{let lic;try{lic=licRead();}catch(e){merr(e.message);return true;}return !(await runTimer('finish',{job:job,pages:val('pages'),spec:licSpec(),lic:lic,categoryPick:val('cx-pick'),categoryReason:val('cx-reason')}));}}]);
 cxLoad(job);}
function deleteDialog(){
 modal('<h2>Delete this task?</h2><p><strong>'+esc(TSTATE&&TSTATE.job||'this task')+'</strong></p><p class="small muted">The segment running now and its time are removed. Segments you already saved stay. To keep your work, use Stop instead.</p>',
 [{label:'Delete task',primary:true,run:async()=>!(await runTimer('delete',{}))}]);}

function seeErr(){const s=sess.get();return !!(s&&['lead','qclead'].includes(s.role));}
function dupSplit(p){const n=x=>String(x||'').trim().replace(/\s+/g,' ').toLowerCase(),pr=n(p.prod);if(!pr||!p.split)return '';return String(p.split).split(/\n/).map(l=>n(l.split(/\s*[-:]\s*/)[0])).includes(pr)?String(p.prod).trim():'';}
function card(r,i){const p=r.payload||{};
 return '<article class="title-card"><div class="idline"><span class="number">'+String(i+1).padStart(2,'0')+'</span><span class="ids">'+esc(r.work_id)+'<span class="idsep">/</span>'+esc(r.job_id)+'</span><span class="status">'+esc(p.status||'Not entered')+'</span></div><h2>'+esc(p.title||'Title not entered')+'</h2><div class="fields"><div><label>Production</label><strong>'+esc(p.prod||'Not assigned')+'</strong></div><div><label>QC lead</label><strong>'+esc(p.qc||'Not assigned')+'</strong></div><div><label>Customer due</label><strong>'+esc(date(p.customerDue))+'</strong></div></div>'
 +(p.split?'<div class="split"><span>Split up / chapters</span><strong>'+esc(p.split)+'</strong></div>':'')
 +(seeErr()&&dupSplit(p)?'<div class="dataerr">Same member in Split Up and picked by ('+esc(dupSplit(p))+') - fix column L or N</div>':'')
 +cardActions(r)
 +'<details><summary>Title details <span>+</span></summary><div class="fields secondary"><div><label>Task</label><strong>'+esc(p.task||'Not entered')+'</strong></div><div><label>Due date</label><strong>'+esc(date(p.due))+'</strong></div><div><label>Project lead</label><strong>'+esc(p.projectLead||'Not entered')+'</strong></div><div><label>Pages</label><strong>'+esc(p.pages||'-')+'</strong></div><div><label>Author</label><strong>'+esc(p.author||'-')+'</strong></div><div><label>Imprint</label><strong>'+esc(p.imprint||'-')+'</strong></div></div></details></article>';}
async function refreshRow(wid){
 if(demo)return;
 try{const r=await fetch(C.SUPABASE_URL+'/rest/v1/assignments?select=source_row,work_id,job_id,payload&work_id=eq.'+encodeURIComponent(wid),{headers:H(sess.get().access_token)});
 if(!r.ok)return;const rows=await r.json();if(rows.length!==1)return;
 const i=all.findIndex(y=>y.work_id===wid);if(i>=0)all[i]=rows[0];}catch(e){}}
async function cardAction(r,kind,extra){
 const wid=r.work_id,pl=r.payload||{};
 const run=async(action,params)=>{const x=await assignCall(action,{work_id:wid,...params});if(x&&x.ok){await refreshRow(wid);filter();setTimeout(()=>toast(x.notice||'Done.'),150);return false;}merr(x&&x.message?x.message:'Could not save. Refresh and try again.');return true;};
 const qcOpts=C.ROSTER.filter(n=>/\(QC\)$/i.test(n)).map(n=>'<option>'+esc(n)+'</option>').join('');
 const prodOpts=C.ROSTER.filter(n=>!/\(QC\)$/i.test(n)).map(n=>'<option>'+esc(n)+'</option>').join('');
 if(kind==='assign')return modal('<h2>Assign title</h2><p class="small muted">WorkInfo '+esc(wid)+'. Writes the Assignment Tracker and the member Formula list.</p><label class="small" style="display:flex;flex-direction:column;gap:2px"><span>Member</span><select id="ca-m"><option value="">Choose member</option><optgroup label="Production">'+prodOpts+'</optgroup><optgroup label="QC">'+qcOpts+'</optgroup></select></label>',[{label:'Assign',primary:true,run:async()=>{const m=$('ca-m').value;if(!m){merr('Choose a member');return true;}return run('assign',{member:m});}}]);
 if(kind==='unassign'){const role=extra||'prod';const name=role==='qc'?pl.qc:pl.prod;return modal('<h2>Unassign '+(role==='qc'?'QC':'production')+'</h2><p>Remove <strong>'+esc(name||'')+'</strong> from WorkInfo '+esc(wid)+'? Only the name is removed; the status is unchanged.</p>',[{label:'Unassign',primary:true,run:()=>run('unassign',{role:role})}]);}
 if(kind==='due'){const v=extra||'';if(!v)return;const fmt=k=>{const d=new Date(k+'T00:00:00Z');return isNaN(d)?k:d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})};return modal('<h2>Change customer due date?</h2><p class="small muted">WorkInfo '+esc(wid)+' | '+esc(pl.title||r.job_id||'')+'</p><p>Change customer due <strong>'+esc(pl.customerDue||'not set')+'</strong> to <strong>'+esc(fmt(v))+'</strong>?</p><p class="small muted">Saved to the Assignment Tracker Customer Due column only.</p>',[{label:'Save',primary:true,run:()=>run('setDue',{date:v,expected_old:pl.customerDue||''})}]);}
 if(kind==='status'){const cur=stOf(r);const opts=['YTS','WIP - prod.','WIP - QC','YTQC','In-Query','On-Hold','Delivered','Cancelled','Duplicate'].map(s=>'<option'+(s===cur?' selected':'')+'>'+s+'</option>').join('');return modal('<h2>Update Status</h2><p class="small muted">WorkInfo '+esc(wid)+' - writes the Assignment Tracker status directly. Current: <strong>'+esc(cur||'none')+'</strong></p><label class="small" style="display:flex;flex-direction:column;gap:2px"><span>wf_Status</span><select id="ca-s">'+opts+'</select></label>',[{label:'Set status',primary:true,run:()=>run('setStatus',{status:$('ca-s').value})}]);}
 if(kind==='qclead')return modal('<h2>Update QC lead</h2><p class="small muted">Title '+esc(wid)+'. Status is not changed.</p><label class="small" style="display:flex;flex-direction:column;gap:2px"><span>QC lead</span><select id="ca-q"><option value="">Choose QC lead</option>'+qcOpts+'</select></label>',[{label:'Update QC lead',primary:true,run:async()=>{const m=$('ca-q').value;if(!m){merr('Choose a QC lead');return true;}return run('setQcLead',{name:m});}}]);
 if(kind==='split')return modal('<h2>Add split up</h2><p class="small muted">Title '+esc(wid)+'. The member is added to column L and sees the title in their dashboard.</p><div style="display:grid;gap:8px"><label class="small" style="display:flex;flex-direction:column;gap:2px"><span>Name</span><select id="ca-n"><option value="">Choose member</option>'+prodOpts+'</select></label><label class="small" style="display:flex;flex-direction:column;gap:2px"><span>Chapter</span><input type="text" id="ca-c" placeholder="e.g. 3-5"></label></div>',[{label:'Add split up',primary:true,run:async()=>{const n=$('ca-n').value,c=$('ca-c').value.trim();if(!n||!c){merr('Name and chapter are required');return true;}return run('addSplitUp',{member:n,chapter:c});}}]);
}
function draw(more){
 if(!more){shown=0;$('cards').innerHTML='';}
 const next=view.slice(shown,shown+PAGE);$('cards').insertAdjacentHTML('beforeend',next.map((r,i)=>card(r,shown+i)).join(''));shown+=next.length;
 $('count').textContent='Showing '+shown+' of '+view.length+' matching · '+all.length+' synced';
 $('more').hidden=shown>=view.length;if(!view.length)$('cards').innerHTML='<div class="empty">No titles match these filters.</div>';}
function dkey(v){const m=/^([A-Za-z]{3}) (\d{1,2}), (\d{4})$/.exec(String(v||'').trim());return m&&MON[m[1]]?m[3]+'-'+String(MON[m[1]]).padStart(2,'0')+'-'+m[2].padStart(2,'0'):'';}
async function renderLead(){if($('view-l').hidden)return;$('snap5').innerHTML=esc(C.SNAPSHOT_LABEL)+'<br>Direct sheet edits sync; old-site changes aren\'t automatic yet';
 const today=new Date().toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'});
 const k=(l,v,c)=>'<div class="tile"><div class="n">'+esc(String(v))+'</div><div class="l">'+esc(l)+'</div>'+(c?'<div class="l" style="font-weight:400">'+esc(c)+'</div>':'')+'</div>';
 const d=await dashCall('dashboard',{});
 if(!d||!d.ok){$('lead-cards').innerHTML='<div class="empty">Could not load the lead overview. Try again.</div>';return;}
 const members=d.teamMembers,od=d.dues.overdue,td=d.dues.today,tm_=d.dues.tomorrow;
 $('lead-cards').innerHTML=
  '<div class="card" style="margin-bottom:14px"><h2 style="margin:0 0 8px;font-size:17px">Daily Report date</h2><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input type="date" id="lead-date" style="max-width:220px"><button class="clear" type="button" id="lead-date-set">Set date</button><span class="small" style="color:#918787">Current: '+esc(d.reportDate?new Date(d.reportDate+'T00:00:00').toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'}):today)+'</span></div><p class="small" style="color:#918787;margin:6px 0 0">Sets the report date for the whole team, same as the EOD tab on the current site.</p></div>'
  +'<div class="tiles">'+k('Team members',members,'With open titles')+k('Complexity approvals',d.complexityPending,'Waiting for your decision')+k('Count conflicts',d.countConflicts,'From asset counts')+k('Active SLA errors','-','Arrives with the email queue')+'</div>'
  +'<div class="card" style="margin:14px 0"><h2 style="margin:0 0 10px;font-size:17px">Current Dues</h2><div class="tiles">'+k('Overdue',od,'')+k('Today due',td,'')+k('Tomorrow due',tm_,'')+'</div><p class="small" style="color:#918787;margin:8px 0 0">Open titles by customer due date. Email queue, open doubts and attendance cards join with the lead-tools module.</p></div>'
  +'<div class="card"><h2 style="margin:0 0 8px;font-size:17px">Productivity</h2><p class="small" style="color:#918787;margin:0">Per-member pages, assets and productivity for the day fill from the timer segments once the dashboard service is deployed - verified against the current Daily Report at live check.</p></div>';
 const sb=$('lead-date-set');if(sb)sb.addEventListener('click',async()=>{const v=$('lead-date').value;if(!v)return;const r=await dashCall('setReportDate',{date:v});if(r&&r.ok)renderLead();});}
async function renderTeamActivity(){if($('view-t').hidden)return;$('snap6').innerHTML=esc(C.SNAPSHOT_LABEL)+'<br>Direct sheet edits sync; old-site changes aren\'t automatic yet';
 const d=$('act-day');if(d&&!d.value)d.value=new Date().toISOString().slice(0,10);
 const d2=await dashCall('teamActivity',{date:d.value||''});
 const fm=m=>Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m';
 const fmtTm=s=>{if(!s)return'';const d=new Date(s);return isNaN(d)?String(s):d.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'}).toLowerCase();};
 const rows=(d2&&d2.ok?d2.members:[]).map(m=>({name:m.name,prod:'Pages '+m.pages+' · Assets '+m.spec,work:fm(m.workMinutes),other:fm(m.otherMinutes),sessions:m.sessions.map(x=>({cat:x.isBreak?'Break':x.type,job:x.isBreak?(x.comment||'Break'):x.job,type:x.type,ts:x.end?'Completed':'',pages:x.pages,specs:x.specs,start:fmtTm(x.start),end:x.end?fmtTm(x.end):'Open',min:x.minutes+' min'}))}));
 $('act-rows').innerHTML=rows.length?rows.map(m=>'<div class="card" style="margin:10px 0;padding:14px 16px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div style="display:flex;align-items:baseline;gap:14px"><strong>'+esc(m.name)+'</strong><span class="small">'+esc(m.prod)+'</span><span class="small">Work <b>'+esc(m.work)+'</b></span><span class="small">Other <b>'+esc(m.other)+'</b></span></div></div>'+m.sessions.map(x=>'<div style="display:grid;grid-template-columns:120px 1fr 150px 150px 170px 80px;gap:12px;align-items:center;font-size:13px;border-top:1px solid #f6eced;padding:10px 0 0;margin-top:10px"><span style="font-weight:650;color:#655859">'+esc(x.cat)+'</span><div><strong>'+esc(x.job)+'</strong><div class="small" style="color:#918787">'+esc(x.type)+'</div></div><div>'+(x.ts?'<span style="display:inline-flex;align-items:center;gap:7px;font-weight:650"><i style="width:9px;height:9px;border-radius:50%;display:inline-block;background:'+(x.ts==='Completed'?'#2f9e6e':'#bab2b2')+'"></i>'+esc(x.ts)+'</span>':'')+'</div><div class="small">'+(x.pages!=null?('<b>'+x.pages+'</b> pages'+(x.specs!=null?' · <b>'+x.specs+'</b> assets':''))+' ':'')+'</div><span>'+esc(x.start)+' - '+esc(x.end)+'</span><strong>'+x.min+'</strong></div>').join('')+'</div>').join(''):'<div class="empty">No recorded segments for this day.</div>';}
function filter(){const fr=$('dfrom').value,to=$('dto').value,bad=!!(fr&&to&&fr>to);$('rerr').textContent=bad?'From date must be on or before To date. No titles shown.':'';const ranged=!!(fr||to);const q=$('search').value.trim().toLowerCase(),st=$('status').value,w=$('member').value;
 const base=all.filter(CATS[cat][1]);view=bad?[]:base.filter(r=>{const p=r.payload||{};if(ranged){const k=dkey(p.customerDue);if(!k||(fr&&k<fr)||(to&&k>to))return false;}return(!st||p.status===st)&&(!w||p.prod===w||p.qc===w)&&(!q||[r.work_id,r.job_id,p.title,p.prod,p.qc,p.split].join(' ').toLowerCase().includes(q));});drawCats();draw(false);const c={t:0,p:0,q:0,y:0};for(const r of view){c.t++;const s=stOf(r).toLowerCase();if(/^wip\s*-\s*prod\.?$/.test(s))c.p++;else if(/^wip\s*-\s*qc$/.test(s))c.q++;else if(s==='yts')c.y++;}$('tiles').innerHTML=tile(c.t,'Total titles','')+tile(c.p,'WIP prod','t-prod')+tile(c.q,'WIP QC','t-qc')+tile(c.y,'YTS','t-yts')+(seeErr()?tile(view.filter(r=>dupSplit(r.payload||{})).length,'Data errors','t-over'):'');$('due-tiles').innerHTML=cat==='w'?dueTiles():'';}
async function showApp(){
 $('login').hidden=true;$('app').hidden=false;$('switchTeam').hidden=!isPicker();setView(canWl()?'l':'a');$('snap').innerHTML=esc(C.SNAPSHOT_LABEL)+'<br>Direct sheet edits sync; old-site changes aren\'t automatic yet';
 $('cards').innerHTML='<div class="empty">Loading assignments...</div>';
 try{all=await fetchAll();await fetchLeaveDays();}catch(e){if(e.message==='AUTH'){sess.clear();showLogin('Session ended. Please sign in again.');return;}$('cards').innerHTML='<div class="empty">Could not load assignments. Try again.</div>';return;}
 const sel=(id,vals)=>{const el=$(id);while(el.options.length>1)el.remove(1);[...new Set(vals.filter(Boolean))].sort().forEach(v=>el.add(new Option(v,v)));};
 sel('status',all.map(r=>r.payload&&r.payload.status));sel('member',all.flatMap(r=>[r.payload&&r.payload.prod,r.payload&&r.payload.qc]));filter();renderLead();loadTimer();if(demo&&new URLSearchParams(location.search).get('view')==='w')setView('w');}
function drawWorkload(){
 const open=all.filter(r=>/^(YTS|YTQC|WIP - prod\.|WIP - QC|In-Query)$/i.test(stOf(r))),by={};
 const add=(name,role,r)=>{name=String(name||'').trim();if(!name)return;const k=role+'|'+name.toLowerCase();(by[k]=by[k]||{name,role,t:[],q:[]})[/^in-query$/i.test(stOf(r))?'q':'t'].push(r);};
 const ro=(C.ROSTER||[]).map(n=>({name:n.replace(/\s*\(QC\)\s*$/i,''),qc:/\(QC\)/i.test(n)}));
 for(const m of ro){for(const r of open){const p=r.payload||{};if(String(m.qc?p.qc:p.prod).trim().toLowerCase()===m.name.toLowerCase())add(m.name,m.qc?'QC':'Production',r);}}
 const ms=Object.values(by).sort((a,b)=>b.t.length-a.t.length||a.name.localeCompare(b.name));
 const tot=ms.reduce((s,m)=>s+m.t.length,0);
 const wn=$('wl-note');if(wn)wn.textContent='Open titles assigned to each member. Colour: green = 1 title, yellow = 2, red = 3 or more.';const s2=$('snap2');if(s2)s2.innerHTML=esc(C.SNAPSHOT_LABEL)+'<br>Direct sheet edits sync; old-site changes aren\'t automatic yet';
 const GRIDHTML=ms.map((m,i)=>{const n=m.t.length,c=n>=3?'#ff7b72':n===2?'#e3b341':n===1?'#56d364':'#6b7a90';
  return '<button type="button" class="wl-card" style="--c:'+c+'" data-i="'+i+'"><div class="wl-top"><div class="av">'+esc(m.name.charAt(0).toUpperCase())+'</div><div><strong>'+esc(m.name)+'</strong><small>'+n+' title'+(n===1?'':'s')+' assigned · '+m.role+'</small></div><div class="wl-n">'+n+'</div></div>'+(m.q.length?'<div class="wl-meta"><strong>'+m.q.length+'</strong> in query</div>':'')+'<div class="wl-list" hidden>'+m.t.concat(m.q).map(r=>{const p=r.payload||{};return '<div><strong>'+esc(r.job_id||r.work_id)+'</strong><small>'+esc(p.task||'')+' · due '+esc(date(p.due))+' · '+esc(stOf(r))+'</small></div>';}).join('')+'</div></button>';}).join('')||'<div class="empty">No open titles.</div>';
 const wlHtml='<div class="card" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:17px">Team workload</h2></div><p class="small" style="color:#918787;margin:4px 0 10px">Open titles assigned to each member. Colour: green = 1 title, yellow = 2, red = 3 or more.</p><div class="tiles">'+tile(ms.filter(m=>m.t.length>0).length,'Members with titles','')+tile(tot,'Titles assigned','')+'</div><div class="wl-grid">'+GRIDHTML+'</div></div>';
 if($('wl-card'))$('wl-card').innerHTML=wlHtml;
 if($('wl-tiles'))$('wl-tiles').innerHTML=tile(ms.filter(m=>m.t.length>0).length,'Members with titles','')+tile(tot,'Titles assigned','');
 if($('wl-grid'))$('wl-grid').innerHTML=GRIDHTML;}
function canWl(){const s=sess.get();return !!(s&&C.WORKLOAD_ROLES.includes(s.role));}
function setView(v){if(v==='w')v='a';if(v==='l'&&!canWl())v='a';
 const vw={l:'view-l',a:'view-a',t:'view-t',c:'view-c',q:'view-q',d:'view-d',n:'view-n'};
 for(const k in vw)$(vw[k]).hidden=k!==v;
 const nv={l:'nav-l',a:'nav-a',t:'nav-t',c:'nav-c',q:'nav-q',d:'nav-d',n:'nav-n'};
 for(const k in nv){const el=$(nv[k]);if(el)el.classList.toggle('off',k!==v);}
 const crumb={l:'Dashboard',a:'Assignments',t:'Team activity',c:'Log compare',q:'Quality',d:'Doubts queue',n:'Announcements'}[v]||'';
 const cr=document.querySelector('[data-crumb]');if(cr)cr.textContent=crumb;
 const wl=$('view-w');if(wl)wl.hidden=true;
 if(v==='l')renderLead();if(v==='a')drawWorkload();if(v==='t')renderTeamActivity();if(v==='q'&&typeof renderQuality==='function')renderQuality();if(v==='d'&&typeof renderDoubts==='function')renderDoubts();if(v==='n'&&typeof renderAnn==='function')renderAnn();}
$('switchTeam').addEventListener('click',()=>{showPicker();});
$('pick-dm').addEventListener('click',()=>openTeam('dm'));
$('pick-pm').addEventListener('click',()=>openTeam('pm'));
$('pick-perm').addEventListener('click',()=>openTeam('perm'));
$('stub-back').addEventListener('click',()=>{if(isPicker())showPicker();else{$('stub').hidden=true;sess.clear();showLogin('');}});
$('nav-l').addEventListener('click',()=>setView('l'));$('nav-a').addEventListener('click',()=>setView('a'));$('nav-t').addEventListener('click',()=>setView('t'));$('nav-c').addEventListener('click',()=>setView('c'));$('nav-q').addEventListener('click',()=>setView('q'));$('nav-d').addEventListener('click',()=>setView('d'));$('nav-n').addEventListener('click',()=>setView('n'));
$('cats').addEventListener('click',e=>{const b=e.target.closest('.cat');if(!b)return;cat=b.dataset.c;filter();});
$('wl-grid').addEventListener('click',e=>{const b=e.target.closest('.wl-card');if(!b)return;const l=b.querySelector('.wl-list');if(l)l.hidden=!l.hidden;});
function isPicker(){const s=sess.get();const id=String((s&&s.employeeId)||window.__eid||'').trim().toLowerCase();return (C.TEAM_PICK_IDS||[]).some(x=>String(x).toLowerCase()===id);}
function showPicker(){$('login').hidden=true;$('app').hidden=true;$('stub').hidden=true;$('picker').hidden=false;const s=sess.get();$('pick-who').innerHTML='Signed in as Employee ID <strong>'+esc(String((s&&s.employeeId)||window.__eid||''))+'</strong>. Pick a workspace to open.';}
function openTeam(t){if(t==='dm'){$('picker').hidden=true;showApp();return;}$('picker').hidden=true;$('stub').hidden=false;$('stub-title').textContent=t==='pm'?'PM Team':'Permission Team';$('stub-msg').textContent=t==='pm'?'Project management tracker - coming soon on this site.':'Permission workflow tracker - under construction.';}
function afterSignin(){if(new URLSearchParams(location.search).get('team')==='dm'){$('picker').hidden=true;showApp();return;}if(isPicker()){showPicker();}else{$('picker').hidden=true;showApp();}}
function showLogin(m){$('picker').hidden=true;$('stub').hidden=true;$('app').hidden=true;$('login').hidden=false;$('msg').textContent=m||'';$('pw').value='';all=[];$('cards').innerHTML='';}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();const b=$('go');b.disabled=true;$('msg').textContent='';
 const id=$('eid').value.trim(),pw=$('pw').value;window.__eid=id;const r=await signIn(id,pw);b.disabled=false;$('pw').value='';
 if(r&&r.ok&&r.session){sess.set({access_token:r.session.access_token,refresh_token:r.session.refresh_token,role:String(r.role||'member'),employeeId:id});afterSignin();return;}
 const code=r&&r.code;$('msg').textContent=code==='TOO_MANY_ATTEMPTS'?'Too many attempts. Wait 15 minutes and try again.':code==='MIGRATION_IN_PROGRESS'?'Your first sign-in is still finishing. Try again in a minute.':code==='NETWORK'?'No connection. Try again.':code==='INVALID_CREDENTIALS'?'Employee ID or password is not right, or your access is not enabled yet.':'Sign-in is not available right now. Try again later.';});
for(const id of ['search','status','member','dfrom','dto'])$(id).addEventListener('input',filter);
$('timerbar').addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(!b)return;const act=b.dataset.act;
 if(act==='pause')pauseDialog();else if(act==='stop')stopDialog();else if(act==='delete')deleteDialog();else if(act==='addtask')addTaskDialog();
 else if(act==='resume')runTimer('resume',{job:b.dataset.job});else if(act==='finish')finishPaused(b.dataset.job);});
$('cards').addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(!b)return;const r=all.find(x=>x.work_id===b.dataset.wid);if(!r)return;
 if(b.dataset.act==='start')startDialog(r);else if(b.dataset.act==='resume')runTimer('resume',{job:jobStr(r)});else if(b.dataset.act==='finish')finishDialog(r);else cardAction(r,b.dataset.act);});
$('act-go').addEventListener('click',renderTeamActivity);
$('cmpGo').addEventListener('click',()=>{if(typeof runCompare==='function')runCompare();});
$('dclear').addEventListener('click',()=>{$('dfrom').value='';$('dto').value='';filter();});
$('more').addEventListener('click',()=>draw(true));
for(const id of ['out','out2'])$(id).addEventListener('click',()=>{if(TICK){clearInterval(TICK);TICK=null;}TSTATE=null;sess.clear();showLogin('');});
if(sess.get()||(demo&&new URLSearchParams(location.search).get('demo')==='app')){if(demo&&!sess.get())sess.set({access_token:'d',refresh_token:'d',role:new URLSearchParams(location.search).get('role')||'lead',employeeId:new URLSearchParams(location.search).get('id')||'000001'});afterSignin();}else showLogin('');
window.M4A_CORE={$:$,esc:esc,modal:modal,merr:merr,closeModal:closeModal,demo:demo,C:C,H:H,sess:sess,refresh:refresh,setView:setView,getAll:()=>all,stOf:stOf,dupSplit:dupSplit,dkey:dkey,dashCall:dashCall,ca:cardAction,assignCall:assignCall};
})();
