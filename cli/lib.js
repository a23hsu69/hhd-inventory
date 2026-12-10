// Shared by hhd.js (commands) and menu.js (interactive menu).
const fs=require('fs'),os=require('os'),crypto=require('crypto'),readline=require('readline/promises'),{Writable}=require('stream');
const F=os.homedir()+'/.hhdrc.json',QF=os.homedir()+'/.hhd-queue.json';
const cfg={server:process.env.HHD_SERVER||'https://hhd-inventory.onrender.com',device:os.hostname()};
try{Object.assign(cfg,JSON.parse(fs.readFileSync(F,'utf8')))}catch{}
const save=()=>fs.writeFileSync(F,JSON.stringify(cfg),{mode:0o600});
if(!cfg.dkey){cfg.dkey=crypto.randomUUID();try{save()}catch{}}
const col=!process.env.NO_COLOR&&process.stdout.isTTY,w=(n,s)=>col?`\x1b[${n}m${s}\x1b[0m`:s;
const C={g:s=>w(32,s),y:s=>w(33,s),r:s=>w(31,s),c:s=>w(36,s),d:s=>w(2,s),b:s=>w(1,s)},sleep=ms=>new Promise(r=>setTimeout(r,ms));
let rl,muted=false;const out=new Writable({write(ch,e,cb){if(!muted)process.stdout.write(ch,e);cb()}});
const RL=()=>rl||(rl=readline.createInterface({input:process.stdin,output:out,terminal:!!process.stdin.isTTY}),rl.on('SIGINT',()=>{console.log('\nBye.');process.exit(0)}),rl.on('close',()=>process.exit(process.exitCode||0)),rl);
const ask=async(q,d='')=>((await RL().question(q+(d?C.d(` [${d}]`):'')+': ')).trim()||d);
const secret=async q=>{process.stdout.write(q+': ');muted=true;const a=await RL().question('');muted=false;process.stdout.write('\n');return a};
const closeRL=()=>rl&&rl.close();
const netErr=()=>Object.assign(new Error(`Cannot reach ${cfg.server}. Check your internet. A sleeping server can take about a minute to wake.`),{net:true});
async function login(u,p){let r;try{r=await fetch(cfg.server+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:u,password:p}),signal:AbortSignal.timeout(90000)})}catch{throw netErr()}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'Login failed'),{status:r.status});Object.assign(cfg,{token:j.token,user:j.user,role:j.role});save();return j}
async function relogin(){if(!process.stdin.isTTY)return false;console.log(C.y('Session expired. Sign in again.'));try{await login(await ask('Username',cfg.user||''),await secret('Password'));return true}catch(e){console.log(C.r(e.message));return false}}
async function api(p,m='GET',b,retry=true){let r;
  try{r=await fetch(cfg.server+p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(cfg.token||'')},body:b?JSON.stringify(b):undefined,signal:AbortSignal.timeout(90000)})}catch{throw netErr()}
  const j=await r.json().catch(()=>({}));if(r.status===401&&retry&&await relogin())return api(p,m,b,false);
  if(!r.ok)throw Object.assign(new Error(j.error||'Request failed ('+r.status+')'),{status:r.status});return j}
async function getItem(c){try{return await api('/api/items/'+encodeURIComponent(c))}catch(e){if(e.status===404)return null;throw e}}
async function deviceInfo(){try{return await api('/api/device?key='+encodeURIComponent(cfg.dkey))}catch(e){if(e.status===404)return null;throw e}}
const qload=()=>{try{return JSON.parse(fs.readFileSync(QF,'utf8'))}catch{return[]}},qsave=a=>fs.writeFileSync(QF,JSON.stringify(a),{mode:0o600});
const qadd=s=>{const a=qload();a.push({...s,ts:s.ts||new Date().toISOString()});qsave(a);return a.length};
async function sync(){const a=qload();if(!a.length)return{sent:0,review:0};const r=await api('/api/upload','POST',{device:cfg.device,device_key:cfg.dkey,scans:a});qsave([]);return{sent:r.received,review:r.needs_review}}
async function sendScan(s){const body={...s,device:cfg.device,device_key:cfg.dkey};
  try{if(qload().length)await sync();return await api('/api/scan','POST',body)}
  catch(e){if(!e.net)throw e;const n=qadd(s);return{ok:true,queued:true,steps:[{step:'queue',level:'warn',msg:`Offline. Saved on this computer (${n} waiting). It uploads when the server is reachable.`}]}}}
const dot=l=>l==='error'?C.r('●'):l==='warn'?C.y('●'):C.g('●');
async function showSteps(r,delay=0){for(const s of r.steps){console.log(`  ${dot(s.level)} ${s.step.padEnd(9)} ${s.msg}`);if(delay)await sleep(delay)}
  console.log(r.queued?C.y('\n  => queued'):r.ok?`\n  ${C.b('Stock now: '+r.stock)}${r.status!=='ok'?C.y('  (flagged for review)'):''}`:C.r('\n  => rejected, nothing stored'))}
