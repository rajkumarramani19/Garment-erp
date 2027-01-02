import * as mail from './mail.js';
import {seesCost,seesEntry,signer,ago,undoes,price,seesPrice,Bad,RO,apply,applySettings,convert,correct,history,may,mender,mends,newOrder,seed,settings} from '../public/rules.js';
import {JiraError,plan} from './jira.js';

const DAY=864e5,SESSION=14*DAY,enc=new TextEncoder();
class Fail extends Error{constructor(status,msg){super(msg);this.status=status}}
const json=(d,status=200,h={})=>new Response(JSON.stringify(d),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store',...h}});
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const rand=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const same=(a,b)=>{const x=enc.encode(a),y=enc.encode(b);return x.length===y.length&&crypto.subtle.timingSafeEqual(x,y)};

// A PIN is short, so its hash is keyed with a secret (PEPPER) that is kept
// outside the database. A copied database alone cannot reveal the PINs.
async function pinHash(env,salt,pin){
  if(!env.PEPPER)throw new Fail(500,'The app is not set up yet: PEPPER is missing.');
  const k=await crypto.subtle.importKey('raw',enc.encode(env.PEPPER),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',k,enc.encode(salt+':'+pin)))}

function phoneOf(v){
  let p=String(v??'').replace(/\D/g,'');
  if(p.length===12&&p.startsWith('91'))p=p.slice(2);
  if(p.length===11&&p[0]==='0')p=p.slice(1);
  if(!/^[6-9]\d{9}$/.test(p))throw new Fail(400,'Type a 10 digit mobile number.');
  return p}
function pinOf(v){
  const p=String(v??'');
  if(!/^\d{4,6}$/.test(p))throw new Fail(400,'The PIN must be 4 to 6 digits.');
  if(/^(\d)\1+$/.test(p)||'0123456789'.includes(p)||'9876543210'.includes(p))throw new Fail(400,'That PIN is too easy to guess. Choose another.');
  return p}
const nameOf=v=>{const n=typeof v==='string'?v.trim():'';if(!n||n.length>60)throw new Fail(400,'Type the name.');return n};

// Counts the attempt before the PIN is looked at, so many tries at once cannot
// slip past. Every `limit` wrong tries locks longer: 15 minutes, 30, 60, up to a day.
async function attempt(env,key,limit){
  const now=Date.now();
  const r=await env.DB.prepare(`INSERT INTO tries(key,n,at,until) VALUES(?1,1,?2,0)
    ON CONFLICT(key) DO UPDATE SET
      n=CASE WHEN at<?2-86400000 THEN 1 ELSE n+1 END, at=?2,
      until=CASE WHEN at>=?2-86400000 AND (n+1)%?3=0 THEN ?2+min(86400000,900000*(1<<min(7,(n+1)/?3-1))) ELSE 0 END
    WHERE until<=?2 RETURNING n`).bind(key,now,limit).first();
  if(!r)throw new Fail(429,'Too many wrong tries. Wait a while, or ask an owner to set a new PIN.')}
const ipKey=req=>'ip:'+(req.headers.get('CF-Connecting-IP')||'local');
const passed=(env,req,key)=>env.DB.batch([env.DB.prepare('DELETE FROM tries WHERE key=?').bind(key),env.DB.prepare('UPDATE tries SET n=max(0,n-1),until=0 WHERE key=?').bind(ipKey(req))]);

const cookie=(req,v,age)=>`floor=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(req.url).protocol==='https:'?'; Secure':''}`;
const tokenOf=req=>(req.headers.get('Cookie')||'').match(/(?:^|;\s*)floor=([0-9a-f]{64})(?:;|$)/)?.[1];
async function who(env,req){
  const t=tokenOf(req);if(!t)return null;
  return env.DB.prepare('SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>? AND u.active=1').bind(await sha(t),Date.now()).first()}
async function startSession(env,req,u){
  const t=rand(32),now=Date.now();
  await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),env.DB.prepare('INSERT INTO sessions(token,user_id,expires) VALUES(?,?,?)').bind(await sha(t),u.id,now+SESSION)]);
  return json({user:{id:u.id,name:u.name,role:u.role}},200,{'Set-Cookie':cookie(req,t,SESSION/1000)})}

async function login(env,req,b){
  const phone=phoneOf(b.phone),pin=String(b.pin??'');
  await attempt(env,ipKey(req),50);await attempt(env,'ph:'+phone,5);
  const u=await env.DB.prepare('SELECT * FROM users WHERE phone=? AND active=1').bind(phone).first();
  const h=await pinHash(env,u?u.salt:'none',pin);
  if(!u||!same(h,u.pin))throw new Fail(401,'The phone number or PIN is not right.');
  await passed(env,req,'ph:'+phone);
  return startSession(env,req,u)}

