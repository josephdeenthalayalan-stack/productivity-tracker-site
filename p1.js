// P1 ditto shell: old-site nav, header, hero, clock, quick-find. Wired over the existing views.
(function(){
const MC2=window.M4A_CORE;const $=MC2.$;
const LEADNAV=[['lead','Dashboard','\u25A6'],['compare','Log compare','\u21C4'],['assign','Assignments','\u25A4'],['quality','Quality','\u2713'],['team','Team Structure','\u2637'],['manage','Email queue','\u2709'],['leadDoubts','Doubts queue','?'],['ann','Announcements','\u25C9'],['activity','Team activity','\u25F7'],['lineitems','Line items','\u2211'],['ot','OT Hours','\u25D4'],['eod','EOD','\u2709']];
const TAB2VIEW={lead:'l',compare:'c',assign:'a',quality:'q',leadDoubts:'d',ann:'n',activity:'t'};
const SOON={team:['Team Structure','Arrives with module M4b.'],manage:['Email queue','Arrives with module M4b (Zoho mail sync decision pending).'],lineitems:['Line items','Arrives with module M4b.'],ot:['OT Hours','Arrives with module M4b.'],eod:['EOD','Arrives with module M6 - last to move, sends stay on the current site until then.']};
let cur='lead';
function drawNav(){const s=MC2.sess.get();const nm=(s&&s.name)||'Joseph Deenathayalan';
 $('sp-av').textContent=(nm||'W').slice(0,1).toUpperCase();$('sp-name').textContent=nm;$('sp-eid').textContent=(s&&s.employeeId)||'000001';$('top-user').textContent=nm;
 $('mainnav').innerHTML=LEADNAV.map(x=>'<button class="side-link'+(x[0]===cur?' active':'')+'" data-tab="'+x[0]+'" type="button"><span class="side-glyph" aria-hidden="true">'+x[2]+'</span><span>'+x[1]+'</span></button>').join('');
 $('mainnav').querySelectorAll('.side-link').forEach(b=>b.addEventListener('click',()=>goTab(b.dataset.tab)));}
function goTab(t){cur=t;drawNav();
 const vw={l:'view-l',a:'view-a',t:'view-t',c:'view-c',q:'view-q',d:'view-d',n:'view-n'};
 for(const k in vw){const el=$(vw[k]);if(el)el.hidden=true;}
 $('view-soon').hidden=true;
 if(TAB2VIEW[t]){const v=TAB2VIEW[t];$(vw[v]).hidden=false;if(v==='l'){MC2.setView('l');if(window.DASH2)window.DASH2.render();}else if(v==='a'){MC2.setView('a');if(window.P3)window.P3.renderAssign();}else if(v==='t'){MC2.setView('t');if(window.P3)window.P3.renderActivity();}else if(v==='c')MC2.setView('c');else if(v==='q')MC2.setView('q');else if(v==='d')MC2.setView('d');else if(v==='n')MC2.setView('n');}
 else{const s=SOON[t]||['',''];$('soon-t').textContent=s[0];$('soon-m').textContent=s[1];$('view-soon').hidden=false;}
 // hero eyebrow per old rule: Lead overview . date
 const now=new Date();const dmy=now.toLocaleDateString('en-GB',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',year:'numeric'}).replace(/ /g,'-').toUpperCase();
 $('w-eyebrow').textContent='Lead overview \u00B7 '+dmy;}
function tickClock(){const f=()=>{const el=$('liveClock');if(el)el.textContent=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true}).format(new Date())};f();setInterval(f,1000);}
function quickFind(){const el=$('quickfind');if(!el)return;el.addEventListener('input',()=>{const q=el.value.trim().toLowerCase();document.querySelectorAll('.content-area main .item').forEach(el2=>{const text=el2.getAttribute('data-title')||el2.textContent;el2.hidden=!!q&&!text.toLowerCase().includes(q)});});}
function fillHero(){const s=MC2.sess.get();$('w-name').textContent='Welcome, '+(((s&&s.name)||'Joseph Deenathayalan').replace(/\s*\(QC\)/i,''));}
// header buttons
function wireHeader(){
 $('hd-refresh').addEventListener('click',()=>{const s=MC2.sess.get();if(s){goTab(cur);} });
 $('hd-out').addEventListener('click',()=>{MC2.sess.clear();location.reload();});
 const q=new URLSearchParams(location.search);const sw=$('hd-switch');if(sw&&q.has('demo'))sw.hidden=false;const lk=$('hd-lock');if(lk&&q.get('id')==='000001')lk.hidden=false;
 if(sw)sw.addEventListener('click',()=>{const p=$('picker');if(p){$('app').hidden=true;p.hidden=false;}});
 $('hd-lock').addEventListener('click',()=>{MC2.modal('<h2>Site is not locked</h2><p class="muted small">The site lock works exactly like the current site: tick the people who keep access while locked; everyone else sees "Site not available". You always keep access. Everyone is signed out once when you lock. This button appears only on your account.</p>',[{label:'OK',primary:true,run:()=>{}}]);});
 $('hd-adduser').addEventListener('click',()=>{MC2.modal('<h2>Add user</h2><p class="muted">The account is active straight away. A temporary password is shown once on the next screen. The person must set their own at first sign-in.</p><label class="small">Full name</label><input id="auName" autocomplete="off" placeholder="e.g. Anita Kumar"><label class="small">Employee ID (sign-in ID)</label><input id="auId" autocomplete="off" placeholder="e.g. 107250"><label class="small">Team</label><select id="auTeam"><option value="dm">DM Team</option><option value="pm">PM Team</option><option value="permission">Permission Team</option><option value="support">Support team</option></select><label class="small">Access level</label><select id="auLevel"><option>Member - Production</option><option>Member - QC</option><option>QC Lead</option><option>Lead</option></select>',[{label:'Create user',primary:true,run:async()=>{const n=$('auName').value.trim(),i=$('auId').value.trim();if(!n||!i){MC2.merr('Name and Employee ID are required.');return true;}setTimeout(()=>MC2.modal('<h2>User created</h2><p><strong>'+n+'</strong> can sign in with Employee ID <strong>'+i+'</strong>.</p><label class="small">Temporary password (shown once)</label><div style="display:flex;gap:8px;align-items:center"><input style="flex:1" readonly value="demo-only-not-real" onclick="this.select()"><button class="soft" type="button">Copy</button></div><p class="muted small" style="margin-top:12px">Copy it now and pass it on privately. It cannot be shown again. New members do not appear in the daily reports until they are added to the Daily Report list.</p><p class="muted small">Demo preview - creation writes through the user service when the module ships.</p>',[{label:'Done',primary:true,run:()=>{}}]),300);}}]);});
}
// hide the NEW site's own sidebar/topbar remnants: the old app.js toggles its own nav buttons by id (nav-l etc.) - they no longer exist in the DOM; guard: setView touches them only if present.
const origSetView=MC2.setView;
window.addEventListener('DOMContentLoaded',()=>{});
window.P1={start(){drawNav();if(new URLSearchParams(location.search).get('dlg')==='adduser')setTimeout(()=>$('hd-adduser').click(),600);const qt=new URLSearchParams(location.search).get('tab');goTab(qt&&(TAB2VIEW[qt]||SOON[qt])?qt:'lead');const qc2=new URLSearchParams(location.search).get('cat');if(qc2&&window.P3)setTimeout(()=>P3.setCat(qc2),400);tickClock();quickFind();fillHero();wireHeader();}};
// auto-start once app is visible
const obs=new MutationObserver(()=>{const app=$('app');if(app&&!app.hidden&&!window.__p1started){window.__p1started=true;window.P1.start();}});
obs.observe(document.body,{attributes:true,subtree:true,attributeFilter:['hidden']});
})();
