#!/usr/bin/env node
// Virtual HHD for phase 1. Usage: node cli/hhd.js help
const fs=require('fs'),os=require('os'),readline=require('readline'),F=os.homedir()+'/.hhdrc.json';
let cfg=fs.existsSync(F)?JSON.parse(fs.readFileSync(F,'utf8')):{};const a=process.argv.slice(2),cmd=a.length?a.shift():(cfg.token?'shell':undefined);
const opt=(n,d)=>{const i=a.indexOf('--'+n);return i>-1?a.splice(i,2)[1]:d};
const save=()=>fs.writeFileSync(F,JSON.stringify(cfg),{mode:0o600});
if(!cfg.dkey){cfg.dkey=require('crypto').randomUUID();save()}
const server=(opt('server')||cfg.server||process.env.HHD_SERVER||'http://localhost:3000').replace(/\/$/,''),device=opt('device')||cfg.device||os.hostname(),loc=opt('location');
const col=l=>({info:'\x1b[32m',warn:'\x1b[33m',error:'\x1b[31m'}[l]||'');
const net=e=>{console.error(`\x1b[31m[network]\x1b[0m Cannot reach ${server} (${e.cause?.code||e.message}). Check the URL, your internet, and that the server is running.`);process.exit(2)};
async function api(p,m='GET',b){const r=await fetch(server+p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(cfg.token||'')},body:b?JSON.stringify(b):undefined}).catch(net);
  const j=await r.json().catch(()=>({}));if(!r.ok){console.error(`\x1b[31m[${r.status}]\x1b[0m ${j.error||'request failed'}${r.status===401?'  -> run: login':''}`);process.exit(1)}return j}
const show=r=>{r.steps.forEach(s=>console.log(`  ${col(s.level)}${s.step.padEnd(9)}\x1b[0m ${s.msg}`));console.log(r.ok?`  => stock ${r.stock}${r.status!=='ok'?' (flagged)':''}`:'  => rejected')};
const doScan=async(ean,q=1)=>show(await api('/api/scan','POST',{ean,qty:q,device,device_key:cfg.dkey,location:loc}));
(async()=>{
if(cmd==='login'){const u=opt('u'),p=opt('p');if(!u||!p)return console.log('login --server URL --u USER --p PASS [--device NAME]');
  const r=await fetch(server+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:u,password:p})}).catch(net);const j=await r.json();
  if(!r.ok){console.error(j.error);process.exit(1)}cfg={server,device,token:j.token,user:j.user,dkey:cfg.dkey};save();console.log(`Signed in as ${j.user} @ ${server} (device "${device}")`)}
else if(cmd==='scan'){const e=a.shift();if(!e)return console.log('scan EAN [--qty N] [--device NAME] [--location L]');await doScan(e,opt('qty',1))}
else if(cmd==='shell'){console.log(`Virtual HHD "${device}" -> ${server}. One code per line. "-5 CODE" removes 5. Ctrl+C to exit.`);
  const rl=readline.createInterface({input:process.stdin,prompt:'scan> '});rl.prompt();
  for await(const l of rl){const m=l.trim().match(/^(-?\d+)\s+(\S+)$/);if(l.trim())await doScan(m?m[2]:l.trim(),m?m[1]:1);rl.prompt()}}
else if(cmd==='item'){const e=a.shift(),n=opt('name'),q=opt('qty');if(!e||(n===undefined&&loc===undefined&&q===undefined))return console.log('item CODE [--name "Name"] [--location "Shelf A1"] [--qty N]   (sets values; qty here SETS stock)');
  const b={};if(n!==undefined)b.name=n;if(loc!==undefined)b.location=loc;if(q!==undefined)b.qty=+q;await api('/api/items/'+encodeURIComponent(e),'PUT',b);console.log('Saved '+e)}
else if(cmd==='upload'){const f=a.shift();if(!f)return console.log('upload FILE.csv   (lines: ean[,qty])');
  const scans=fs.readFileSync(f,'utf8').split(/\r?\n/).filter(Boolean).map(l=>{const[e,q]=l.split(',');return{ean:e.trim(),qty:q||1}});
  console.log(await api('/api/upload','POST',{device,device_key:cfg.dkey,scans}))}
else if(cmd==='tail'){const r=await fetch(`${server}/api/stream?token=${cfg.token}`).catch(net);const d=new TextDecoder();let buf='';
  for await(const c of r.body){buf+=d.decode(c);let i;while((i=buf.indexOf('\n\n'))>-1){const m=buf.slice(0,i).match(/^data:(.*)$/m);buf=buf.slice(i+2);if(!m)continue;const o=JSON.parse(m[1]);if(o.type==='event')console.log(`${col(o.e.level)}${o.e.ts.slice(11,19)} ${o.e.step.padEnd(8)}\x1b[0m ${o.e.msg}`)}}}
else if(cmd==='health')console.log(await api('/api/health'));
else console.log('HHD virtual client\n  login --server URL --u USER --p PASS [--device NAME]\n  scan EAN [--qty N] [--location L]\n  item CODE --name N --location L [--qty N]   set name/location (qty sets stock)\n  shell                interactive scanning\n  upload FILE.csv      batch upload like a real HHD dock\n  tail                 live server event log\n  health');
})();
