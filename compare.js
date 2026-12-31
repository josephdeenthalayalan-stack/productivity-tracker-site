// Log compare - verbatim port from the current site (extractLog/cmpNorm/buildCompare/summarize_ family).
let cmpResult=null;
function cmpNotify(m){const o=document.getElementById('cmpOut');if(o&&!cmpResult)o.innerHTML='<p class="small" style="color:#918787">'+m+'</p>';}
function cmpErr(m){const o=document.getElementById('cmpOut');if(o)o.innerHTML='<p class="small" style="color:#b42318">'+m+'</p>';}
async function runCompare(){try{if(typeof XLSX==='undefined')throw new Error('Excel reader failed to load. Reload the page and try again.');const pf=document.getElementById('cmpProd').files[0],qf=document.getElementById('cmpQc').files[0];if(!pf||!qf)throw new Error('Pick both files first.');cmpNotify('Comparing...');const pb=await pf.arrayBuffer(),qb=await qf.arrayBuffer();const p=extractLog(XLSX.read(pb,{type:'array'})),q=extractLog(XLSX.read(qb,{type:'array'}));cmpResult=buildCompare(p,q);cmpRender();}catch(e){cmpResult=null;cmpErr(e.message||String(e));}}
function cmpRender(){const o=document.getElementById('cmpOut');if(!o)return;const dl=document.getElementById('cmpDl');if(dl)dl.style.display=cmpResult?'':'none';if(!cmpResult){o.innerHTML='';return;}
 o.innerHTML='<div class="card full"><div class="row between"><h2>Compare report</h2><span class="badge amber">'+cmpResult.issueLines+' row'+(cmpResult.issueLines===1?'':'s')+' flagged</span></div><pre class="small" style="white-space:pre-wrap;font-family:inherit;margin:0">'+String(cmpResult.text).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</pre></div>';}
function notePhrases_(v){const out=[];
  if(/simon/i.test(v)&&/organi[sz]ation/i.test(v))out.push("Simon's approval is requested because the organization is mentioned in the case study.");
  if(/subscription/i.test(v)&&/mar/i.test(v))out.push('The status notes indicate that subscription and reuse-rights confirmation were received and the assets should be sent to Simon for MAR.');
  return out}
function clusterCase_(rows){
  const sp=specParts_(rows[0].sid),spL=specParts_(rows[rows.length-1].sid);
  const label=`${pluralSpec_(sp.prefix)} ${sp.ch}.${String(sp.num).padStart(sp.pad,'0')}\u2013${spL.ch?sp.ch+'.':''}${String(spL.num).padStart(spL.pad,'0')}`;
  const phrases=[];
  const shared=col=>{const vals=rows.map(r=>{const e=r.errs.find(x=>x.col.toLowerCase()===col);return e?e.to.trim():null});return vals.every(v=>v!==null&&v===vals[0])?vals[0]:null};
  const adid=shared('asset detail id');if(adid!==null)phrases.push(/ai/i.test(adid)?'Reclassified as AI-generated.':`Asset detail IDs corrected to ${adid}.`);
  const at=shared('asset type');if(at!==null)phrases.push(`Asset type corrected to ${at}.`);
  const fcs=rows.map(r=>{const e=r.errs.find(x=>x.col.toLowerCase()==='final credits');return e?e.to.trim():null});
  const ccv=shared('credit changes');
  const allReplace=rows.every(r=>{const e=r.errs.find(x=>x.col.toLowerCase()==='credit processing instruction');return e&&/^replace/i.test(e.to.trim())});
  if(fcs.every(v=>v!==null&&v)){if(ccv!==null&&/^add$/i.test(ccv)&&fcs.every(v=>v===fcs[0]))phrases.push(`The credit "${fcs[0]}" was added.`);else if(allReplace){const th=creditTheme_(fcs[0]);if(fcs.every(v=>creditTheme_(v)===th))phrases.push(`Credit instructions were updated to replace the existing source credit with ${th}.`)}}
  const sc=shared('scenerio');if(sc!==null)phrases.push(sc?`Scenario changed to ${sc}.`:'Scenario cleared.');
  const sn=shared('status note');if(sn!==null&&sn)phrases.push(...notePhrases_(sn));
  if(!phrases.length){
    const themes=[];rows.forEach(r=>r.errs.forEach(e=>{if(cmpBoiler_(e))return;const t=themeOf_(e.col);if(!themes.includes(t))themes.push(t)}));
    rows.forEach(r=>{const sce=r.errs.find(e=>e.col.toLowerCase()==='scenerio');const sne=r.errs.find(e=>e.col.toLowerCase()==='status note');
      if(sne&&/author created/i.test(sne.to))phrases.push(`${r.sid} was categorized as author-created${sce&&/multi-source/i.test(sce.to)?' from multiple sources':''}.`)});
    if(themes.length<2&&!phrases.length)return null;
    if(themes.length)phrases.unshift(`Corrections were made to ${listAnd_(themes)}.`);
  }
  rows.forEach(r=>{const blanks=r.errs.filter(e=>e.to.trim()===''&&!cmpBoiler_(e));if(blanks.length>=3)phrases.push(`${r.sid}: Several fields were cleared, including ${listAnd_(blanks.map(e=>colFriendly_(e.col)))}. These fields may need verification.`)});
  return `- ${label}: ${phrases.join(' ')}`;
}
function singleCase_(d){
  const blanks=d.errs.filter(e=>e.to.trim()===''&&!cmpBoiler_(e));
  if(blanks.length>=3)return `- ${d.sid}: Several fields were cleared, including ${listAnd_(blanks.map(e=>colFriendly_(e.col)))}. These fields may need verification.`;
  const themes=[];d.errs.forEach(e=>{if(cmpBoiler_(e))return;const t=themeOf_(e.col);if(!themes.includes(t))themes.push(t)});
  if(themes.length<2)return null;
  const phrases=[`Corrections were made to ${listAnd_(themes)}.`];
  const sne=d.errs.find(e=>e.col.toLowerCase()==='status note');
  if(sne&&sne.to.trim()){const url=/https?:\/\/(?:www\.)?([\w.-]+)/i.exec(sne.to);if(url){const host=url[1].toLowerCase();const named={'un.org':'the United Nations source'}[host]||`the ${host} source`;phrases.push(`The status note now points to ${named}.`)}}
  return `- ${d.sid}: ${phrases.join(' ')}`;
}

document.getElementById('cmpDl').addEventListener('click',()=>{if(!cmpResult)return;const blob=new Blob([cmpResult.text],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='log-compare-report.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);});
document.getElementById('cmpClear').addEventListener('click',()=>{cmpResult=null;document.getElementById('cmpProd').value='';document.getElementById('cmpQc').value='';cmpRender();});
