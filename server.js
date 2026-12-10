const express=require('express'),Database=require('better-sqlite3'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),crypto=require('crypto');
const PORT=process.env.PORT||3000,SECRET=process.env.JWT_SECRET||crypto.randomBytes(32).toString('hex'),AUTO=process.env.AUTO_APPROVE==='1';
const LV={viewer:1,operator:2,supervisor:3,manager:4,superadmin:5};
const db=new Database(process.env.DB_PATH||'data.db');
require('./tickets')(app, { db, auth });
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,username TEXT UNIQUE,hash TEXT,role TEXT DEFAULT 'operator');
CREATE TABLE IF NOT EXISTS items(ean TEXT PRIMARY KEY,name TEXT DEFAULT '',qty INTEGER DEFAULT 0,location TEXT DEFAULT '',updated_at TEXT);
CREATE TABLE IF NOT EXISTS scans(id INTEGER PRIMARY KEY,ts TEXT,ean TEXT,qty INTEGER,device TEXT,status TEXT,user TEXT,note TEXT);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,ts TEXT,level TEXT,step TEXT,msg TEXT,device TEXT);
CREATE TABLE IF NOT EXISTS catalog(kind TEXT,category TEXT DEFAULT '',value TEXT,UNIQUE(kind,category,value));
CREATE TABLE IF NOT EXISTS devices(id INTEGER PRIMARY KEY AUTOINCREMENT,code TEXT UNIQUE,dkey TEXT UNIQUE,name TEXT,serial TEXT DEFAULT '',mac TEXT DEFAULT '',location TEXT DEFAULT '',status TEXT DEFAULT 'pending',first_seen TEXT,last_seen TEXT,reg_by TEXT);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,ts TEXT,user TEXT,role TEXT,action TEXT,entity TEXT,ref TEXT,detail TEXT,device_code TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS manifests(id INTEGER PRIMARY KEY AUTOINCREMENT,ref TEXT UNIQUE,title TEXT DEFAULT '',kind TEXT,status TEXT DEFAULT 'open',created_by TEXT,created_at TEXT,closed_at TEXT,closed_by TEXT);
CREATE TABLE IF NOT EXISTS manifest_lines(id INTEGER PRIMARY KEY,manifest_id INTEGER,ean TEXT,expected INTEGER,name TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,body TEXT,category TEXT DEFAULT 'other',priority TEXT DEFAULT 'normal',status TEXT DEFAULT 'open',requester TEXT,assignee TEXT DEFAULT '',item_ean TEXT DEFAULT '',device_code TEXT DEFAULT '',created_at TEXT,updated_at TEXT,resolved_at TEXT,closed_at TEXT);
CREATE TABLE IF NOT EXISTS ticket_notes(id INTEGER PRIMARY KEY AUTOINCREMENT,ticket_id INTEGER,ts TEXT,user TEXT,role TEXT,kind TEXT,body TEXT,internal INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS faqs(id INTEGER PRIMARY KEY AUTOINCREMENT,category TEXT DEFAULT 'General',question TEXT,answer TEXT,sort INTEGER DEFAULT 0,published INTEGER DEFAULT 1,helpful INTEGER DEFAULT 0,unhelpful INTEGER DEFAULT 0,updated_by TEXT,updated_at TEXT);
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY AUTOINCREMENT,user TEXT,ts TEXT,kind TEXT,ref TEXT,title TEXT,body TEXT,read INTEGER DEFAULT 0);`);
const addCol=(t,c,d)=>{if(!db.prepare(`SELECT 1 FROM pragma_table_info('${t}') WHERE name=?`).get(c))db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${d}`)};
['category','subcategory','colour','size'].forEach(c=>addCol('items',c,"TEXT DEFAULT ''"));
[['items','deleted_at','TEXT'],['items','reorder_level','INTEGER DEFAULT 0'],['users','active','INTEGER DEFAULT 1'],['scans','device_code','TEXT'],['scans','mode',"TEXT DEFAULT ''"],['scans','ref',"TEXT DEFAULT ''"],['scans','review',"TEXT DEFAULT ''"],['scans','reviewed_by','TEXT'],['scans','reviewed_at','TEXT'],['scans','review_note','TEXT'],['scans','applied','INTEGER']].forEach(a=>addCol(...a));
db.exec("UPDATE users SET role='superadmin' WHERE role='admin'");
db.exec("UPDATE scans SET review='pending' WHERE status!='ok' AND COALESCE(review,'')=''");
if(!db.prepare('SELECT 1 FROM catalog').get()){const ins=db.prepare('INSERT OR IGNORE INTO catalog(kind,category,value) VALUES(?,?,?)');
  for(const[c,subs]of Object.entries({Electronics:['Mobiles','Accessories','Audio'],Apparel:['Men','Women','Kids'],General:['Other']})){ins.run('category','',c);subs.forEach(x=>ins.run('subcategory',c,x))}
  ['Black','White','Grey','Red','Blue','Green'].forEach(v=>ins.run('colour','',v));['XS','S','M','L','XL','Free size'].forEach(v=>ins.run('size','Apparel',v))}
if(!db.prepare('SELECT 1 FROM users').get()){
  const u=process.env.ADMIN_USER||'admin',p=process.env.ADMIN_PASS||crypto.randomBytes(6).toString('hex');
  db.prepare('INSERT INTO users(username,hash,role) VALUES(?,?,?)').run(u,bcrypt.hashSync(p,10),'superadmin');
  console.log(`\n[setup] superadmin created -> user: ${u}  password: ${p}\n`);
}
if(!db.prepare('SELECT 1 FROM faqs').get()){const ins=db.prepare('INSERT INTO faqs(category,question,answer,sort,updated_at) VALUES(?,?,?,?,?)');[
 ['Devices','Why does my scan say my device is waiting for approval?','A new device must be approved by a manager or superadmin before its scans are stored. Ask them to open Devices and press Approve. Scans from a pending device are not saved, so scan again after approval.'],
 ['Devices','How do I rename my device?','In the app: Settings, then This device. In the web app a manager can edit the name in Devices. Names must be unique. The device keeps its ID when renamed.'],
 ['Scanning','What does "flagged for review" mean?','The scan is stored but marked for a supervisor. This happens when the check digit is wrong, when a removal is larger than the stock (stock is set to 0), or when a new item was created without a name. A supervisor opens Review and approves, corrects or rejects it. Rejecting reverses the stock change.'],
 ['Scanning','What is the difference between Inward, Outward and Adjust?','Inward adds stock (receiving). Outward removes stock (dispatch). Adjust applies exactly the quantity you type, positive or negative, for corrections.'],
 ['Scanning','Why am I asked for product details when I scan a code?','The system has not seen that code before, so it needs a name. Category, subcategory, colour and size are optional. The colour and size choices depend on the category you pick.'],
 ['Scanning','My scans are not appearing. What should I check?','If you are offline, scans are saved on the device and uploaded when the connection returns. Check the number of waiting scans. If the device is pending or blocked, the server refuses uploads. If the problem continues, raise a ticket under Scanning.'],
 ['Manifests','How do I scan against a manifest?','Open the manifest and press Scan against this, or choose it under More on the scan screen. The reference and mode fill in automatically. Progress shows on the manifest. Scans with the same reference and mode count towards it.'],
 ['Account','I forgot my password. What now?','Only a manager or superadmin can reset a password, from the Users screen. If you cannot reach one, raise a ticket under Account.'],
 ['Stock','Why is a stock number different from my count?','Check Review for scans that are waiting, deleted items, and scans made in a different mode. If it still differs, raise a ticket under Stock with the item code and what you counted.']
].forEach((f,i)=>ins.run(f[0],f[1],f[2],i,new Date().toISOString()))}
for(const spec of String(process.env.SEED_USERS||'').split(',').map(x=>x.trim()).filter(Boolean)){const[u,p,r='operator']=spec.split(':');   // test users: SEED_USERS=operator:Pass1234:operator,viewer:Pass1234:viewer
  if(u&&p&&p.length>=8&&LV[r]&&!db.prepare('SELECT 1 FROM users WHERE username=?').get(u)){db.prepare('INSERT INTO users(username,hash,role) VALUES(?,?,?)').run(u,bcrypt.hashSync(p,10),r);console.log(`[setup] test user created: ${u} (${r})`)}}
