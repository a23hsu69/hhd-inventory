const express=require('express'),Database=require('better-sqlite3'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),crypto=require('crypto');
const PORT=process.env.PORT||3000,SECRET=process.env.JWT_SECRET||crypto.randomBytes(32).toString('hex'),AUTO=process.env.AUTO_APPROVE==='1';
const LV={viewer:1,operator:2,supervisor:3,manager:4,superadmin:5};
const db=new Database(process.env.DB_PATH||'data.db');
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,username TEXT UNIQUE,hash TEXT,role TEXT DEFAULT 'operator');
CREATE TABLE IF NOT EXISTS items(ean TEXT PRIMARY KEY,name TEXT DEFAULT '',qty INTEGER DEFAULT 0,location TEXT DEFAULT '',updated_at TEXT);
CREATE TABLE IF NOT EXISTS scans(id INTEGER PRIMARY KEY,ts TEXT,ean TEXT,qty INTEGER,device TEXT,status TEXT,user TEXT,note TEXT);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,ts TEXT,level TEXT,step TEXT,msg TEXT,device TEXT);
CREATE TABLE IF NOT EXISTS catalog(kind TEXT,category TEXT DEFAULT '',value TEXT,UNIQUE(kind,category,value));
CREATE TABLE IF NOT EXISTS devices(id INTEGER PRIMARY KEY AUTOINCREMENT,code TEXT UNIQUE,dkey TEXT UNIQUE,name TEXT,serial TEXT DEFAULT '',mac TEXT DEFAULT '',location TEXT DEFAULT '',status TEXT DEFAULT 'pending',first_seen TEXT,last_seen TEXT,reg_by TEXT);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,ts TEXT,user TEXT,role TEXT,action TEXT,entity TEXT,ref TEXT,detail TEXT,device_code TEXT DEFAULT '');`);
const addCol=(t,c,d)=>{if(!db.prepare(`SELECT 1 FROM pragma_table_info('${t}') WHERE name=?`).get(c))db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${d}`)};
['category','subcategory','colour','size'].forEach(c=>addCol('items',c,"TEXT DEFAULT ''"));
[['items','deleted_at','TEXT'],['items','reorder_level','INTEGER DEFAULT 0'],['users','active','INTEGER DEFAULT 1'],['scans','device_code','TEXT'],['scans','mode',"TEXT DEFAULT ''"],['scans','ref',"TEXT DEFAULT ''"]].forEach(a=>addCol(...a));
db.exec("UPDATE users SET role='superadmin' WHERE role='admin'");
if(!db.prepare('SELECT 1 FROM catalog').get()){const ins=db.prepare('INSERT OR IGNORE INTO catalog(kind,category,value) VALUES(?,?,?)');
  for(const[c,subs]of Object.entries({Electronics:['Mobiles','Accessories','Audio'],Apparel:['Men','Women','Kids'],General:['Other']})){ins.run('category','',c);subs.forEach(x=>ins.run('subcategory',c,x))}
  ['Black','White','Grey','Red','Blue','Green'].forEach(v=>ins.run('colour','',v));['XS','S','M','L','XL','Free size'].forEach(v=>ins.run('size','',v))}
