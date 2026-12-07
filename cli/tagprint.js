#!/usr/bin/env node
// Simulated RFID tag printer. Encodes SGTIN-96 EPCs, "prints" labels, keeps unique serials and a print log.
//   tagprint print GTIN [--count N] [--name TEXT] [--serial S] [--filter 1] [--prefix-len 7] [--html FILE] [--out FILE] [--fail-rate 0.05] [--fast] [--lookup]
//   tagprint decode EPC | encode GTIN SERIAL | status | log [--last N]
const fs=require('fs'),os=require('os');
const STATE=os.homedir()+'/.hhd-tagprinter.json',LOG=os.homedir()+'/.hhd-tags.csv';
const PART=[[40,12,4,1],[37,11,7,2],[34,10,10,3],[30,9,14,4],[27,8,17,5],[24,7,20,6],[20,6,24,7]]; // by partition: company bits, digits, item-ref bits, digits
const chk=b=>{let s=0;[...b].reverse().forEach((d,i)=>s+=+d*(i%2?1:3));return String((10-s%10)%10)};
function gtin14(s,force){const d=String(s).replace(/\D/g,'');if(![12,13,14].includes(d.length))throw new Error('Use a 12, 13 or 14 digit code (UPC-A, EAN-13 or GTIN-14)');const g=d.padStart(14,'0');
  if(g[13]!==chk(g.slice(0,13))&&!force)throw new Error(`Check digit is wrong (expected ${chk(g.slice(0,13))}). Use --force to print anyway.`);return g}
function encode(g,serial,filter=1,L=7){const p=PART.findIndex(x=>x[1]===L);if(p<0)throw new Error('Prefix length must be 6 to 12');const[cb,,ib]=PART[p];
  const cp=BigInt(g.slice(1,1+L)),ir=BigInt(g[0]+g.slice(1+L,13)),sn=BigInt(serial);
  if(cp>=1n<<BigInt(cb))throw new Error('Company prefix is too large for that prefix length');if(ir>=1n<<BigInt(ib))throw new Error('Item reference is too large for that prefix length');if(sn<0n||sn>=1n<<38n)throw new Error('Serial must be below 274877906944');
  let v=0x30n;v=(v<<3n)|BigInt(filter);v=(v<<3n)|BigInt(p);v=(v<<BigInt(cb))|cp;v=(v<<BigInt(ib))|ir;v=(v<<38n)|sn;return v.toString(16).toUpperCase().padStart(24,'0')}
function decode(hex){hex=String(hex).replace(/[^0-9a-f]/gi,'').toUpperCase();if(hex.length!==24)throw new Error('An SGTIN-96 EPC is 24 hex characters');const all=BigInt('0x'+hex),top=all>>82n,header=Number(top>>6n),filter=Number((top>>3n)&7n),p=Number(top&7n);
  if(header!==0x30)throw new Error('Not an SGTIN-96 EPC (header 0x'+header.toString(16).toUpperCase()+')');if(p>6)throw new Error('Invalid partition');const[cb,cd,ib,id]=PART[p];
  const sn=all&((1n<<38n)-1n),ir=(all>>38n)&((1n<<BigInt(ib))-1n),cp=(all>>(38n+BigInt(ib)))&((1n<<BigInt(cb))-1n),cps=cp.toString().padStart(cd,'0'),irs=ir.toString().padStart(id,'0'),body=irs[0]+cps+irs.slice(1);
  return{epc:hex,filter,partition:p,companyPrefix:cps,indicator:irs[0],itemRef:irs.slice(1),gtin14:body+chk(body),gtin13:body[0]==='0'?body.slice(1)+chk(body):null,serial:sn.toString(),uri:`urn:epc:tag:sgtin-96:${filter}.${cps}.${irs}.${sn}`}}