const app=express();app.use(express.json({limit:'2mb'}));app.use(express.static(__dirname+'/public'));
const now=()=>new Date().toISOString(),clients=new Set();
const send=o=>{const m=`data:${JSON.stringify(o)}\n\n`;clients.forEach(r=>r.write(m))};
const sendTo=(u,o)=>{const m=`data:${JSON.stringify(o)}\n\n`;clients.forEach(r=>r.uname===u&&r.write(m))};
function notify(users,kind,ref,title,body=''){const ts=now();for(const u of new Set(users.filter(Boolean))){const id=db.prepare('INSERT INTO notifications(user,ts,kind,ref,title,body) VALUES(?,?,?,?,?,?)').run(u,ts,kind,ref,title,String(body).slice(0,200)).lastInsertRowid;sendTo(u,{type:'notify',n:{id,ts,kind,ref,title,body:String(body).slice(0,200),read:0}})}}
const staffUsers=()=>db.prepare("SELECT username FROM users WHERE active=1 AND role IN ('supervisor','manager','superadmin')").all().map(x=>x.username);
function log(level,step,msg,device=''){const e={ts:now(),level,step,msg,device};
  e.id=db.prepare('INSERT INTO events(ts,level,step,msg,device) VALUES(?,?,?,?,?)').run(e.ts,level,step,msg,device).lastInsertRowid;send({type:'event',e});}
function audit(uo,action,entity='',ref='',detail='',dev=''){db.prepare('INSERT INTO audit(ts,user,role,action,entity,ref,detail,device_code) VALUES(?,?,?,?,?,?,?,?)').run(now(),(uo&&uo.u)||'system',(uo&&uo.r)||'',action,entity,String(ref),typeof detail==='string'?detail:JSON.stringify(detail),dev)}
const pickI=i=>i&&{name:i.name,category:i.category,subcategory:i.subcategory,colour:i.colour,size:i.size,qty:i.qty,location:i.location,reorder_level:i.reorder_level};
function newDevice(key,name,status,by){const id=db.prepare('INSERT INTO devices(dkey,name,status,first_seen,last_seen,reg_by) VALUES(?,?,?,?,?,?)').run(key,name,status,now(),now(),by).lastInsertRowid,code='DEV-'+String(id).padStart(4,'0');
  db.prepare('UPDATE devices SET code=? WHERE id=?').run(code,id);return db.prepare('SELECT * FROM devices WHERE id=?').get(id)}
if(!db.prepare('SELECT 1 FROM devices').get())for(const{device}of db.prepare("SELECT DISTINCT device FROM scans WHERE device IS NOT NULL AND device!=''").all())newDevice('name:'+device,device,'approved','migration');
db.exec("UPDATE scans SET device_code=(SELECT code FROM devices WHERE devices.name=scans.device) WHERE device_code IS NULL");
function resolveDevice(b,u){const name=String(b.device||'cli').slice(0,40),key=String(b.device_key||'name:'+name).slice(0,64);let d=db.prepare('SELECT * FROM devices WHERE dkey=?').get(key);
  if(!d){d=newDevice(key,name,AUTO||u.lv>=4?'approved':'pending',u.u);log(d.status==='approved'?'info':'warn','device',`New device ${d.code} "${name}" registered by ${u.u} (${d.status})`,name);audit(u,'device_register','device',d.code,{name,status:d.status},d.code)}
  db.prepare('UPDATE devices SET last_seen=? WHERE id=?').run(now(),d.id);return d}
const gate=(req,b)=>{const d=resolveDevice(b,req.user);return d.status==='approved'?{d}:{d,err:`Device ${d.code} (${d.name}) is ${d.status}. A manager must approve it in Devices.`}};
const tries={};
app.post('/api/login',(req,res)=>{const{username,password}=req.body||{},k=req.ip,t=tries[k]=(tries[k]||[]).filter(x=>Date.now()-x<6e4);
  if(t.length>=8){log('error','auth',`Too many login attempts from ${k}`);return res.status(429).json({error:'Too many attempts. Wait a minute and retry.'})}
  const u=db.prepare('SELECT * FROM users WHERE username=?').get(username||'');
  if(!u||!u.active||!bcrypt.compareSync(password||'',u.hash)){t.push(Date.now());log('warn','auth',`Failed login for "${username}"`);audit({u:String(username||'?')},'login_failed','user',username||'');return res.status(401).json({error:'Wrong username or password.'})}
  log('info','auth',`${u.username} signed in`);audit({u:u.username,r:u.role},'login','user',u.username);
  res.json({token:jwt.sign({u:u.username},SECRET,{expiresIn:'12h'}),user:u.username,role:u.role});});
const auth=(req,res,next)=>{try{const p=jwt.verify((req.headers.authorization||'').slice(7)||req.query.token,SECRET),u=db.prepare('SELECT username,role,active FROM users WHERE username=?').get(p.u);
  if(!u||!u.active)throw 0;req.user={u:u.username,r:u.role,lv:LV[u.role]||0};next()}catch{res.status(401).json({error:'Session expired. Sign in again.'})}};
const need=n=>(req,res,next)=>req.user.lv>=n?next():res.status(403).json({error:'Your role cannot do this.'});
app.get('/api/health',(_,res)=>res.json({ok:true,time:now(),db:true,uptime:process.uptime()}));
app.get('/api/me',auth,(req,res)=>res.json({user:req.user.u,role:req.user.r,level:req.user.lv}));
function checkCode(s){if(!/^\d+$/.test(s))return{ok:true,type:'CODE'};
  if(![8,12,13,14].includes(s.length))return{ok:false,type:'NUM',why:`${s.length} digits is not a valid EAN/UPC length (8, 12, 13, 14)`};
  const d=s.split('').map(Number),c=d.pop();let sum=0;d.reverse().forEach((x,i)=>sum+=x*(i%2?1:3));
  return(10-sum%10)%10===c?{ok:true,type:'GTIN-'+s.length}:{ok:false,type:'GTIN-'+s.length,why:'check digit does not match'};}
