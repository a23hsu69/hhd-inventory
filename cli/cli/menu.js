#!/usr/bin/env node
// RFID Inventory: interactive ASCII menu. Shares the login saved by hhd.js (~/.hhdrc.json).
const fs=require('fs'),os=require('os'),readline=require('readline/promises'),{Writable}=require('stream');
const F=os.homedir()+'/.hhdrc.json';
let cfg={server:'https://hhd-inventory.onrender.com',device:os.hostname()};
try{cfg={...cfg,...JSON.parse(fs.readFileSync(F,'utf8'))}}catch{}
const save=()=>fs.writeFileSync(F,JSON.stringify(cfg),{mode:0o600});
if(!cfg.dkey){cfg.dkey=require('crypto').randomUUID();try{save()}catch{}}
const w=(n,s)=>`\x1b[${n}m${s}\x1b[0m`,C={g:s=>w(32,s),y:s=>w(33,s),r:s=>w(31,s),c:s=>w(36,s),d:s=>w(2,s),b:s=>w(1,s)};
let muted=false;
const out=new Writable({write(ch,e,cb){if(!muted)process.stdout.write(ch,e);cb()}});
const rl=readline.createInterface({input:process.stdin,output:out,terminal:true});
rl.on('SIGINT',()=>{console.log('\nBye.');process.exit(0)});rl.on('close',()=>process.exit(0));
const ask=async(q,d='')=>((await rl.question(q+(d?C.d(` [${d}]`):'')+': ')).trim()||d);
const secret=async q=>{process.stdout.write(q+': ');muted=true;const a=await rl.question('');muted=false;process.stdout.write('\n');return a};
const pause=()=>rl.question(C.d('\nPress Enter to return to the menu...'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ART=['████  █████ ███ ████  ','█   █ █      █  █   █ ','████  ████   █  █   █ ','█  █  █      █  █   █ ','█   █ █     ███ ████  '];
function head(){console.clear();console.log('\n'+C.c(ART.map(l=>'  '+l).join('\n')));
  console.log('\n  '+C.b('RFID Inventory')+C.d(`   ${cfg.server}  |  ${cfg.user?'user: '+cfg.user:'not signed in'}  |  device: ${cfg.device}`));console.log(C.d('  '+'-'.repeat(64))+'\n')}
async function login(){console.log(C.b('\nSign in'));cfg.server=(await ask('Server URL',cfg.server)).replace(/\/$/,'');
  const u=await ask('Username',cfg.user||'admin'),p=await secret('Password');console.log(C.d('Contacting server (a sleeping server can take up to a minute)...'));
  try{const r=await fetch(cfg.server+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:u,password:p}),signal:AbortSignal.timeout(90000)});const j=await r.json();
    if(!r.ok){console.log(C.r(j.error||'Login failed'));return false}cfg.token=j.token;cfg.user=j.user;cfg.role=j.role;save();console.log(C.g('Signed in as '+j.user));return true}
  catch{console.log(C.r('Cannot reach the server. Check the URL and your internet.'));return false}}
async function api(p,m='GET',b,retry=true){let r;
  try{r=await fetch(cfg.server+p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(cfg.token||'')},body:b?JSON.stringify(b):undefined,signal:AbortSignal.timeout(90000)})}
  catch{throw new Error(`Cannot reach ${cfg.server}. Check your internet. If the server was asleep, wait a minute and retry.`)}
  const j=await r.json().catch(()=>({}));
  if(r.status===401&&retry){console.log(C.y('\n  Session expired. Please sign in again.'));if(await login())return api(p,m,b,false)}
  if(!r.ok)throw new Error(j.error||'Request failed ('+r.status+')');return j}
async function showSteps(r){for(const s of r.steps){const c=s.level==='error'?C.r:s.level==='warn'?C.y:C.g;console.log(`  ${c('●')} ${s.step.padEnd(9)} ${s.msg}`);await sleep(120)}
  console.log(r.ok?`\n  ${C.b('Stock now: '+r.stock)}${r.status!=='ok'?C.y('   (flagged for review)'):''}`:C.r('\n  Rejected. Nothing stored.'))}
async function scan(){head();console.log(C.b('Scan / insert item')+C.d('   (leave the code empty to go back)\n'));
  while(true){const e=await ask('1/4  Code or EAN');if(!e)return;
    const mode=await ask('2/4  Add or remove stock? (a/r)','a'),n=Math.abs(parseInt(await ask('3/4  Quantity','1'))||1),q=mode.toLowerCase().startsWith('r')?-n:n;
    const loc=await ask('4/4  Location (optional)');
    console.log(`\n  ${C.b('Confirm:')} ${e}   qty ${q>0?'+':''}${q}   ${loc?'location '+loc:''}`);
    if((await ask('Send? (y/n)','y')).toLowerCase()!=='y'){console.log(C.d('  Cancelled.\n'));continue}
    console.log(C.d('\n  Sending to server...'));
    try{await showSteps(await api('/api/scan','POST',{ean:e,qty:q,device:cfg.device,device_key:cfg.dkey,location:loc||undefined}))}catch(x){console.log(C.r('  '+x.message))}console.log()}}
