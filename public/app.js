const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LVL={viewer:1,operator:2,supervisor:3,manager:4,superadmin:5};
<<<<<<< HEAD
let T=localStorage.t||'',ROLE='',USER='',ES,cur='dash',CAT={categories:{},colours:[],sizes:[],byCategory:{}},items=[],scans=[],evs=[],recent=[],devs=[],H=null,busy=false,pdCode='',lastC='',lastT=0,dTimer,MODE='inward';
=======
let T=localStorage.t||'',ROLE='',USER='',ES,cur='dash',CAT={categories:{},colours:[],sizes:[]},items=[],scans=[],evs=[],recent=[],devs=[],H=null,busy=false,pdCode='',lastC='',lastT=0,dTimer,MODE='inward';
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
const can=n=>(LVL[ROLE]||0)>=n,empty=m=>`<p class="empty">${m}</p>`;
const toast=m=>{const d=document.createElement('div');d.textContent=m;$('#toast').append(d);setTimeout(()=>d.remove(),4500)};
const tm=s=>new Date(s).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),
 ago=s=>{if(!s)return 'never';const m=Math.round((Date.now()-new Date(s))/6e4);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
const dkey=()=>localStorage.dk||(localStorage.dk=(window.crypto&&crypto.randomUUID?crypto.randomUUID():Math.random().toString(36).slice(2)+Date.now().toString(36)));
<<<<<<< HEAD
const IC={tk:'<path d="M4 5h16v11H9l-5 4z"/>',faq:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',dash:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',mf:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>',rev:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',live:'<path d="M4 6v12M8 6v12M12 6v12M16 6v12M20 6v12"/>',inv:'<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',dev:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',tr:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',au:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',us:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'};
=======
const IC={out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',dash:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',mf:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>',rev:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',live:'<path d="M4 6v12M8 6v12M12 6v12M16 6v12M20 6v12"/>',inv:'<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',dev:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',tr:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',au:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',us:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'};
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
const ic=n=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
async function api(p,m='GET',b){let r;try{r=await fetch('/api'+p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+T},body:b?JSON.stringify(b):undefined})}catch{toast('Cannot reach the server. Check your internet connection.');throw 0}
 const j=await r.json().catch(()=>({}));if(r.status===401&&T){logout();throw 0}if(!r.ok){toast(j.error||'Request failed ('+r.status+')');throw 0}return j}
$('#lf').onsubmit=async e=>{e.preventDefault();$('#le').textContent='';try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:$('#u').value,password:$('#p').value})}),j=await r.json();
 if(!r.ok)return $('#le').textContent=j.error;T=localStorage.t=j.token;boot()}catch{$('#le').textContent='Cannot reach the server. Check your connection.'}};