function process_scan(uo,b,dev){let{ean,qty=1,location,ts,mode,ref,name,category,subcategory,colour,size}=b;const device=dev.name,steps=[],step=(s,l,m)=>{steps.push({step:s,level:l,msg:m});log(l,s,m,device)};
  ean=String(ean||'').trim();qty=parseInt(qty)||1;ref=String(ref||'').slice(0,60);
  if(!ean||ean.length>64){step('validate','error','Empty or too long (max 64 chars). Nothing stored.');return{ok:false,steps}}
  mode=mode==='adjust'?'adjust':mode==='inward'?(qty=Math.abs(qty),'inward'):mode==='outward'?(qty=-Math.abs(qty),'outward'):(qty<0?'outward':'inward');
  step('receive','info',`Got "${ean}" ${mode} x${Math.abs(qty)} from ${device} (${dev.code})`);
  const c=checkCode(ean);let status='ok',note='';
  if(c.ok)step('validate','info',`Format OK (${c.type})`);else{status='warn';note=c.why;step('validate','warn',`${c.why}. Stored anyway, flagged for review.`)}
  let it=db.prepare('SELECT * FROM items WHERE ean=?').get(ean);
  if(it&&it.deleted_at){step('match','error','This item was deleted. A manager can restore it in Inventory (Show deleted).');return{ok:false,steps}}
  const det=Object.fromEntries(Object.entries({name,category,subcategory,colour,size}).map(([k,v])=>[k,String(v||'').trim().slice(0,80)]));
  if(it){step('match','info',`Known item "${it.name||'unnamed'}" (stock ${it.qty})`);
    const fill=Object.keys(det).filter(k=>det[k]&&!it[k]);
    if(fill.length){db.prepare(`UPDATE items SET ${fill.map(k=>k+'=?').join(',')} WHERE ean=?`).run(...fill.map(k=>det[k]),ean);step('match','info','Filled missing details: '+fill.join(', '));audit(uo,'item_edit','item',ean,{filled:fill.map(k=>[k,det[k]])},dev.code)}}
  else{db.prepare('INSERT INTO items(ean,name,qty,location,category,subcategory,colour,size,updated_at) VALUES(?,?,0,?,?,?,?,?,?)').run(ean,det.name,location||'',det.category,det.subcategory,det.colour,det.size,now());it={qty:0};audit(uo,'item_create','item',ean,det,dev.code);if(!det.name){status='warn';note=note||'new item without a name'}
    step('match',det.name?'info':'warn',det.name?`New item created: ${det.name}${det.category?' ('+det.category+(det.subcategory?' > '+det.subcategory:'')+')':''}`:'New code, item created without a name. Add details in Inventory.')}
  let nq=it.qty+qty;if(nq<0){step('stock','warn',`Removal of ${-qty} exceeds stock ${it.qty}. Clamped to 0.`);nq=0;status='warn';note=note||'removal exceeded stock'}
  db.prepare('UPDATE items SET qty=?,updated_at=?'+(location?',location=?':'')+' WHERE ean=?').run(...[nq,now()].concat(location?[location]:[],[ean]));
  step('store','info',`Stock ${it.qty} -> ${nq}`);
  const id=db.prepare('INSERT INTO scans(ts,ean,qty,device,status,user,note,device_code,mode,ref,review,applied) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(ts||now(),ean,qty,device,status,uo.u,note,dev.code,mode,ref,status==='ok'?'':'pending',nq-it.qty).lastInsertRowid;
  audit(uo,'scan_'+mode,'item',ean,{qty,before:it.qty,after:nq,ref,status},dev.code);
  send({type:'scan',s:{id,ts:ts||now(),ean,qty,device,status,note,name:(db.prepare('SELECT name FROM items WHERE ean=?').get(ean)||{}).name||''}});step('done','info','Acknowledged to device');
  return{ok:true,status,stock:nq,steps};}
app.post('/api/scan',auth,need(2),(req,res)=>{const b=req.body||{},g=gate(req,b);
  if(g.err){log('error','device',g.err,g.d.name);audit(req.user,'scan_rejected','device',g.d.code,{ean:b.ean,status:g.d.status},g.d.code);return res.json({ok:false,steps:[{step:'device',level:'error',msg:g.err}]})}
  res.json(process_scan(req.user,b,g.d))});
app.post('/api/upload',auth,need(2),(req,res)=>{const{scans=[]}=req.body||{},g=gate(req,req.body||{});
  if(g.err){log('error','device',g.err,g.d.name);audit(req.user,'scan_rejected','device',g.d.code,{batch:scans.length,status:g.d.status},g.d.code);return res.status(403).json({error:g.err})}
  log('info','upload',`${g.d.name} uploading ${scans.length} reads`,g.d.name);
  const r=scans.map(s=>process_scan(req.user,s,g.d)),bad=r.filter(x=>!x.ok||x.status!=='ok').length;
  log(bad?'warn':'info','upload',`Batch finished: ${r.length-bad} clean, ${bad} need review`,g.d.name);res.json({received:r.length,needs_review:bad})});
app.get('/api/items',auth,(req,res)=>res.json(db.prepare(`SELECT * FROM items WHERE deleted_at IS ${req.query.deleted==='1'&&req.user.lv>=4?'NOT NULL':'NULL'} ORDER BY updated_at DESC`).all()));
app.get('/api/items/:ean',auth,(req,res)=>{const i=db.prepare('SELECT * FROM items WHERE ean=?').get(req.params.ean);i?res.json(i):res.status(404).json({error:'Not found'})});
app.put('/api/items/:ean',auth,need(3),(req,res)=>{const e=req.params.ean,b=req.body||{},v=['name','qty','location','category','subcategory','colour','size','reorder_level'].map(k=>b[k]??null),before=db.prepare('SELECT * FROM items WHERE ean=?').get(e);
  db.prepare("INSERT INTO items(ean,name,qty,location,category,subcategory,colour,size,reorder_level,updated_at) VALUES(?,COALESCE(?,''),COALESCE(?,0),COALESCE(?,''),COALESCE(?,''),COALESCE(?,''),COALESCE(?,''),COALESCE(?,''),COALESCE(?,0),?) ON CONFLICT(ean) DO UPDATE SET name=COALESCE(?,name),qty=COALESCE(?,qty),location=COALESCE(?,location),category=COALESCE(?,category),subcategory=COALESCE(?,subcategory),colour=COALESCE(?,colour),size=COALESCE(?,size),reorder_level=COALESCE(?,reorder_level),updated_at=?")
   .run(e,...v,now(),...v,now());audit(req.user,before?'item_edit':'item_create','item',e,{before:pickI(before),after:pickI(db.prepare('SELECT * FROM items WHERE ean=?').get(e))});log('info','edit',`${req.user.u} saved ${e}`);res.json({ok:true})});
app.delete('/api/items/:ean',auth,need(4),(req,res)=>{const i=db.prepare('SELECT * FROM items WHERE ean=? AND deleted_at IS NULL').get(req.params.ean);if(!i)return res.status(404).json({error:'Not found'});
  db.prepare('UPDATE items SET deleted_at=? WHERE ean=?').run(now(),i.ean);audit(req.user,'item_delete','item',i.ean,{before:pickI(i)});log('warn','edit',`${req.user.u} deleted ${i.ean}`);res.json({ok:true})});
app.post('/api/items/bulk',auth,need(4),(req,res)=>{const{action,eans}=req.body||{};
  if(!['delete','restore'].includes(action)||!Array.isArray(eans)||!eans.length||eans.length>1000)return res.status(400).json({error:'Choose 1 to 1000 items.'});let n=0;
  db.transaction(()=>{for(const e of eans.map(String)){const i=db.prepare('SELECT * FROM items WHERE ean=?').get(e);if(!i)continue;
    if(action==='delete'&&!i.deleted_at){db.prepare('UPDATE items SET deleted_at=? WHERE ean=?').run(now(),e);audit(req.user,'item_delete','item',e,{before:pickI(i),bulk:true});n++}
    else if(action==='restore'&&i.deleted_at){db.prepare('UPDATE items SET deleted_at=NULL,updated_at=? WHERE ean=?').run(now(),e);audit(req.user,'item_restore','item',e,{bulk:true});n++}}})();
  log('warn','edit',`${req.user.u} bulk ${action}: ${n} item(s)`);res.json({ok:true,count:n})});
app.post('/api/items/:ean/restore',auth,need(4),(req,res)=>{db.prepare('UPDATE items SET deleted_at=NULL,updated_at=? WHERE ean=?').run(now(),req.params.ean);audit(req.user,'item_restore','item',req.params.ean);log('info','edit',`${req.user.u} restored ${req.params.ean}`);res.json({ok:true})});
const catalog=()=>{const r=db.prepare('SELECT * FROM catalog ORDER BY rowid').all(),o={categories:{},colours:[],sizes:[],byCategory:{}};
  r.filter(x=>x.kind==='category').forEach(x=>o.categories[x.value]=[]);r.filter(x=>x.kind==='subcategory').forEach(x=>(o.categories[x.category]||(o.categories[x.category]=[])).push(x.value));
  for(const x of r.filter(y=>y.kind==='colour'||y.kind==='size')){const k=x.kind==='colour'?'colours':'sizes';if(!x.category)o[k].push(x.value);else((o.byCategory[x.category]||(o.byCategory[x.category]={colours:[],sizes:[]}))[k]).push(x.value)}return o};
app.get('/api/catalog',auth,(_,res)=>res.json(catalog()));
app.post('/api/catalog',auth,need(4),(req,res)=>{const{kind,category='',value}=req.body||{},v=String(value||'').trim();
  if(!['category','subcategory','colour','size'].includes(kind)||!v||v.length>40)return res.status(400).json({error:'Enter a value of 1 to 40 characters.'});
  if((kind==='subcategory'||(category&&(kind==='colour'||kind==='size')))&&!db.prepare("SELECT 1 FROM catalog WHERE kind='category' AND value=?").get(category))return res.status(400).json({error:'Pick a category first.'});
  db.prepare('INSERT OR IGNORE INTO catalog(kind,category,value) VALUES(?,?,?)').run(kind,kind==='category'?'':category,v);audit(req.user,'catalog_add',kind,v,{category});log('info','catalog',`${req.user.u} added ${kind} "${v}"`);res.json(catalog())});
app.post('/api/catalog/remove',auth,need(4),(req,res)=>{const{kind,category='',value}=req.body||{};
  if(kind==='category')db.prepare("DELETE FROM catalog WHERE (kind='category' AND value=?) OR (kind IN ('subcategory','colour','size') AND category=?)").run(value,value);
  else db.prepare('DELETE FROM catalog WHERE kind=? AND category=? AND value=?').run(kind,kind==='category'?'':category,value);
  audit(req.user,'catalog_remove',kind,value,{category});log('warn','catalog',`${req.user.u} removed ${kind} "${value}"`);res.json(catalog())});
app.get('/api/scans',auth,(_,res)=>res.json(db.prepare('SELECT s.*,i.name FROM scans s LEFT JOIN items i ON i.ean=s.ean ORDER BY s.id DESC LIMIT 200').all()));
app.get('/api/events',auth,(_,res)=>res.json(db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 300').all()));
const DC='d.id,d.code,d.name,d.serial,d.mac,d.location,d.status,d.first_seen,d.last_seen,d.reg_by';
app.get('/api/device',auth,(req,res)=>{const d=db.prepare(`SELECT ${DC} FROM devices d WHERE d.dkey=?`).get(String(req.query.key||''));d?res.json(d):res.status(404).json({error:'This device registers on its first scan.'})});
app.put('/api/device',auth,(req,res)=>{const b=req.body||{},name=String(b.name||'').trim().slice(0,40),d=db.prepare('SELECT * FROM devices WHERE dkey=?').get(String(b.key||''));
  if(!d)return res.status(404).json({error:'This device registers on its first scan.'});if(d.status==='blocked')return res.status(403).json({error:'This device is blocked.'});if(!name)return res.status(400).json({error:'Enter a name.'});
  if(db.prepare('SELECT 1 FROM devices WHERE lower(name)=lower(?) AND id!=?').get(name,d.id))return res.status(409).json({error:'Another device already uses that name.'});
  db.transaction(()=>{db.prepare('UPDATE devices SET name=? WHERE id=?').run(name,d.id);db.prepare('UPDATE scans SET device=? WHERE device_code=?').run(name,d.code)})();
  audit(req.user,'device_edit','device',d.code,{before:{name:d.name},after:{name},self:true},d.code);log('info','device',`${d.code} renamed "${d.name}" to "${name}" by ${req.user.u}`,name);res.json({ok:true,name})});
app.get('/api/devices',auth,(_,res)=>res.json(db.prepare(`SELECT ${DC},(SELECT COUNT(*) FROM scans s WHERE s.device_code=d.code) scans,(SELECT COUNT(*) FROM scans s WHERE s.device_code=d.code AND s.status!='ok') flagged FROM devices d ORDER BY d.last_seen DESC`).all()));
app.put('/api/devices/:id',auth,need(4),(req,res)=>{const b=req.body||{},d=db.prepare('SELECT * FROM devices WHERE id=?').get(req.params.id);if(!d)return res.status(404).json({error:'Not found'});
  if(b.status&&!['approved','pending','blocked'].includes(b.status))return res.status(400).json({error:'Bad status.'});
  const f=['name','serial','mac','location','status'],v=f.map(k=>b[k]===undefined?null:String(b[k]).trim().slice(0,60));
  db.prepare(`UPDATE devices SET ${f.map(k=>k+'=COALESCE(?,'+k+')').join(',')} WHERE id=?`).run(...v,d.id);
  audit(req.user,b.status&&b.status!==d.status?'device_'+b.status:'device_edit','device',d.code,{before:{name:d.name,serial:d.serial,mac:d.mac,location:d.location,status:d.status},after:b},d.code);res.json({ok:true})});
app.get('/api/dashboard',auth,(req,res)=>{const tz=parseInt(req.query.tz)||0,mod=`${-tz>=0?'+':''}${-tz} minutes`,g=(x,...a)=>db.prepare(x).get(...a),q=(x,...a)=>db.prepare(x).all(...a),
  loc=ms=>new Date(Date.now()-tz*6e4-ms).toISOString().slice(0,10),today=loc(0),since=loc(6*864e5),tot=g('SELECT COUNT(*) n,COALESCE(SUM(qty),0) q FROM items WHERE deleted_at IS NULL');
  res.json({items:tot.n,units:tot.q,today:g('SELECT COUNT(*) n FROM scans WHERE date(ts,?)=?',mod,today).n,flagged:g("SELECT COUNT(*) n FROM scans WHERE review='pending'").n,
   tickets:{open:g("SELECT COUNT(*) n FROM tickets WHERE status IN ('open','in_progress','waiting')").n,unassigned:g("SELECT COUNT(*) n FROM tickets WHERE status IN ('open','in_progress','waiting') AND COALESCE(assignee,'')=''").n,mine:g("SELECT COUNT(*) n FROM tickets WHERE requester=? AND status IN ('open','in_progress','waiting')",req.user.u).n},devices:{active:g("SELECT COUNT(*) n FROM devices WHERE status='approved' AND last_seen>?",new Date(Date.now()-3e5).toISOString()).n,pending:g("SELECT COUNT(*) n FROM devices WHERE status='pending'").n,total:g('SELECT COUNT(*) n FROM devices').n},
   byCategory:q("SELECT COALESCE(NULLIF(category,''),'Uncategorised') name,COUNT(*) items,SUM(qty) qty FROM items WHERE deleted_at IS NULL GROUP BY name ORDER BY qty DESC LIMIT 8"),
   daily:q("SELECT date(ts,?) day,COUNT(*) scans,SUM(CASE WHEN qty>0 THEN qty ELSE 0 END) inward,SUM(CASE WHEN qty<0 THEN -qty ELSE 0 END) outward FROM scans WHERE date(ts,?)>=? GROUP BY day ORDER BY day",mod,mod,since),
   top:q("SELECT s.ean,COALESCE(NULLIF(i.name,''),s.ean) name,COUNT(*) scans FROM scans s LEFT JOIN items i ON i.ean=s.ean WHERE date(s.ts,?)>=? GROUP BY s.ean ORDER BY scans DESC LIMIT 5",mod,since),
   low:q("SELECT ean,COALESCE(NULLIF(name,''),ean) name,qty,reorder_level FROM items WHERE deleted_at IS NULL AND reorder_level>0 AND qty<=reorder_level ORDER BY qty LIMIT 8"),
   recent:q("SELECT s.ts,s.ean,s.qty,s.status,s.mode,s.device,COALESCE(NULLIF(i.name,''),s.ean) name FROM scans s LEFT JOIN items i ON i.ean=s.ean ORDER BY s.id DESC LIMIT 8")})});
app.get('/api/stats',auth,(_,res)=>res.json({items:db.prepare('SELECT COUNT(*) n,COALESCE(SUM(qty),0) q FROM items WHERE deleted_at IS NULL').get(),today:db.prepare('SELECT COUNT(*) n FROM scans WHERE ts>=?').get(now().slice(0,10)).n,flagged:db.prepare("SELECT COUNT(*) n FROM scans WHERE review='pending'").get().n,live:clients.size}));
app.get('/api/export.csv',auth,(_,res)=>{const q=s=>`"${String(s??'').replace(/"/g,'""')}"`;
  res.type('text/csv').send('ean,name,category,subcategory,colour,size,qty,location,updated_at\n'+db.prepare('SELECT * FROM items WHERE deleted_at IS NULL').all().map(i=>[i.ean,i.name,i.category,i.subcategory,i.colour,i.size,i.qty,i.location,i.updated_at].map(q).join(',')).join('\n'))});
app.get('/api/audit',auth,need(4),(req,res)=>{const a=String(req.query.action||''),u=String(req.query.user||'');res.json(db.prepare("SELECT * FROM audit WHERE (?='' OR action=?) AND (?='' OR user=?) ORDER BY id DESC LIMIT 300").all(a,a,u,u))});
app.get('/api/audit.csv',auth,need(4),(_,res)=>{const q=s=>`"${String(s??'').replace(/"/g,'""')}"`;
  res.type('text/csv').send('ts,user,role,action,entity,ref,device,detail\n'+db.prepare('SELECT * FROM audit ORDER BY id DESC').all().map(a=>[a.ts,a.user,a.role,a.action,a.entity,a.ref,a.device_code,a.detail].map(q).join(',')).join('\n'))});
app.get('/api/users',auth,need(4),(_,res)=>res.json(db.prepare('SELECT id,username,role,active FROM users ORDER BY id').all()));
const canSet=(a,role)=>!!LV[role]&&(a.lv===5||LV[role]<a.lv);
app.post('/api/users',auth,need(4),(req,res)=>{const{username,password,role='operator'}=req.body||{};
  if(!username||!password||password.length<8)return res.status(400).json({error:'Username and a password of 8+ characters required.'});
  if(!canSet(req.user,role))return res.status(403).json({error:'You can only create users below your own level.'});
  try{db.prepare('INSERT INTO users(username,hash,role) VALUES(?,?,?)').run(username,bcrypt.hashSync(password,10),role);audit(req.user,'user_create','user',username,{role});log('info','users',`${req.user.u} created ${username} (${role})`);res.json({ok:true})}
  catch{res.status(409).json({error:'Username already exists.'})}});
app.put('/api/users/:id',auth,need(4),(req,res)=>{const t=db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id),a=req.user,b=req.body||{};if(!t)return res.status(404).json({error:'Not found'});
  if(t.username===a.u&&(b.role!==undefined||b.active!==undefined))return res.status(400).json({error:'You cannot change your own role or status.'});
  if(!(a.lv===5||(LV[t.role]||0)<a.lv))return res.status(403).json({error:'You can only manage users below your level.'});
  if(b.role!==undefined&&!canSet(a,b.role))return res.status(403).json({error:'You cannot assign that role.'});
  if(b.password!==undefined&&String(b.password).length<8)return res.status(400).json({error:'Password needs 8+ characters.'});
  db.prepare('UPDATE users SET role=COALESCE(?,role),active=COALESCE(?,active),hash=COALESCE(?,hash) WHERE id=?').run(b.role??null,b.active===undefined?null:(b.active?1:0),b.password?bcrypt.hashSync(b.password,10):null,t.id);
  audit(a,'user_edit','user',t.username,{role:b.role,active:b.active,password_reset:!!b.password});log('info','users',`${a.u} edited ${t.username}`);res.json({ok:true})});
const rvq=`SELECT s.*,COALESCE(NULLIF(i.name,''),s.ean) pname FROM scans s LEFT JOIN items i ON i.ean=s.ean`;
app.get('/api/review',auth,need(3),(req,res)=>res.json(db.prepare(`${rvq} WHERE ${req.query.state==='done'?"s.review IN ('approved','rejected','edited')":"s.review='pending'"} ORDER BY s.id DESC LIMIT 200`).all()));
const pend=(id,res)=>{const s=db.prepare('SELECT * FROM scans WHERE id=?').get(id);if(!s){res.status(404).json({error:'Not found'});return null}if(s.review!=='pending'){res.status(400).json({error:'This scan was already reviewed.'});return null}return s};
const note200=b=>String((b||{}).note||'').slice(0,200);
app.post('/api/review/:id/approve',auth,need(3),(req,res)=>{const s=pend(req.params.id,res);if(!s)return;db.prepare("UPDATE scans SET review='approved',reviewed_by=?,reviewed_at=?,review_note=? WHERE id=?").run(req.user.u,now(),note200(req.body),s.id);
  audit(req.user,'review_approve','scan',s.ean,{id:s.id,qty:s.qty,reason:s.note},s.device_code);send({type:'review'});res.json({ok:true})});
app.post('/api/review/:id/reject',auth,need(3),(req,res)=>{const s=pend(req.params.id,res);if(!s)return;
  db.transaction(()=>{db.prepare('UPDATE items SET qty=MAX(0,qty-?),updated_at=? WHERE ean=?').run(s.applied??s.qty,now(),s.ean);db.prepare("UPDATE scans SET review='rejected',reviewed_by=?,reviewed_at=?,review_note=? WHERE id=?").run(req.user.u,now(),note200(req.body),s.id)})();
  audit(req.user,'review_reject','scan',s.ean,{id:s.id,qty:s.qty,reversed:s.applied??s.qty},s.device_code);send({type:'review'});res.json({ok:true})});
app.put('/api/review/:id',auth,need(3),(req,res)=>{const s=pend(req.params.id,res);if(!s)return;const b=req.body||{},ean=String(b.ean||s.ean).trim(),qty=b.qty===undefined?s.qty:parseInt(b.qty,10);
  if(!Number.isInteger(qty))return res.status(400).json({error:'Quantity must be a whole number.'});if(!db.prepare('SELECT 1 FROM items WHERE ean=? AND deleted_at IS NULL').get(ean))return res.status(400).json({error:'Unknown item. Create it in Inventory first.'});
  let after;db.transaction(()=>{db.prepare('UPDATE items SET qty=MAX(0,qty-?),updated_at=? WHERE ean=?').run(s.applied??s.qty,now(),s.ean);const cur=db.prepare('SELECT qty FROM items WHERE ean=?').get(ean).qty;after=Math.max(0,cur+qty);
    db.prepare('UPDATE items SET qty=?,updated_at=? WHERE ean=?').run(after,now(),ean);db.prepare("UPDATE scans SET ean=?,qty=?,applied=?,status='ok',review='edited',reviewed_by=?,reviewed_at=?,review_note=?,note=? WHERE id=?").run(ean,qty,after-cur,req.user.u,now(),note200(b),(s.note?s.note+'; ':'')+'corrected',s.id)})();
  audit(req.user,'review_edit','scan',ean,{id:s.id,before:{ean:s.ean,qty:s.qty},after:{ean,qty,stock:after}},s.device_code);send({type:'review'});res.json({ok:true,stock:after})});
function parseLines(t){const L=String(t||'').split(/\r?\n/).filter(x=>x.trim());if(!L.length)return[];const sp=l=>l.split(',').map(x=>x.trim().replace(/^"|"$/g,''));let ci=0,qi=1,ni=2,i0=0;const h=sp(L[0]).map(x=>x.toLowerCase());
  if(/^(ean|code)$/.test(h[0])){ci=0;qi=h.findIndex(x=>/^(qty|quantity|expected)$/.test(x));ni=h.indexOf('name');i0=1}
  const m=new Map();for(const l of L.slice(i0)){const c=sp(l),e=c[ci];if(!e)continue;const q=parseInt(c[qi],10),o=m.get(e)||{ean:e,expected:0,name:''};o.expected+=q>0?q:1;if(ni>=0&&c[ni])o.name=c[ni];m.set(e,o)}return[...m.values()]}
function recon(m){const lines=db.prepare("SELECT l.ean,l.expected,COALESCE(NULLIF(l.name,''),NULLIF(i.name,''),l.ean) name FROM manifest_lines l LEFT JOIN items i ON i.ean=l.ean WHERE l.manifest_id=? ORDER BY l.id").all(m.id),
  got=Object.fromEntries(db.prepare("SELECT ean,SUM(ABS(qty)) q FROM scans WHERE ref=? AND mode=? AND COALESCE(review,'')!='rejected' GROUP BY ean").all(m.ref,m.kind).map(x=>[x.ean,x.q])),
  out=lines.map(l=>{const r=got[l.ean]||0;return{...l,received:r,diff:r-l.expected,state:r===0?'missing':r<l.expected?'short':r>l.expected?'over':'ok'}}),known=new Set(lines.map(l=>l.ean)),
  extra=Object.entries(got).filter(([e])=>!known.has(e)).map(([ean,q])=>({ean,received:q,name:(db.prepare('SELECT name FROM items WHERE ean=?').get(ean)||{}).name||ean}));
  return{lines:out,extra,expected:out.reduce((a,l)=>a+l.expected,0),received:out.reduce((a,l)=>a+Math.min(l.received,l.expected),0)}}
const mfFind=(id,res)=>{const m=db.prepare('SELECT * FROM manifests WHERE id=?').get(id);if(!m)res.status(404).json({error:'Manifest not found.'});return m};
app.get('/api/manifests',auth,(req,res)=>{const st=req.query.status,ms=st?db.prepare('SELECT * FROM manifests WHERE status=? ORDER BY id DESC LIMIT 200').all(st):db.prepare('SELECT * FROM manifests ORDER BY id DESC LIMIT 200').all();
  res.json(ms.map(m=>{const r=recon(m);return{id:m.id,ref:m.ref,title:m.title,kind:m.kind,status:m.status,created_at:m.created_at,created_by:m.created_by,expected:r.expected,received:r.received,lines:r.lines.length,extra:r.extra.length}}))});
app.get('/api/manifests/:id',auth,(req,res)=>{const m=mfFind(req.params.id,res);if(m)res.json({...m,...recon(m)})});
app.post('/api/manifests',auth,need(3),(req,res)=>{const b=req.body||{},ref=String(b.ref||'').trim(),kind=b.kind==='outward'?'outward':'inward',lines=parseLines(b.csv);
  if(!ref||ref.length>40)return res.status(400).json({error:'Enter a reference of 1 to 40 characters.'});if(!lines.length)return res.status(400).json({error:'No items found. Add rows like: code,quantity,name'});if(lines.length>2000)return res.status(400).json({error:'Too many rows (limit 2000).'});
  try{const id=db.transaction(()=>{const id=db.prepare('INSERT INTO manifests(ref,title,kind,created_by,created_at) VALUES(?,?,?,?,?)').run(ref,String(b.title||'').slice(0,100),kind,req.user.u,now()).lastInsertRowid;const ins=db.prepare('INSERT INTO manifest_lines(manifest_id,ean,expected,name) VALUES(?,?,?,?)');lines.forEach(l=>ins.run(id,l.ean,l.expected,l.name));return id})();
    audit(req.user,'manifest_create','manifest',ref,{kind,lines:lines.length,units:lines.reduce((a,l)=>a+l.expected,0)});log('info','manifest',`${req.user.u} uploaded manifest ${ref} (${lines.length} lines)`);res.json({ok:true,id})}
  catch{res.status(409).json({error:'A manifest with that reference already exists.'})}});
app.post('/api/manifests/:id/close',auth,need(3),(req,res)=>{const m=mfFind(req.params.id,res);if(!m)return;const r=recon(m);db.prepare("UPDATE manifests SET status='closed',closed_at=?,closed_by=? WHERE id=?").run(now(),req.user.u,m.id);
  audit(req.user,'manifest_close','manifest',m.ref,{expected:r.expected,received:r.received,short:r.lines.filter(l=>l.state==='short'||l.state==='missing').length,over:r.lines.filter(l=>l.state==='over').length,unexpected:r.extra.length});res.json({ok:true})});
app.post('/api/manifests/:id/reopen',auth,need(4),(req,res)=>{const m=mfFind(req.params.id,res);if(!m)return;db.prepare("UPDATE manifests SET status='open',closed_at=NULL,closed_by=NULL WHERE id=?").run(m.id);audit(req.user,'manifest_reopen','manifest',m.ref);res.json({ok:true})});
app.delete('/api/manifests/:id',auth,need(4),(req,res)=>{const m=mfFind(req.params.id,res);if(!m)return;db.transaction(()=>{db.prepare('DELETE FROM manifest_lines WHERE manifest_id=?').run(m.id);db.prepare('DELETE FROM manifests WHERE id=?').run(m.id)})();audit(req.user,'manifest_delete','manifest',m.ref,{status:m.status});res.json({ok:true})});
app.post('/api/manifests/:id/print',auth,(req,res)=>{const m=mfFind(req.params.id,res);if(!m)return;audit(req.user,'manifest_print','manifest',m.ref);res.json({ok:true})});
app.get('/api/manifests/:id/export.csv',auth,(req,res)=>{const m=mfFind(req.params.id,res);if(!m)return;const r=recon(m),q=x=>`"${String(x??'').replace(/"/g,'""')}"`;
  res.type('text/csv').send('ean,name,expected,received,difference,result\n'+[...r.lines.map(l=>[l.ean,l.name,l.expected,l.received,l.diff,l.state]),...r.extra.map(x=>[x.ean,x.name,0,x.received,x.received,'unexpected'])].map(a=>a.map(q).join(',')).join('\n'))});
const TSTAT=['open','in_progress','waiting','resolved','closed'],TPRI=['low','normal','high','urgent'],TCAT=['device','scanning','stock','account','other'],SL={open:'Open',in_progress:'In progress',waiting:'Waiting for requester',resolved:'Resolved',closed:'Closed'};
const tcode=id=>'TCK-'+String(id).padStart(4,'0'),tview=t=>({...t,code:tcode(t.id)}),note=(id,u,kind,body,internal=0)=>db.prepare('INSERT INTO ticket_notes(ticket_id,ts,user,role,kind,body,internal) VALUES(?,?,?,?,?,?,?)').run(id,now(),u.u,u.r,kind,body,internal);
const tk=(req,res)=>{const t=db.prepare('SELECT * FROM tickets WHERE id=?').get(req.params.id);if(!t||!(req.user.lv>=3||t.requester===req.user.u)){res.status(404).json({error:'Ticket not found.'});return null}return t};
app.get('/api/staff',auth,need(3),(_,res)=>res.json(db.prepare("SELECT username,role FROM users WHERE active=1 AND role IN ('supervisor','manager','superadmin') ORDER BY username").all()));
app.get('/api/tickets',auth,(req,res)=>{const{status='',q='',mine='',assignee=''}=req.query,w=[],a=[];if(req.user.lv<3||mine==='1'){w.push('requester=?');a.push(req.user.u)}
  if(status==='active')w.push("status IN ('open','in_progress','waiting')");else if(status){w.push('status=?');a.push(status)}
  if(assignee==='me'){w.push('assignee=?');a.push(req.user.u)}else if(assignee==='none')w.push("COALESCE(assignee,'')=''");
  if(q){w.push("(title LIKE ? OR body LIKE ? OR ('TCK-'||substr('0000'||id,-4)) LIKE ?)");const l='%'+q+'%';a.push(l,l,l)}
  res.json(db.prepare(`SELECT * FROM tickets ${w.length?'WHERE '+w.join(' AND '):''} ORDER BY CASE status WHEN 'closed' THEN 2 WHEN 'resolved' THEN 1 ELSE 0 END,CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,updated_at DESC LIMIT 300`).all(...a).map(tview))});
app.post('/api/tickets',auth,(req,res)=>{const b=req.body||{},title=String(b.title||'').trim().slice(0,120),body=String(b.body||'').trim().slice(0,4000),category=TCAT.includes(b.category)?b.category:'other',priority=TPRI.includes(b.priority)?b.priority:'normal';
  if(title.length<4)return res.status(400).json({error:'Enter a title of at least 4 characters.'});if(!body)return res.status(400).json({error:'Describe the problem.'});
  const n=now(),id=db.prepare('INSERT INTO tickets(title,body,category,priority,requester,item_ean,device_code,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(title,body,category,priority,req.user.u,String(b.item_ean||'').slice(0,64),String(b.device_code||'').slice(0,20),n,n).lastInsertRowid,code=tcode(id);
  note(id,req.user,'created','Ticket created');audit(req.user,'ticket_create','ticket',code,{title,category,priority});
  notify(staffUsers().filter(u=>u!==req.user.u),'ticket_new',code,(priority==='urgent'||priority==='high'?'['+priority.toUpperCase()+'] ':'')+'New ticket '+code,title);res.json({ok:true,id,code})});
app.get('/api/tickets/:id',auth,(req,res)=>{const t=tk(req,res);if(t)res.json({...tview(t),notes:db.prepare('SELECT * FROM ticket_notes WHERE ticket_id=? AND (?>=3 OR internal=0) ORDER BY id').all(t.id,req.user.lv)})});
app.post('/api/tickets/:id/comments',auth,(req,res)=>{const t=tk(req,res);if(!t)return;const b=req.body||{},body=String(b.body||'').trim().slice(0,4000),staff=req.user.lv>=3,internal=staff&&b.internal?1:0;
  if(!body)return res.status(400).json({error:'Write a comment.'});if(t.status==='closed')return res.status(400).json({error:'This ticket is closed. Reopen it to comment.'});
  note(t.id,req.user,'comment',body,internal);let st=t.status;if(!staff&&t.status==='resolved'){st='open';note(t.id,req.user,'status','Status: Resolved to Open (reopened by requester)')}
  db.prepare('UPDATE tickets SET status=?,resolved_at=?,updated_at=? WHERE id=?').run(st,st==='resolved'?t.resolved_at:null,now(),t.id);
  if(!internal)notify((staff?[t.requester]:(t.assignee?[t.assignee]:staffUsers())).filter(u=>u!==req.user.u),'ticket_comment',tcode(t.id),'New reply on '+tcode(t.id),body);res.json({ok:true})});
app.put('/api/tickets/:id',auth,(req,res)=>{const t=tk(req,res);if(!t)return;const b=req.body||{},staff=req.user.lv>=3,nx={};
  if(b.status!==undefined){if(!TSTAT.includes(b.status))return res.status(400).json({error:'Unknown status.'});if(!staff&&!((b.status==='open'&&['resolved','closed'].includes(t.status))||(b.status==='closed'&&t.status!=='closed')))return res.status(403).json({error:'Only staff can set that status.'});if(b.status!==t.status)nx.status=b.status}
  if(b.priority!==undefined){if(!staff)return res.status(403).json({error:'Only staff can change the priority.'});if(!TPRI.includes(b.priority))return res.status(400).json({error:'Unknown priority.'});if(b.priority!==t.priority)nx.priority=b.priority}
  if(b.assignee!==undefined){if(!staff)return res.status(403).json({error:'Only staff can assign tickets.'});const x=String(b.assignee||'');if(x&&!db.prepare("SELECT 1 FROM users WHERE username=? AND active=1 AND role IN ('supervisor','manager','superadmin')").get(x))return res.status(400).json({error:'Pick a supervisor, manager or superadmin.'});if(x!==(t.assignee||''))nx.assignee=x}
  if(!Object.keys(nx).length)return res.json({ok:true,changed:false});
  const n=now(),st=nx.status||t.status,code=tcode(t.id),who=[];
  db.prepare('UPDATE tickets SET status=?,priority=?,assignee=?,resolved_at=?,closed_at=?,updated_at=? WHERE id=?').run(st,nx.priority||t.priority,nx.assignee!==undefined?nx.assignee:(t.assignee||''),st==='resolved'?(t.resolved_at||n):(st==='closed'?t.resolved_at:null),st==='closed'?n:null,n,t.id);
  if(nx.status){note(t.id,req.user,'status',`Status: ${SL[t.status]} to ${SL[nx.status]}`);audit(req.user,'ticket_status','ticket',code,{from:t.status,to:nx.status});who.push([t.requester,'ticket_status',`${code} is now ${SL[nx.status]}`],[t.assignee,'ticket_status',`${code} is now ${SL[nx.status]}`])}
  if(nx.priority){note(t.id,req.user,'priority',`Priority: ${t.priority} to ${nx.priority}`);audit(req.user,'ticket_priority','ticket',code,{from:t.priority,to:nx.priority})}
  if(nx.assignee!==undefined){note(t.id,req.user,'assign',nx.assignee?'Assigned to '+nx.assignee:'Unassigned');audit(req.user,'ticket_assign','ticket',code,{to:nx.assignee});who.push([nx.assignee,'ticket_assign',`${code} was assigned to you`])}
  const seen=new Set();for(const[u,k,ti]of who)if(u&&u!==req.user.u&&!seen.has(u+k)){seen.add(u+k);notify([u],k,code,ti,t.title)}res.json({ok:true,changed:true})});
app.get('/api/notifications',auth,(req,res)=>res.json(db.prepare('SELECT * FROM notifications WHERE user=? AND (?=0 OR read=0) ORDER BY id DESC LIMIT 50').all(req.user.u,req.query.unread==='1'?1:0)));
app.get('/api/notifications/count',auth,(req,res)=>res.json({unread:db.prepare('SELECT COUNT(*) n FROM notifications WHERE user=? AND read=0').get(req.user.u).n,latest:db.prepare('SELECT COALESCE(MAX(id),0) m FROM notifications WHERE user=?').get(req.user.u).m}));
app.post('/api/notifications/read',auth,(req,res)=>{const b=req.body||{};if(b.all)db.prepare('UPDATE notifications SET read=1 WHERE user=?').run(req.user.u);else if(Array.isArray(b.ids)&&b.ids.length)db.prepare(`UPDATE notifications SET read=1 WHERE user=? AND id IN (${b.ids.map(()=>'?').join(',')})`).run(req.user.u,...b.ids.map(Number));res.json({ok:true})});
app.get('/api/faqs',auth,(req,res)=>{const q=String(req.query.q||'').toLowerCase(),c=String(req.query.category||'');let r=db.prepare(`SELECT * FROM faqs ${req.user.lv>=3?'':'WHERE published=1'} ORDER BY category,sort,id`).all();if(c)r=r.filter(f=>f.category===c);if(q)r=r.filter(f=>(f.question+' '+f.answer).toLowerCase().includes(q));res.json(r)});
const faqIn=b=>({category:String(b.category||'General').trim().slice(0,40)||'General',question:String(b.question||'').trim().slice(0,200),answer:String(b.answer||'').trim().slice(0,4000),published:b.published===false||b.published===0?0:1});
app.post('/api/faqs',auth,need(3),(req,res)=>{const f=faqIn(req.body||{});if(f.question.length<5||!f.answer)return res.status(400).json({error:'Enter a question and an answer.'});
  const id=db.prepare('INSERT INTO faqs(category,question,answer,sort,published,updated_by,updated_at) VALUES(?,?,?,?,?,?,?)').run(f.category,f.question,f.answer,+((req.body||{}).sort)||0,f.published,req.user.u,now()).lastInsertRowid;audit(req.user,'faq_create','faq',id,{question:f.question});res.json({ok:true,id})});
app.put('/api/faqs/:id',auth,need(3),(req,res)=>{const o=db.prepare('SELECT * FROM faqs WHERE id=?').get(req.params.id);if(!o)return res.status(404).json({error:'Not found'});const f=faqIn({...o,...(req.body||{})});if(f.question.length<5||!f.answer)return res.status(400).json({error:'Enter a question and an answer.'});
  db.prepare('UPDATE faqs SET category=?,question=?,answer=?,published=?,updated_by=?,updated_at=? WHERE id=?').run(f.category,f.question,f.answer,f.published,req.user.u,now(),o.id);audit(req.user,'faq_edit','faq',o.id,{question:f.question});res.json({ok:true})});
app.delete('/api/faqs/:id',auth,need(4),(req,res)=>{const o=db.prepare('SELECT * FROM faqs WHERE id=?').get(req.params.id);if(!o)return res.status(404).json({error:'Not found'});db.prepare('DELETE FROM faqs WHERE id=?').run(o.id);audit(req.user,'faq_delete','faq',o.id,{question:o.question});res.json({ok:true})});
app.post('/api/faqs/:id/vote',auth,(req,res)=>{const h=(req.body||{}).helpful?'helpful':'unhelpful';db.prepare(`UPDATE faqs SET ${h}=${h}+1 WHERE id=?`).run(req.params.id);res.json({ok:true})});
app.get('/api/stream',auth,(req,res)=>{res.set({'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive'});res.flushHeaders();res.write('retry:2000\n\n');
  res.uname=req.user.u;clients.add(res);send({type:'presence',n:clients.size});req.on('close',()=>{clients.delete(res);send({type:'presence',n:clients.size})})});
setInterval(()=>send({type:'ping'}),20000);
app.listen(PORT,()=>console.log(`HHD Inventory on :${PORT}`));