async function edit(){head();console.log(C.b('Set item name and location\n'));const e=await ask('Code');if(!e)return;let cur;
  try{cur=(await api('/api/items')).find(i=>i.ean===e)}catch(x){console.log(C.r(x.message));return pause()}
  console.log(cur?C.d(`  Current: name="${cur.name}"  location="${cur.location}"  stock=${cur.qty}`):C.y('  New item. It will be created.'));
  const b={},n=await ask('Name (Enter keeps current)');if(n)b.name=n;const l=await ask('Location (Enter keeps current)');if(l)b.location=l;
  if(!cur)b.qty=parseInt(await ask('Starting stock','0'))||0;
  if(!Object.keys(b).length){console.log('  Nothing to change.');return pause()}
  try{await api('/api/items/'+encodeURIComponent(e),'PUT',b);console.log(C.g('\n  Saved.'))}catch(x){console.log(C.r('  '+x.message))}await pause()}
async function view(){head();console.log(C.b('Stock\n'));const q=(await ask('Search (Enter for all)')).toLowerCase();
  try{const all=await api('/api/items'),it=all.filter(i=>(i.ean+i.name+i.location).toLowerCase().includes(q));
    if(!it.length)console.log(C.y('\n  No items found.'));else{console.log('\n'+C.d('  '+'CODE'.padEnd(18)+'NAME'.padEnd(22)+'STOCK'.padEnd(8)+'LOCATION'));
      it.slice(0,40).forEach(i=>console.log('  '+i.ean.slice(0,17).padEnd(18)+(i.name||'-').slice(0,20).padEnd(22)+String(i.qty).padEnd(8)+(i.location||'-')));
      console.log(C.d(`\n  Showing ${Math.min(40,it.length)} of ${it.length} (${all.length} total items)`))}}catch(x){console.log(C.r('  '+x.message))}await pause()}
async function upload(){head();console.log(C.b('Batch upload from a file')+C.d('\n  Each line: code,quantity\n'));const f=await ask('File path');if(!f)return;let t;
  try{t=fs.readFileSync(f.replace(/^"|"$/g,''),'utf8')}catch{console.log(C.r('  Cannot read that file.'));return pause()}
  const scans=t.split(/\r?\n/).filter(Boolean).map(l=>{const[e,q]=l.split(',');return{ean:e.trim(),qty:q||1}});console.log(`  ${scans.length} reads found. Uploading...`);
  try{const r=await api('/api/upload','POST',{device:cfg.device,device_key:cfg.dkey,scans});console.log(C.g(`  Received ${r.received}`)+(r.needs_review?C.y(`, ${r.needs_review} need review`):''))}catch(x){console.log(C.r('  '+x.message))}await pause()}
async function live(){head();console.log(C.b('Live server log')+C.d('   press Enter to stop\n'));const ac=new AbortController(),stop=rl.question('').then(()=>ac.abort());
  try{const r=await fetch(`${cfg.server}/api/stream?token=${cfg.token}`,{signal:ac.signal});if(!r.ok)throw new Error(r.status===401?'Session expired. Use option 7 to sign in.':'Server returned '+r.status);
    const d=new TextDecoder();let buf='';for await(const c of r.body){buf+=d.decode(c);let i;while((i=buf.indexOf('\n\n'))>-1){const m=buf.slice(0,i).match(/^data:(.*)$/m);buf=buf.slice(i+2);if(!m)continue;const o=JSON.parse(m[1]);
      if(o.type==='event'){const c2=o.e.level==='error'?C.r:o.e.level==='warn'?C.y:C.g;console.log(`  ${C.d(o.e.ts.slice(11,19))} ${c2('●')} ${o.e.step.padEnd(8)} ${o.e.msg}`)}}}}
  catch(x){if(x.name!=='AbortError'){console.log(C.r('  '+x.message));console.log(C.d('  Press Enter to go back.'))}}await stop}
async function health(){head();console.log(C.b('Connection test\n'));const t=Date.now();
  try{await fetch(cfg.server+'/api/health',{signal:AbortSignal.timeout(90000)}).then(r=>r.json());console.log(C.g('  ● Server reachable')+C.d(` (${Date.now()-t} ms)`));console.log(C.g('  ● Database responding'))}
  catch{console.log(C.r('  ● Server unreachable. Check your internet and the hosting status.'))}
  try{await api('/api/stats');console.log(C.g('  ● Sign-in valid'))}catch(x){console.log(C.r('  ● '+x.message))}await pause()}
const MENU=[['1','Scan / insert item',scan],['2','Set item name and location',edit],['3','View stock',view],['4','Batch upload (CSV file)',upload],['5','Live server log',live],['6','Connection test',health],['7','Sign in / change server',async()=>{head();await login();await pause()}]];
(async()=>{head();if(!cfg.token){console.log(C.y('First-time setup: sign in to your server.'));await login()}
  while(true){head();MENU.forEach(m=>console.log(`  ${C.c('['+m[0]+']')} ${m[1]}`));console.log(`  ${C.c('[0]')} Exit\n`);
    const c=await ask('Choose');if(c==='0'){console.log('Bye.');process.exit(0)}const m=MENU.find(x=>x[0]===c);if(m)await m[2]()}})();
