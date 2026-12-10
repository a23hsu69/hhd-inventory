#!/usr/bin/env node
// RFID Inventory: full-screen text menu. Uses the same login, device ID and offline queue as hhd.js.
const L=require('./lib'),{cfg,C,ask,secret,api,sleep}=L,fs=require('fs');
const ART=['████  █████ ███ ████  ','█   █ █      █  █   █ ','████  ████   █  █   █ ','█  █  █      █  █   █ ','█   █ █     ███ ████  '];
let dev=null;const pause=()=>ask(C.d('\nPress Enter to return to the menu...')),errMsg=e=>C.r('  '+(e.message||e));
async function refreshDev(){try{dev=await L.deviceInfo()}catch{}}
function head(){console.clear();console.log('\n'+C.c(ART.map(l=>'  '+l).join('\n')));const q=L.qload().length,st=dev?`${dev.code} ${dev.status}`:'not registered yet';
  console.log('\n  '+C.b('RFID Inventory')+C.d(`   ${cfg.server}  |  ${cfg.user?cfg.user+' ('+cfg.role+')':'not signed in'}`));console.log(C.d(`  device "${cfg.device}": ${st}  |  offline queue: ${q}`));console.log(C.d('  '+'-'.repeat(64))+'\n')}
async function signIn(){console.log(C.b('\nSign in'));cfg.server=(await ask('Server URL',cfg.server)).replace(/\/$/,'');if(!cfg.named){cfg.device=await ask('Device name for this computer (rename it later with [d])',cfg.device);cfg.named=true}const u=await ask('Username',cfg.user||'admin'),p=await secret('Password');console.log(C.d('Contacting server (a sleeping server can take up to a minute)...'));
  try{const j=await L.login(u,p);console.log(C.g('Signed in as '+j.user+' ('+j.role+')'));await refreshDev();return true}catch(e){console.log(errMsg(e));return false}}
async function scan(pre={}){head();console.log(C.b('Scan / insert item')+C.d('   (leave the code empty to go back)\n'));let mode=pre.mode||'inward',ref=pre.ref||'';
  while(true){const code=await ask('Code or EAN');if(!code)return;let it;
    try{it=await L.getItem(code)}catch(e){if(!e.net){console.log(errMsg(e));continue}it=undefined}
    let det={};if(it===null||(it&&!it.name)){console.log(C.y(it?'  This item has no name yet.':'  New code.')+' Add the product details.');det=await L.askDetails();if(!det){console.log(C.d('  Cancelled.\n'));continue}}
    else if(it)console.log('  '+C.g('✓ ')+L.fmtItem(it));
    const m=(await ask('Mode: (i)nward, (o)utward, (a)djust',mode[0])).toLowerCase()[0];mode={i:'inward',o:'outward',a:'adjust'}[m]||mode;
    const qty=parseInt(await ask('Quantity','1'),10)||1,r=await ask('Reference (optional, - to clear)',ref);ref=r==='-'?'':r;
    console.log(`\n  ${C.b('Confirm:')} ${code}   ${mode} ${qty}${ref?'   ref '+ref:''}`);if((await ask('Send? (y/n)','y')).toLowerCase()!=='y'){console.log(C.d('  Cancelled.\n'));continue}
    console.log(C.d('\n  Sending...'));
    try{const res=await L.sendScan({ean:code,qty,mode,ref,...Object.fromEntries(Object.entries(det).filter(([,v])=>v))});await L.showSteps(res,110);if(!res.ok)await refreshDev();if(res.ok&&!res.queued&&ref){const l=await L.mfLine(ref);if(l)console.log(l)}}catch(e){console.log(errMsg(e))}console.log()}}
async function find(){head();console.log(C.b('Find items\n'));const q=(await ask('Search (Enter for all)')).toLowerCase(),low=(await ask('Only low stock? (y/n)','n')).toLowerCase()==='y';
  try{const all=await api('/api/items'),it=all.filter(i=>(!q||[i.ean,i.name,i.category,i.subcategory,i.colour,i.size,i.location].join(' ').toLowerCase().includes(q))&&(!low||(i.reorder_level>0&&i.qty<=i.reorder_level)));
    if(!it.length)console.log(C.y('\n  No items found.'));else{console.log();L.table(it.slice(0,30).map(i=>[i.ean,i.name||'-',[i.category,i.subcategory].filter(Boolean).join('>')||'-',[i.colour,i.size].filter(Boolean).join('/')||'-',i.qty+(i.reorder_level>0&&i.qty<=i.reorder_level?' LOW':''),i.location||'-']),['CODE','NAME','CATEGORY','VARIANT','STOCK','LOCATION']);console.log(C.d(`\n  ${Math.min(30,it.length)} of ${it.length} shown (${all.length} items in total)`))}}catch(e){console.log(errMsg(e))}await pause()}