// Makes the very first owner. Works only while there are no logins at all.
async function setup(env,req,b){
  await attempt(env,ipKey(req),50);
  if(!env.SETUP_CODE||!same(String(b.code??''),env.SETUP_CODE))throw new Fail(401,'The setup code is not right.');
  const name=nameOf(b.name),phone=phoneOf(b.phone),pin=pinOf(b.pin),salt=rand(16);
  const u=await env.DB.prepare("INSERT INTO users(name,phone,role,salt,pin) SELECT ?,?,'own',?,? WHERE NOT EXISTS(SELECT 1 FROM users) RETURNING id,name,role").bind(name,phone,salt,await pinHash(env,salt,pin)).first();
  if(!u)throw new Fail(409,'The first owner is already set up. Log in instead.');
  return startSession(env,req,u)}

const listUsers=async env=>(await env.DB.prepare('SELECT id,name,phone,role,active FROM users ORDER BY id').all()).results;
async function saveUser(env,req,me,b){
  const name=nameOf(b.name),phone=phoneOf(b.phone),active=b.active===false?0:1,role=RO.find(r=>r[0]===b.role)?.[0];
  if(!role)throw new Fail(400,'Choose the login type.');
  const old=b.id?await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(b.id).first():null;
  if(b.id&&!old)throw new Fail(404,'That login is not there any more.');
  if(old&&old.id===me.id&&(!active||role!==old.role))throw new Fail(400,'You cannot switch off or change the type of your own login.');
  const pin=!old||b.pin?pinOf(b.pin):null,salt=pin?rand(16):old.salt,hash=pin?await pinHash(env,salt,pin):old.pin;
  const q=[old?env.DB.prepare('UPDATE users SET name=?,phone=?,role=?,salt=?,pin=?,active=? WHERE id=?').bind(name,phone,role,salt,hash,active,old.id)
    :env.DB.prepare('INSERT INTO users(name,phone,role,salt,pin,active) VALUES(?,?,?,?,?,?)').bind(name,phone,role,salt,hash,active),
    env.DB.prepare('INSERT INTO user_log(at,by_user,what) VALUES(?,?,?)').bind(Date.now(),me.id,JSON.stringify({id:old?.id,name,phone,role,active,newPin:!!pin}))];
  if(pin)q.push(env.DB.prepare('DELETE FROM tries WHERE key=?').bind('ph:'+phone));
  // A new PIN or a switched-off login ends that person's open sessions, except the one in use now.
  if(old&&(pin||!active))q.push(env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').bind(old.id,await sha(tokenOf(req))));
  try{await env.DB.batch(q)}catch(e){if(/UNIQUE/.test(e.message))throw new Fail(409,'That phone number already has a login.');throw e}
  return json({users:await listUsers(env)})}

const getDoc=async(env,key)=>{const r=await env.DB.prepare('SELECT ver,data,deleted FROM docs WHERE key=?').bind(key).first();return r?{ver:r.ver,text:r.deleted?null:r.data}:{ver:0,text:null}};
const getSet=async env=>JSON.parse((await getDoc(env,'settings')).text||'null')||settings();

// Everything that changed after `since`, so phones only download what is new.
// Prices go only to owners, on their own (d.prices). The pre-costing rates go only to logins that have that page.
async function sync(env,since,me){
  const {results}=await env.DB.prepare(`SELECT key,seq,data,deleted FROM docs WHERE seq>? ${since?'':'AND deleted=0'} ORDER BY seq`.replace('WHERE',seesPrice(me.role)?'WHERE':"WHERE key NOT LIKE 'p:%' AND")).bind(since).all();
  const L=results.map(r=>({key:r.key,data:r.deleted?null:JSON.parse(r.data)})),pr=r=>r.key.startsWith('p:');
  if(!seesCost(me.role))L.forEach(r=>{if(r.data)delete r.data.cost});
  return{docs:L.filter(r=>!pr(r)),...(seesPrice(me.role)?{prices:L.filter(pr)}:{}),seq:results.length?results.at(-1).seq:since}}

// Every entry ever made on one order, oldest first.
const chain=async(env,key)=>(await env.DB.prepare('SELECT e.seq,e.ver,e.at,e.type,e.payload,u.name FROM entries e LEFT JOIN users u ON u.id=e.user_id WHERE e.doc=? ORDER BY e.ver').bind(key).all()).results
  .map(({payload,...r})=>{const p=JSON.parse(payload);if(r.type==='pic')p.img='/api/pic/'+p.pic;return{...r,p}});
// The last time an order was cancelled, if sample data has not replaced everything since.
const lastCancel=`SELECT c.seq,c.at,c.doc,c.before,u.name FROM docs d CROSS JOIN entries c ON c.doc=d.key LEFT JOIN users u ON u.id=c.user_id
  WHERE d.deleted=1 AND c.type='cancel' AND NOT EXISTS(SELECT 1 FROM entries x WHERE x.doc=c.doc AND x.seq>c.seq AND x.type IN('cancel','sample'))`;
async function past(env,ocn){
  const {live}=history(await chain(env,'o:'+ocn.trim().toUpperCase())),{results}=await env.DB.prepare(lastCancel+' ORDER BY c.seq DESC LIMIT 100').all();
  return{list:live,gone:results.map(r=>{const o=JSON.parse(r.before);return{ocn:o.ocn,style:o.style,at:r.at,name:r.name}})}}

// c: {id, key, ver (the one read), before, after (text, or null to remove), type, payload}
const write=(env,me,c)=>[
  env.DB.prepare('INSERT INTO entries(id,doc,ver,at,user_id,type,payload,before) VALUES(?,?,?,?,?,?,?,?)').bind(c.id,c.key,c.ver+1,Date.now(),me.id,c.type,JSON.stringify(c.payload),c.before),
  env.DB.prepare(`INSERT INTO docs(key,ver,seq,data,deleted) VALUES(?1,?2,(SELECT seq FROM entries WHERE id=?3),?4,?5)
    ON CONFLICT(key) DO UPDATE SET ver=excluded.ver,seq=excluded.seq,data=excluded.data,deleted=excluded.deleted`).bind(c.key,c.ver+1,c.id,c.after??'null',c.after==null?1:0)];

// Changes the OCN number. Orders are kept under this number, so the order, its entries and its price
// all move to the new one, together. The entry left under the old number stops anyone who is
// saving there at the same moment. c: the change, still under the old number.
async function renumber(env,me,c,to){
  const no=k=>k.slice(2),t=await getDoc(env,to),del=x=>({...x,id:rand(16),type:'ocn',after:null});
  if(t.text)throw new Fail(409,'OCN '+no(to)+' is already used by another order.');
  if(await env.DB.prepare("SELECT 1 FROM entries WHERE doc=? AND type<>'ocn'").bind(to).first())throw new Fail(409,'OCN '+no(to)+' belongs to a cancelled order. Choose another number.');
  const extra=[...write(env,me,del(c)),env.DB.prepare('UPDATE entries SET doc=?,ver=ver+? WHERE doc=? AND ver<=?').bind(to,t.ver,c.key,c.ver)];
  const pk='p:'+no(c.key),pr=await getDoc(env,pk);
  if(pr.text){const np=await getDoc(env,'p:'+no(to)),x={key:pk,ver:pr.ver,before:pr.text,payload:c.payload};
    extra.push(...write(env,me,del(x)),...write(env,me,{...x,id:rand(16),type:'ocn',key:'p:'+no(to),ver:np.ver,before:np.text,after:pr.text}))}
  return{extra,c:{...c,key:to,ver:t.ver+c.ver}}}

function picture(v){
  const m=typeof v==='string'&&v.length<6e5&&v.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/);
  let b;try{b=m&&Uint8Array.from(atob(m[1]),c=>c.charCodeAt())}catch{}
  if(!b||b[0]!==0xff||b[1]!==0xd8)throw new Fail(400,'That picture could not be saved. Try another one.');
  return b}