if(!db.prepare('SELECT 1 FROM users').get()){
  const u=process.env.ADMIN_USER||'admin',p=process.env.ADMIN_PASS||crypto.randomBytes(6).toString('hex');
  db.prepare('INSERT INTO users(username,hash,role) VALUES(?,?,?)').run(u,bcrypt.hashSync(p,10),'superadmin');
  console.log(`\n[setup] superadmin created -> user: ${u}  password: ${p}\n`);
}
const app=express();app.use(express.json({limit:'2mb'}));app.use(express.static(__dirname+'/public'));
const now=()=>new Date().toISOString(),clients=new Set();
const send=o=>{const m=`data:${JSON.stringify(o)}\n\n`;clients.forEach(r=>r.write(m))};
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
  else{db.prepare('INSERT INTO items(ean,name,qty,location,category,subcategory,colour,size,updated_at) VALUES(?,?,0,?,?,?,?,?,?)').run(ean,det.name,location||'',det.category,det.subcategory,det.colour,det.size,now());it={qty:0};audit(uo,'item_create','item',ean,det,dev.code);
    step('match',det.name?'info':'warn',det.name?`New item created: ${det.name}${det.category?' ('+det.category+(det.subcategory?' > '+det.subcategory:'')+')':''}`:'New code, item created without a name. Add details in Inventory.')}
  let nq=it.qty+qty;if(nq<0){step('stock','warn',`Removal of ${-qty} exceeds stock ${it.qty}. Clamped to 0.`);nq=0;status='warn';note=note||'removal exceeded stock'}
  db.prepare('UPDATE items SET qty=?,updated_at=?'+(location?',location=?':'')+' WHERE ean=?').run(...[nq,now()].concat(location?[location]:[],[ean]));
  step('store','info',`Stock ${it.qty} -> ${nq}`);
  const id=db.prepare('INSERT INTO scans(ts,ean,qty,device,status,user,note,device_code,mode,ref) VALUES(?,?,?,?,?,?,?,?,?,?)').run(ts||now(),ean,qty,device,status,uo.u,note,dev.code,mode,ref).lastInsertRowid;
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
app.post('/api/items/:ean/restore',auth,need(4),(req,res)=>{db.prepare('UPDATE items SET deleted_at=NULL,updated_at=? WHERE ean=?').run(now(),req.params.ean);audit(req.user,'item_restore','item',req.params.ean);log('info','edit',`${req.user.u} restored ${req.params.ean}`);res.json({ok:true})});
const catalog=()=>{const r=db.prepare('SELECT * FROM catalog ORDER BY rowid').all(),o={categories:{},colours:[],sizes:[]};
  r.filter(x=>x.kind==='category').forEach(x=>o.categories[x.value]=[]);r.filter(x=>x.kind==='subcategory').forEach(x=>(o.categories[x.category]||(o.categories[x.category]=[])).push(x.value));
  o.colours=r.filter(x=>x.kind==='colour').map(x=>x.value);o.sizes=r.filter(x=>x.kind==='size').map(x=>x.value);return o};
app.get('/api/catalog',auth,(_,res)=>res.json(catalog()));
app.post('/api/catalog',auth,need(4),(req,res)=>{const{kind,category='',value}=req.body||{},v=String(value||'').trim();
  if(!['category','subcategory','colour','size'].includes(kind)||!v||v.length>40)return res.status(400).json({error:'Enter a value of 1 to 40 characters.'});
  if(kind==='subcategory'&&!db.prepare("SELECT 1 FROM catalog WHERE kind='category' AND value=?").get(category))return res.status(400).json({error:'Pick a category first.'});
  db.prepare('INSERT OR IGNORE INTO catalog(kind,category,value) VALUES(?,?,?)').run(kind,kind==='subcategory'?category:'',v);audit(req.user,'catalog_add',kind,v,{category});log('info','catalog',`${req.user.u} added ${kind} "${v}"`);res.json(catalog())});
app.post('/api/catalog/remove',auth,need(4),(req,res)=>{const{kind,category='',value}=req.body||{};
  if(kind==='category')db.prepare("DELETE FROM catalog WHERE (kind='category' AND value=?) OR (kind='subcategory' AND category=?)").run(value,value);
  else db.prepare('DELETE FROM catalog WHERE kind=? AND category=? AND value=?').run(kind,kind==='subcategory'?category:'',value);
  audit(req.user,'catalog_remove',kind,value,{category});log('warn','catalog',`${req.user.u} removed ${kind} "${value}"`);res.json(catalog())});