async function edit(){head();console.log(C.b('Edit item details\n'));const code=await ask('Code');if(!code)return;let cur;try{cur=await L.getItem(code)}catch(e){console.log(errMsg(e));return pause()}
  console.log(cur?C.d('  Current: '+L.fmtItem(cur)+(cur.location?' · '+cur.location:'')):C.y('  New item. It will be created.'));const b={};const n=await ask('Name (Enter keeps current)');if(n)b.name=n;
  const cat=await api('/api/catalog').catch(()=>({categories:{},colours:[],sizes:[]})),c=await L.pick('Category',Object.keys(cat.categories));if(c){b.category=c;b.subcategory=await L.pick('Subcategory',cat.categories[c]||[])}
<<<<<<< HEAD
  const cl=await L.pick('Colour',L.dep(cat,c||(cur&&cur.category)||'','colours'));if(cl)b.colour=cl;const z=await L.pick('Size',L.dep(cat,c||(cur&&cur.category)||'','sizes'));if(z)b.size=z;const lc=await ask('Location (Enter keeps current)');if(lc)b.location=lc;const ro=await ask('Reorder level (Enter keeps current)');if(ro)b.reorder_level=+ro||0;
=======
  const cl=await L.pick('Colour',cat.colours);if(cl)b.colour=cl;const z=await L.pick('Size',cat.sizes);if(z)b.size=z;const lc=await ask('Location (Enter keeps current)');if(lc)b.location=lc;const ro=await ask('Reorder level (Enter keeps current)');if(ro)b.reorder_level=+ro||0;
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
  if(!Object.keys(b).length){console.log('  Nothing to change.');return pause()}try{await api('/api/items/'+encodeURIComponent(code),'PUT',b);console.log(C.g('\n  Saved.'))}catch(e){console.log(errMsg(e))}await pause()}
async function dash(){head();console.log(C.b('Dashboard\n'));try{const d=await api('/api/dashboard?tz='+new Date().getTimezoneOffset());
  console.log(`  ${C.b('Items')} ${d.items}   ${C.b('Units')} ${d.units}   ${C.b('Scans today')} ${d.today}   ${C.b('Need review')} ${d.flagged}   ${C.b('Active devices')} ${d.devices.active}${d.devices.pending?C.y(`  (${d.devices.pending} pending approval)`):''}`);
  if(d.low.length){console.log('\n  '+C.y('Low stock'));d.low.forEach(x=>console.log(`    ${x.name}  ${x.qty} (reorder at ${x.reorder_level})`))}
  if(d.byCategory.length){console.log('\n  '+C.b('Stock by category'));const mx=Math.max(1,...d.byCategory.map(x=>x.qty));d.byCategory.forEach(x=>console.log(`    ${x.name.slice(0,16).padEnd(17)}${C.c('█'.repeat(Math.max(1,Math.round(x.qty/mx*24))))} ${x.qty}`))}
  console.log('\n  '+C.b('Recent'));d.recent.forEach(r=>console.log(`    ${r.ts.slice(11,16)}  ${((r.qty>0?'+':'')+r.qty).padEnd(5)} ${r.name}  ${r.status==='ok'?C.g('Done'):C.y('Review')}`))}catch(e){console.log(errMsg(e))}await pause()}
async function upload(){head();console.log(C.b('Batch upload from a file')+C.d('\n  CSV: ean,qty  or a header row with ean,qty,mode,ref,name,category,subcategory,colour,size,location\n'));const f=(await ask('File path')).replace(/^"|"$/g,'');if(!f)return;let rows;
  try{rows=L.parseCsv(fs.readFileSync(f,'utf8'))}catch{console.log(C.r('  Cannot read that file.'));return pause()}if(!rows.length){console.log(C.y('  No rows found.'));return pause()}console.log(`  ${rows.length} reads found. Uploading...`);
  try{const r=await api('/api/upload','POST',{device:cfg.device,device_key:cfg.dkey,scans:rows});console.log(C.g(`  Received ${r.received}`)+(r.needs_review?C.y(`, ${r.needs_review} need review`):''))}
  catch(e){if(e.net){rows.forEach(r=>L.qadd(r));console.log(C.y(`  Offline. Saved ${rows.length} reads (${L.qload().length} waiting). Use "Sync offline queue" later.`))}else{console.log(errMsg(e));await refreshDev()}}await pause()}