async function entry(env,me,b){
  const {id,type}=b,p=b.p&&typeof b.p==='object'?b.p:{},since=Number.isInteger(b.since)&&b.since>=0?b.since:0;
  if(typeof id!=='string'||!/^[\w-]{16,64}$/.test(id)||typeof type!=='string')throw new Fail(400,'The entry is not complete.');
  if(type!=='undo'&&!(type==='fix'?mender(me.role):may(me.role,type,p)))throw new Fail(403,'Your login can view this screen, but not enter.');
  signer(type,p,me);
  for(let go=0;go<6;go++){
    // The same entry sent twice (weak signal, double tap) is saved only once.
    const dup=await env.DB.prepare('SELECT seq,user_id FROM entries WHERE id=?').bind(id).first();
    if(dup){if(dup.user_id!==me.id)throw new Fail(409,'Try again.');return json({...await sync(env,since,me),entry:dup.seq})}
    let c,extra=[];
    if(type==='undo'){
      const e=await env.DB.prepare('SELECT * FROM entries WHERE seq=?').bind(p.seq|0).first();
      if(!e||e.user_id!==me.id||e.type==='undo'||e.type==='sample'||e.at<Date.now()-6e5||!(e.type==='fix'?mender(me.role):undoes(me.role,e.type,JSON.parse(e.payload))))throw new Fail(409,'This entry cannot be undone now.');
      const d=await getDoc(env,e.doc);
      if(d.ver!==e.ver)throw new Fail(409,'Not undone. Someone has made another entry on this order since.');
      c={key:e.doc,ver:d.ver,before:d.text,after:e.before,payload:{seq:e.seq}};
    }else{
      const isSet=type==='size'||type==='why',ocn=String((type==='new'?p.ocn:b.ocn)??'').trim();
      const key=isSet?'settings':(type==='price'?'p:':'o:')+ocn.toUpperCase(),d=await getDoc(env,key),save={...p};
      let after;
      if(isSet)after=applySettings(d.text?JSON.parse(d.text):settings(),type,p);
      else if(type==='price'){
        const o=(await getDoc(env,'o:'+ocn.toUpperCase())).text;if(!o)throw new Fail(404,'This order is not there any more.');
        after=price(JSON.parse(o),p);
      }else if(type==='new'){
        if(d.text)throw new Fail(409,'OCN '+ocn+' is already entered.');
        after=newOrder(p,await getSet(env));
      }else if(type==='restore'){
        if(d.text)throw new Fail(409,'OCN '+ocn+' is in use again, so the cancelled order cannot come back.');
        const c=await env.DB.prepare(lastCancel+' AND c.doc=?').bind(key).first();if(!c)throw new Fail(404,'This order is not in the cancelled list.');
        after=JSON.parse(c.before);
      }else if(type==='cancel'||type==='fix'){
        if(!d.text)throw new Fail(404,'This order is not there any more.');
        if(type==='cancel')after=null;
        else{
          const rows=await chain(env,key),{base}=history(rows);if(!mends(me.role,rows.find(r=>r.seq===p.seq)))throw new Fail(403,'Your login cannot change this entry.');if(!base)throw new Bad('This entry cannot be corrected.');
          const nx=await env.DB.prepare('SELECT before FROM entries WHERE doc=? AND ver=?').bind(key,base.ver+1).first();
          const c=correct(rows,nx?nx.before:d.text,d.text,p,await getSet(env));after=c.after;for(const k in save)delete save[k];Object.assign(save,c.p)}
      }else{
        if(!d.text)throw new Fail(404,'This order is not there any more.');
        after=JSON.parse(d.text);
        if(type!=='pic')apply(after,type,p,type==='chk'||type==='fin'?await getSet(env):null);
      }
      if(type==='pic'||(type==='new'&&p.pic)){
        const data=picture(p.pic),pid=rand(16);
        extra=[env.DB.prepare('INSERT INTO pics(id,data) VALUES(?,?)').bind(pid,data)];
        after.img='/api/pic/'+pid;save.pic=pid}
      c={key,ver:d.ver,before:d.text,after:after&&JSON.stringify(after),payload:save};
      if(type==='ocn'){c.payload={v:after.ocn,was:JSON.parse(d.text).ocn};const to='o:'+after.ocn.toUpperCase();if(to!==key)({c,extra}=await renumber(env,me,c,to))}
    }
    try{await env.DB.batch([...extra,...write(env,me,{...c,id,type})])}
    catch(e){if(/UNIQUE/.test(e.message))continue;throw e}
    const s=await env.DB.prepare('SELECT seq FROM entries WHERE id=?').bind(id).first();
    return json({...await sync(env,since,me),entry:s.seq})}
  throw new Fail(503,'The app is busy. Tap save again.')}

