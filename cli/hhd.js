#!/usr/bin/env node
// Scriptable command line. Run "hhd help". With no command it opens the menu.
const L=require('./lib'),{cfg,C,api,ask,secret}=L,fs=require('fs');
const a=process.argv.slice(2),cmd=a.shift();
const flag=n=>{const i=a.indexOf('--'+n);if(i<0)return false;a.splice(i,1);return true},opt=(n,d)=>{const i=a.indexOf('--'+n);if(i<0)return d;const v=a[i+1];a.splice(i,2);return v};
const J=flag('json'),srv=opt('server'),dev=opt('device');if(srv)cfg.server=srv.replace(/\/$/,'');if(dev)cfg.device=dev;
const say=(o,f)=>J?console.log(JSON.stringify(o)):f(o),bad=(m,c=1)=>{console.error(C.r(m));process.exitCode=c};
const HELP=`HHD virtual client
  login [--server URL] [--u USER] [--p PASS] [--device NAME]   (password is asked if omitted)
  logout | whoami
  scan CODE [--qty N] [--in|--out|--adjust] [--ref R] [--location L]
            [--name N --category C --sub S --colour C --size Z]   (details only for new codes)
  shell                      interactive scanning (:in :out :adjust :ref TEXT :q)
  stock [TEXT] [--low]       list items          item CODE [--name N --location L --reorder N ...]
  dash                       summary             devices            list devices
  upload FILE.csv            header optional: ean,qty,mode,ref,name,category,subcategory,colour,size,location
  sync | queue               offline queue       tail [--level warn]   live server log
  manifests [--open|--closed]   manifest new REF FILE.csv [--out] [--title T]   manifest REF
  manifest close|reopen|delete|export REF [--file F]   shell --manifest REF  (scan against a manifest)
  review                     flagged scans waiting       review done | approve|reject ID [--note N] | edit ID [--code C] [--qty N]
  device [--name NEW]        show or rename this computer's device (the name is first set at login)
  health | menu              menu (or no command) opens the full-screen menu
  Add --json for machine output. Exit codes: 0 ok, 1 error, 2 network, 3 rejected, 4 queued offline.`;
async function doScan({code,qty,mode,ref,location,det}){let it;try{it=await L.getItem(code)}catch(e){if(!e.net)throw e;it=undefined}
  if(it===null||(it&&!it.name)){if(!det.name){if(!process.stdin.isTTY)return bad('New code. Add details: --name "Product" [--category C --sub S --colour C --size Z]');
    console.log(C.y(it?'Item has no name yet.':'New code.')+' Add the product details.');const d=await L.askDetails(det);if(!d)return bad('Cancelled.');Object.assign(det,d)}}
  else if(it&&!J)console.log(C.g('✓ ')+L.fmtItem(it));
  const r=await L.sendScan({ean:code,qty,mode,ref,location,...Object.fromEntries(Object.entries(det).filter(([,v])=>v))});
  say(r,x=>L.showSteps(x));if(!J&&r.ok&&!r.queued&&ref){const l=await L.mfLine(ref);if(l)console.log(l)}process.exitCode=r.queued?4:r.ok?0:3}
