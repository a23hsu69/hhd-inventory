const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LVL={viewer:1,operator:2,supervisor:3,manager:4,superadmin:5};
let T=localStorage.t||'',ROLE='',USER='',ES,cur='dash',CAT={categories:{},colours:[],sizes:[]},items=[],scans=[],evs=[],recent=[],devs=[],H=null,busy=false,pdCode='',lastC='',lastT=0,dTimer,MODE='inward';
const can=n=>(LVL[ROLE]||0)>=n,empty=m=>`<p class="empty">${m}</p>`;
const toast=m=>{const d=document.createElement('div');d.textContent=m;$('#toast').append(d);setTimeout(()=>d.remove(),4500)};
const tm=s=>new Date(s).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),
 ago=s=>{if(!s)return 'never';const m=Math.round((Date.now()-new Date(s))/6e4);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
const dkey=()=>localStorage.dk||(localStorage.dk=(window.crypto&&crypto.randomUUID?crypto.randomUUID():Math.random().toString(36).slice(2)+Date.now().toString(36)));
const IC={dash:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',live:'<path d="M4 6v12M8 6v12M12 6v12M16 6v12M20 6v12"/>',inv:'<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',dev:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',tr:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',au:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',us:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'};
const ic=n=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
async function api(p,m='GET',b){let r;try{r=await fetch('/api'+p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+T},body:b?JSON.stringify(b):undefined})}catch{toast('Cannot reach the server. Check your internet connection.');throw 0}
 const j=await r.json().catch(()=>({}));if(r.status===401&&T){logout();throw 0}if(!r.ok){toast(j.error||'Request failed ('+r.status+')');throw 0}return j}
$('#lf').onsubmit=async e=>{e.preventDefault();$('#le').textContent='';try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:$('#u').value,password:$('#p').value})}),j=await r.json();
 if(!r.ok)return $('#le').textContent=j.error;T=localStorage.t=j.token;boot()}catch{$('#le').textContent='Cannot reach the server. Check your connection.'}};
