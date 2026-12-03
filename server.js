const express=require('express'),Database=require('better-sqlite3'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),crypto=require('crypto');
const PORT=process.env.PORT||3000,SECRET=process.env.JWT_SECRET||crypto.randomBytes(32).toString('hex');
const db=new Database(process.env.DB_PATH||'data.db');
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,username TEXT UNIQUE,hash TEXT,role TEXT DEFAULT 'operator');
CREATE TABLE IF NOT EXISTS items(ean TEXT PRIMARY KEY,name TEXT DEFAULT '',qty INTEGER DEFAULT 0,location TEXT DEFAULT '',updated_at TEXT);
CREATE TABLE IF NOT EXISTS scans(id INTEGER PRIMARY KEY,ts TEXT,ean TEXT,qty INTEGER,device TEXT,status TEXT,user TEXT,note TEXT);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,ts TEXT,level TEXT,step TEXT,msg TEXT,device TEXT);`);
if(!db.prepare('SELECT 1 FROM users').get()){
  const u=process.env.ADMIN_USER||'admin',p=process.env.ADMIN_PASS||crypto.randomBytes(6).toString('hex');
  db.prepare('INSERT INTO users(username,hash,role) VALUES(?,?,?)').run(u,bcrypt.hashSync(p,10),'admin');
  console.log(`\n[setup] admin created -> user: ${u}  password: ${p}\n`);
}
const app=express();app.use(express.json({limit:'2mb'}));app.use(express.static(__dirname+'/public'));
const now=()=>new Date().toISOString(),clients=new Set();
const send=o=>{const m=`data:${JSON.stringify(o)}\n\n`;clients.forEach(r=>r.write(m))};
function log(level,step,msg,device=''){const e={ts:now(),level,step,msg,device};
  e.id=db.prepare('INSERT INTO events(ts,level,step,msg,device) VALUES(?,?,?,?,?)').run(e.ts,level,step,msg,device).lastInsertRowid;send({type:'event',e});}
const tries={};
app.post('/api/login',(req,res)=>{const{username,password}=req.body||{},k=req.ip,t=tries[k]=(tries[k]||[]).filter(x=>Date.now()-x<6e4);
  if(t.length>=8){log('error','auth',`Too many login attempts from ${k}`);return res.status(429).json({error:'Too many attempts. Wait a minute and retry.'})}
  const u=db.prepare('SELECT * FROM users WHERE username=?').get(username||'');
  if(!u||!bcrypt.compareSync(password||'',u.hash)){t.push(Date.now());log('warn','auth',`Failed login for "${username}"`);return res.status(401).json({error:'Wrong username or password.'})}
  log('info','auth',`${u.username} signed in`);
  res.json({token:jwt.sign({u:u.username,r:u.role},SECRET,{expiresIn:'12h'}),user:u.username,role:u.role});});
const auth=(req,res,next)=>{try{req.user=jwt.verify((req.headers.authorization||'').slice(7)||req.query.token,SECRET);next()}catch{res.status(401).json({error:'Session expired. Sign in again.'})}};
const admin=(req,res,next)=>req.user.r==='admin'?next():res.status(403).json({error:'Admin only.'});
app.get('/api/health',(_,res)=>res.json({ok:true,time:now(),db:true,uptime:process.uptime()}));
function checkCode(s){if(!/^\d+$/.test(s))return{ok:true,type:'CODE'};
  if(![8,12,13,14].includes(s.length))return{ok:false,type:'NUM',why:`${s.length} digits is not a valid EAN/UPC length (8, 12, 13, 14)`};
  const d=s.split('').map(Number),c=d.pop();let sum=0;d.reverse().forEach((x,i)=>sum+=x*(i%2?1:3));
  return(10-sum%10)%10===c?{ok:true,type:'GTIN-'+s.length}:{ok:false,type:'GTIN-'+s.length,why:'check digit does not match'};}
function process_scan(user,{ean,qty=1,device='cli',location,ts}){
  const steps=[],step=(s,l,m)=>{steps.push({step:s,level:l,msg:m});log(l,s,m,device)};
  ean=String(ean||'').trim();qty=parseInt(qty)||1;
  if(!ean||ean.length>64){step('validate','error','Empty or too long (max 64 chars). Nothing stored.');return{ok:false,steps}}
  step('receive','info',`Got "${ean}" x${qty} from ${device}`);
  const c=checkCode(ean);let status='ok',note='';
  if(c.ok)step('validate','info',`Format OK (${c.type})`);else{status='warn';note=c.why;step('validate','warn',`${c.why}. Stored anyway, flagged for review.`)}
  let it=db.prepare('SELECT * FROM items WHERE ean=?').get(ean);
  if(it)step('match','info',`Known item "${it.name||'unnamed'}" (stock ${it.qty})`);
  else{db.prepare('INSERT INTO items(ean,qty,location,updated_at) VALUES(?,0,?,?)').run(ean,location||'',now());it={qty:0};step('match','warn','New code, item created. Add a name in Inventory.')}
  let nq=it.qty+qty;if(nq<0){step('stock','warn',`Removal of ${-qty} exceeds stock ${it.qty}. Clamped to 0.`);nq=0}
  db.prepare('UPDATE items SET qty=?,updated_at=?'+(location?',location=?':'')+' WHERE ean=?').run(...[nq,now()].concat(location?[location]:[],[ean]));
  step('store','info',`Stock ${it.qty} -> ${nq}`);
  const id=db.prepare('INSERT INTO scans(ts,ean,qty,device,status,user,note) VALUES(?,?,?,?,?,?,?)').run(ts||now(),ean,qty,device,status,user,note).lastInsertRowid;
  send({type:'scan',s:{id,ts:ts||now(),ean,qty,device,status,note}});step('done','info','Acknowledged to device');
  return{ok:true,status,stock:nq,steps};}
app.post('/api/scan',auth,(req,res)=>res.json(process_scan(req.user.u,req.body||{})));
app.post('/api/upload',auth,(req,res)=>{const{device='hhd',scans=[]}=req.body||{};log('info','upload',`${device} uploading ${scans.length} reads`,device);
  const r=scans.map(s=>process_scan(req.user.u,{...s,device}));const bad=r.filter(x=>!x.ok||x.status!=='ok').length;
  log(bad?'warn':'info','upload',`Batch finished: ${r.length-bad} clean, ${bad} need review`,device);res.json({received:r.length,needs_review:bad})});
app.get('/api/items',auth,(_,res)=>res.json(db.prepare('SELECT * FROM items ORDER BY updated_at DESC').all()));
app.put('/api/items/:ean',auth,(req,res)=>{const{name,qty,location}=req.body||{},n=name??null,q=qty??null,l=location??null;
  db.prepare("INSERT INTO items(ean,name,qty,location,updated_at) VALUES(?,COALESCE(?,''),COALESCE(?,0),COALESCE(?,''),?) ON CONFLICT(ean) DO UPDATE SET name=COALESCE(?,name),qty=COALESCE(?,qty),location=COALESCE(?,location),updated_at=?")
   .run(req.params.ean,n,q,l,now(),n,q,l,now());log('info','edit',`${req.user.u} saved ${req.params.ean}`);res.json({ok:true})});
app.delete('/api/items/:ean',auth,admin,(req,res)=>{db.prepare('DELETE FROM items WHERE ean=?').run(req.params.ean);log('warn','edit',`${req.user.u} deleted ${req.params.ean}`);res.json({ok:true})});
app.get('/api/scans',auth,(_,res)=>res.json(db.prepare('SELECT * FROM scans ORDER BY id DESC LIMIT 200').all()));
app.get('/api/events',auth,(_,res)=>res.json(db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 300').all()));
app.get('/api/devices',auth,(_,res)=>res.json(db.prepare('SELECT device,COUNT(*) scans,MAX(ts) last_seen,SUM(status!=\'ok\') flagged FROM scans GROUP BY device ORDER BY last_seen DESC').all()));
app.get('/api/stats',auth,(_,res)=>res.json({items:db.prepare('SELECT COUNT(*) n,COALESCE(SUM(qty),0) q FROM items').get(),today:db.prepare('SELECT COUNT(*) n FROM scans WHERE ts>=?').get(now().slice(0,10)).n,flagged:db.prepare("SELECT COUNT(*) n FROM scans WHERE status!='ok'").get().n,live:clients.size}));
app.get('/api/export.csv',auth,(_,res)=>{const q=s=>`"${String(s??'').replace(/"/g,'""')}"`;
  res.type('text/csv').send('ean,name,qty,location,updated_at\n'+db.prepare('SELECT * FROM items').all().map(i=>[i.ean,i.name,i.qty,i.location,i.updated_at].map(q).join(',')).join('\n'))});
app.get('/api/users',auth,admin,(_,res)=>res.json(db.prepare('SELECT id,username,role FROM users').all()));
app.post('/api/users',auth,admin,(req,res)=>{const{username,password,role='operator'}=req.body||{};
  if(!username||!password||password.length<8)return res.status(400).json({error:'Username and a password of 8+ characters required.'});
  try{db.prepare('INSERT INTO users(username,hash,role) VALUES(?,?,?)').run(username,bcrypt.hashSync(password,10),role);log('info','users',`${req.user.u} created ${username} (${role})`);res.json({ok:true})}
  catch{res.status(409).json({error:'Username already exists.'})}});
app.get('/api/stream',auth,(req,res)=>{res.set({'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive'});res.flushHeaders();res.write('retry:2000\n\n');
  clients.add(res);send({type:'presence',n:clients.size});req.on('close',()=>{clients.delete(res);send({type:'presence',n:clients.size})})});
setInterval(()=>send({type:'ping'}),20000);
app.listen(PORT,()=>console.log(`HHD Inventory on :${PORT}`));