const fmtItem=i=>[i.name||'(no name)',[i.category,i.subcategory].filter(Boolean).join(' > '),[i.colour,i.size].filter(Boolean).join('/'),'stock '+i.qty].filter(Boolean).join(' · ');
function table(rows,head){const all=[head,...rows],wd=head.map((_,i)=>Math.min(28,Math.max(...all.map(r=>String(r[i]).length)))),line=r=>r.map((c,i)=>String(c).slice(0,wd[i]).padEnd(wd[i])).join('  ');console.log(C.d(line(head)));rows.forEach(r=>console.log(line(r)))}
const splitCsv=l=>{const o=[];let c='',q=false;for(const ch of l){if(ch==='"')q=!q;else if(ch===','&&!q){o.push(c);c=''}else c+=ch}o.push(c);return o.map(s=>s.trim())};
function parseCsv(t){const L=t.split(/\r?\n/).filter(x=>x.trim());if(!L.length)return[];const nm={code:'ean',sub:'subcategory',quantity:'qty',color:'colour'};let h=['ean','qty'],i0=0;
  if(/^\s*"?(ean|code)"?\s*,/i.test(L[0])){h=splitCsv(L[0]).map(x=>x.toLowerCase()).map(x=>nm[x]||x);i0=1}
  return L.slice(i0).map(l=>{const v=splitCsv(l),o={};h.forEach((k,i)=>{if(v[i]!==undefined&&v[i]!=='')o[k]=v[i]});return o}).filter(o=>o.ean)}
<<<<<<< HEAD
const dep=(cat,c,k)=>{const b=(cat.byCategory||{})[c];return b&&b[k]&&b[k].length?b[k]:cat[k]};
async function pick(label,arr){if(!arr.length)return '';console.log('  '+C.d(label+': ')+arr.map((v,i)=>`${i+1}) ${v}`).join('  '));const a=await ask(`  ${label} (number or text, Enter to skip)`),n=parseInt(a,10);return n>=1&&n<=arr.length?arr[n-1]:(Number.isNaN(n)?a:'')}
async function askDetails(pre={}){const cat=await api('/api/catalog'),name=pre.name||await ask('  Product name');if(!name)return null;
  const category=pre.category||await pick('Category',Object.keys(cat.categories)),subcategory=pre.subcategory||await pick('Subcategory',cat.categories[category]||[]),colour=pre.colour||await pick('Colour',dep(cat,category,'colours')),size=pre.size||await pick('Size',dep(cat,category,'sizes'));
=======
async function pick(label,arr){if(!arr.length)return '';console.log('  '+C.d(label+': ')+arr.map((v,i)=>`${i+1}) ${v}`).join('  '));const a=await ask(`  ${label} (number or text, Enter to skip)`),n=parseInt(a,10);return n>=1&&n<=arr.length?arr[n-1]:(Number.isNaN(n)?a:'')}
async function askDetails(pre={}){const cat=await api('/api/catalog'),name=pre.name||await ask('  Product name');if(!name)return null;
  const category=pre.category||await pick('Category',Object.keys(cat.categories)),subcategory=pre.subcategory||await pick('Subcategory',cat.categories[category]||[]),colour=pre.colour||await pick('Colour',cat.colours),size=pre.size||await pick('Size',cat.sizes);
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
  return{name,category,subcategory,colour,size}}
async function findManifest(key){const k=String(key).toLowerCase();return(await api('/api/manifests')).find(m=>String(m.id)===k||m.ref.toLowerCase()===k)||null}
async function mfLine(ref){try{const m=await findManifest(ref);if(!m||m.status!=='open')return '';const d=await api('/api/manifests/'+m.id);return C.d(`  Manifest ${d.ref}: ${d.received} of ${d.expected} units (${Math.round(d.received/Math.max(1,d.expected)*100)}%)`+(d.extra.length?`, ${d.extra.length} unexpected`:''))}catch{return ''}}
function showManifest(d){const p=d.expected?Math.round(d.received/d.expected*100):0;console.log(`${C.b(d.ref)}${d.title?' · '+d.title:''}   ${d.kind}   ${d.status==='open'?C.y('open'):C.g('closed')}`);console.log(`${d.received} of ${d.expected} units received (${p}%)\n`);
  const R={ok:C.g('Matched'),short:C.y('Short'),over:C.y('Over'),missing:C.r('Not received')};
  table([...d.lines.map(l=>[l.ean,l.name,l.expected,l.received,R[l.state]+(l.state==='short'||l.state==='over'?' '+Math.abs(l.diff):'')]),...d.extra.map(x=>[x.ean,x.name,0,x.received,C.y('Unexpected')])],['CODE','PRODUCT','EXPECTED','RECEIVED','RESULT'])}
const showReview=rows=>rows.length?table(rows.map(s=>[s.id,s.pname,s.ean,(s.qty>0?'+':'')+s.qty,s.review_note||s.note||'-',s.device+'/'+s.user,s.review||'pending']),['ID','PRODUCT','CODE','QTY','REASON','FROM','STATE']):console.log(C.y('Nothing here.'));
async function renameDevice(name){let on=false;try{await api('/api/device','PUT',{key:cfg.dkey,name});on=true}catch(e){if(e.status!==404)throw e}cfg.device=name;save();return on?'renamed':'local'}
<<<<<<< HEAD
module.exports={dep,renameDevice,findManifest,mfLine,showManifest,showReview,cfg,save,C,sleep,ask,secret,closeRL,login,api,getItem,deviceInfo,qload,qadd,sync,sendScan,showSteps,fmtItem,table,parseCsv,askDetails,pick};
=======
module.exports={renameDevice,findManifest,mfLine,showManifest,showReview,cfg,save,C,sleep,ask,secret,closeRL,login,api,getItem,deviceInfo,qload,qadd,sync,sendScan,showSteps,fmtItem,table,parseCsv,askDetails,pick};
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