const cmds={
 async login(){const u=opt('u')||await ask('Username',cfg.user||''),p=opt('p')||await secret('Password'),j=await L.login(u,p);console.log(`Signed in as ${C.b(j.user)} (${j.role}) @ ${cfg.server}`);
  const d=await L.deviceInfo().catch(()=>null);console.log(d?`This device: ${d.code} "${d.name}" (${d.status})`:C.d('This device registers on its first scan.'))},
 logout(){delete cfg.token;L.save();console.log('Signed out.')},
 async whoami(){const m=await api('/api/me'),d=await L.deviceInfo().catch(()=>null),o={user:m.user,role:m.role,server:cfg.server,device:cfg.device,device_id:d?d.code:null,device_status:d?d.status:'not registered yet',queued:L.qload().length};
  say(o,x=>Object.entries(x).forEach(([k,v])=>console.log(k.padEnd(14)+v)))},
 async scan(){const code=a.shift();if(!code)return bad('Usage: scan CODE [--qty N] [--in|--out|--adjust] [--ref R] ...');
  const mode=flag('out')?'outward':flag('adjust')?'adjust':flag('in')?'inward':opt('mode');
  await doScan({code,qty:parseInt(opt('qty','1'),10)||1,mode,ref:opt('ref')||'',location:opt('location'),det:{name:opt('name'),category:opt('category'),subcategory:opt('sub'),colour:opt('colour'),size:opt('size')}})},
 async shell(){let mode='inward',ref='';const mk=opt('manifest');if(mk){const m=await L.findManifest(mk);if(!m)return bad('Manifest not found: '+mk);ref=m.ref;mode=m.kind;console.log(C.c('Scanning against manifest '+m.ref+' ('+m.kind+')'))}console.log(C.b(`Virtual HHD "${cfg.device}" -> ${cfg.server}`)+C.d('\nA code, "5 CODE" for quantity, "-2 CODE" to remove.  :in :out :adjust :ref TEXT :q'));
  while(true){const l=await ask(C.c(`scan[${mode}${ref?' '+ref:''}]`)+'>');if(!l)continue;if(l===':q')break;
   if(l[0]===':'){const[c,...r]=l.slice(1).split(' ');if(c==='in'||c==='out'||c==='adjust')mode={in:'inward',out:'outward',adjust:'adjust'}[c];else if(c==='ref')ref=r.join(' ');else console.log(C.d('commands: :in :out :adjust :ref TEXT :q'));continue}
   const m=l.match(/^(-?\d+)\s+(\S+)$/),n=m?+m[1]:1;try{await doScan({code:m?m[2]:l,qty:Math.abs(n)||1,mode:n<0&&mode==='inward'?'outward':mode,ref,det:{}})}catch(e){console.log(C.r(e.message))}process.exitCode=0}},
 async stock(){const low=flag('low'),q=a.join(' ').toLowerCase(),it=(await api('/api/items')).filter(i=>(!q||[i.ean,i.name,i.category,i.subcategory,i.colour,i.size,i.location].join(' ').toLowerCase().includes(q))&&(!low||(i.reorder_level>0&&i.qty<=i.reorder_level)));
  say(it,()=>{if(!it.length)return console.log(C.y('No items found.'));L.table(it.slice(0,60).map(i=>[i.ean,i.name||'-',[i.category,i.subcategory].filter(Boolean).join('>')||'-',[i.colour,i.size].filter(Boolean).join('/')||'-',i.qty+(i.reorder_level>0&&i.qty<=i.reorder_level?' LOW':''),i.location||'-']),['CODE','NAME','CATEGORY','VARIANT','STOCK','LOCATION']);console.log(C.d(`${Math.min(60,it.length)} of ${it.length} shown`))})},
 async item(){const c=a.shift();if(!c)return bad('Usage: item CODE [--name N --category C --sub S --colour C --size Z --location L --reorder N --qty N]');
  const set={name:opt('name'),category:opt('category'),subcategory:opt('sub'),colour:opt('colour'),size:opt('size'),location:opt('location'),reorder_level:opt('reorder'),qty:opt('qty')},b={};
  for(const[k,v]of Object.entries(set))if(v!==undefined)b[k]=(k==='qty'||k==='reorder_level')?+v:v;
  if(Object.keys(b).length){await api('/api/items/'+encodeURIComponent(c),'PUT',b);if(!J)console.log(C.g('Saved ')+c)}
  const i=await L.getItem(c);say(i,x=>console.log(x?L.fmtItem(x)+(x.location?' · '+x.location:'')+(x.reorder_level?` · reorder at ${x.reorder_level}`:''):C.y('Not found.')))},
 async dash(){const d=await api('/api/dashboard?tz='+new Date().getTimezoneOffset());say(d,()=>{
  console.log(`${C.b('Items')} ${d.items}   ${C.b('Units')} ${d.units}   ${C.b('Scans today')} ${d.today}   ${C.b('Need review')} ${d.flagged}   ${C.b('Active devices')} ${d.devices.active}${d.devices.pending?C.y(`  (${d.devices.pending} pending approval)`):''}`);
  if(d.low.length){console.log('\n'+C.y('Low stock'));d.low.forEach(x=>console.log(`  ${x.name}  ${x.qty} (reorder at ${x.reorder_level})`))}
  console.log('\n'+C.b('Recent'));d.recent.forEach(r=>console.log(`  ${r.ts.slice(11,16)}  ${(r.qty>0?'+':'')+r.qty}  ${r.name}  ${r.status==='ok'?C.g('Done'):C.y('Review')}`))})},
 async devices(){const d=await api('/api/devices');say(d,()=>L.table(d.map(x=>[x.code,x.name,x.location||'-',x.status,x.last_seen?x.last_seen.replace('T',' ').slice(0,16):'never',x.scans]),['ID','NAME','LOCATION','STATUS','LAST SEEN (UTC)','SCANS']))},
 async upload(){const f=a.shift();if(!f)return bad('Usage: upload FILE.csv');const rows=L.parseCsv(fs.readFileSync(f,'utf8'));if(!rows.length)return bad('No rows found in that file.');
  try{const r=await api('/api/upload','POST',{device:cfg.device,device_key:cfg.dkey,scans:rows});say(r,()=>console.log(C.g(`Received ${r.received}`)+(r.needs_review?C.y(`, ${r.needs_review} need review`):'')))}
  catch(e){if(!e.net)throw e;rows.forEach(r=>L.qadd(r));console.log(C.y(`Offline. ${rows.length} reads saved (${L.qload().length} waiting). Run: hhd sync`));process.exitCode=4}},
 async sync(){if(!L.qload().length)return console.log('Nothing waiting.');const r=await L.sync();console.log(C.g(`Uploaded ${r.sent}`)+(r.review?C.y(`, ${r.review} need review`):''))},
 queue(){const q=L.qload();console.log(q.length?`${q.length} waiting:\n`+q.slice(0,20).map(s=>`  ${s.ts.slice(0,19)}  ${s.ean}  ${s.mode||''} ${s.qty||1}`).join('\n'):'Queue is empty.')},
 async tail(){const min={info:0,warn:1,error:2}[opt('level','info')]||0,rank={info:0,warn:1,error:2};let r;try{r=await fetch(`${cfg.server}/api/stream?token=${cfg.token}`)}catch{throw Object.assign(new Error('Cannot reach '+cfg.server),{net:true})}
  if(!r.ok)throw new Error(r.status===401?'Session expired. Run: login':'Server returned '+r.status);const d=new TextDecoder();let buf='';
  for await(const c of r.body){buf+=d.decode(c);let i;while((i=buf.indexOf('\n\n'))>-1){const m=buf.slice(0,i).match(/^data:(.*)$/m);buf=buf.slice(i+2);if(!m)continue;const o=JSON.parse(m[1]);if(o.type==='event'&&rank[o.e.level]>=min)console.log(`${C.d(o.e.ts.slice(11,19))} ${L.C[o.e.level==='error'?'r':o.e.level==='warn'?'y':'g']('●')} ${o.e.step.padEnd(8)} ${o.e.msg}`)}}},
 async manifests(){const st=flag('open')?'open':flag('closed')?'closed':'',ms=await api('/api/manifests'+(st?'?status='+st:''));
  say(ms,()=>ms.length?L.table(ms.map(m=>[m.ref,m.title||'-',m.kind,`${m.received}/${m.expected}`,(m.expected?Math.round(m.received/m.expected*100):0)+'%',m.status+(m.extra?` (+${m.extra} unexpected)`:'')]),['REF','TITLE','TYPE','UNITS','DONE','STATUS']):console.log(C.y('No manifests.')))},
 async manifest(){const sub=a[0];
  if(sub==='new'){a.shift();const ref=a.shift(),f=a.shift();if(!ref||!f)return bad('Usage: manifest new REF FILE.csv [--out] [--title T]');
   const r=await api('/api/manifests','POST',{ref,title:opt('title')||'',kind:flag('out')?'outward':'inward',csv:fs.readFileSync(f,'utf8')});return say(r,()=>console.log(C.g('Manifest created: ')+ref))}
  const v=['close','reopen','delete','export'].includes(sub)?a.shift():'show',key=a.shift();if(!key)return bad('Usage: manifest REF | new REF FILE.csv | close|reopen|delete|export REF');
  const m=await L.findManifest(key);if(!m)return bad('Manifest not found: '+key);
  if(v==='close'||v==='reopen'){await api(`/api/manifests/${m.id}/${v}`,'POST',{});return console.log(C.g(`Manifest ${m.ref} ${v==='close'?'closed':'reopened'}.`))}
  if(v==='delete'){await api('/api/manifests/'+m.id,'DELETE');return console.log(C.g('Deleted ')+m.ref)}
  if(v==='export'){const r=await fetch(cfg.server+`/api/manifests/${m.id}/export.csv`,{headers:{Authorization:'Bearer '+cfg.token}});if(!r.ok)throw new Error('Export failed ('+r.status+')');const f=opt('file',`manifest-${m.ref}.csv`);fs.writeFileSync(f,await r.text());return console.log(C.g('Saved ')+f)}
  const d=await api('/api/manifests/'+m.id);say(d,()=>L.showManifest(d))},
 async review(){const sub=a[0];
  if(!['approve','reject','edit','done'].includes(sub)){const rows=await api('/api/review');return say(rows,()=>L.showReview(rows))}
  a.shift();if(sub==='done'){const rows=await api('/api/review?state=done');return say(rows,()=>L.showReview(rows))}
  const id=a.shift();if(!id)return bad('Usage: review | done | approve|reject ID [--note N] | edit ID [--code C] [--qty N] [--note N]');const note=opt('note','');
  if(sub==='approve'){await api(`/api/review/${id}/approve`,'POST',{note});console.log(C.g('Approved.'))}
  else if(sub==='reject'){await api(`/api/review/${id}/reject`,'POST',{note});console.log(C.g('Rejected. Stock reversed.'))}
  else{const b={note},c=opt('code'),q=opt('qty');if(c)b.ean=c;if(q!==undefined)b.qty=+q;const r=await api('/api/review/'+id,'PUT',b);console.log(C.g('Corrected. Stock now ')+r.stock)}},
 async device(){const nn=opt('name');if(nn){const r=await L.renameDevice(nn.trim());console.log(C.g(r==='renamed'?'Device renamed to ':'Name saved; it registers under it on the first scan: ')+nn.trim())}
  const d=await L.deviceInfo().catch(()=>null),o={name:cfg.device,id:d?d.code:null,status:d?d.status:'not registered yet',location:d&&d.location||null};say(o,x=>Object.entries(x).forEach(([k,v])=>console.log(k.padEnd(10)+(v??'-'))))},
 async health(){const t=Date.now(),r=await fetch(cfg.server+'/api/health',{signal:AbortSignal.timeout(90000)}).then(x=>x.json()).catch(()=>{throw Object.assign(new Error('Cannot reach '+cfg.server),{net:true})});say({...r,ms:Date.now()-t},()=>console.log(C.g('● ')+`Server OK (${Date.now()-t} ms)`))},
 async menu(){await require('./menu').run()},
 help(){console.log(HELP)}};
(async()=>{try{if(!cmd)await cmds.menu();else if(cmds[cmd])await cmds[cmd]();else console.log(HELP)}
 catch(e){if(e&&e.message){bad((e.net?'[network] ':'')+e.message,e.net?2:1)}else throw e}finally{L.closeRL()}})();