// Test version only: clears all orders and puts the sample data (or data from the mock-up) in.
async function sample(env,me,b){
  if(env.TEST_MODE!=='1')throw new Fail(404,'Not found.');
  const S=convert(b.floor1||seed()),want=new Map([['settings',{why:S.why,sizes:S.sizes}],...S.orders.map(o=>['o:'+String(o.ocn).toUpperCase(),o])]);
  const {results}=await env.DB.prepare('SELECT key,ver,data,deleted FROM docs').all(),old=new Map(results.map(r=>[r.key,r])),q=[];
  for(const key of new Set([...want.keys(),...old.keys()])){const r=old.get(key),w=want.get(key);if(!w&&r.deleted)continue;
    q.push(...write(env,me,{id:rand(16),key,ver:r?r.ver:0,before:r&&!r.deleted?r.data:null,after:w?JSON.stringify(w):null,type:'sample',payload:{}}))}
  await env.DB.batch(q);
  return json(await sync(env,0,me))}

async function body(req){
  // Only this app's own pages may send changes.
  if(req.headers.get('Origin')!==new URL(req.url).origin||!(req.headers.get('Content-Type')||'').startsWith('application/json'))throw new Fail(403,'Open the app again and retry.');
  const t=await req.text();if(t.length>8e5)throw new Fail(413,'That is too large to save.');
  let b;try{b=JSON.parse(t)}catch{}
  if(!b||typeof b!=='object')throw new Fail(400,'The entry is not complete.');
  return b}