function logout(){const dk=localStorage.dk;localStorage.clear();if(dk)localStorage.dk=dk;T='';ES&&ES.close();location.reload()}$('#out').onclick=logout;
<<<<<<< HEAD
$('#av').onclick=e=>{e.stopPropagation();$('#nl').hidden=true;$('#am').hidden=!$('#am').hidden};document.addEventListener('click',()=>$('#am').hidden=true);
function beep(ok=true){try{const c=new(window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator();o.frequency.value=ok?880:300;o.connect(c.destination);o.start();setTimeout(()=>{o.stop();c.close()},ok?110:260)}catch{}}
/* shell */
const VIEWS=[['dash','Dashboard',1],['live','Live scans',2],['inv','Inventory',1],['mf','Manifests',1],['rev','Review',3],['tk','Tickets',1],['faq','FAQs',1],['dev','Devices',1],['tr','Troubleshoot',1],['au','Audit',4],['us','Users',4]];
const SUB={dash:'Live overview of your stock and scanning.',live:'Scan or type a code. Each step shows as it runs.',inv:'All items and their stock.',mf:'Expected lists, checked against what was scanned.',rev:'Flagged scans waiting for a decision.',tk:'Report a problem and follow its progress.',faq:'Quick answers to common questions.',dev:'Registered handhelds and test devices.',tr:'Check the connection and read the event log.',au:'Who did what, and when.',us:'People and what they can do.'};
$('#nav').onclick=e=>{const b=e.target.closest('button');b&&(b.dataset.out!==undefined?logout():go(b.dataset.v))};
function go(v){if(!VIEWS.some(x=>x[0]===v&&can(x[2])))v='dash';if(v!=='live'&&H)camStop();cur=v;localStorage.v=v;$$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));$$('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+v));$('#ws').textContent=SUB[v];load(v)}
const load=v=>({dash:loadDash,live:loadLive,inv:loadInv,mf:loadMf,rev:loadRev,tk:loadTk,faq:loadFaq,dev:loadDev,tr:loadTr,au:loadAu,us:loadUs})[v]();
=======
$('#av').onclick=e=>{e.stopPropagation();$('#am').hidden=!$('#am').hidden};document.addEventListener('click',()=>$('#am').hidden=true);
function beep(ok=true){try{const c=new(window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator();o.frequency.value=ok?880:300;o.connect(c.destination);o.start();setTimeout(()=>{o.stop();c.close()},ok?110:260)}catch{}}
/* shell */
const VIEWS=[['dash','Dashboard',1],['live','Live scans',2],['inv','Inventory',1],['mf','Manifests',1],['rev','Review',3],['dev','Devices',1],['tr','Troubleshoot',1],['au','Audit',4],['us','Users',4]];
const SUB={dash:'Live overview of your stock and scanning.',live:'Scan or type a code. Each step shows as it runs.',inv:'All items and their stock.',mf:'Expected lists, checked against what was scanned.',rev:'Flagged scans waiting for a decision.',dev:'Registered handhelds and test devices.',tr:'Check the connection and read the event log.',au:'Who did what, and when.',us:'People and what they can do.'};
$('#nav').onclick=e=>{const b=e.target.closest('button');b&&(b.dataset.out!==undefined?logout():go(b.dataset.v))};
function go(v){if(!VIEWS.some(x=>x[0]===v&&can(x[2])))v='dash';if(v!=='live'&&H)camStop();cur=v;localStorage.v=v;$$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));$$('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+v));$('#ws').textContent=SUB[v];load(v)}
const load=v=>({dash:loadDash,live:loadLive,inv:loadInv,mf:loadMf,rev:loadRev,dev:loadDev,tr:loadTr,au:loadAu,us:loadUs})[v]();
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
$('#gs').onkeydown=e=>{if(e.key==='Enter'){$('#iq').value=$('#gs').value;go('inv')}};
document.onkeydown=e=>{if(e.key==='/'&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){e.preventDefault();$('#gs').focus()}if(e.key==='Escape')closeDr()};
function drawer(t,html){$('#drt').textContent=t;$('#drc').innerHTML=html;$('#dr').hidden=false}
function closeDr(){$('#dr').hidden=true}$('#drx').onclick=closeDr;$('#dr').onclick=e=>{if(e.target.id==='dr')closeDr()};
/* dashboard */
const localKey=ms=>new Date(ms-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
async function loadDash(){const d=await api('/dashboard?tz='+new Date().getTimezoneOffset());recent=d.recent;setBadge(d.flagged);
<<<<<<< HEAD
 $('#kp').innerHTML=[['Items',d.items,'inv'],['Units in stock',d.units,'inv'],['Scans today',d.today,'live'],['Needs review',d.flagged,'rev'],['Active devices',d.devices.active+(d.devices.pending?` <span class="tag warn">${d.devices.pending} pending</span>`:''),'dev'],[can(3)?'Open tickets':'My open tickets',can(3)?d.tickets.open+(d.tickets.unassigned?` <span class="tag warn">${d.tickets.unassigned} unassigned</span>`:''):d.tickets.mine,'tk']].filter(k=>(k[2]!=='live'||can(2))&&(k[2]!=='rev'||can(3))).map(([l,v,g])=>`<button class="kpi" data-go="${g}"><b>${v}</b><span>${l}</span></button>`).join('');
=======
 $('#kp').innerHTML=[['Items',d.items,'inv'],['Units in stock',d.units,'inv'],['Scans today',d.today,'live'],['Needs review',d.flagged,'rev'],['Active devices',d.devices.active+(d.devices.pending?` <span class="tag warn">${d.devices.pending} pending</span>`:''),'dev']].filter(k=>(k[2]!=='live'||can(2))&&(k[2]!=='rev'||can(3))).map(([l,v,g])=>`<button class="kpi" data-go="${g}"><b>${v}</b><span>${l}</span></button>`).join('');
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
 const mx=Math.max(1,...d.byCategory.map(x=>x.qty));$('#bycat').innerHTML=d.byCategory.map(x=>`<div class="bar"><span>${esc(x.name)}</span><div class="trk"><i style="width:${Math.round(x.qty/mx*100)}%"></i></div><b>${x.qty}</b></div>`).join('')||empty('Add items to see stock by category.');
 const by=Object.fromEntries(d.daily.map(x=>[x.day,x])),days=[...Array(7)].map((_,i)=>localKey(Date.now()-(6-i)*864e5)),m7=Math.max(1,...d.daily.map(x=>x.scans));
 $('#d7').innerHTML=days.map(k=>{const x=by[k]||{scans:0,inward:0,outward:0};return `<div class="col" title="${x.scans} scans: ${x.inward} in, ${x.outward} out"><b>${x.scans}</b><i style="--h:${Math.round(x.scans/m7*100)}px"></i><span>${new Date(k+'T12:00:00').toLocaleDateString([],{weekday:'short'})}</span></div>`}).join('');
 $('#low').innerHTML=d.low.map(x=>`<li><span>${esc(x.name)}</span><b>${x.qty} <small style="display:inline">of ${x.reorder_level}</small></b></li>`).join('')||empty('Nothing is low. Set a reorder level on an item to track it.');
 $('#top').innerHTML=d.top.map(x=>`<li><span>${esc(x.name)}</span><b>${x.scans}</b></li>`).join('')||empty('No scans this week.');
 $('#ra').innerHTML=d.recent.map(r=>`<tr><td><b>${esc(r.name)}</b><small class="c">${esc(r.ean)}</small></td><td>${tm(r.ts)}</td><td class="${r.qty<0?'dn':'up'}">${r.qty>0?'+':''}${r.qty}</td><td><span class="res ${r.status==='ok'?'ok':'rv'}">${r.status==='ok'?'Done':'Review'}</span></td></tr>`).join('')||`<tr><td colspan=4>${empty('No activity yet.')}</td></tr>`}
$('#kp').onclick=e=>{const b=e.target.closest('[data-go]');b&&go(b.dataset.go)};
const soon=()=>{clearTimeout(dTimer);dTimer=setTimeout(()=>cur==='dash'&&loadDash(),800)};
$('#pr').onclick=()=>{document.body.classList.add('pa');window.print()};window.onafterprint=()=>document.body.classList.remove('pa','pm');
$('#sh').onclick=()=>{const q=s=>`"${String(s??'').replace(/"/g,'""')}"`;dlText('time,product,code,qty,mode,device,result\n'+recent.map(r=>[r.ts,r.name,r.ean,r.qty,r.mode,r.device,r.status==='ok'?'Done':'Review'].map(q).join(',')).join('\n'),'recent-activity.csv')};
function dlText(t,n){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv'}));a.download=n;a.click()}
async function dl(p,n){const b=await fetch('/api'+p,{headers:{Authorization:'Bearer '+T}}).then(r=>r.blob()),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click()}
/* catalog helpers */
const optHtml=(arr,v,ph)=>`<option value="">${ph}</option>`+[...new Set([...arr,...(v&&!arr.includes(v)?[v]:[])])].map(o=>`<option${o===v?' selected':''}>${esc(o)}</option>`).join('');
const strict=(arr,v,ph)=>optHtml(arr,arr.includes(v)?v:'',ph);
function cascade(a,b,ph='Subcategory'){const s=$(b),list=CAT.categories[$(a).value]||[];s.innerHTML=strict(list,s.value,ph);s.disabled=!list.length}
<<<<<<< HEAD
const lst=(k,c)=>{const b=CAT.byCategory&&CAT.byCategory[c];return b&&b[k]&&b[k].length?b[k]:CAT[k]};
function depSel(cat,col,siz){const c=$(cat).value,cs=lst('colours',c),zs=lst('sizes',c);$(col).innerHTML=strict(cs,$(col).value,'Colour');$(siz).innerHTML=strict(zs,$(siz).value,'Size');$(col).disabled=!cs.length;$(siz).disabled=!zs.length}
function applyCat(){const cats=Object.keys(CAT.categories);$('#pc').innerHTML=strict(cats,$('#pc').value,'Category');cascade('#pc','#ps');depSel('#pc','#pcl','#pz');if($('#mlb'))drawML()}
async function loadCat(){try{CAT=await api('/catalog');applyCat()}catch{}}
let LSC='';
function drawML(){const cs=LSC?((CAT.byCategory[LSC]||{}).colours||[]):CAT.colours,zs=LSC?((CAT.byCategory[LSC]||{}).sizes||[]):CAT.sizes,ch=(k,c,v)=>`<span class="chip">${esc(v)}<button type="button" data-rk="${k}" data-rc="${esc(c)}" data-rv="${esc(v)}" aria-label="Remove ${esc(v)}">×</button></span>`,add=(id,ph,k)=>`<div class="sc"><input id="${id}" placeholder="${ph}" aria-label="${ph}"><button class="btn g" type="button" data-add="${k}" data-in="${id}">Add</button></div>`;
 $('#mlb').innerHTML=`<div class="mlr"><b>Categories</b>${Object.entries(CAT.categories).map(([k,s])=>`<div>${ch('category','',k)} › ${s.map(x=>ch('subcategory',k,x)).join('')||'<span class="mut">no subcategories</span>'}</div>`).join('')}${add('mc','New category','category')}<div class="sc"><select id="mcs" aria-label="Category">${strict(Object.keys(CAT.categories),'','Category')}</select><input id="msv" placeholder="New subcategory" aria-label="New subcategory"><button class="btn g" type="button" data-add="subcategory" data-in="msv">Add</button></div></div><div class="mlr"><b>Colours and sizes for</b><div class="sc"><select id="msc" aria-label="Applies to"><option value="">All categories (default)</option>${Object.keys(CAT.categories).map(c=>`<option${c===LSC?' selected':''}>${esc(c)}</option>`).join('')}</select></div><small>A category with its own list uses it. Every other category uses the default list.</small></div><div class="mlr"><b>Colours</b> ${cs.map(v=>ch('colour',LSC,v)).join('')||'<span class="mut">none</span>'}${add('mcol','New colour','colour')}</div><div class="mlr"><b>Sizes</b> ${zs.map(v=>ch('size',LSC,v)).join('')||'<span class="mut">none</span>'}${add('msz','New size','size')}</div>`;$('#msc').onchange=()=>{LSC=$('#msc').value;drawML()};
 $('#mlb').onclick=async e=>{const b=e.target.closest('button');if(!b)return;try{if(b.dataset.rk){if(!confirm('Remove "'+b.dataset.rv+'"? Items keep their saved value.'))return;CAT=await api('/catalog/remove','POST',{kind:b.dataset.rk,category:b.dataset.rc,value:b.dataset.rv})}
  else if(b.dataset.add){const v=$('#'+b.dataset.in).value.trim();if(!v)return;CAT=await api('/catalog','POST',{kind:b.dataset.add,category:b.dataset.add==='subcategory'?$('#mcs').value:(b.dataset.add==='category'?'':LSC),value:v})}else return;applyCat()}catch{}}}
=======
function applyCat(){const cats=Object.keys(CAT.categories);$('#pc').innerHTML=strict(cats,$('#pc').value,'Category');cascade('#pc','#ps');$('#pcl').innerHTML=strict(CAT.colours,$('#pcl').value,'Colour');$('#pz').innerHTML=strict(CAT.sizes,$('#pz').value,'Size');if($('#mlb'))drawML()}
async function loadCat(){try{CAT=await api('/catalog');applyCat()}catch{}}
function drawML(){const ch=(k,c,v)=>`<span class="chip">${esc(v)}<button type="button" data-rk="${k}" data-rc="${esc(c)}" data-rv="${esc(v)}" aria-label="Remove ${esc(v)}">×</button></span>`,add=(id,ph,k)=>`<div class="sc"><input id="${id}" placeholder="${ph}" aria-label="${ph}"><button class="btn g" type="button" data-add="${k}" data-in="${id}">Add</button></div>`;
 $('#mlb').innerHTML=`<div class="mlr"><b>Categories</b>${Object.entries(CAT.categories).map(([k,s])=>`<div>${ch('category','',k)} › ${s.map(x=>ch('subcategory',k,x)).join('')||'<span class="mut">no subcategories</span>'}</div>`).join('')}${add('mc','New category','category')}<div class="sc"><select id="mcs" aria-label="Category">${strict(Object.keys(CAT.categories),'','Category')}</select><input id="msv" placeholder="New subcategory" aria-label="New subcategory"><button class="btn g" type="button" data-add="subcategory" data-in="msv">Add</button></div></div><div class="mlr"><b>Colours</b> ${CAT.colours.map(v=>ch('colour','',v)).join('')}${add('mcol','New colour','colour')}</div><div class="mlr"><b>Sizes</b> ${CAT.sizes.map(v=>ch('size','',v)).join('')}${add('msz','New size','size')}</div>`;
 $('#mlb').onclick=async e=>{const b=e.target.closest('button');if(!b)return;try{if(b.dataset.rk){if(!confirm('Remove "'+b.dataset.rv+'"? Items keep their saved value.'))return;CAT=await api('/catalog/remove','POST',{kind:b.dataset.rk,category:b.dataset.rc,value:b.dataset.rv})}
  else if(b.dataset.add){const v=$('#'+b.dataset.in).value.trim();if(!v)return;CAT=await api('/catalog','POST',{kind:b.dataset.add,category:b.dataset.add==='subcategory'?$('#mcs').value:'',value:v})}else return;applyCat()}catch{}}}
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
$('#lb').onclick=()=>{drawer('Lists','<div id="mlb"></div>');drawML()};
/* live scans */
let pendingMf=null;
async function loadLive(){scans=await api('/scans');drawScans();try{const ms=await api('/manifests?status=open');$('#smf').innerHTML='<option value="">No manifest</option>'+ms.map(m=>`<option value="${m.id}" data-ref="${esc(m.ref)}" data-kind="${m.kind}">${esc(m.ref)} (${m.kind}, ${m.received}/${m.expected})</option>`).join('');if(pendingMf){$('#smf').value=pendingMf.id;useMf();pendingMf=null;$('#more').hidden=false}}catch{}}
function useMf(){const o=$('#smf').selectedOptions[0];if(!o||!o.value)return;$('#sr').value=o.dataset.ref;MODE=o.dataset.kind;$$('#seg button').forEach(x=>x.classList.toggle('on',x.dataset.m===MODE))}
$('#smf').onchange=useMf;
const drawScans=()=>$('#scans').innerHTML=scans.slice(0,12).map(s=>`<tr><td><b>${esc(s.name||s.ean)}</b><small class="c">${esc(s.ean)}</small></td><td>${tm(s.ts)}</td><td class="${s.qty<0?'dn':'up'}">${s.qty>0?'+':''}${s.qty}</td><td>${esc(s.device)}</td><td><span class="res ${s.status==='ok'?'ok':'rv'}" title="${esc(s.note)}">${s.status==='ok'?'Done':'Review'}</span></td></tr>`).join('')||`<tr><td colspan=5>${empty('No scans yet. Send one above or from the CLI.')}</td></tr>`;
function pipe(steps){$('#pipe').innerHTML=steps.map((s,i)=>`<li class="${s.level}" style="animation-delay:${i*90}ms"><i class="i"></i><b>${s.step}</b><span>${esc(s.msg)}</span></li>`).join('')}
$('#seg').onclick=e=>{const b=e.target.closest('button');if(!b)return;MODE=b.dataset.m;$$('#seg button').forEach(x=>x.classList.toggle('on',x===b))};
$('#mo').onclick=()=>{$('#more').hidden=!$('#more').hidden};
async function lookup(c){try{const r=await fetch('/api/items/'+encodeURIComponent(c),{headers:{Authorization:'Bearer '+T}});return r.ok?await r.json():null}catch{return null}}
<<<<<<< HEAD
function pdClear(){$('#pn').value='';$('#pc').selectedIndex=0;$('#pcl').selectedIndex=0;$('#pz').selectedIndex=0;cascade('#pc','#ps');depSel('#pc','#pcl','#pz')}
=======
function pdClear(){$('#pn').value='';$('#pc').selectedIndex=0;$('#pcl').selectedIndex=0;$('#pz').selectedIndex=0;cascade('#pc','#ps')}
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
function pdShow(it,code){const p=$('#pd');if(!code){p.hidden=true;pdCode='';return}if(code!==pdCode){pdClear();pdCode=code}
 const known=!!(it&&it.name);p.hidden=false;$('#pdk').hidden=!known;$('#pdn').hidden=known;
 if(known)$('#pdk').innerHTML=`<b>${esc(it.name)}</b> <span class="mut">${[it.category,it.subcategory,it.colour,it.size].filter(Boolean).map(esc).join(' · ')||'no other details'} · stock ${it.qty}</span>`}
async function lookShow(){const c=$('#se').value.trim();pdShow(c?await lookup(c):null,c)}
<<<<<<< HEAD
$('#se').onchange=lookShow;$('#pc').onchange=()=>{cascade('#pc','#ps');depSel('#pc','#pcl','#pz')};
=======
$('#se').onchange=lookShow;$('#pc').onchange=()=>cascade('#pc','#ps');
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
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
async function loadInv(){items=await api('/items'+($('#dl').checked?'?deleted=1':''));for(const e of[...SEL])if(!items.some(i=>i.ean===e))SEL.delete(e);drawItems()}
const SEL=new Set(),shown=()=>{const q=$('#iq').value.toLowerCase();return items.filter(i=>[i.ean,i.name,i.category,i.subcategory,i.colour,i.size,i.location].join(' ').toLowerCase().includes(q))};
function selUpd(){const rows=shown(),n=rows.filter(i=>SEL.has(i.ean)).length,sa=$('#sa'),del=$('#dl').checked;sa.checked=rows.length>0&&n===rows.length;sa.indeterminate=n>0&&n<rows.length;
 $('#selbar').hidden=!SEL.size;$('#selcount').textContent=SEL.size+' selected';$('#seldel').hidden=!can(4)||del;$('#selres').hidden=!can(4)||!del}
function drawItems(){const rows=shown();
 $('#items').innerHTML=rows.map(i=>`<tr data-ean="${esc(i.ean)}" tabindex="0"${SEL.has(i.ean)?' class="sel-on"':''}><td class="sel"><input type="checkbox" data-s="${esc(i.ean)}" aria-label="Select ${esc(i.name||i.ean)}"${SEL.has(i.ean)?' checked':''}></td><td><b>${esc(i.name||'Unnamed item')}</b><small class="c">${esc(i.ean)}</small></td><td>${esc([i.category,i.subcategory].filter(Boolean).join(' › ')||'-')}</td><td>${esc([i.colour,i.size].filter(Boolean).join(' · ')||'-')}</td><td>${i.qty}${i.reorder_level>0&&i.qty<=i.reorder_level?' <span class="tag warn">Low</span>':''}</td><td>${esc(i.location||'-')}</td></tr>`).join('')||`<tr><td colspan=6>${empty('No items match. Scans create items automatically.')}</td></tr>`;selUpd()}
$('#iq').oninput=drawItems;$('#dl').onchange=loadInv;$('#rf').onclick=()=>{loadInv();toast('Refreshed')};$('#csv').onclick=()=>dl('/export.csv','inventory.csv');$('#ad').onclick=()=>openItem(null);
$('#items').onclick=e=>{const cb=e.target.closest('input[data-s]');if(cb){cb.checked?SEL.add(cb.dataset.s):SEL.delete(cb.dataset.s);cb.closest('tr').classList.toggle('sel-on',cb.checked);selUpd();return}if(e.target.closest('td.sel'))return;const r=e.target.closest('tr[data-ean]');r&&openItem(r.dataset.ean)};
$('#items').onkeydown=e=>{if(e.key==='Enter'&&!e.target.closest('input')){const r=e.target.closest('tr[data-ean]');r&&openItem(r.dataset.ean)}};
$('#sa').onchange=()=>{shown().forEach(i=>$('#sa').checked?SEL.add(i.ean):SEL.delete(i.ean));drawItems()};$('#selclr').onclick=()=>{SEL.clear();drawItems()};
$('#selexp').onclick=()=>{const q=x=>`"${String(x??'').replace(/"/g,'""')}"`,rows=items.filter(i=>SEL.has(i.ean));dlText('ean,name,category,subcategory,colour,size,qty,reorder_level,location,updated_at\n'+rows.map(i=>[i.ean,i.name,i.category,i.subcategory,i.colour,i.size,i.qty,i.reorder_level,i.location,i.updated_at].map(q).join(',')).join('\n'),'inventory-selected.csv');toast(rows.length+' item(s) exported')};
const bulk=async(action,msg)=>{try{const r=await api('/items/bulk','POST',{action,eans:[...SEL]});SEL.clear();toast(r.count+' item(s) '+msg);loadInv()}catch{}};
$('#seldel').onclick=()=>confirm('Delete '+SEL.size+' item(s)? A manager can restore them later.')&&bulk('delete','deleted');$('#selres').onclick=()=>bulk('restore','restored');
function openItem(ean){const i=ean?items.find(x=>x.ean===ean):null,ed=can(3)&&!(i&&i.deleted_at),dis=ed?'':' disabled';
 drawer(i?(i.name||'Item'):'Add item',`<form id="if" class="fm"><label>Code<input id="f_e" value="${esc(i?i.ean:'')}"${i?' readonly':' required'}></label><label>Product name<input id="f_n" value="${esc(i?i.name:'')}" required${dis}></label>
 <div class="two"><label>Category<select id="f_c"${dis}></select></label><label>Subcategory<select id="f_s"${dis}></select></label></div><div class="two"><label>Colour<select id="f_cl"${dis}></select></label><label>Size<select id="f_z"${dis}></select></label></div>
 <label>Location<input id="f_l" value="${esc(i?i.location:'')}"${dis}></label><div class="two"><label>Stock<input id="f_q" type="number" value="${i?i.qty:0}"${dis}></label><label>Reorder at<input id="f_r" type="number" min="0" value="${i?i.reorder_level||0:0}"${dis}></label></div>
 <div class="fa">${ed?'<button class="btn">Save</button>':''}${i&&can(4)?(i.deleted_at?'<button type="button" class="btn g" id="f_rs">Restore</button>':'<button type="button" class="btn g dng" id="f_d">Delete</button>'):''}</div></form>`);
<<<<<<< HEAD
 $('#f_c').innerHTML=optHtml(Object.keys(CAT.categories),i&&i.category,'Choose');$('#f_s').innerHTML=optHtml(CAT.categories[i&&i.category]||[],i&&i.subcategory,'Choose');$('#f_cl').innerHTML=optHtml(lst('colours',i&&i.category),i&&i.colour,'Choose');$('#f_z').innerHTML=optHtml(lst('sizes',i&&i.category),i&&i.size,'Choose');
 $('#f_c').onchange=()=>{const c=$('#f_c').value;$('#f_s').innerHTML=optHtml(CAT.categories[c]||[],'','Choose');$('#f_cl').innerHTML=strict(lst('colours',c),$('#f_cl').value,'Choose');$('#f_z').innerHTML=strict(lst('sizes',c),$('#f_z').value,'Choose')};
=======
 $('#f_c').innerHTML=optHtml(Object.keys(CAT.categories),i&&i.category,'Choose');$('#f_s').innerHTML=optHtml(CAT.categories[i&&i.category]||[],i&&i.subcategory,'Choose');$('#f_cl').innerHTML=optHtml(CAT.colours,i&&i.colour,'Choose');$('#f_z').innerHTML=optHtml(CAT.sizes,i&&i.size,'Choose');
 $('#f_c').onchange=()=>{$('#f_s').innerHTML=optHtml(CAT.categories[$('#f_c').value]||[],'','Choose')};
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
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
<<<<<<< HEAD
$('#afl').insertAdjacentHTML('beforeend','login login_failed ticket_create ticket_status ticket_assign ticket_priority faq_create faq_edit faq_delete review_approve review_reject review_edit manifest_create manifest_close manifest_reopen manifest_delete manifest_print scan_inward scan_outward scan_adjust scan_rejected item_create item_edit item_delete item_restore catalog_add catalog_remove user_create user_edit device_register device_approved device_blocked device_edit'.split(' ').map(a=>`<option>${a}</option>`).join(''));
=======
$('#afl').insertAdjacentHTML('beforeend','login login_failed review_approve review_reject review_edit manifest_create manifest_close manifest_reopen manifest_delete manifest_print scan_inward scan_outward scan_adjust scan_rejected item_create item_edit item_delete item_restore catalog_add catalog_remove user_create user_edit device_register device_approved device_blocked device_edit'.split(' ').map(a=>`<option>${a}</option>`).join(''));
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
async function loadAu(){const a=await api('/audit?action='+encodeURIComponent($('#afl').value)+'&user='+encodeURIComponent($('#au2').value.trim()));
 $('#aul').innerHTML=a.map(x=>`<tr><td>${new Date(x.ts).toLocaleString()}</td><td>${esc(x.user)}</td><td><span class="tag ${/rejected|failed|delete|blocked/.test(x.action)?'warn':'info'}">${esc(x.action)}</span></td><td class="c">${esc(x.ref)}</td><td>${esc(x.device_code)}</td><td title="${esc(x.detail)}">${esc((x.detail||'').slice(0,90))}</td></tr>`).join('')||`<tr><td colspan=6>${empty('No entries.')}</td></tr>`}
$('#aur').onclick=loadAu;$('#auc').onclick=()=>dl('/audit.csv','audit-log.csv');
/* users */
async function loadUs(){const u=await api('/users'),roles=Object.keys(LVL).filter(r=>ROLE==='superadmin'||LVL[r]<LVL[ROLE]);$('#nr').innerHTML=roles.map(r=>`<option>${r}</option>`).join('');
 $('#ul').innerHTML=u.map(x=>{const me=x.username===USER,ok=!me&&(ROLE==='superadmin'||LVL[x.role]<LVL[ROLE]);return `<tr><td>${esc(x.username)}${me?' <small style="display:inline">(you)</small>':''}</td><td>${ok?`<select data-uid="${x.id}" data-k="role" aria-label="Role">${roles.map(r=>`<option${r===x.role?' selected':''}>${r}</option>`).join('')}</select>`:x.role}</td><td>${ok?`<label class="chk"><input type="checkbox" data-uid="${x.id}" data-k="active"${x.active?' checked':''}> Active</label> <button class="btn g sm" data-pw="${x.id}">Reset password</button>`:''}</td></tr>`}).join('')}
$('#ul').onchange=async e=>{const t=e.target,id=t.dataset.uid;if(!id)return;try{await api('/users/'+id,'PUT',{[t.dataset.k]:t.dataset.k==='active'?t.checked:t.value});toast('Saved');loadUs()}catch{}};
$('#ul').onclick=async e=>{const id=e.target.dataset.pw;if(!id)return;const p=prompt('New password (8+ characters)');if(!p)return;try{await api('/users/'+id,'PUT',{password:p});toast('Password changed')}catch{}};
$('#uf').onsubmit=async e=>{e.preventDefault();try{await api('/users','POST',{username:$('#nu').value,password:$('#np').value,role:$('#nr').value});toast('User created');e.target.reset();loadUs()}catch{}};
/* review */
let RVS='pending',rvRows=[],curMf=null;
const setBadge=n=>{const b=$('#nav [data-v="rev"]');if(!b)return;let e=b.querySelector('.bd');if(!n){e&&e.remove();return}if(!e){e=document.createElement('em');e.className='bd';b.append(e)}e.textContent=n};
async function badge(){if(!can(3))return;try{setBadge((await api('/review')).length)}catch{}}
async function loadRev(){rvRows=await api('/review?state='+RVS);if(RVS==='pending')setBadge(rvRows.length);
 $('#rv').innerHTML=rvRows.map(s=>`<tr><td><b>${esc(s.pname)}</b><small class="c">${esc(s.ean)}</small></td><td>${tm(s.ts)}</td><td class="${s.qty<0?'dn':'up'}">${s.qty>0?'+':''}${s.qty}</td><td>${esc(s.review_note||s.note||'-')}</td><td>${esc(s.device)}<small>${esc(s.user)}</small></td><td><span class="btns">${s.review==='pending'?`<button class="btn sm" data-a="approve" data-id="${s.id}">Approve</button><button class="btn g sm" data-a="edit" data-id="${s.id}">Edit</button><button class="btn g sm dng" data-a="reject" data-id="${s.id}">Reject</button>`:`<span class="tag ${s.review==='rejected'?'error':'ok'}">${s.review}</span><small>${esc(s.reviewed_by||'')}</small>`}</span></td></tr>`).join('')||`<tr><td colspan=6>${empty(RVS==='pending'?'Nothing to review. Flagged scans appear here.':'No reviewed scans yet.')}</td></tr>`}
$('#rvseg').onclick=e=>{const b=e.target.closest('button');if(!b)return;RVS=b.dataset.s;$$('#rvseg button').forEach(x=>x.classList.toggle('on',x===b));loadRev()};
$('#rv').onclick=async e=>{const b=e.target.closest('button[data-a]');if(!b)return;const id=b.dataset.id,a=b.dataset.a;
 if(a==='edit'){const s=rvRows.find(x=>x.id==id);drawer('Correct scan',`<form id="ef" class="fm"><label>Code<input id="e_e" value="${esc(s.ean)}" required></label><label>Quantity<input id="e_q" type="number" value="${s.qty}" required></label><p class="mut">Positive adds stock, negative removes. The original effect is undone first.</p><label>Note<input id="e_n" placeholder="Why was it changed? (optional)"></label><div class="fa"><button class="btn">Save correction</button></div></form>`);
  $('#ef').onsubmit=async ev=>{ev.preventDefault();try{await api('/review/'+id,'PUT',{ean:$('#e_e').value.trim(),qty:+$('#e_q').value,note:$('#e_n').value});closeDr();toast('Corrected');loadRev()}catch{}};return}
 try{if(a==='approve'){await api('/review/'+id+'/approve','POST',{});toast('Approved')}else{if(!confirm('Reject this scan? Its stock change will be reversed.'))return;await api('/review/'+id+'/reject','POST',{});toast('Rejected. Stock reversed.')}loadRev()}catch{}};
/* manifests */
const pct=m=>m.expected?Math.round(m.received/m.expected*100):0;
async function loadMf(){$('#mfdet').hidden=true;$('#mflist').hidden=false;$('#mfn').hidden=!can(3);const ms=await api('/manifests');
 $('#mfs').innerHTML=ms.map(m=>`<tr data-id="${m.id}" tabindex="0"><td><b>${esc(m.ref)}</b><small>${esc(m.title||'')}</small></td><td>${m.kind}</td><td><div class="prog"><div class="trk"><i style="width:${pct(m)}%"></i></div><span>${m.received}/${m.expected}</span></div></td><td><span class="tag ${m.status==='open'?'warn':'ok'}">${m.status}</span>${m.extra?` <span class="tag warn">${m.extra} unexpected</span>`:''}</td><td>${new Date(m.created_at).toLocaleDateString()}<small>${esc(m.created_by)}</small></td></tr>`).join('')||`<tr><td colspan=5>${empty('No manifests yet. A manifest is the list of items you expect to receive or dispatch.')}</td></tr>`}
$('#mfs').onclick=e=>{const r=e.target.closest('tr[data-id]');r&&openMf(+r.dataset.id)};
$('#mfn').onclick=()=>{drawer('New manifest',`<form id="mf_f" class="fm"><label>Reference<input id="m_r" required maxlength="40" placeholder="e.g. PO-1042"></label><label>Title<input id="m_t" placeholder="Optional"></label><label>Type<select id="m_k"><option value="inward">Inward (receiving)</option><option value="outward">Outward (dispatch)</option></select></label><label>Items file (CSV)<input id="m_f" type="file" accept=".csv,text/csv,text/plain"></label><label>or paste rows<textarea id="m_c" rows="6" placeholder="code,quantity,name"></textarea></label><p class="mut">One row per item: code, quantity, optional name. A header row is fine. Scans with this reference count against it.</p><div class="fa"><button class="btn">Create manifest</button></div></form>`);
 $('#m_f').onchange=async e=>{const f=e.target.files[0];if(f)$('#m_c').value=await f.text()};
 $('#mf_f').onsubmit=async e=>{e.preventDefault();try{await api('/manifests','POST',{ref:$('#m_r').value,title:$('#m_t').value,kind:$('#m_k').value,csv:$('#m_c').value});closeDr();toast('Manifest created');loadMf()}catch{}}};
async function openMf(id){const d=await api('/manifests/'+id);curMf=d;$('#mflist').hidden=true;$('#mfdet').hidden=false;const st={ok:['ok','Matched'],short:['warn','Short'],over:['warn','Over'],missing:['error','Not received']};
 $('#mfdet').innerHTML=`<div class="card"><div class="rowh"><div><button class="lnk" id="mfb">← All manifests</button><h2 style="margin:6px 0 2px">${esc(d.ref)}${d.title?' · '+esc(d.title):''}</h2><small>${d.kind} · <span class="tag ${d.status==='open'?'warn':'ok'}">${d.status}</span> · ${d.received} of ${d.expected} units received (${pct(d)}%)</small></div><span class="btns">${d.status==='open'&&can(2)?'<button class="btn g sm" id="mfsc">Scan against this</button>':''}<button class="btn g sm" id="mfpr">Print</button><button class="btn g sm" id="mfex">Export</button>${can(3)&&d.status==='open'?'<button class="btn sm" id="mfcl">Close</button>':''}${can(4)&&d.status==='closed'?'<button class="btn g sm" id="mfre">Reopen</button>':''}${can(4)?'<button class="btn g sm dng" id="mfde">Delete</button>':''}</span></div>
 <div class="tbl"><table class="tb"><thead><tr><th>Product</th><th>Expected</th><th>Received</th><th>Result</th></tr></thead><tbody>${d.lines.map(l=>`<tr><td><b>${esc(l.name)}</b><small class="c">${esc(l.ean)}</small></td><td>${l.expected}</td><td>${l.received}</td><td><span class="tag ${st[l.state][0]}">${st[l.state][1]}${l.state==='short'||l.state==='over'?' '+Math.abs(l.diff):''}</span></td></tr>`).join('')}${d.extra.map(x=>`<tr><td><b>${esc(x.name)}</b><small class="c">${esc(x.ean)}</small></td><td>0</td><td>${x.received}</td><td><span class="tag warn">Unexpected</span></td></tr>`).join('')}</tbody></table></div></div>`;
 const on=(s,f)=>$(s)&&($(s).onclick=f),post=async(a,msg)=>{try{await api('/manifests/'+id+'/'+a,'POST',{});toast(msg);openMf(id)}catch{}};
 on('#mfb',loadMf);on('#mfsc',()=>{pendingMf=d;go('live')});on('#mfpr',printMf);on('#mfex',()=>dl('/manifests/'+id+'/export.csv','manifest-'+d.ref+'.csv'));
 on('#mfcl',()=>confirm('Close this manifest? The result is recorded in the audit log.')&&post('close','Manifest closed'));on('#mfre',()=>post('reopen','Manifest reopened'));
 on('#mfde',async()=>{if(!confirm('Delete manifest '+d.ref+'? Stock and scans are not changed.'))return;try{await api('/manifests/'+id,'DELETE');toast('Manifest deleted');loadMf()}catch{}})}
async function printMf(){const d=curMf;try{await api('/manifests/'+d.id+'/print','POST',{})}catch{}
 $('#mfp').innerHTML=`<h1>Manifest ${esc(d.ref)}</h1><p>${esc(d.title||'')}</p><p>Type: ${d.kind} &middot; Status: ${d.status} &middot; Created ${new Date(d.created_at).toLocaleString()} by ${esc(d.created_by)}<br>Printed ${new Date().toLocaleString()} by ${esc(USER)}</p><table><thead><tr><th>Product</th><th>Code</th><th>Expected</th><th>Received</th><th>Result</th></tr></thead><tbody>${d.lines.map(l=>`<tr><td>${esc(l.name)}</td><td>${esc(l.ean)}</td><td>${l.expected}</td><td>${l.received}</td><td>${l.state==='ok'?'OK':l.state==='missing'?'Not received':l.state+' '+Math.abs(l.diff)}</td></tr>`).join('')}${d.extra.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.ean)}</td><td>0</td><td>${x.received}</td><td>Unexpected</td></tr>`).join('')}</tbody></table><p><b>Total:</b> ${d.received} of ${d.expected} units received.</p><div class="sig"><div>Prepared by</div><div>Checked by</div><div>Date</div></div>`;
 document.body.classList.add('pm');window.print()}
<<<<<<< HEAD
/* notifications */
let NOTES=[];
const bellSet=n=>{const e=$('#bellc');e.hidden=!n;e.textContent=n>99?'99+':n};
async function loadBell(){try{NOTES=await api('/notifications');bellSet(NOTES.filter(n=>!n.read).length)}catch{}}
function drawNl(){$('#nlist').innerHTML=NOTES.map(n=>`<button class="it${n.read?'':' un'}" data-id="${n.id}" data-ref="${esc(n.ref)}">${esc(n.title)}<small>${esc(n.body||'')} · ${ago(n.ts)}</small></button>`).join('')||empty('No notifications yet.')}
$('#bell').onclick=e=>{e.stopPropagation();$('#am').hidden=true;const open=$('#nl').hidden;$('#nl').hidden=!open;if(open)drawNl()};
document.addEventListener('click',e=>{if(!e.target.closest('#nl'))$('#nl').hidden=true});
$('#nlist').onclick=async e=>{const b=e.target.closest('button.it');if(!b)return;$('#nl').hidden=true;try{await api('/notifications/read','POST',{ids:[+b.dataset.id]})}catch{}const n=NOTES.find(x=>x.id==b.dataset.id);if(n)n.read=1;bellSet(NOTES.filter(x=>!x.read).length);const m=/^TCK-(\d+)$/.exec(b.dataset.ref);if(m){go('tk');openTk(+m[1])}};
$('#nread').onclick=async()=>{try{await api('/notifications/read','POST',{all:true});NOTES.forEach(n=>n.read=1);bellSet(0);drawNl()}catch{}};
/* tickets */
let curTk=null,TKM=null,tkT;
const TL={open:'Open',in_progress:'In progress',waiting:'Waiting for requester',resolved:'Resolved',closed:'Closed'},TC={open:'warn',in_progress:'info2',waiting:'warn',resolved:'ok',closed:'mutd'},PC={urgent:'error',high:'warn',normal:'mutd',low:'mutd'},PRIS=[['low','Low'],['normal','Normal'],['high','High'],['urgent','Urgent']];
async function loadTk(){$('#tkdet').hidden=true;$('#tklist').hidden=false;const staff=can(3);if(TKM===null)TKM=staff?'all':'mine';$('#tkseg').hidden=!staff;$$('#tkseg button').forEach(b=>b.classList.toggle('on',b.dataset.m===TKM));
 const q=new URLSearchParams({status:$('#tks').value,q:$('#tkq').value.trim()});if(TKM==='mine')q.set('mine','1');const rows=await api('/tickets?'+q);
 $('#tkb').innerHTML=rows.map(t=>`<tr data-id="${t.id}" tabindex="0"><td><b>${esc(t.title)}</b><small class="c">${t.code} · ${esc(t.category)}${staff&&TKM==='all'?' · '+esc(t.requester):''}</small></td><td><span class="tag ${TC[t.status]}">${TL[t.status]}</span></td><td><span class="tag ${PC[t.priority]}">${t.priority}</span></td><td>${esc(t.assignee||'-')}</td><td>${ago(t.updated_at)}</td></tr>`).join('')||`<tr><td colspan=5>${empty(TKM==='mine'?'You have not raised any tickets. Use + New ticket if something is wrong.':'No tickets match.')}</td></tr>`}
$('#tkseg').onclick=e=>{const b=e.target.closest('button');if(b){TKM=b.dataset.m;loadTk()}};$('#tks').onchange=loadTk;$('#tkq').oninput=()=>{clearTimeout(tkT);tkT=setTimeout(loadTk,300)};
$('#tkb').onclick=e=>{const r=e.target.closest('tr[data-id]');r&&openTk(+r.dataset.id)};$('#tkb').onkeydown=e=>{if(e.key==='Enter'){const r=e.target.closest('tr[data-id]');r&&openTk(+r.dataset.id)}};
$('#tkn').onclick=()=>{drawer('New ticket',`<form id="tf" class="fm"><label>What is the problem?<input id="t_t" required maxlength="120" placeholder="Short summary"></label><div id="t_h"></div><div class="two"><label>Topic<select id="t_c"><option value="device">Device</option><option value="scanning">Scanning</option><option value="stock">Stock</option><option value="account">Account</option><option value="other">Other</option></select></label><label>Priority<select id="t_p"><option value="low">Low</option><option value="normal" selected>Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label></div><label>Details<textarea id="t_b" rows="5" required placeholder="What happened? What did you expect?"></textarea></label><label>Item code (optional)<input id="t_i"></label><div class="fa"><button class="btn">Send ticket</button></div></form>`);
 let tm;$('#t_t').oninput=()=>{clearTimeout(tm);tm=setTimeout(async()=>{const w=$('#t_t').value.trim().split(/\s+/).filter(x=>x.length>3).sort((a,b)=>b.length-a.length)[0];if(!w){$('#t_h').innerHTML='';return}try{const f=(await api('/faqs?q='+encodeURIComponent(w))).slice(0,3);$('#t_h').innerHTML=f.length?'<b class="mut">These answers may help:</b>'+f.map(x=>`<details><summary>${esc(x.question)}</summary><div class="ans">${esc(x.answer)}</div></details>`).join(''):''}catch{}},350)};
 $('#tf').onsubmit=async e=>{e.preventDefault();try{const r=await api('/tickets','POST',{title:$('#t_t').value,body:$('#t_b').value,category:$('#t_c').value,priority:$('#t_p').value,item_ean:$('#t_i').value});closeDr();toast('Ticket '+r.code+' sent');openTk(r.id)}catch{}}};
async function openTk(id){const d=await api('/tickets/'+id),staff=can(3);curTk=d;let ppl=[];if(staff){try{ppl=await api('/staff')}catch{}}
 $('#tklist').hidden=true;$('#tkdet').hidden=false;const sel=(i,o,v)=>`<select id="${i}">${o.map(([k,l])=>`<option value="${k}"${k===v?' selected':''}>${l}</option>`).join('')}</select>`;
 $('#tkdet').innerHTML=`<div class="card"><button class="lnk" id="tkb2">← All tickets</button><div class="rowh" style="margin-top:6px"><h2 style="margin:0">${esc(d.title)}</h2><span class="btns"><span class="tag ${TC[d.status]}">${TL[d.status]}</span><span class="tag ${PC[d.priority]}">${d.priority}</span></span></div>
 <div class="tk-meta"><span class="c">${d.code}</span><span>Raised by ${esc(d.requester)}</span><span>${new Date(d.created_at).toLocaleString()}</span><span>Topic: ${esc(d.category)}</span>${d.item_ean?`<span>Item: <span class="c">${esc(d.item_ean)}</span></span>`:''}<span>Assigned to: ${esc(d.assignee||'nobody yet')}</span></div><div class="tkbody">${esc(d.body)}</div>
 ${staff?`<div class="tkc"><label>Status${sel('k_s',Object.entries(TL),d.status)}</label><label>Priority${sel('k_p',PRIS,d.priority)}</label><label>Assigned to<select id="k_a"><option value="">Nobody</option>${ppl.map(p=>`<option${p.username===d.assignee?' selected':''}>${esc(p.username)}</option>`).join('')}</select></label></div><button class="btn sm" id="k_save">Save changes</button>`:''}
 <h2 style="margin-top:18px">Conversation</h2><div class="tl">${d.notes.map(n=>n.kind==='comment'?`<div class="msg${n.internal?' int':''}${LVL[n.role]>=3?' staff':''}"><b>${esc(n.user)}</b><small>${LVL[n.role]>=3?'staff':'requester'}${n.internal?' · internal note':''} · ${new Date(n.ts).toLocaleString()}</small><p>${esc(n.body)}</p></div>`:`<div class="sys">${esc(n.body)} · ${ago(n.ts)}</div>`).join('')}</div>
 ${d.status!=='closed'?`<form id="k_f" class="fm"><textarea id="k_b" rows="3" required placeholder="Write a reply"></textarea><div class="fa"><button class="btn">Send reply</button>${staff?'<label class="chk"><input type="checkbox" id="k_i"> Internal note (only staff see it)</label>':''}</div></form>`:''}
 <div class="btns" style="margin-top:12px">${!staff&&['resolved','closed'].includes(d.status)?'<button class="btn g sm" id="k_re">Reopen</button>':''}${!staff&&d.status!=='closed'?'<button class="btn g sm dng" id="k_wd">Withdraw ticket</button>':''}</div></div>`;
 const act=async(m,b,msg)=>{try{await api('/tickets/'+id+m,b.method||'POST',b.body);toast(msg);openTk(id)}catch{}};
 $('#tkb2').onclick=()=>loadTk();
 if($('#k_save'))$('#k_save').onclick=()=>act('',{method:'PUT',body:{status:$('#k_s').value,priority:$('#k_p').value,assignee:$('#k_a').value}},'Ticket updated');
 if($('#k_f'))$('#k_f').onsubmit=e=>{e.preventDefault();act('/comments',{body:{body:$('#k_b').value,internal:!!($('#k_i')&&$('#k_i').checked)}},'Reply sent')};
 if($('#k_re'))$('#k_re').onclick=()=>act('',{method:'PUT',body:{status:'open'}},'Ticket reopened');
 if($('#k_wd'))$('#k_wd').onclick=()=>confirm('Withdraw this ticket? It will be closed.')&&act('',{method:'PUT',body:{status:'closed'}},'Ticket closed')}
/* FAQs */
async function loadFaq(){$('#fn').hidden=!can(3);const q=$('#fq').value.trim(),c=$('#fc').value,rows=await api('/faqs?'+new URLSearchParams({q,category:c}));
 if(!c&&!q)$('#fc').innerHTML='<option value="">All topics</option>'+[...new Set(rows.map(f=>f.category))].map(x=>`<option>${esc(x)}</option>`).join('');
 let last='';$('#fl').innerHTML=rows.map(f=>{const h=f.category!==last?(last=f.category,`<div class="fcat">${esc(f.category)}</div>`):'';return h+`<details class="fqi" data-id="${f.id}"><summary>${esc(f.question)}${f.published?'':' <span class="tag warn">draft</span>'}</summary><div class="ans">${esc(f.answer)}</div><div class="btns"><span class="mut">Was this helpful?</span><button class="btn g sm" data-v="1">Yes</button><button class="btn g sm" data-v="0">No</button>${can(3)?'<button class="btn g sm" data-e="1">Edit</button>':''}${can(4)?'<button class="btn g sm dng" data-d="1">Delete</button>':''}</div></details>`}).join('')||empty('No answers match. Try other words, or raise a ticket.');FAQS=rows}
let FAQS=[],fqT;$('#fq').oninput=()=>{clearTimeout(fqT);fqT=setTimeout(loadFaq,300)};$('#fc').onchange=loadFaq;$('#fgo').onclick=()=>{go('tk');$('#tkn').click()};
function faqForm(f){drawer(f?'Edit FAQ':'Add FAQ',`<form id="ff" class="fm"><label>Topic<input id="q_c" value="${esc(f?f.category:'General')}" required></label><label>Question<input id="q_q" value="${esc(f?f.question:'')}" required></label><label>Answer<textarea id="q_a" rows="6" required>${esc(f?f.answer:'')}</textarea></label><label class="chk"><input type="checkbox" id="q_p"${!f||f.published?' checked':''}> Published (visible to everyone)</label><div class="fa"><button class="btn">Save</button></div></form>`);
 $('#ff').onsubmit=async e=>{e.preventDefault();const b={category:$('#q_c').value,question:$('#q_q').value,answer:$('#q_a').value,published:$('#q_p').checked};try{await api(f?'/faqs/'+f.id:'/faqs',f?'PUT':'POST',b);closeDr();toast('FAQ saved');loadFaq()}catch{}}}
$('#fn').onclick=()=>faqForm(null);
$('#fl').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const id=+b.closest('details').dataset.id,f=FAQS.find(x=>x.id===id);
 if(b.dataset.v!==undefined){try{await api('/faqs/'+id+'/vote','POST',{helpful:b.dataset.v==='1'});toast('Thanks for the feedback')}catch{}}
 else if(b.dataset.e)faqForm(f);else if(b.dataset.d&&confirm('Delete this FAQ?')){try{await api('/faqs/'+id,'DELETE');toast('FAQ deleted');loadFaq()}catch{}}};
=======
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
/* stream + boot */
function stream(){ES&&ES.close();ES=new EventSource('/api/stream?token='+T);const c=$('#conn');
 ES.onopen=()=>{c.className='pill live';c.lastChild.textContent='Live'};ES.onerror=()=>{c.className='pill wait';c.lastChild.textContent='Reconnecting'};
 ES.onmessage=m=>{const o=JSON.parse(m.data);
<<<<<<< HEAD
  if(o.type==='notify'){NOTES.unshift(o.n);bellSet(NOTES.filter(x=>!x.read).length);toast(o.n.title);if(cur==='dash')soon();if(cur==='tk'){if(curTk&&!$('#tkdet').hidden&&curTk.code===o.n.ref)openTk(curTk.id);else loadTk()}}
=======
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
  if(o.type==='review'){badge();if(cur==='rev')loadRev();if(cur==='dash')soon()}
  if(o.type==='scan'){if(o.s.status!=='ok'){badge();if(cur==='rev')loadRev()}scans.unshift(o.s);if(cur==='live')drawScans();if(cur==='dash')soon();if(cur==='inv'&&$('#dr').hidden)loadInv();if(o.s.device!==$('#sd').value)toast(`${o.s.device}: ${o.s.name||o.s.ean} (${o.s.qty>0?'+':''}${o.s.qty})`)}
  if(o.type==='event'){evs.unshift(o.e);if(cur==='tr')drawEvs();if(o.e.level==='error')toast('Error: '+o.e.msg)}}}
async function boot(){try{const m=await api('/me');ROLE=m.role;USER=m.user;localStorage.n=USER}catch{return}
 $('#login').style.display='none';$('#app').style.display='grid';$('#wl').textContent='Welcome back, '+USER;$('#av').textContent=USER.slice(0,2).toUpperCase();$('#amn').textContent=USER;$('#amr').textContent=ROLE;
 $('#nav').innerHTML='<b class="lg">RFID Inventory</b>'+VIEWS.filter(v=>can(v[2])).map(v=>`<button data-v="${v[0]}" title="${v[1]}" aria-label="${v[1]}">${ic(v[0])}<span>${v[1]}</span></button>`).join('')+'<button data-out class="so" title="Sign out" aria-label="Sign out">'+ic('out')+'<span>Sign out</span></button>';
<<<<<<< HEAD
 $('#ad').hidden=!can(3);$('#lb').hidden=!can(4);$('#dll').hidden=!can(4);loadCat();badge();loadBell();stream();go(localStorage.v||'dash')}
=======
 $('#ad').hidden=!can(3);$('#lb').hidden=!can(4);$('#dll').hidden=!can(4);loadCat();badge();stream();go(localStorage.v||'dash')}
>>>>>>> 27e0436518c25fcacd804f079cd2753a658f836a
if(T)boot();