async function syncQ(){head();const n=L.qload().length;console.log(C.b('Offline queue\n'));if(!n){console.log('  Nothing is waiting.');return pause()}console.log(`  ${n} reads are waiting on this computer.`);
  try{const r=await L.sync();console.log(C.g(`  Uploaded ${r.sent}`)+(r.review?C.y(`, ${r.review} need review`):''))}catch(e){console.log(errMsg(e))}await pause()}
async function devices(){head();console.log(C.b('Devices\n'));await refreshDev();console.log(dev?`  This device: ${C.b(dev.code)} "${dev.name}" (${dev.status})\n`:C.y('  This device registers on its first scan.\n'));
  try{const d=await api('/api/devices');L.table(d.map(x=>[x.code+(dev&&x.code===dev.code?' *':''),x.name,x.location||'-',x.status,x.last_seen?x.last_seen.replace('T',' ').slice(0,16):'never',x.scans]),['ID','NAME','LOCATION','STATUS','LAST SEEN (UTC)','SCANS']);console.log(C.d('\n  * this device'))}catch(e){console.log(errMsg(e))}await pause()}
async function live(){head();const lv=await ask('Show which level? info / warn / error','info'),min={info:0,warn:1,error:2}[lv]||0,rank={info:0,warn:1,error:2};console.log(C.b('\nLive server log')+C.d('   press Enter to stop\n'));
  const ac=new AbortController(),stop=ask('').then(()=>ac.abort());
  try{const r=await fetch(`${cfg.server}/api/stream?token=${cfg.token}`,{signal:ac.signal});if(!r.ok)throw new Error(r.status===401?'Session expired. Use "Sign in".':'Server returned '+r.status);const d=new TextDecoder();let buf='';
    for await(const c of r.body){buf+=d.decode(c);let i;while((i=buf.indexOf('\n\n'))>-1){const m=buf.slice(0,i).match(/^data:(.*)$/m);buf=buf.slice(i+2);if(!m)continue;const o=JSON.parse(m[1]);if(o.type==='event'&&rank[o.e.level]>=min)console.log(`  ${C.d(o.e.ts.slice(11,19))} ${o.e.level==='error'?C.r('●'):o.e.level==='warn'?C.y('●'):C.g('●')} ${o.e.step.padEnd(8)} ${o.e.msg}`)}}}
  catch(x){if(x.name!=='AbortError'){console.log(errMsg(x));console.log(C.d('  Press Enter to go back.'))}}await stop}
async function health(){head();console.log(C.b('Connection test\n'));const t=Date.now();
  try{await fetch(cfg.server+'/api/health',{signal:AbortSignal.timeout(90000)}).then(r=>r.json());console.log(C.g('  ● Server reachable')+C.d(` (${Date.now()-t} ms)`));console.log(C.g('  ● Database responding'))}catch{console.log(C.r('  ● Server unreachable. Check your internet and the hosting status.'))}
  try{const m=await api('/api/me');console.log(C.g(`  ● Signed in as ${m.user} (${m.role})`))}catch(e){console.log(C.r('  ● '+e.message))}await refreshDev();console.log(dev?C.g(`  ● Device ${dev.code} is ${dev.status}`):C.y('  ● Device not registered yet (it registers on its first scan)'));
  const q=L.qload().length;console.log(q?C.y(`  ● ${q} reads waiting in the offline queue`):C.g('  ● Offline queue is empty'));await pause()}
async function mfDetail(m){while(true){head();let d;try{d=await api('/api/manifests/'+m.id)}catch(e){console.log(errMsg(e));return pause()}L.showManifest(d);
  const c=(await ask('\n'+(d.status==='open'?'(s)can against it, (c)lose, ':'')+'(e)xport CSV, (b)ack','b')).toLowerCase()[0];
  try{if(c==='s'&&d.status==='open')await scan({mode:d.kind,ref:d.ref});
    else if(c==='c'&&d.status==='open'){if((await ask('Close this manifest? (y/n)','n')).toLowerCase()==='y'){await api(`/api/manifests/${m.id}/close`,'POST',{});console.log(C.g('  Closed.'));await sleep(700)}}
    else if(c==='e'){const f=await ask('Save as',`manifest-${d.ref}.csv`),r=await fetch(cfg.server+`/api/manifests/${m.id}/export.csv`,{headers:{Authorization:'Bearer '+cfg.token}});if(!r.ok)throw new Error('Export failed ('+r.status+')');fs.writeFileSync(f,await r.text());console.log(C.g('  Saved '+f));await sleep(900)}
    else return}catch(e){console.log(errMsg(e));await sleep(1200)}}}