async function route(req,env){
  const url=new URL(req.url),path=url.pathname.slice(5),post=req.method==='POST',test=env.TEST_MODE==='1';
  // A PIN or a login must never travel over an open (http) address.
  if(url.protocol==='http:'&&!['localhost','127.0.0.1'].includes(url.hostname))throw new Fail(403,'Open the app with https:// at the start of the address.');
  if(!post&&req.method!=='GET')throw new Fail(405,'Not allowed.');
  const b=post?await body(req):null;
  if(post&&path==='login')return login(env,req,b);
  if(post&&path==='setup')return setup(env,req,b);
  if(post&&path==='logout'){const t=tokenOf(req);if(t)await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(await sha(t)).run();return json({},200,{'Set-Cookie':cookie(req,'',0)})}
  const me=await who(env,req);
  if(!post&&path==='me')return json({user:me,test,setup:!me&&!await env.DB.prepare('SELECT 1 FROM users').first()});
  if(!me)throw new Fail(401,'Please log in again.');
  const role=RO.find(r=>r[0]===me.role),owner=()=>{if(!role?.[3].includes('users'))throw new Fail(403,'Only an owner can do this.')};
  if(!post&&path==='state')return json(await sync(env,Math.max(0,parseInt(url.searchParams.get('since'))||0),me));
  if(!post&&path==='history'){const all=role?.[2].includes('fix');if(!all&&!mender(me.role))throw new Fail(403,'Your login cannot see this.');const h=await past(env,url.searchParams.get('ocn')||'');
    return json(all?{...h,list:h.list.filter(r=>seesEntry(me.role,r.type))}:{list:h.list.filter(r=>mends(me.role,r)),gone:[]})}
  if(!post&&path==='plan'){if(!role?.[2].includes('psum'))throw new Fail(403,'Your login cannot see this.');return json(await plan(env))}
  if(path==='mail'){if(!role?.[2].includes('mail'))throw new Fail(403,'Your login cannot see this.');
    if(post){if(me.role!=='own')throw new Fail(403,'Only Owner 1 can do this.');if(!mail.ready(env))throw new Fail(409,'Sending is not set up yet.');
      const l=await mail.last(env);if(l&&l.at>Date.now()-6e4)throw new Fail(429,'An email was just sent. Wait a minute.');await mail.send(env,me.id)}
    return json({ready:mail.ready(env),last:await mail.last(env),desk:{1:await mail.desk(env,ago(1)),0:await mail.desk(env,ago(0))}})}
  if(post&&path==='entry')return entry(env,me,b);
  // A login that can only view gets the list without the phone numbers.
  if(!post&&path==='users'&&role?.[2].includes('users')&&!role[3].includes('users'))return json({users:(await listUsers(env)).map(({phone,...u})=>me.role==='own3'?{phone,...u}:u)});
  if(path==='users'){owner();return post?saveUser(env,req,me,b):json({users:await listUsers(env)})}
  if(post&&path==='sample'){owner();return sample(env,me,b)}
  const pic=!post&&path.match(/^pic\/([0-9a-f]{32})$/);
  if(pic){const r=await env.DB.prepare('SELECT data FROM pics WHERE id=?').bind(pic[1]).first();
    if(r)return new Response(new Uint8Array(r.data),{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=31536000, immutable'}})}
  throw new Fail(404,'Not found.')}

// 9:30 in the morning in India, set in wrangler.jsonc.
export default{async scheduled(_,env){if(mail.ready(env))await mail.send(env)},async fetch(req,env){
  try{return await route(req,env)}
  catch(e){
    if(e instanceof Fail)return json({error:e.message},e.status);
    if(e instanceof JiraError)return json({error:e.message},502);
    if(e instanceof Bad)return json({error:e.message},400);
    console.error(e);return json({error:'Something went wrong on the server. Nothing was saved.'},500)}}};