function logout(){const dk=localStorage.dk;localStorage.clear();if(dk)localStorage.dk=dk;T='';ES&&ES.close();location.reload()}$('#out').onclick=logout;
$('#av').onclick=e=>{e.stopPropagation();$('#am').hidden=!$('#am').hidden};document.addEventListener('click',()=>$('#am').hidden=true);
function beep(ok=true){try{const c=new(window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator();o.frequency.value=ok?880:300;o.connect(c.destination);o.start();setTimeout(()=>{o.stop();c.close()},ok?110:260)}catch{}}
/* shell */
const VIEWS=[['dash','Dashboard',1],['live','Live scans',2],['inv','Inventory',1],['dev','Devices',1],['tr','Troubleshoot',1],['au','Audit',4],['us','Users',4]];
const SUB={dash:'Live overview of your stock and scanning.',live:'Scan or type a code. Each step shows as it runs.',inv:'All items and their stock.',dev:'Registered handhelds and test devices.',tr:'Check the connection and read the event log.',au:'Who did what, and when.',us:'People and what they can do.'};
$('#nav').onclick=e=>{const b=e.target.closest('button');b&&go(b.dataset.v)};
function go(v){if(!VIEWS.some(x=>x[0]===v&&can(x[2])))v='dash';if(v!=='live'&&H)camStop();cur=v;localStorage.v=v;$$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));$$('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+v));$('#ws').textContent=SUB[v];load(v)}
const load=v=>({dash:loadDash,live:loadLive,inv:loadInv,dev:loadDev,tr:loadTr,au:loadAu,us:loadUs})[v]();
$('#gs').onkeydown=e=>{if(e.key==='Enter'){$('#iq').value=$('#gs').value;go('inv')}};
document.onkeydown=e=>{if(e.key==='/'&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){e.preventDefault();$('#gs').focus()}if(e.key==='Escape')closeDr()};
function drawer(t,html){$('#drt').textContent=t;$('#drc').innerHTML=html;$('#dr').hidden=false}
function closeDr(){$('#dr').hidden=true}$('#drx').onclick=closeDr;$('#dr').onclick=e=>{if(e.target.id==='dr')closeDr()};
/* dashboard */
const localKey=ms=>new Date(ms-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
async function loadDash(){const d=await api('/dashboard?tz='+new Date().getTimezoneOffset());recent=d.recent;
 $('#kp').innerHTML=[['Items',d.items,'inv'],['Units in stock',d.units,'inv'],['Scans today',d.today,'live'],['Needs review',d.flagged,'live'],['Active devices',d.devices.active+(d.devices.pending?` <span class="tag warn">${d.devices.pending} pending</span>`:''),'dev']].filter(k=>k[2]!=='live'||can(2)).map(([l,v,g])=>`<button class="kpi" data-go="${g}"><b>${v}</b><span>${l}</span></button>`).join('');
 const mx=Math.max(1,...d.byCategory.map(x=>x.qty));$('#bycat').innerHTML=d.byCategory.map(x=>`<div class="bar"><span>${esc(x.name)}</span><div class="trk"><i style="width:${Math.round(x.qty/mx*100)}%"></i></div><b>${x.qty}</b></div>`).join('')||empty('Add items to see stock by category.');
 const by=Object.fromEntries(d.daily.map(x=>[x.day,x])),days=[...Array(7)].map((_,i)=>localKey(Date.now()-(6-i)*864e5)),m7=Math.max(1,...d.daily.map(x=>x.scans));
 $('#d7').innerHTML=days.map(k=>{const x=by[k]||{scans:0,inward:0,outward:0};return `<div class="col" title="${x.scans} scans: ${x.inward} in, ${x.outward} out"><b>${x.scans}</b><i style="--h:${Math.round(x.scans/m7*100)}px"></i><span>${new Date(k+'T12:00:00').toLocaleDateString([],{weekday:'short'})}</span></div>`}).join('');
 $('#low').innerHTML=d.low.map(x=>`<li><span>${esc(x.name)}</span><b>${x.qty} <small style="display:inline">of ${x.reorder_level}</small></b></li>`).join('')||empty('Nothing is low. Set a reorder level on an item to track it.');
 $('#top').innerHTML=d.top.map(x=>`<li><span>${esc(x.name)}</span><b>${x.scans}</b></li>`).join('')||empty('No scans this week.');
 $('#ra').innerHTML=d.recent.map(r=>`<tr><td><b>${esc(r.name)}</b><small class="c">${esc(r.ean)}</small></td><td>${tm(r.ts)}</td><td class="${r.qty<0?'dn':'up'}">${r.qty>0?'+':''}${r.qty}</td><td><span class="res ${r.status==='ok'?'ok':'rv'}">${r.status==='ok'?'Done':'Review'}</span></td></tr>`).join('')||`<tr><td colspan=4>${empty('No activity yet.')}</td></tr>`}
$('#kp').onclick=e=>{const b=e.target.closest('[data-go]');b&&go(b.dataset.go)};
const soon=()=>{clearTimeout(dTimer);dTimer=setTimeout(()=>cur==='dash'&&loadDash(),800)};
$('#pr').onclick=()=>{document.body.classList.add('pa');window.print()};window.onafterprint=()=>document.body.classList.remove('pa');
$('#sh').onclick=()=>{const q=s=>`"${String(s??'').replace(/"/g,'""')}"`;dlText('time,product,code,qty,mode,device,result\n'+recent.map(r=>[r.ts,r.name,r.ean,r.qty,r.mode,r.device,r.status==='ok'?'Done':'Review'].map(q).join(',')).join('\n'),'recent-activity.csv')};
function dlText(t,n){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv'}));a.download=n;a.click()}
async function dl(p,n){const b=await fetch('/api'+p,{headers:{Authorization:'Bearer '+T}}).then(r=>r.blob()),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click()}
/* catalog helpers */
const optHtml=(arr,v,ph)=>`<option value="">${ph}</option>`+[...new Set([...arr,...(v&&!arr.includes(v)?[v]:[])])].map(o=>`<option${o===v?' selected':''}>${esc(o)}</option>`).join('');
const strict=(arr,v,ph)=>optHtml(arr,arr.includes(v)?v:'',ph);
function cascade(a,b,ph='Subcategory'){const s=$(b),list=CAT.categories[$(a).value]||[];s.innerHTML=strict(list,s.value,ph);s.disabled=!list.length}
function applyCat(){const cats=Object.keys(CAT.categories);$('#pc').innerHTML=strict(cats,$('#pc').value,'Category');cascade('#pc','#ps');$('#pcl').innerHTML=strict(CAT.colours,$('#pcl').value,'Colour');$('#pz').innerHTML=strict(CAT.sizes,$('#pz').value,'Size');if($('#mlb'))drawML()}
async function loadCat(){try{CAT=await api('/catalog');applyCat()}catch{}}
function drawML(){const ch=(k,c,v)=>`<span class="chip">${esc(v)}<button type="button" data-rk="${k}" data-rc="${esc(c)}" data-rv="${esc(v)}" aria-label="Remove ${esc(v)}">×</button></span>`,add=(id,ph,k)=>`<div class="sc"><input id="${id}" placeholder="${ph}" aria-label="${ph}"><button class="btn g" type="button" data-add="${k}" data-in="${id}">Add</button></div>`;
 $('#mlb').innerHTML=`<div class="mlr"><b>Categories</b>${Object.entries(CAT.categories).map(([k,s])=>`<div>${ch('category','',k)} › ${s.map(x=>ch('subcategory',k,x)).join('')||'<span class="mut">no subcategories</span>'}</div>`).join('')}${add('mc','New category','category')}<div class="sc"><select id="mcs" aria-label="Category">${strict(Object.keys(CAT.categories),'','Category')}</select><input id="msv" placeholder="New subcategory" aria-label="New subcategory"><button class="btn g" type="button" data-add="subcategory" data-in="msv">Add</button></div></div><div class="mlr"><b>Colours</b> ${CAT.colours.map(v=>ch('colour','',v)).join('')}${add('mcol','New colour','colour')}</div><div class="mlr"><b>Sizes</b> ${CAT.sizes.map(v=>ch('size','',v)).join('')}${add('msz','New size','size')}</div>`;
 $('#mlb').onclick=async e=>{const b=e.target.closest('button');if(!b)return;try{if(b.dataset.rk){if(!confirm('Remove "'+b.dataset.rv+'"? Items keep their saved value.'))return;CAT=await api('/catalog/remove','POST',{kind:b.dataset.rk,category:b.dataset.rc,value:b.dataset.rv})}
  else if(b.dataset.add){const v=$('#'+b.dataset.in).value.trim();if(!v)return;CAT=await api('/catalog','POST',{kind:b.dataset.add,category:b.dataset.add==='subcategory'?$('#mcs').value:'',value:v})}else return;applyCat()}catch{}}}
$('#lb').onclick=()=>{drawer('Lists','<div id="mlb"></div>');drawML()};
/* live scans */
async function loadLive(){scans=await api('/scans');drawScans()}
const drawScans=()=>$('#scans').innerHTML=scans.slice(0,12).map(s=>`<tr><td><b>${esc(s.name||s.ean)}</b><small class="c">${esc(s.ean)}</small></td><td>${tm(s.ts)}</td><td class="${s.qty<0?'dn':'up'}">${s.qty>0?'+':''}${s.qty}</td><td>${esc(s.device)}</td><td><span class="res ${s.status==='ok'?'ok':'rv'}" title="${esc(s.note)}">${s.status==='ok'?'Done':'Review'}</span></td></tr>`).join('')||`<tr><td colspan=5>${empty('No scans yet. Send one above or from the CLI.')}</td></tr>`;
function pipe(steps){$('#pipe').innerHTML=steps.map((s,i)=>`<li class="${s.level}" style="animation-delay:${i*90}ms"><i class="i"></i><b>${s.step}</b><span>${esc(s.msg)}</span></li>`).join('')}
$('#seg').onclick=e=>{const b=e.target.closest('button');if(!b)return;MODE=b.dataset.m;$$('#seg button').forEach(x=>x.classList.toggle('on',x===b))};
$('#mo').onclick=()=>{$('#more').hidden=!$('#more').hidden};
async function lookup(c){try{const r=await fetch('/api/items/'+encodeURIComponent(c),{headers:{Authorization:'Bearer '+T}});return r.ok?await r.json():null}catch{return null}}
function pdClear(){$('#pn').value='';$('#pc').selectedIndex=0;$('#pcl').selectedIndex=0;$('#pz').selectedIndex=0;cascade('#pc','#ps')}
function pdShow(it,code){const p=$('#pd');if(!code){p.hidden=true;pdCode='';return}if(code!==pdCode){pdClear();pdCode=code}
 const known=!!(it&&it.name);p.hidden=false;$('#pdk').hidden=!known;$('#pdn').hidden=known;
 if(known)$('#pdk').innerHTML=`<b>${esc(it.name)}</b> <span class="mut">${[it.category,it.subcategory,it.colour,it.size].filter(Boolean).map(esc).join(' · ')||'no other details'} · stock ${it.qty}</span>`}
async function lookShow(){const c=$('#se').value.trim();pdShow(c?await lookup(c):null,c)}
$('#se').onchange=lookShow;$('#pc').onchange=()=>cascade('#pc','#ps');
async function doScan(){if(busy)return;const code=$('#se').value.trim();if(!code)return;busy=true;
 try{const it=await lookup(code);pdShow(it,code);const known=!!(it&&it.name);
  if(!known&&!$('#pn').value.trim()){toast(it?'This item has no name yet. Add the details, then press Send.':'New code. Add the product details, then press Send.');$('#pn').focus();return}
  const b={ean:code,qty:+$('#sq').value||1,device:$('#sd').value||'web-sim',device_key:dkey(),mode:MODE,ref:$('#sr').value.trim()};
  if(!known)Object.assign(b,{name:$('#pn').value.trim(),category:$('#pc').value,subcategory:$('#ps').value,colour:$('#pcl').value,size:$('#pz').value});
  const r=await api('/scan','POST',b);pipe(r.steps);if(!r.ok||r.status!=='ok')beep(false);toast(!r.ok?r.steps[r.steps.length-1].msg:r.status==='ok'?'Stored. Stock is now '+r.stock:'Stored but flagged for review.');
  $('#se').value='';pdShow(null,'');H||$('#se').focus()}catch{}finally{busy=false}}
$('#sf').onsubmit=e=>{e.preventDefault();doScan()};
async function camStop(){try{H&&H.isScanning&&await H.stop();H&&H.clear()}catch{}H=null;$('#cam').hidden=true}
async function camStart(){if(!window.Html5Qrcode)return toast('Camera scanner did not load. Check your internet and refresh the page.');
 if(!isSecureContext)return toast('The camera needs a secure link. Use the https:// address.');
 $('#cam').hidden=false;$('#camst').textContent='Starting camera...';
 try{const F=Html5QrcodeSupportedFormats;H=new Html5Qrcode('reader',{formatsToSupport:[F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E,F.CODE_128,F.CODE_39,F.QR_CODE],experimentalFeatures:{useBarCodeDetectorIfSupported:true},verbose:false});
  await H.start({facingMode:'environment'},{fps:10,qrbox:{width:280,height:160}},txt=>{const n=Date.now();if(txt===lastC&&n-lastT<2500)return;lastC=txt;lastT=n;beep(true);navigator.vibrate&&navigator.vibrate(60);
   $('#se').value=txt;$('#camst').textContent='Read: '+txt;$('#auto').checked?doScan():lookShow()},()=>{});$('#camst').textContent='Point the camera at a barcode or QR code.'}
 catch(e){await camStop();toast(/denied|permission|NotAllowed/i.test(String(e))?'Camera blocked. Allow camera access for this site in the browser address bar, then try again.':'Cannot start the camera: '+(e.message||e))}}
$('#cb').onclick=()=>H?camStop():camStart();$('#cstop').onclick=camStop;
/* inventory */
async function loadInv(){items=await api('/items'+($('#dl').checked?'?deleted=1':''));drawItems()}
function drawItems(){const q=$('#iq').value.toLowerCase();
 $('#items').innerHTML=items.filter(i=>[i.ean,i.name,i.category,i.subcategory,i.colour,i.size,i.location].join(' ').toLowerCase().includes(q)).map(i=>`<tr data-ean="${esc(i.ean)}" tabindex="0"><td><b>${esc(i.name||'Unnamed item')}</b><small class="c">${esc(i.ean)}</small></td><td>${esc([i.category,i.subcategory].filter(Boolean).join(' › ')||'-')}</td><td>${esc([i.colour,i.size].filter(Boolean).join(' · ')||'-')}</td><td>${i.qty}${i.reorder_level>0&&i.qty<=i.reorder_level?' <span class="tag warn">Low</span>':''}</td><td>${esc(i.location||'-')}</td></tr>`).join('')||`<tr><td colspan=5>${empty('No items match. Scans create items automatically.')}</td></tr>`}
$('#iq').oninput=drawItems;$('#dl').onchange=loadInv;$('#rf').onclick=()=>{loadInv();toast('Refreshed')};$('#csv').onclick=()=>dl('/export.csv','inventory.csv');$('#ad').onclick=()=>openItem(null);
$('#items').onclick=e=>{const r=e.target.closest('tr[data-ean]');r&&openItem(r.dataset.ean)};$('#items').onkeydown=e=>{if(e.key==='Enter'){const r=e.target.closest('tr[data-ean]');r&&openItem(r.dataset.ean)}};
function openItem(ean){const i=ean?items.find(x=>x.ean===ean):null,ed=can(3)&&!(i&&i.deleted_at),dis=ed?'':' disabled';
 drawer(i?(i.name||'Item'):'Add item',`<form id="if" class="fm"><label>Code<input id="f_e" value="${esc(i?i.ean:'')}"${i?' readonly':' required'}></label><label>Product name<input id="f_n" value="${esc(i?i.name:'')}" required${dis}></label>
 <div class="two"><label>Category<select id="f_c"${dis}></select></label><label>Subcategory<select id="f_s"${dis}></select></label></div><div class="two"><label>Colour<select id="f_cl"${dis}></select></label><label>Size<select id="f_z"${dis}></select></label></div>
 <label>Location<input id="f_l" value="${esc(i?i.location:'')}"${dis}></label><div class="two"><label>Stock<input id="f_q" type="number" value="${i?i.qty:0}"${dis}></label><label>Reorder at<input id="f_r" type="number" min="0" value="${i?i.reorder_level||0:0}"${dis}></label></div>
 <div class="fa">${ed?'<button class="btn">Save</button>':''}${i&&can(4)?(i.deleted_at?'<button type="button" class="btn g" id="f_rs">Restore</button>':'<button type="button" class="btn g dng" id="f_d">Delete</button>'):''}</div></form>`);
 $('#f_c').innerHTML=optHtml(Object.keys(CAT.categories),i&&i.category,'Choose');$('#f_s').innerHTML=optHtml(CAT.categories[i&&i.category]||[],i&&i.subcategory,'Choose');$('#f_cl').innerHTML=optHtml(CAT.colours,i&&i.colour,'Choose');$('#f_z').innerHTML=optHtml(CAT.sizes,i&&i.size,'Choose');
 $('#f_c').onchange=()=>{$('#f_s').innerHTML=optHtml(CAT.categories[$('#f_c').value]||[],'','Choose')};
 $('#if').onsubmit=async e=>{e.preventDefault();const g=s=>$(s).value;try{await api('/items/'+encodeURIComponent(g('#f_e').trim()),'PUT',{name:g('#f_n').trim(),category:g('#f_c'),subcategory:g('#f_s'),colour:g('#f_cl'),size:g('#f_z'),location:g('#f_l'),qty:+g('#f_q')||0,reorder_level:+g('#f_r')||0});closeDr();toast('Saved');loadInv()}catch{}};
 if($('#f_d'))$('#f_d').onclick=async()=>{if(confirm('Delete '+(i.name||i.ean)+'? A manager can restore it later.')){try{await api('/items/'+encodeURIComponent(i.ean),'DELETE');closeDr();toast('Deleted');loadInv()}catch{}}};
 if($('#f_rs'))$('#f_rs').onclick=async()=>{try{await api('/items/'+encodeURIComponent(i.ean)+'/restore','POST');closeDr();toast('Restored');loadInv()}catch{}}}
/* devices */
async function loadDev(){devs=await api('/devices');
 $('#devs').innerHTML=devs.map(x=>{const on=x.last_seen&&Date.now()-new Date(x.last_seen)<3e5,c={approved:'ok',pending:'warn',blocked:'error'}[x.status];
  return `<tr data-id="${x.id}" tabindex="0"><td><b>${esc(x.name)}</b><small class="c">${esc(x.code)}</small></td><td>${esc(x.location||'-')}</td><td><span class="tag ${c}">${x.status}</span>${on?' <span class="tag ok" title="Seen in the last 5 minutes">active</span>':''}${can(4)&&x.status==='pending'?` <button class="btn sm" data-ap="${x.id}">Approve</button>`:''}</td><td>${ago(x.last_seen)}</td><td>${x.scans}${x.flagged?` <small style="display:inline">(${x.flagged} flagged)</small>`:''}</td></tr>`}).join('')||`<tr><td colspan=5>${empty('No devices yet. A device appears the first time it sends a scan.')}</td></tr>`}
$('#devs').onclick=async e=>{const a=e.target.closest('[data-ap]');if(a){try{await api('/devices/'+a.dataset.ap,'PUT',{status:'approved'});toast('Device approved');loadDev()}catch{}return}const r=e.target.closest('tr[data-id]');if(r)openDev(+r.dataset.id)};
function openDev(id){const d=devs.find(x=>x.id===id),dis=can(4)?'':' disabled';
 drawer(d.name,`<form id="df" class="fm"><label>Device ID<input value="${esc(d.code)}" readonly></label><label>Name<input id="d_n" value="${esc(d.name)}"${dis}></label><label>Serial number<input id="d_s" value="${esc(d.serial)}"${dis}></label><label>MAC address<input id="d_m" value="${esc(d.mac)}"${dis}></label><label>Location<input id="d_l" value="${esc(d.location)}"${dis}></label>
 <label>Status<select id="d_t"${dis}>${['approved','pending','blocked'].map(s=>`<option${s===d.status?' selected':''}>${s}</option>`).join('')}</select></label><p class="mut">First seen ${new Date(d.first_seen).toLocaleString()}. Last seen ${ago(d.last_seen)}.</p><div class="fa">${can(4)?'<button class="btn">Save</button>':''}</div></form>`);
 $('#df').onsubmit=async e=>{e.preventDefault();try{await api('/devices/'+id,'PUT',{name:$('#d_n').value,serial:$('#d_s').value,mac:$('#d_m').value,location:$('#d_l').value,status:$('#d_t').value});closeDr();toast('Saved');loadDev()}catch{}}}
/* troubleshoot */
const drawEvs=()=>{const l=$('#lv').value;$('#evs').innerHTML=evs.filter(e=>!l||e.level===l).slice(0,150).map(e=>`<tr><td>${tm(e.ts)}</td><td><span class="tag ${e.level}">${e.level}</span></td><td>${esc(e.step)}</td><td>${esc(e.msg)}</td></tr>`).join('')||`<tr><td>${empty('No events at this level.')}</td></tr>`};$('#lv').onchange=drawEvs;
async function loadTr(){evs=await api('/events');drawEvs();checks()}
async function checks(){const c=$('#chk'),R=[],add=(ok,m)=>{R.push(`<div><span class="tag ${ok?'ok':'error'}">${ok?'Pass':'Fail'}</span>${m}</div>`);c.innerHTML=R.join('')};c.innerHTML='Running...';
 const t0=performance.now();try{const h=await fetch('/api/health').then(r=>r.json());add(h.ok,`Server reachable (${Math.round(performance.now()-t0)} ms)`);add(h.db,'Database responding')}catch{add(false,'Server unreachable. Check hosting status and your internet.')}
 try{await api('/me');add(true,'Your sign-in is valid')}catch{add(false,'Sign-in rejected. Sign in again.')}add(!!ES&&ES.readyState===1,'Live stream connected'+(ES&&ES.readyState===1?'':'. Updates wait for it to reconnect.'));
 add(location.protocol==='https:'||location.hostname==='localhost','Connection is encrypted (HTTPS)'+(location.protocol==='https:'?'':'. Use HTTPS before sharing outside your network.'))}$('#rc').onclick=checks;
/* audit */
$('#afl').insertAdjacentHTML('beforeend','login login_failed scan_inward scan_outward scan_adjust scan_rejected item_create item_edit item_delete item_restore catalog_add catalog_remove user_create user_edit device_register device_approved device_blocked device_edit'.split(' ').map(a=>`<option>${a}</option>`).join(''));
async function loadAu(){const a=await api('/audit?action='+encodeURIComponent($('#afl').value)+'&user='+encodeURIComponent($('#au2').value.trim()));
 $('#aul').innerHTML=a.map(x=>`<tr><td>${new Date(x.ts).toLocaleString()}</td><td>${esc(x.user)}</td><td><span class="tag ${/rejected|failed|delete|blocked/.test(x.action)?'warn':'info'}">${esc(x.action)}</span></td><td class="c">${esc(x.ref)}</td><td>${esc(x.device_code)}</td><td title="${esc(x.detail)}">${esc((x.detail||'').slice(0,90))}</td></tr>`).join('')||`<tr><td colspan=6>${empty('No entries.')}</td></tr>`}
$('#aur').onclick=loadAu;$('#auc').onclick=()=>dl('/audit.csv','audit-log.csv');
/* users */
async function loadUs(){const u=await api('/users'),roles=Object.keys(LVL).filter(r=>ROLE==='superadmin'||LVL[r]<LVL[ROLE]);$('#nr').innerHTML=roles.map(r=>`<option>${r}</option>`).join('');
 $('#ul').innerHTML=u.map(x=>{const me=x.username===USER,ok=!me&&(ROLE==='superadmin'||LVL[x.role]<LVL[ROLE]);return `<tr><td>${esc(x.username)}${me?' <small style="display:inline">(you)</small>':''}</td><td>${ok?`<select data-uid="${x.id}" data-k="role" aria-label="Role">${roles.map(r=>`<option${r===x.role?' selected':''}>${r}</option>`).join('')}</select>`:x.role}</td><td>${ok?`<label class="chk"><input type="checkbox" data-uid="${x.id}" data-k="active"${x.active?' checked':''}> Active</label> <button class="btn g sm" data-pw="${x.id}">Reset password</button>`:''}</td></tr>`}).join('')}
$('#ul').onchange=async e=>{const t=e.target,id=t.dataset.uid;if(!id)return;try{await api('/users/'+id,'PUT',{[t.dataset.k]:t.dataset.k==='active'?t.checked:t.value});toast('Saved');loadUs()}catch{}};
$('#ul').onclick=async e=>{const id=e.target.dataset.pw;if(!id)return;const p=prompt('New password (8+ characters)');if(!p)return;try{await api('/users/'+id,'PUT',{password:p});toast('Password changed')}catch{}};
$('#uf').onsubmit=async e=>{e.preventDefault();try{await api('/users','POST',{username:$('#nu').value,password:$('#np').value,role:$('#nr').value});toast('User created');e.target.reset();loadUs()}catch{}};
/* stream + boot */
function stream(){ES&&ES.close();ES=new EventSource('/api/stream?token='+T);const c=$('#conn');
 ES.onopen=()=>{c.className='pill live';c.lastChild.textContent='Live'};ES.onerror=()=>{c.className='pill wait';c.lastChild.textContent='Reconnecting'};
 ES.onmessage=m=>{const o=JSON.parse(m.data);
  if(o.type==='scan'){scans.unshift(o.s);if(cur==='live')drawScans();if(cur==='dash')soon();if(cur==='inv'&&$('#dr').hidden)loadInv();if(o.s.device!==$('#sd').value)toast(`${o.s.device}: ${o.s.name||o.s.ean} (${o.s.qty>0?'+':''}${o.s.qty})`)}
  if(o.type==='event'){evs.unshift(o.e);if(cur==='tr')drawEvs();if(o.e.level==='error')toast('Error: '+o.e.msg)}}}
async function boot(){try{const m=await api('/me');ROLE=m.role;USER=m.user;localStorage.n=USER}catch{return}
 $('#login').style.display='none';$('#app').style.display='grid';$('#wl').textContent='Welcome back, '+USER;$('#av').textContent=USER.slice(0,2).toUpperCase();$('#amn').textContent=USER;$('#amr').textContent=ROLE;
 $('#nav').innerHTML='<b class="lg">RFID Inventory</b>'+VIEWS.filter(v=>can(v[2])).map(v=>`<button data-v="${v[0]}">${ic(v[0])}<span>${v[1]}</span></button>`).join('');
 $('#ad').hidden=!can(3);$('#lb').hidden=!can(4);$('#dll').hidden=!can(4);loadCat();stream();go(localStorage.v||'dash')}
if(T)boot();