app.get('/api/scans',auth,(_,res)=>res.json(db.prepare('SELECT s.*,i.name FROM scans s LEFT JOIN items i ON i.ean=s.ean ORDER BY s.id DESC LIMIT 200').all()));
app.get('/api/events',auth,(_,res)=>res.json(db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 300').all()));
app.get('/api/devices',auth,(_,res)=>res.json(db.prepare("SELECT d.*,(SELECT COUNT(*) FROM scans s WHERE s.device_code=d.code) scans,(SELECT COUNT(*) FROM scans s WHERE s.device_code=d.code AND s.status!='ok') flagged FROM devices d ORDER BY d.last_seen DESC").all()));
app.put('/api/devices/:id',auth,need(4),(req,res)=>{const b=req.body||{},d=db.prepare('SELECT * FROM devices WHERE id=?').get(req.params.id);if(!d)return res.status(404).json({error:'Not found'});
  if(b.status&&!['approved','pending','blocked'].includes(b.status))return res.status(400).json({error:'Bad status.'});
  const f=['name','serial','mac','location','status'],v=f.map(k=>b[k]===undefined?null:String(b[k]).trim().slice(0,60));
  db.prepare(`UPDATE devices SET ${f.map(k=>k+'=COALESCE(?,'+k+')').join(',')} WHERE id=?`).run(...v,d.id);
  audit(req.user,b.status&&b.status!==d.status?'device_'+b.status:'device_edit','device',d.code,{before:{name:d.name,serial:d.serial,mac:d.mac,location:d.location,status:d.status},after:b},d.code);res.json({ok:true})});
app.get('/api/dashboard',auth,(req,res)=>{const tz=parseInt(req.query.tz)||0,mod=`${-tz>=0?'+':''}${-tz} minutes`,g=(x,...a)=>db.prepare(x).get(...a),q=(x,...a)=>db.prepare(x).all(...a),
  loc=ms=>new Date(Date.now()-tz*6e4-ms).toISOString().slice(0,10),today=loc(0),since=loc(6*864e5),tot=g('SELECT COUNT(*) n,COALESCE(SUM(qty),0) q FROM items WHERE deleted_at IS NULL');
  res.json({items:tot.n,units:tot.q,today:g('SELECT COUNT(*) n FROM scans WHERE date(ts,?)=?',mod,today).n,flagged:g("SELECT COUNT(*) n FROM scans WHERE status!='ok'").n,
   devices:{active:g("SELECT COUNT(*) n FROM devices WHERE status='approved' AND last_seen>?",new Date(Date.now()-3e5).toISOString()).n,pending:g("SELECT COUNT(*) n FROM devices WHERE status='pending'").n,total:g('SELECT COUNT(*) n FROM devices').n},
   byCategory:q("SELECT COALESCE(NULLIF(category,''),'Uncategorised') name,COUNT(*) items,SUM(qty) qty FROM items WHERE deleted_at IS NULL GROUP BY name ORDER BY qty DESC LIMIT 8"),
   daily:q("SELECT date(ts,?) day,COUNT(*) scans,SUM(CASE WHEN qty>0 THEN qty ELSE 0 END) inward,SUM(CASE WHEN qty<0 THEN -qty ELSE 0 END) outward FROM scans WHERE date(ts,?)>=? GROUP BY day ORDER BY day",mod,mod,since),
   top:q("SELECT s.ean,COALESCE(NULLIF(i.name,''),s.ean) name,COUNT(*) scans FROM scans s LEFT JOIN items i ON i.ean=s.ean WHERE date(s.ts,?)>=? GROUP BY s.ean ORDER BY scans DESC LIMIT 5",mod,since),
   low:q("SELECT ean,COALESCE(NULLIF(name,''),ean) name,qty,reorder_level FROM items WHERE deleted_at IS NULL AND reorder_level>0 AND qty<=reorder_level ORDER BY qty LIMIT 8"),
   recent:q("SELECT s.ts,s.ean,s.qty,s.status,s.mode,s.device,COALESCE(NULLIF(i.name,''),s.ean) name FROM scans s LEFT JOIN items i ON i.ean=s.ean ORDER BY s.id DESC LIMIT 8")})});
app.get('/api/stats',auth,(_,res)=>res.json({items:db.prepare('SELECT COUNT(*) n,COALESCE(SUM(qty),0) q FROM items WHERE deleted_at IS NULL').get(),today:db.prepare('SELECT COUNT(*) n FROM scans WHERE ts>=?').get(now().slice(0,10)).n,flagged:db.prepare("SELECT COUNT(*) n FROM scans WHERE status!='ok'").get().n,live:clients.size}));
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
app.get('/api/stream',auth,(req,res)=>{res.set({'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive'});res.flushHeaders();res.write('retry:2000\n\n');
  clients.add(res);send({type:'presence',n:clients.size});req.on('close',()=>{clients.delete(res);send({type:'presence',n:clients.size})})});
setInterval(()=>send({type:'ping'}),20000);
app.listen(PORT,()=>console.log(`HHD Inventory on :${PORT}`));