const LC=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],GC=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'],RC=['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'],PAR=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
const ean13bits=d=>{let b='101';for(let i=1;i<7;i++)b+=(PAR[+d[0]][i-1]==='L'?LC:GC)[+d[i]];b+='01010';for(let i=7;i<13;i++)b+=RC[+d[i]];return b+'101'};
function svg(g){if(g[0]!=='0')return `<div class="e">GTIN-14 ${g}</div>`;const d=g.slice(1),b=ean13bits(d);let r='';for(let i=0;i<b.length;i++)if(b[i]==='1'){let j=i;while(b[j]==='1')j++;r+=`<rect x="${10+i}" y="3" width="${j-i}" height="40"/>`;i=j-1}
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 115 56" width="170"><g fill="#000">${r}</g><text x="57.5" y="53" text-anchor="middle" font-size="9" font-family="monospace">${d}</text></svg>`}
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sheet=t=>`<!doctype html><meta charset="utf-8"><title>Tag labels</title><style>@page{size:A4;margin:10mm}body{font:11px sans-serif;margin:0}.g{display:grid;grid-template-columns:repeat(3,62mm);gap:4mm}.l{border:1px dashed #888;padding:3mm;height:38mm;break-inside:avoid}.l b{display:block;font-size:12px;white-space:nowrap;overflow:hidden}.l svg{display:block;margin:2px 0}.e{font:9px monospace}</style><div class="g">${t.map(x=>`<div class="l"><b>${esc(x.name||x.g.slice(1))}</b>${svg(x.g)}<div class="e">EPC ${x.epc}</div><div class="e">SN ${x.serial}</div></div>`).join('')}</div>`;
const load=()=>{try{return JSON.parse(fs.readFileSync(STATE,'utf8'))}catch{return{serial:{},printed:0,voided:0}}},sleep=ms=>new Promise(r=>setTimeout(r,ms));
const a=process.argv.slice(2),cmd=a.shift(),flag=n=>{const i=a.indexOf('--'+n);if(i<0)return false;a.splice(i,1);return true},opt=(n,d)=>{const i=a.indexOf('--'+n);if(i<0)return d;const v=a[i+1];a.splice(i,2);return v};
const col=!process.env.NO_COLOR&&process.stdout.isTTY,c=(n,s)=>col?`\x1b[${n}m${s}\x1b[0m`:s;
function label(x){const w=40,l=s=>'│ '+String(s).slice(0,w-2).padEnd(w-2)+' │';return ['┌'+'─'.repeat(w)+'┐',l(x.name||'(no name)'),l('GTIN '+x.g.slice(1)),l('EPC  '+x.epc),l('SN   '+x.serial),'└'+'─'.repeat(w)+'┘'].join('\n')}
const cmds={
 async print(){const code=a.shift();if(!code)throw new Error('Usage: print GTIN [--count N] [--name TEXT] [--serial S] [--html FILE]');const g=gtin14(code,flag('force')),n=parseInt(opt('count','1'),10),L=parseInt(opt('prefix-len','7'),10),fl=parseInt(opt('filter','1'),10),fr=+opt('fail-rate','0'),fast=flag('fast'),html=opt('html'),out=opt('out'),lookup=flag('lookup');let name=opt('name');
  if(!(n>=1&&n<=5000))throw new Error('Count must be 1 to 5000');if(lookup&&!name){try{const lib=require('./lib'),it=await lib.getItem(g.slice(1));if(it&&it.name)name=it.name}catch{console.log(c(33,'Could not look up the name on the server; printing without it.'))}}
  const st=load(),sn0=opt('serial'),stk=st.serial[g]||0;let next=sn0!==undefined?parseInt(sn0,10):stk+1;const good=[],log=[];let voids=0,tries=0;
  console.log(c(1,`Printer ready. Job: ${n} tag(s) for GTIN ${g.slice(1)}${name?' ('+name+')':''}`));
  while(good.length<n){if(++tries>n*20+20)throw new Error('Printer jam: too many void tags. Lower --fail-rate.');const serial=next++,epc=encode(g,serial,fl,L),bad=Math.random()<fr;
    if(!fast){for(const s of['feed','encode','verify','print']){process.stdout.write(c(2,s.padEnd(7)));await sleep(70)}}
    console.log(`${bad?c(31,'VOID'):c(32,'OK  ')} EPC ${epc}  SN ${serial}`);log.push([new Date().toISOString(),epc,g,serial,bad?'void':'ok',name||''].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(','));
    if(bad){voids++;st.voided++}else{good.push({g,epc,serial,name});st.printed++}st.serial[g]=Math.max(st.serial[g]||0,serial)}
  if(!fs.existsSync(LOG))fs.writeFileSync(LOG,'time,epc,gtin14,serial,status,name\n');fs.appendFileSync(LOG,log.join('\n')+'\n');fs.writeFileSync(STATE,JSON.stringify(st));
  if(out)fs.writeFileSync(out,'epc,gtin14,serial,name\n'+good.map(x=>[x.epc,x.g,x.serial,x.name||''].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n')+'\n');if(html)fs.writeFileSync(html,sheet(good));
  console.log('\n'+label(good[0])+(n>1?c(2,`\n(first of ${n})`):''));console.log(c(32,`\nPrinted ${good.length} tag(s)`)+(voids?c(33,`, ${voids} void`):'')+`. Serials ${good[0].serial} to ${good[good.length-1].serial}.`);
  console.log(c(2,`Log: ${LOG}`+(out?`  CSV: ${out}`:'')+(html?`  Labels: ${html}`:'')))},
 decode(){const d=decode(a.join('')||'');console.log(JSON.stringify(d,null,2))},
 encode(){const g=gtin14(a.shift()||'',flag('force')),s=a.shift();if(s===undefined)throw new Error('Usage: encode GTIN SERIAL [--filter 1] [--prefix-len 7]');console.log(encode(g,parseInt(s,10),parseInt(opt('filter','1'),10),parseInt(opt('prefix-len','7'),10)))},
 status(){const s=load(),top=Object.entries(s.serial).slice(-5);console.log(c(1,'RFID tag printer (simulated): ready'));console.log(`Printed ${s.printed}, void ${s.voided}`);top.forEach(([g,n])=>console.log(`  GTIN ${g.slice(1)}  last serial ${n}`));console.log(c(2,'Log: '+LOG))},
 log(){const n=parseInt(opt('last','10'),10);let t='';try{t=fs.readFileSync(LOG,'utf8').trim().split('\n')}catch{return console.log('No tags printed yet.')}console.log([t[0],...t.slice(-n)].join('\n'))},
 help(){console.log(fs.readFileSync(__filename,'utf8').split('\n').slice(1,4).map(l=>l.replace(/^\/\/ ?/,'')).join('\n'))}};
(async()=>{try{if(cmds[cmd])await cmds[cmd]();else cmds.help()}catch(e){console.error(c(31,'[error] ')+e.message);process.exitCode=1}})();