async function manifests(){while(true){head();console.log(C.b('Manifests\n'));let ms;try{ms=await api('/api/manifests')}catch(e){console.log(errMsg(e));return pause()}
  if(!ms.length){console.log(C.y('  No manifests yet. Create one in the web app, or: hhd manifest new REF FILE.csv'));return pause()}
  L.table(ms.map((m,i)=>[i+1,m.ref,m.title||'-',m.kind,`${m.received}/${m.expected}`,m.status+(m.extra?` (+${m.extra} unexpected)`:'')]),['#','REF','TITLE','TYPE','UNITS','STATUS']);
  const c=await ask('\nOpen number (Enter to go back)');if(!c)return;const m=ms[parseInt(c,10)-1];if(m)await mfDetail(m)}}
async function review(){while(true){head();console.log(C.b('Review queue\n'));let rows;try{rows=await api('/api/review')}catch(e){console.log(errMsg(e));return pause()}
  if(!rows.length){console.log(C.g('  Nothing to review.'));return pause()}
  L.table(rows.map((s,i)=>[i+1,s.pname,s.ean,(s.qty>0?'+':'')+s.qty,s.note||'-',s.device+'/'+s.user]),['#','PRODUCT','CODE','QTY','REASON','FROM']);
  const c=await ask('\nPick a number (Enter to go back)');if(!c)return;const s=rows[parseInt(c,10)-1];if(!s)continue;
  const a=(await ask('(a)pprove, (e)dit, (r)eject, (b)ack','b')).toLowerCase()[0];
  try{if(a==='a'){await api(`/api/review/${s.id}/approve`,'POST',{});console.log(C.g('  Approved.'))}
    else if(a==='r'){if((await ask("Reverse this scan's stock change? (y/n)",'n')).toLowerCase()==='y'){await api(`/api/review/${s.id}/reject`,'POST',{});console.log(C.g('  Rejected. Stock reversed.'))}}
    else if(a==='e'){const code=await ask('Correct code',s.ean),qty=parseInt(await ask('Correct quantity (+ adds, - removes)',String(s.qty)),10),note=await ask('Note (optional)'),r=await api('/api/review/'+s.id,'PUT',{ean:code,qty,note});console.log(C.g('  Corrected. Stock now '+r.stock))}
    else continue}catch(e){console.log(errMsg(e))}await sleep(900)}}
async function deviceMenu(){head();console.log(C.b('This device\n'));await refreshDev();console.log(`  Name:     ${cfg.device}`);console.log(`  ID:       ${dev?dev.code:'(assigned on the first scan)'}`);console.log(`  Status:   ${dev?dev.status:'not registered yet'}`);if(dev&&dev.location)console.log(`  Location: ${dev.location}`);
  const n=await ask('\nNew name (Enter to keep)');if(n){try{const r=await L.renameDevice(n);console.log(C.g(r==='renamed'?'  Renamed.':'  Saved. It registers under this name on the first scan.'));await refreshDev()}catch(e){console.log(errMsg(e))}}await pause()}
const MENU=[['1','Scan / insert item',scan],['2','Find items and stock',find],['3','Edit item details',edit],['4','Dashboard',dash],['5','Batch upload (CSV file)',upload],['6','Sync offline queue',syncQ],['7','Devices',devices],['8','Live server log',live],['9','Connection test',health],['d','This device (rename)',deviceMenu],['m','Manifests',manifests],['r','Review queue',review],['s','Sign in / change server',async()=>{head();await signIn();await pause()}]];
async function run(){head();if(!cfg.token){console.log(C.y('First-time setup: sign in to your server.'));await signIn()}await refreshDev();
  while(true){head();MENU.forEach(m=>console.log(`  ${C.c('['+m[0]+']')} ${m[1]}${m[0]==='6'&&L.qload().length?C.y('  ('+L.qload().length+' waiting)'):''}`));console.log(`  ${C.c('[0]')} Exit\n`);
    const c=(await ask('Choose')).toLowerCase();if(c==='0'){console.log('Bye.');process.exit(0)}const m=MENU.find(x=>x[0]===c);if(m)await m[2]()}}
module.exports={run};if(require.main===module)run();
