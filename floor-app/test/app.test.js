// Runs the real server on this machine with an empty database and tries it out.
import test,{after,before} from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import http from 'node:http';
import {bundleList,RO,TM,convert,seed,cutT,exq,workName,av,okay,sum} from '../public/rules.js';

const dir=mkdtempSync(join(tmpdir(),'floor-')),root=new URL('..',import.meta.url).pathname,port=8799,U=`http://localhost:${port}`;
const wrangler=join(root,'node_modules/wrangler/bin/wrangler.js');
let server;const mails=[];let mailCode=200;
const post=http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d).on('end',()=>{mails.push({h:q.headers,b:JSON.parse(b)});r.writeHead(mailCode,{'Content-Type':'application/json'}).end('{"name":"x"}')})});
before(async()=>{
  await new Promise(r=>post.listen(8798,'127.0.0.1',r));
  execFileSync('node',[wrangler,'d1','migrations','apply','DB','--local','--persist-to',dir],{cwd:root,stdio:'ignore'});
  server=spawn('node',[wrangler,'dev','--port',port,'--persist-to',dir,'--var','PEPPER:test-pepper','--var','SETUP_CODE:first','--var','TEST_MODE:1','--test-scheduled','--var','MAIL_KEY:k-test','--var','MAIL_TO:boss@example.com','--var','MAIL_URL:http://127.0.0.1:8798'],{cwd:root,stdio:'ignore',detached:true});
  for(let i=0;i<60;i++){try{if((await fetch(U+'/api/me')).ok)return}catch{}await new Promise(r=>setTimeout(r,500))}
  throw new Error('server did not start')});
after(()=>{post.close();try{process.kill(-server.pid)}catch{}rmSync(dir,{recursive:true,force:true})});

let n=0;const nid=()=>'test-entry-'+String(++n).padStart(8,'0');
async function call(who,path,b,h={}){
  const r=await fetch(U+'/api/'+path,{method:b?'POST':'GET',headers:{...(b?{'Content-Type':'application/json',Origin:U}:{}),...(who?.cookie?{Cookie:who.cookie}:{}),...h},body:b&&JSON.stringify(b)});
  const c=r.headers.get('set-cookie');return{status:r.status,cookie:c?.split(';')[0],raw:c,...(r.headers.get('content-type')?.includes('json')?await r.json():{type:r.headers.get('content-type')})}}
const put=(who,type,ocn,p,id=nid())=>call(who,'entry',{id,type,ocn,p,since:0});
const get=async(who,ocn)=>(await call(who,'state')).docs.find(d=>d.key==='o:'+ocn)?.data;
const login=(phone,pin)=>call(null,'login',{phone,pin});
let own,cu,cu2,pk,io,ids={};

test('first owner needs the setup code, and only once',async()=>{
  const b={name:'Owner',phone:'9000000001',pin:'4826'};
  assert.equal((await call(null,'setup',{...b,code:'wrong'})).status,401);
  assert.equal((await call(null,'setup',{...b,code:'first',pin:'1234'})).status,400);
  own=await call(null,'setup',{...b,code:'first'});assert.equal(own.status,200);
  assert.match(own.raw,/HttpOnly; SameSite=Strict/);
  assert.equal((await call(null,'setup',{...b,code:'first',phone:'9000000009'})).status,409)});

test('owner adds logins; nobody else can',async()=>{
  for(const [name,phone,role] of [['Cut A','9000000002','cu'],['Cut B','9000000003','cu'],['Pack','9000000004','pk'],['Inward','9000000005','io']]){
    const r=await call(own,'users',{name,phone,role,pin:'5937'});assert.equal(r.status,200);assert.ok(!JSON.stringify(r.users).includes('salt'));ids[phone]=r.users.at(-1).id}
  assert.equal((await call(own,'users',{name:'x',phone:'+91 90000 00002',role:'cu',pin:'5937'})).status,409);
  [cu,cu2,pk,io]=await Promise.all(['9000000002','9000000003','9000000004','9000000005'].map(p=>login(p,'5937')));
  assert.equal(cu.status,200);
  assert.equal((await call(cu,'users')).status,403);
  assert.equal((await call(cu,'users',{name:'x',phone:'9000000010',role:'own',pin:'5937'})).status,403);
  assert.equal((await call(cu,'sample',{})).status,403);
  assert.equal((await call(own,'users',{id:own.user.id,name:'Owner',phone:'9000000001',role:'own',active:false})).status,400)});

test('nothing is readable or writable without a login, or from another site',async()=>{
  for(const p of ['state','users','pic/'+'0'.repeat(32)])assert.equal((await call(null,p)).status,401);
  assert.equal((await put(null,'cut','T1',{n:[1]})).status,401);
  assert.equal((await call(cu,'entry',{id:nid(),type:'cut',p:{}},{Origin:'https://evil.example'})).status,403)});

const Q=[10,20,30,0,0,0,40];
test('an order can be entered once, by those allowed, with sizes that add up',async()=>{
  const p={style:'S1',ocn:'T1',po:'P1',g:'Baby boys',qty:100,q:Q};
  assert.equal((await put(cu,'new','',p)).status,403);
  assert.match((await put(own,'new','',{...p,qty:99})).error,/add up/);
  assert.equal((await put(own,'new','',{...p,g:'<b>'})).status,400);
  assert.equal((await put(own,'new','',p)).status,200);
  assert.equal((await put(own,'new','',{...p,ocn:'t1'})).status,409)});

test('cutting stops at the order quantity plus the excess',async()=>{
  assert.match((await put(cu,'cut','T1',{n:[12,0,0,0,0,0,0]})).error,/only 11 left to cut/);
  for(const bad of [[-1,0,0,0,0,0,0],[1.5,0,0,0,0,0,0],['5',0,0,0,0,0,0],[1]])assert.equal((await put(cu,'cut','T1',{n:bad})).status,400);
  assert.equal((await put(pk,'cut','T1',{n:[1,0,0,0,0,0,0]})).status,403)});

test('extra pieces raise the cutting limit of one size only',async()=>{
  const {apply,newOrder,may}=await import('../public/rules.js'),set={sizes:convert(seed()).sizes};
  const o=newOrder({style:'X',ocn:'X1',po:'P',g:'Baby boys',qty:200,q:[100,100,0,0,0,0,0]},set),at=(i,n)=>o.q.map((_,k)=>k===i?n:0),no=(t,p,re)=>assert.throws(()=>apply(o,t,p,set,'2026-12-29'),re),go=(t,p)=>apply(o,t,p,set,'2026-12-29');
  go('cut',{n:at(0,105)});no('cut',{n:at(0,7)},/only 0 left to cut/);
  go('xtr',{i:0,v:7});assert.equal(exq(o,0),12);assert.equal(exq(o,1),5);assert.equal(o.ex,5);
  no('cut',{n:at(0,8)},/only 7 left/);no('cut',{n:at(1,106)},/only 105 left/);go('cut',{n:at(0,5)});
  no('xtr',{i:0,v:4},/already cut/);no('xtr',{i:0,v:7},/already added/);go('xtr',{i:0,v:5});assert.equal(o.q[0]+exq(o,0)-cutT(o,0),0);
  for(const p of [{i:7,v:1},{i:0,v:-1},{i:0,v:1.5},{i:'0',v:1},{v:1},{i:0}])no('xtr',p,/one size/);
  go('xtr',{i:1,v:3});go('xtr',{i:1,v:0});assert.deepEqual(o.xq,[5,0,0,0,0,0,0]);
  for(const [r,ok] of [['cu',true],['own',true],['pk',false],['me',false],['qm',false],['erp',false],['ac',false]])assert.equal(may(r,'xtr',{}),ok,r)});

test('extra pieces on the server: one garment of a set, only for cutting and owners',async()=>{
  const q=[10,0,0,0,0,0,0],n=v=>({part:0,n:[v,0,0,0,0,0,0]});
  assert.equal((await put(own,'new','',{style:'XT',ocn:'XT1',po:'P',g:'Baby boys',qty:10,q,parts:[{name:'Top',each:1},{name:'Pant',each:1}]})).status,200);
  assert.equal((await put(cu,'cut','XT1',n(11))).status,200);assert.match((await put(cu,'cut','XT1',n(7))).error,/only 0 left to cut\. If more/);
  assert.equal((await put(pk,'xtr','XT1',{part:0,i:0,v:7})).status,403);assert.equal((await put(cu,'xtr','XT1',{part:0,i:9,v:7})).status,400);
  assert.equal((await put(cu,'xtr','XT1',{part:0,i:0,v:7})).status,200);assert.equal((await put(cu,'cut','XT1',n(8))).status,400);
  const c=await put(cu,'cut','XT1',n(7));assert.equal(c.status,200);assert.match((await put(cu,'xtr','XT1',{part:0,i:0,v:6})).error,/already cut/);
  let o=await get(cu,'XT1');assert.equal(cutT(o.parts[0],0),18);assert.deepEqual(o.parts[0].xq,[7,0,0,0,0,0,0]);assert.equal(o.parts[1].xq,undefined);
  // The owner's correction works the order out again with the extra pieces in it.
  assert.equal((await put(own,'fix','XT1',{seq:c.entry,p:n(3)})).status,200);o=await get(cu,'XT1');assert.equal(cutT(o.parts[0],0),14);
  assert.equal((await put(cu,'xtr','XT1',{part:0,i:0,v:3})).status,200)});

test('the PO and the sizes can come after the order: merchandising adds them once, and cutting waits for the sizes',async()=>{
  const {may,oq,stage}=await import('../public/rules.js'),n=a=>[a,0,0,0,0,0,0],N=(ocn,more)=>put(own,'new','',{style:ocn,ocn,po:' ',g:'Baby boys',qty:10,q:n(0),...more}),G=[{name:'Top',each:1},{name:'Pant',each:2}];
  for(const [r] of RO)assert.equal(may(r,'late',{}),['own','own2','me'].includes(r),r);
  assert.match((await N('NP1',{})).error,/add up/);assert.match((await N('NP1',{later:true,q:n(4)})).error,/add up/);assert.equal((await N('NP1',{later:true,qty:0})).status,400);
  assert.equal((await N('NP1',{later:true,parts:G})).status,200);let o=await get(own,'NP1');assert.equal(oq(o),10);assert.equal(oq(o.parts[1]),20);assert.equal(o.po,'');assert.equal(stage(o)[0],'Waiting for PO');
  for(const [t,p] of [['cut',{part:0,n:n(1)}],['xtr',{part:0,i:0,v:5}]])assert.match((await put(cu,t,'NP1',p)).error,/size breakup is not added/);
  // The fabric program works from the total.
  const x={nm:'',roll:20,n:0,F:[{t:'S/J'}],C:[{n:'RED',g:1,q:'',o:[''],R:[{p:'BODY',f:0,a:0,k:1,w:0,s:''}]}]},{fabSum}=await import('../public/rules.js');assert.equal((await put(own,'fab','NP1',{x})).status,200);o=await get(own,'NP1');assert.equal(fabSum(o,o.fab).req,20);assert.equal(o.fab.b,10);
  assert.equal((await put(cu,'late','NP1',{po:'77'})).status,403);assert.match((await put(own,'late','NP1',{po:' '})).error,/PO number or the sizes/);
  assert.equal((await put(own,'edit','NP1',{style:'New',po:'',q:n(0)})).status,200);assert.equal((await get(own,'NP1')).tq,10);
  assert.equal((await put(own,'late','NP1',{po:'77'})).status,200);o=await get(own,'NP1');assert.equal(o.parts[1].po,'77');assert.equal(o.tq,10);assert.match((await put(own,'late','NP1',{po:'78'})).error,/PO number already/);
  assert.match((await put(own,'late','NP1',{q:n(12),qty:10})).error,/add up/);assert.equal((await put(own,'late','NP1',{q:n(12),qty:12})).status,200);
  o=await get(own,'NP1');assert.equal(oq(o),12);assert.equal(o.tq,undefined);assert.equal(o.parts[1].tq,undefined);assert.equal(o.parts[1].q[0],24);assert.equal(fabSum(o,o.fab).req,24);assert.notEqual(o.fab.b,oq(o));assert.match((await put(own,'late','NP1',{q:n(9),qty:9})).error,/sizes already/);
  const c=await put(cu,'cut','NP1',{part:0,n:n(12)});assert.equal(c.status,200);assert.equal((await put(own,'fix','NP1',{seq:c.entry,p:{n:n(5)}})).status,200);assert.equal(cutT((await get(own,'NP1')).parts[0],0),5);
  assert.equal((await N('NP2',{later:true})).status,200);assert.equal((await put(own,'late','NP2',{po:'5',q:n(10),qty:10})).status,200);assert.equal((await put(cu,'cut','NP2',{n:n(10)})).status,200)});

test('colours: on a new order, for each garment of a set, added once later, then changed only by an owner',async()=>{
  const n=a=>[a,0,0,0,0,0,0],N=(ocn,col,more)=>put(own,'new','',{style:ocn,ocn,po:'1',g:'Baby boys',qty:10,q:n(10),col,...more}),G=[{name:'Top',each:1},{name:'Pant',each:2}];
  assert.match((await N('CL1',[{n:'Red',q:4},{n:'Blue',q:5}])).error,/add up to 10/);assert.match((await N('CL1',[{n:'Red',q:4},{n:'Blue',q:''}])).error,/add up to 10/);assert.match((await N('CL1',[{n:'Red',q:5},{n:'red ',q:5}])).error,/twice/);assert.match((await N('CL1',[{n:' ',q:5}])).error,/name of each colour/);
  assert.equal((await N('CL1',[{n:'Red',q:4},{n:'Blue',q:6}])).status,200);assert.deepEqual((await get(own,'CL1')).col,[{n:'Red',q:4},{n:'Blue',q:6}]);
  assert.match((await put(own,'late','CL1',{col:[{n:'Green',q:''}]})).error,/colours already/);
  assert.match((await put(own,'edit','CL1',{style:'CL1',po:'1',q:n(12),col:[{n:'Red',q:4},{n:'Blue',q:6}]})).error,/add up to 12/);
  assert.equal((await put(own,'edit','CL1',{style:'CL1',po:'1',q:n(12),col:[{n:'Red',q:4},{n:'Blue',q:8}]})).status,200);assert.equal((await get(own,'CL1')).col[1].q,8);
  assert.equal((await put(own,'edit','CL1',{style:'CL1',po:'1',q:n(12)})).status,200);assert.equal((await get(own,'CL1')).col.length,2);
  assert.match((await N('CL2',[{n:'Red',q:'',g:2}],{parts:G})).error,/garment of Red/);assert.match((await N('CL2',[{n:'Red',q:'',g:0},{n:'Red',q:10,g:1},{n:'Blue',q:9,g:1}],{parts:G})).error,/Pant: .*add up to 20/);
  assert.equal((await N('CL2',[{n:'Red',q:'',g:0},{n:'Red',q:10,g:1},{n:'Blue',q:10,g:1}],{parts:G})).status,200);assert.equal((await get(own,'CL2')).col.length,3);
  assert.equal((await N('CL3',undefined,{later:true,q:n(0)})).status,200);assert.equal((await get(own,'CL3')).col,undefined);assert.equal((await put(cu,'late','CL3',{col:[{n:'Red',q:''}]})).status,403);
  assert.equal((await put(own,'late','CL3',{col:[{n:'Red',q:''},{n:'Blue',q:''}]})).status,200);assert.equal((await put(own,'late','CL3',{q:n(12),qty:12,col:[{n:'Red',q:5},{n:'Blue',q:7}]})).status,200);
  const c=await put(cu,'cut','CL3',{n:n(12)});assert.equal(c.status,200);assert.equal((await put(own,'fix','CL3',{seq:c.entry,p:{n:n(3)}})).status,200);const o=await get(own,'CL3');assert.equal(cutT(o,0),3);assert.equal(o.col[1].q,7)});

test('the Order in hand dashboard is for owners and the ERP login',()=>{for(const [r,,see] of RO)assert.equal(see.includes('hand'),['own','own2','own3','erp'].includes(r),r)});

test('delivery date and price: only owners type a price, and it never reaches another login',async()=>{
  const {may}=await import('../public/rules.js');for(const [r] of RO)assert.equal(may(r,'price',{}),['own','own2'].includes(r),r);
  const n=[10,0,0,0,0,0,0],N=(ocn,m)=>put(own,'new','',{style:ocn,ocn,po:'1',g:'Baby boys',qty:10,q:n,...m});
  assert.match((await N('PR1',{ship:'2027-02-30'})).error,/delivery date again/);assert.equal((await N('PR1',{})).status,200);
  assert.equal((await put(own,'late','PR1',{ship:'2027-02-10'})).status,200);assert.match((await put(own,'late','PR1',{ship:'2027-03-10'})).error,/already/);assert.equal((await get(own,'PR1')).ship,'2027-02-10');
  assert.equal((await put(own,'edit','PR1',{style:'PR1',po:'1',q:n,ship:'2027-04-01'})).status,200);assert.equal((await get(own,'PR1')).ship,'2027-04-01');
  assert.equal((await put(cu,'price','PR1',{v:2})).status,403);for(const v of [0,-1,'2',NaN,1e9])assert.equal((await put(own,'price','PR1',{v})).status,400);assert.equal((await put(own,'price','NOPE',{v:2})).status,404);
  const s=await put(own,'price','PR1',{v:2.35});assert.equal(s.status,200);const seen=await call(own,'state?since=0'),p=seen.prices.find(x=>x.key==='p:PR1');assert.equal(p.data.v,2.35);assert.ok(!seen.docs.some(d=>d.key.startsWith('p:')));assert.equal(p.data.n,(await get(own,'PR1')).n);
  const other=JSON.stringify(await call(cu,'state?since=0'));assert.ok(!other.includes('p:PR1')&&!other.includes('2.35')&&!other.includes('prices'));assert.ok(!JSON.stringify(await call(cu,'state?since='+(s.entry-1))).includes('2.35'));
  assert.ok(!JSON.stringify(await call(own,'history?ocn=PR1')).includes('2.35'));
  assert.equal((await put(own,'undo','',{seq:s.entry})).status,200);assert.equal((await call(own,'state?since='+s.entry)).prices[0].data,null);
  const c=await put(cu,'cut','PR1',{n});assert.equal(c.status,200);assert.equal((await put(own,'fix','PR1',{seq:c.entry,p:{n:[5,0,0,0,0,0,0]}})).status,200);assert.equal((await get(own,'PR1')).ship,'2027-04-01')});

test('two people cutting at the same moment cannot pass the limit',async()=>{
  const R=await Promise.all(Array.from({length:8},(_,i)=>put(i%2?cu:cu2,'cut','T1',{n:[0,5,0,0,0,0,0]})));
  const ok=R.filter(r=>r.status===200).length,o=await get(cu,'T1');
  assert.equal(o.cut[0].q[1],ok*5);assert.ok(ok<=4&&ok>=1);assert.ok(R.every(r=>[200,400,503].includes(r.status)))});

test('the same entry sent twice counts once',async()=>{
  const id=nid(),a=await put(cu,'cut','T1',{n:[0,0,0,0,0,0,7]},id),b=await put(cu,'cut','T1',{n:[0,0,0,0,0,0,7]},id);
  assert.equal(a.status,200);assert.equal(b.status,200);assert.equal(a.entry,b.entry);
  assert.equal((await get(cu,'T1')).cut[0].q[6],7)});

test('undo: only your own last entry, and not after someone else has entered',async()=>{
  const was=await get(cu,'T1');
  const a=await put(cu,'cut','T1',{n:[3,0,0,0,0,0,0]});
  assert.equal((await put(cu2,'undo','T1',{seq:a.entry})).status,409);
  assert.equal((await put(cu,'undo','T1',{seq:a.entry})).status,200);
  assert.deepEqual(await get(cu,'T1'),was);
  const b=await put(cu,'cut','T1',{n:[1,0,0,0,0,0,0]});await put(cu2,'cut','T1',{n:[1,0,0,0,0,0,0]});
  assert.match((await put(cu,'undo','T1',{seq:b.entry})).error,/Someone has made another entry/)});

test('pieces move through every stage and never appear from nowhere',async()=>{
  const z=[0,0,0,0,0,0,0],one=k=>{const a=[...z];a[0]=k;return a};
  const ok=async(who,t,p,ocn='T2')=>{const r=await put(who,t,ocn,p);assert.equal(r.status,200,t+': '+r.error)};
  const no=async(who,t,p,re)=>{const r=await put(who,t,'T2',p);assert.equal(r.status,400,t);assert.match(r.error,re)};
  await ok(own,'new',{style:'S2',ocn:'T2',po:'P',g:'Baby girls',qty:10,q:one(10)},'');
  await ok(cu,'cut',{n:one(10)});
  await no(cu,'panel',{g:one(11),d:z,r:z,n:z},/only 10 to check/);
  await ok(cu,'panel',{g:one(8),d:one(2),r:one(1),n:one(1)});          // 9 ready
  await no(cu,'rec',{n:one(1)},/only 0 at printing or embroidery/);
  await no(io,'feed',{line:1,n:one(1)},/only 0 waiting/);
  await ok(cu,'psend',{n:one(9)});await ok(cu,'rec',{n:one(9)});
  await no(cu,'needp',{v:false},/already moved on/);
  await ok(cu,'after',{g:one(8),d:one(1),r:one(1),n:z});               // 9 ready to feed
  await no(io,'feed',{line:5,n:one(1)},/Choose a line/);
  await ok(io,'feed',{line:2,n:one(9)});
  const wasRun=await get(own,'T2');await ok(io,'run',{line:2,i:0,v:true});
  assert.deepEqual(await get(own,'T2'),{...wasRun,run:{'2|0':true}});   // no quantity changes
  await ok(io,'run',{line:2,i:0,v:false});await ok(io,'run',{line:2,i:0,v:true});
  await no(io,'run',{line:2,i:7,v:true},/Choose a size/);await no(io,'run',{line:9,i:0,v:true},/Choose a line/);
  assert.equal((await put(cu,'run','T2',{line:2,i:0,v:true})).status,403);
  await no(io,'out',{line:1,n:one(1)},/only 0 in the line/);
  await ok(io,'out',{line:2,n:one(9)});
  await no(io,'chk',{a:one(8),b:z,c:z,d:one(1)},/Give the reason for 1/);
  await no(io,'chk',{a:one(8),b:z,c:z,d:one(1),why:{Nonsense:1}},/not in the list/);
  await ok(io,'chk',{a:one(7),b:one(1),c:z,d:one(1),why:{Hole:1}});
  await ok(io,'fixd',{k:'chk',b:one(1),c:z});await ok(io,'chk',{a:one(1),b:z,c:z,d:z});
  await no(pk,'fin',{a:one(9),b:z,c:z,d:z},/only 8 to check/);
  await ok(pk,'fin',{a:one(8),b:z,c:z,d:z});
  await no(pk,'irn',{n:one(1)},/only 0 waiting/);
  await ok(pk,'irec',{n:one(8)});await ok(pk,'irn',{n:one(8)});
  await no(pk,'pk',{n:one(9)},/only 8 ironed/);await ok(pk,'pk',{n:one(8)});
  assert.equal((await get(own,'T2')).pk[0],8)});

test('a style picture is saved apart and needs a login to open',async()=>{
  const pic='data:image/jpeg;base64,'+Buffer.from([0xff,0xd8,0xff,0xe0,1,2,3]).toString('base64');
  assert.equal((await put(own,'pic','T1',{pic:'data:text/html;base64,PGI+'})).status,400);
  assert.equal((await put(own,'pic','T1',{pic})).status,200);
  const img=(await get(own,'T1')).img;
  assert.equal((await fetch(U+img)).status,401);
  const r=await fetch(U+img,{headers:{Cookie:cu.cookie}});assert.equal(r.headers.get('content-type'),'image/jpeg');assert.equal((await r.arrayBuffer()).byteLength,7)});

test('new sizes and reasons are shared, and unknown entry types are refused',async()=>{
  assert.equal((await put(own,'size','',{f:'Baby',s:'36 to 48 months'})).status,200);
  assert.equal((await put(own,'size','',{f:'__proto__',s:'x'})).status,400);
  assert.equal((await put(cu,'why','',{s:'Hole 2'})).status,403);
  assert.equal((await put(own,'constructor','T1',{})).status,403);
  assert.equal((await call(cu,'state')).docs.find(d=>d.key==='settings').data.sizes.Baby.at(-1),'36 to 48 months')});

test('guessing a PIN is blocked, even with many tries at once; a new PIN opens it',async()=>{
  const R=await Promise.all(Array.from({length:12},()=>login('9000000004','9999')));
  assert.equal(R.filter(r=>r.status===401).length,5);assert.equal(R.filter(r=>r.status===429).length,7);
  assert.equal((await login('9000000004','5937')).status,429);
  assert.equal((await call(own,'users',{id:ids['9000000004'],name:'Pack',phone:'9000000004',role:'pk',pin:'7314'})).status,200);
  assert.equal((await call(pk,'state')).status,401,'old session ends with the old PIN');
  assert.equal((await login('9000000004','5937')).status,401);
  assert.equal((await login('9000000004','7314')).status,200)});

test('a switched-off login stops working at once',async()=>{
  await call(own,'users',{id:ids['9000000003'],name:'Cut B',phone:'9000000003',role:'cu',active:false});
  assert.equal((await call(cu2,'state')).status,401);assert.equal((await login('9000000003','5937')).status,401)});

test('log out ends the session on the server',async()=>{
  await call(io,'logout',{});assert.equal((await call(io,'state')).status,401)});

test('entries saved by the mock-up (floor1) still load',async()=>{
  const old=JSON.parse(JSON.stringify(seed()));old.orders[0].pk[0]=61;old.orders.forEach(o=>{delete o.aR;delete o.rej});
  old.lv=2;old.log={'2026-01-02':{2101:{pk:61}}};
  const r=await call(own,'sample',{floor1:old});assert.equal(r.status,200);assert.equal(r.docs.length,old.orders.length+1);
  const o=r.docs.find(d=>d.key==='o:2101').data;assert.equal(o.pk[0],61);assert.equal(o.log['2026-01-02'].pk,61);assert.equal(o.rej.length,6);
  assert.equal(await get(own,'T1'),undefined)});

test('a set pack: each garment is followed alone, and only full sets can be packed',async()=>{
  const p={style:'SET',ocn:'K1',po:'P9',g:'Baby boys',qty:30,q:[10,20,0,0,0,0,0],parts:[{name:'T-shirt',each:2},{name:'Shorts',each:1}]};
  const bad=async(parts,m)=>assert.match((await put(own,'new','',{...p,parts})).error,m);
  await bad([],/1 to 6/);await bad([{name:'A',each:1}],/at least 2/);await bad([{name:'A',each:1},{name:'a ',each:1}],/same name/);await bad([{name:'A',each:21}],/1 to 20/);await bad([{name:' ',each:2}],/garment name/);
  assert.equal((await put(own,'new','',p)).status,200);
  let o=await get(own,'K1');assert.deepEqual(o.parts.map(x=>x.q.slice(0,2)),[[20,40],[10,20]]);
  const go=(type,n,part)=>put(own,type,'K1',{part,...n}),row=(a,b)=>[a,b,0,0,0,0,0],no=row(0,0);
  assert.match((await go('cut',{n:row(1,1)})).error,/garment/);assert.match((await go('cut',{n:row(1,1)},2)).error,/garment/);
  assert.match((await go('cut',{n:row(22,0)},0)).error,/only 21 left to cut/);
  for(const [part,n] of [[0,row(20,40)],[1,row(10,15)]]){
    const chk={a:n,b:no,c:no,d:no};
    for(const [type,x] of [['cut',{n}],['panel',{g:n,d:no,r:no,n:no}],['needp',{v:false}],['feed',{line:1,n}],['out',{line:1,n}],['chk',chk],['fin',chk],['irec',{n}],['irn',{n}]]){const r=await go(type,x,part);assert.equal(r.status,200,type+' '+r.error)}}
  assert.match((await put(own,'pk','K1',{n:row(0,16)})).error,/only 15 full sets/);
  assert.equal((await put(own,'pk','K1',{n:row(4,15)})).status,200);
  o=await get(own,'K1');assert.deepEqual(o.pk.slice(0,2),[4,15]);assert.deepEqual(o.parts.map(x=>x.pk.slice(0,2)),[[8,30],[4,15]]);
  assert.match((await put(own,'pk','K1',{n:row(0,1)})).error,/only 0 full sets/);
  assert.equal((await put(own,'pk','K1',{n:row(6,0)})).status,200)});

test('an owner corrects old entries, and every later entry still has to fit',async()=>{
  for(const [name,phone,role] of [['Cut A','9000000021','cu'],['Cut B','9000000022','cu'],['Pack','9000000023','pk']])assert.equal((await call(own,'users',{name,phone,role,pin:'5937'})).status,200);
  [cu,cu2,pk]=await Promise.all(['9000000021','9000000022','9000000023'].map(x=>login(x,'5937')));
  const z7=(a=0,b=0)=>[a,b,0,0,0,0,0],p={style:'FX',ocn:'F1',po:'P1',g:'Baby boys',qty:100,q:z7(60,40)};
  assert.equal((await put(own,'new','',p)).status,200);
  const c1=await put(cu,'cut','F1',{n:z7(30,10)}),c2=await put(cu2,'cut','F1',{n:z7(20,5)});assert.equal(c2.status,200);
  const pn=await put(own,'panel','F1',{g:z7(45,15),d:z7(),r:z7(),n:z7()});assert.equal(pn.status,200,pn.error);
  const hist=async w=>call(w,'history?ocn=f1'),fix=(seq,n,w=own)=>put(w,'fix','F1',{seq,p:n&&{n}});
  // An owner corrects every entry. The cutting team sees and changes only the cutting.
  assert.deepEqual((await hist(cu)).list.map(r=>r.type),['cut','cut']);assert.deepEqual((await hist(pk)).list,[]);
  assert.equal((await fix(c1.entry,z7(1),pk)).status,403);assert.equal((await put(cu,'fix','F1',{seq:pn.entry,p:{g:z7(1),d:z7(),r:z7(),n:z7()}})).status,403);assert.equal((await put(cu,'fix','F1',{seq:999999,p:null})).status,403);
  for(const t of ['edit','cancel','restore'])assert.equal((await put(pk,t,'F1',{})).status,403);
  let h=await hist(own);assert.deepEqual(h.list.map(r=>[r.type,r.name]),[['cut','Cut A'],['cut','Cut B'],['panel','Owner']]);
  // Too little cut for the panel check, too much for the cutting limit, and nonsense.
  assert.match((await fix(c1.entry,z7(20,10))).error,/later entry would not fit: Panel check/);
  assert.match((await fix(c1.entry,null)).error,/would not fit/);
  assert.match((await fix(c1.entry,z7(64,10))).error,/left to cut/);
  assert.match((await fix(c2.entry,z7(34,5))).error,/left to cut/);
  for(const bad of [z7(-1),[1],'x',z7(1.5)])assert.equal((await fix(c1.entry,bad)).status,400);
  assert.equal((await fix(999999,z7(1))).status,400);
  const was=await get(own,'F1');assert.equal(cutT(was,0),50);
  // A good correction, corrected again, then undone.
  assert.equal((await fix(c1.entry,z7(28,12))).status,200);
  let o=await get(own,'F1');assert.equal(cutT(o,0),48);assert.equal(cutT(o,1),17);
  const f2=await fix(c1.entry,z7(26,12));assert.equal(f2.status,200);assert.equal(cutT(await get(own,'F1'),0),46);
  h=await hist(own);assert.deepEqual([h.list[0].was.n[0],h.list[0].p.n[0],h.list[0].fix.name,h.list.length],[30,26,'Owner',3]);
  assert.equal((await put(own,'undo','',{seq:f2.entry})).status,200);assert.equal(cutT(await get(own,'F1'),0),48);
  // Remove the panel check, then the cutting entry can go too, and come back.
  assert.equal((await fix(pn.entry,null)).status,200);assert.match((await fix(pn.entry,null)).error,/already removed/);
  assert.equal((await fix(c1.entry,null)).status,200);assert.equal(cutT(await get(own,'F1'),0),20);
  assert.equal((await fix(c1.entry,z7(30,10))).status,200);assert.equal((await put(own,'fix','F1',{seq:pn.entry,p:{g:z7(45,15),d:z7(),r:z7(),n:z7()}})).status,200);
  assert.deepEqual(await get(own,'F1'),was)});

test('an owner changes order details, cancels an order and brings it back',async()=>{
  const q=(a,b)=>[a,b,0,0,0,0,0],ed=x=>put(own,'edit','F1',{style:'FX2',po:'P2',q:q(60,40),...x});
  assert.match((await ed({q:q(46,40)})).error,/50 are already cut/);assert.equal((await ed({q:q(47,40)})).status,200);
  assert.equal((await ed({q:q(0,0)})).status,400);assert.equal((await ed({style:' '})).status,400);
  assert.equal((await ed({})).status,200);let o=await get(own,'F1');assert.deepEqual([o.style,o.po,o.q[0]],['FX2','P2',60]);
  // Old entries can still be corrected after the details changed.
  const h=await call(own,'history?ocn=F1'),c=h.list.find(r=>r.type==='cut');assert.equal((await put(own,'fix','F1',{seq:c.seq,p:{n:q(29,10)}})).status,200);
  o=await get(own,'F1');
  assert.equal((await put(own,'cancel','F1',{})).status,200);assert.ok(!await get(own,'F1'));
  assert.equal((await put(cu,'cut','F1',{n:q(1,0)})).status,404);
  assert.deepEqual((await call(own,'history?ocn=')).gone.map(g=>[g.ocn,g.name]),[['F1','Owner']]);
  assert.equal((await put(own,'restore','F1',{})).status,200);assert.deepEqual(await get(own,'F1'),o);
  assert.equal((await put(own,'restore','F1',{})).status,409);assert.deepEqual((await call(own,'history?ocn=')).gone,[]);
  assert.equal((await put(own,'fix','F1',{seq:c.seq,p:{n:q(30,10)}})).status,200);
  // The number can be used again after a cancel; then the old one cannot come back over it.
  assert.equal((await put(own,'cancel','F1',{})).status,200);
  assert.equal((await put(own,'new','',{style:'N',ocn:'F1',po:'P',g:'Baby boys',qty:5,q:q(5,0)})).status,200);
  assert.equal((await put(own,'restore','F1',{})).status,409);assert.deepEqual((await call(own,'history?ocn=F1')).list,[])});

test('only Owner 1 changes an OCN number, and everything of the order moves with it',async()=>{
  const q=(a,b)=>[a,b,0,0,0,0,0],ren=(who,o,v)=>put(who,'ocn',o,{v}),mk=(ocn,x={})=>put(own,'new','',{style:'R'+ocn,ocn,po:'P',g:'Baby boys',qty:100,q:q(60,40),...x}),hist=async o=>(await call(own,'history?ocn='+o)).list;
  assert.equal((await mk('R1')).status,200);assert.equal((await mk('R2')).status,200);
  assert.equal((await put(cu,'cut','R1',{n:q(20,10)})).status,200);assert.equal((await put(cu,'cut','R1',{n:q(10,0)})).status,200);assert.equal((await put(own,'price','R1',{v:4.5})).status,200);
  // Nobody else, not even Owner 2.
  assert.equal((await call(own,'users',{name:'O2',phone:'9000000051',role:'own2',pin:'5937'})).status,200);const o2=await login('9000000051','5937');
  for(const u of [o2,cu,pk])assert.equal((await ren(u,'R1','R9')).status,403);
  for(const [v,m] of [['',/Type the OCN/],['R1',/already the OCN/],['r2',/already used/],['x'.repeat(41),/too long/]])assert.match((await ren(own,'R1',v)).error,m);
  const was=await get(own,'R1'),n=(await hist('R1')).length,id=nid(),r=await put(own,'ocn','R1',{v:' Rx/7 '},id);assert.equal(r.status,200);
  assert.equal((await put(own,'ocn','R1',{v:' Rx/7 '},id)).status,200); // the same entry sent twice
  assert.ok(!await get(own,'R1'));assert.deepEqual(await get(own,'RX/7'),{...was,ocn:'Rx/7'});
  // Other phones are told that the old number is gone and get the new one.
  const s=await call(cu,'state?since='+(r.seq-6));assert.ok(s.docs.some(d=>d.key==='o:R1'&&d.data===null)&&s.docs.some(d=>d.key==='o:RX/7'&&d.data));assert.ok(!s.prices);
  const P=(await call(own,'state')).prices;assert.ok(P.some(p=>p.key==='p:RX/7'&&p.data.v===4.5)&&!P.some(p=>p.key==='p:R1'));
  const h=await hist('Rx/7');assert.equal(h.length,n+1);assert.deepEqual(h.at(-1).p,{v:'Rx/7',was:'R1'});assert.deepEqual((await hist('R1')).map(x=>x.type),['ocn']);assert.ok(!(await call(own,'history?ocn=')).gone.some(g=>/^R/.test(g.ocn)));
  assert.equal((await put(own,'undo','Rx/7',{seq:h.at(-1).seq})).status,409);assert.equal((await put(cu,'cut','R1',{n:q(1,0)})).status,404);
  // Old entries can still be corrected, the limit holds, and work goes on.
  assert.equal((await put(own,'fix','Rx/7',{seq:h.find(x=>x.type==='cut').seq,p:{n:q(25,10)}})).status,200);assert.equal((await put(cu,'cut','Rx/7',{n:q(60,0)})).status,400);assert.equal((await put(cu,'cut','Rx/7',{n:q(5,5)})).status,200);
  assert.equal(cutT(await get(own,'RX/7'),0),40);
  // Only the letters change; back to the first number; the old number is free for a new order.
  assert.equal((await ren(own,'Rx/7','RX/7')).status,200);assert.equal((await ren(own,'RX/7','R1')).status,200);assert.equal((await ren(own,'R1','R3')).status,200);
  assert.equal((await mk('R1')).status,200);assert.match((await ren(own,'R3','R1')).error,/already used/);
  const l=(await hist('R3')).find(x=>x.type==='cut');assert.equal((await put(own,'fix','R3',{seq:l.seq,p:{n:q(24,10)}})).status,200);assert.equal(cutT(await get(own,'R3'),0),39);
  // A cancelled order keeps its number; a renumbered order can be cancelled and brought back.
  assert.equal((await put(own,'cancel','R2',{})).status,200);assert.match((await ren(own,'R3','R2')).error,/cancelled order/);assert.equal((await put(own,'restore','R2',{})).status,200);
  const k=await get(own,'R3');assert.equal((await put(own,'cancel','R3',{})).status,200);assert.equal((await put(own,'restore','R3',{})).status,200);assert.deepEqual(await get(own,'R3'),k);
  // Two people at the same moment: nothing is lost and the old number does not come back.
  const [a,b]=await Promise.all([ren(own,'R3','R4'),put(cu,'cut','R3',{n:q(1,0)})]);assert.equal(a.status,200);assert.ok([200,404].includes(b.status));assert.ok(!await get(own,'R3'));assert.equal(cutT(await get(own,'R4'),0),b.status===200?40:39);
  // A set pack: every garment follows.
  assert.equal((await mk('RS',{qty:10,q:q(6,4),parts:[{name:'Top',each:1},{name:'Pant',each:1}]})).status,200);assert.equal((await put(cu,'cut','RS',{part:1,n:q(3,0)})).status,200);assert.equal((await ren(own,'RS','RT')).status,200);
  const st=await get(own,'RT');assert.deepEqual(st.parts.map(p=>p.ocn),['RT','RT']);assert.equal((await put(own,'fix','RT',{seq:(await hist('RT')).find(x=>x.type==='cut').seq,p:{n:q(4,0)}})).status,200);
  for(const o of ['R1','R2','R4','RT'])assert.equal((await put(own,'cancel',o,{})).status,200)});

test('corrections in a set pack and in every kind of entry',async()=>{
  const row=(a,b)=>[a,b,0,0,0,0,0],no=row(0,0);
  let h=await call(own,'history?ocn=K1');assert.equal(h.list.length,20);
  const was=await get(own,'K1');
  // Saving every entry again with its own numbers changes nothing.
  for(const r of h.list){if(r.type==='needp')continue;const x=await put(own,'fix','K1',{seq:r.seq,p:r.p});assert.equal(x.status,200,r.type+' '+x.error)}
  assert.deepEqual(await get(own,'K1'),was);
  const last=h.list.at(-1);assert.equal(last.type,'pk');
  assert.match((await put(own,'fix','K1',{seq:last.seq,p:{n:row(7,0)}})).error,/full sets/);
  assert.equal((await put(own,'fix','K1',{seq:last.seq,p:{n:row(5,0)}})).status,200);
  const o=await get(own,'K1');assert.equal(o.pk[0],9);assert.deepEqual(o.parts.map(p=>p.pk[0]),[18,9]);
  assert.equal((await put(own,'edit','K1',{style:'SET',po:'P9',q:row(12,20)})).status,200);
  assert.deepEqual((await get(own,'K1')).parts.map(p=>p.q[0]),[24,12])});

test('the ERP login sees everything and changes nothing',async()=>{
  assert.equal((await call(own,'users',{name:'Erp',phone:'9000000031',role:'erp',pin:'5937'})).status,200);
  const e=await login('9000000031','5937'),was=await get(own,'K1');assert.equal(e.user.role,'erp');
  assert.deepEqual(await get(e,'K1'),was);assert.ok((await call(e,'history?ocn=K1')).list.length);
  const u=await call(e,'users');assert.equal(u.status,200);assert.ok(u.users.length>5);assert.ok(!/phone|salt|90000000/.test(JSON.stringify(u.users)));
  for(const t of ['new','pic','cut','ex','bun','panel','pan','bchk','bdec','needp','psend','rec','after','feed','run','out','chk','fin','fixd','irec','irn','irw','pk','size','why','fix','edit','cancel','restore'])
    assert.equal((await put(e,t,'K1',{part:0,n:[1,0,0,0,0,0,0]})).status,403,t);
  assert.equal((await call(e,'users',{name:'x',phone:'9000000032',role:'own',pin:'5937'})).status,403);assert.equal((await call(e,'sample',{})).status,403);
  assert.deepEqual(await get(own,'K1'),was)});

test('Owner 3 sees everything, also prices and phone numbers, and changes nothing',async()=>{
  const {seesPrice,NM,may,EN}=await import('../public/rules.js'),[,,see,enter]=RO.find(r=>r[0]==='own3');assert.deepEqual(enter,[]);for(const s of Object.keys(NM))assert.equal(see.includes(s),!['neworder','cost'].includes(s),s);for(const t of Object.keys(EN))assert.ok(!may('own3',t,{}),t);
  assert.equal((await call(own,'users',{name:'O3',phone:'9000000041',role:'own3',pin:'5937'})).status,200);const v=await login('9000000041','5937'),was=await get(own,'K1');assert.equal(v.user.role,'own3');assert.deepEqual(await get(v,'K1'),was);assert.ok((await call(v,'history?ocn=K1')).list.length);
  assert.equal((await put(own,'price','K1',{v:3.5})).status,200);assert.ok(seesPrice('own3')&&(await call(v,'state')).prices.some(p=>p.key==='p:K1'&&p.data.v===3.5));
  const u=await call(v,'users');assert.equal(u.status,200);assert.ok(u.users.every(x=>x.phone));assert.ok(!/salt|"pin"/.test(JSON.stringify(u)));
  for(const t of Object.keys(EN))assert.equal((await put(v,t,'K1',{part:0,n:[1,0,0,0,0,0,0],v:1})).status,403,t);
  assert.equal((await call(v,'users',{name:'x',phone:'9000000042',role:'own',pin:'5937'})).status,403);assert.equal((await call(v,'sample',{})).status,403);assert.equal((await put(own,'price','K1',{v:''})).status,200);assert.deepEqual(await get(own,'K1'),was)});

test('the morning email goes out at the set time, with yesterday, and never holds prices',async()=>{
  const {report,holds,lineList}=await import('../public/report.js'),{ago}=await import('../public/rules.js'),run=()=>fetch(U+'/cdn-cgi/handler/scheduled?cron=0+4+*+*+*');
  assert.deepEqual([(await call(own,'mail')).ready,(await call(own,'mail')).last],[true,null]);
  assert.equal((await run()).status,200);const m=mails.at(-1);assert.equal(mails.length,1);assert.deepEqual(m.b.to,['boss@example.com']);assert.equal(m.h.authorization,'Bearer k-test');assert.equal(m.h['idempotency-key'],'floor-'+ago(1));
  assert.match(m.b.subject,new RegExp('^Floor report '+ago(1).split('-').reverse().join('-')));assert.ok(!/\$|price/i.test(m.b.html+m.b.text));
  assert.match(m.b.text,/Orders that are behind/);{const {seed}=await import('../public/rules.js'),L=seed().orders,o=L.find(o=>o.ocn==='2101');o.style='<i>x';o.ship=ago(3);
    const p={connected:true,orders:[{no:'2102',steps:[{name:'CUTTING',cat:'new',due:ago(4)}]}]},r=report(L,ago(1),p);assert.match(r.text,/- <i>x \(OCN 2101\): the delivery date was .*3 days ago/);assert.ok(!r.html.includes('<i>x'));assert.match(r.text,/OCN 2102\): .*CUTTING by 4 days/);assert.ok(!/could not be read/.test(r.text));assert.match(report(L,ago(1)).text,/TNA steps could not be read/)}
  const s=await call(own,'mail');assert.deepEqual([s.last.ok,s.last.day],[true,ago(1)]);
  // Corrections and other office work are not in it, the owner's wish.
  assert.ok(!('desk' in s));assert.ok(!/correct|New orders|program/i.test(m.b.html+m.b.text));
  // Only Owner 1 can ask for one now, once a minute; others who see the page see how it went.
  assert.equal((await call(own,'mail',{})).status,429);assert.equal((await call(cu,'mail')).status,403);assert.equal((await call(cu,'mail',{})).status,403);
  // A refused address is told on the page.
  mailCode=403;await run();mailCode=200;assert.match((await call(own,'mail')).last.error,/refused this address/);
  // What it says: the four numbers, each line, attention and orders behind; the long lists are cut short.
  const S=convert(seed()).orders,T=report(S,ago(0));assert.match(T.text,/^Cut: 560$/m);assert.match(T.text,/^Line 1: 960$/m);{const A=holds(S,lineList(S,ago(0)),'x');assert.equal(T.text.split('Needs your attention')[1].split('Orders that are behind')[0].split('\n- ').length-1,Math.min(6,A.length));if(A.length>6)assert.match(T.text,new RegExp(`And ${A.length-6} more in the app`))}assert.ok(T.text.includes('SC-101'));assert.ok(holds(S,lineList(S,ago(0)),'x').length);
  assert.match(report(S,'2020-01-01').subject,/no floor work entered/);assert.match(report([],ago(0)).text,/No floor work was entered/);
  assert.ok(!report([{...S[0],style:'<img src=x>'}],ago(0)).html.includes('<img'))});

test('the quality manager views every order at every stage, and enters only the cartons',async()=>{
  const [,,see,enter]=RO.find(r=>r[0]==='qm');assert.deepEqual(enter,['carton']);
  for(const s of [...TM.cut.s,...TM.inw.s,...TM.pack.s,'orders','dash','mail'])assert.ok(see.includes(s),s);
  for(const s of ['neworder','fix','users','sizes','reasons'])assert.ok(!see.includes(s),s);
  assert.equal((await call(own,'users',{name:'Q',phone:'9000000033',role:'qm',pin:'5937'})).status,200);const q=await login('9000000033','5937');
  assert.ok(await get(q,'K1'));assert.equal((await put(q,'chk','K1',{part:0})).status,403);assert.equal((await put(q,'new','',{})).status,403);
  assert.equal((await call(q,'history?ocn=K1')).status,403);assert.equal((await call(q,'users')).status,403)});

test('the cutting limit is unchanged from the mock-up',()=>{
  const o=convert(seed()).orders[4];assert.equal(exq(o,0),5);assert.equal(o.q[0]+exq(o,0)-cutT(o,0),55)});

test('planning pages read Jira, only for the logins that may see them, and never write',async()=>{
  const {createServer}=await import('node:http'),{jiraSample}=await import('../preview/jira-sample.js'),{shape}=await import('../src/jira.js');
  const all=jiraSample(),asked=[];let mode='ok';
  const jira=createServer((q,s)=>{asked.push({m:q.method,u:q.url,a:q.headers.authorization});
    if(mode==='bearer'?!q.headers.authorization.startsWith('Bearer '):mode!=='ok'){s.writeHead(mode==='bearer'?401:mode);return s.end('{}')}
    const two=new URL(q.url,'http://x').searchParams.get('nextPageToken')==='p2';
    s.setHeader('Content-Type','application/json');s.end(JSON.stringify(two?{issues:all.slice(20),isLast:true}:{issues:all.slice(0,20),nextPageToken:'p2'}))});
  await new Promise(r=>jira.listen(8797,r));
  try{
    const {plan}=await import('../src/jira.js?own'),env={JIRA_URL:'http://localhost:8797/',JIRA_USER:'viewer',JIRA_TOKEN:'k',JIRA_PROJECT:'DEMO'};
    assert.deepEqual(await plan({}),{connected:false});
    mode=401;await assert.rejects(plan(env),/did not accept the key/);
    mode=500;await assert.rejects(plan(env),/not answering/);
    mode='bearer';asked.length=0;const other=await (await import('../src/jira.js?bearer')).plan(env);assert.equal(other.orders.length,3);assert.deepEqual(asked.map(a=>a.a.split(' ')[0]),['Basic','Bearer','Bearer']);
    mode='ok';asked.length=0;const d=await plan(env);
    assert.equal(d.orders.length,3);assert.deepEqual(d.cols,['Idea','To Do','In Progress','Done']);assert.equal(d.loose.length,0);
    const o=d.orders.find(o=>o.no==='2105');
    assert.equal(o.steps.length,17);assert.equal(o.buyer,'Sample Buyer A');assert.equal(o.qty,'5,000');
    assert.ok(o.steps.some(s=>s.name==='PPM'),'a step not linked to its order is matched by name');
    assert.equal(o.steps.find(s=>s.name==='SIZE SET').subs.length,1);
    assert.equal(asked.length,2);assert.ok(asked.every(a=>a.m==='GET'&&a.a==='Basic '+btoa('viewer:k')));
    await plan(env);assert.equal(asked.length,2,'kept for a minute');
    assert.ok(!JSON.stringify(d).includes('viewer'));
    assert.deepEqual(shape([]),{orders:[],loose:[],cols:[]});
  }finally{jira.close()}
  for(const [id,,see,enter] of RO){const may=['own','own2','own3','erp','qm','me','pm','fab'].includes(id);for(const s of TM.plan.s){assert.equal(see.includes(s),may,id+' '+s);if(!['own','own2'].includes(id))assert.ok(!enter.includes(s))}}
  assert.equal((await call(null,'plan')).status,401);
  assert.equal((await call(cu,'plan')).status,403);
  const r=await call(own,'plan');assert.equal(r.status,200);assert.equal(r.connected,false);
  assert.equal((await call(own,'plan',{x:1})).status,404)});

test('the fabric manager views the orders, the dashboard and the planning pages, and enters only the fabric program',async()=>{
  assert.equal((await call(own,'users',{name:'Fabric',phone:'9000000077',role:'fab',pin:'5938'})).status,200);
  const u=await login('9000000077','5938'),[,,see,enter]=RO.find(r=>r[0]==='fab');assert.equal(u.user.role,'fab');
  assert.deepEqual(see,['orders','dash',...TM.plan.s,'fabric','rope','cost']);assert.deepEqual(enter,['fabric','rope','cost']);
  assert.equal((await call(u,'state')).status,200);assert.equal((await call(u,'plan')).status,200);
  assert.equal((await call(u,'users')).status,403);assert.equal((await call(u,'history?ocn=K1')).status,403);assert.equal((await call(u,'sample',{})).status,403);
  for(const type of ['new','cut','pok','feed','out','chk','fin','pk','fix','edit','cancel','restore','size','why','pic'])assert.equal((await put(u,type,'K1',{})).status,403,type)});

test('the open http address is refused, so no PIN travels over it',async()=>{
  const {request}=await import('node:http');
  const ask=Host=>new Promise((ok,no)=>request({port,path:'/api/me',headers:{Host}},r=>{r.resume();ok(r.statusCode)}).on('error',no).end());
  assert.equal(await ask('floor.test'),403);assert.equal(await ask('localhost:'+port),200)});

test('each order, and each garment in a set, keeps its own printing and embroidery',async()=>{
  const q=[5,0,0,0,0,0,0],base={style:'W',po:'P',g:'Baby girls',qty:5,q},mk=async(ocn,x)=>{const r=await put(own,'new','',{...base,ocn,...x});return r.status===200?get(own,ocn):r};
  assert.equal(workName(['fp','bp']),'Front and back printing');assert.equal(workName(['em','rp','lp']),'Left panel and right panel printing, and embroidery');assert.equal(workName(['em']),'Embroidery');assert.equal(workName(null),'');
  const a=await mk('W1',{work:['em','fp','bp']});assert.deepEqual(a.work,['fp','bp','em']);assert.equal(a.print,true);
  assert.equal((await mk('W2',{work:'no'})).print,false);
  const c=await mk('W3',{});assert.ok(!('work' in c));assert.equal(c.print,true);
  assert.equal((await mk('W4',{work:['x']})).status,400);assert.equal((await mk('W4',{work:[['fp']]})).status,400);
  const s=await mk('W5',{parts:[{name:'Top',each:1,work:['fp']},{name:'Pant',each:1,work:['lp','rp']},{name:'Cap',each:1,work:'no'}]});
  assert.deepEqual(s.parts.map(p=>[p.print,p.work]),[[true,['fp']],[true,['lp','rp']],[false,undefined]]);
  const set=(who,p)=>put(who,'needp','W1',p);
  assert.equal((await set(await login('9000000077','5938'),{v:true,w:['pr']})).status,403);
  assert.equal((await set(cu,{v:false})).status,200);assert.ok(!('work' in await get(own,'W1')));
  await set(cu,{v:true,w:['pr']});await put(cu,'cut','W1',{n:q});const z=[0,0,0,0,0,0,0];await put(cu,'panel','W1',{g:q,d:z,r:z,n:z});await put(cu,'psend','W1',{n:q});
  assert.equal((await set(cu,{v:true,w:['lp','em']})).status,200);assert.deepEqual((await get(own,'W1')).work,['lp','em']);   // the name of the work can still be corrected
  assert.match((await set(cu,{v:false})).error,/already moved on/);
  const h=(await call(own,'history?ocn=W1')).list,cut=h.find(r=>r.type==='cut');assert.equal((await put(own,'fix','W1',{seq:cut.seq,p:{n:q}})).status,200);assert.deepEqual((await get(own,'W1')).work,['lp','em'])});

test('left and right panels are counted on their own, and a replaced panel is printed again',async()=>{
  const at=n=>[n,0,0,0,0,0,0],z=at(0),L='LR',on=()=>get(own,L),ready=async()=>av(await on(),0);
  const ok=async(t,p)=>{const r=await put(t==='feed'?own:cu,t,L,p);assert.equal(r.status,200,t+': '+r.error)},no=async(t,p,re)=>{const r=await put(cu,t,L,p);assert.equal(r.status,400);assert.match(r.error,re)};
  assert.equal((await put(own,'new','',{style:'LR',ocn:L,po:'P',g:'Baby girls',qty:100,q:at(100),work:['lp','rp']})).status,200);
  await ok('cut',{n:at(100)});await ok('panel',{g:at(100),d:z,r:z,n:z});
  await no('psend',{n:at(100)},/Choose the panel/);await no('psend',{lane:'fp',n:at(1)},/Choose the panel/);await no('psend',{lane:'constructor',n:at(1)},/Choose the panel/);
  await ok('psend',{lane:'lp',n:at(100)});await ok('rec',{lane:'lp',n:at(100)});await no('rec',{lane:'rp',n:at(1)},/only 0 at printing/);
  await ok('after',{lane:'lp',re:true,g:at(96),d:at(4),r:at(3),n:at(1)});assert.equal(await ready(),0);     // no right panels yet
  await no('needp',{v:true,w:['fp']},/panels cannot change/);await ok('needp',{v:true,w:['lp','rp','em']});
  await ok('psend',{lane:'rp',n:at(100)});await ok('rec',{lane:'rp',n:at(100)});await ok('after',{lane:'rp',re:true,g:at(98),d:at(2),r:at(2),n:z});
  assert.equal(await ready(),96);await no('psend',{lane:'lp',n:at(4)},/only 3 ready/);
  assert.equal((await put(own,'feed',L,{line:1,n:at(97)})).status,400);await ok('feed',{line:1,n:at(96)});
  await ok('psend',{lane:'lp',n:at(3)});await ok('rec',{lane:'lp',n:at(3)});await ok('psend',{lane:'rp',n:at(2)});await ok('rec',{lane:'rp',n:at(2)});
  await ok('after',{lane:'rp',re:true,g:at(2),d:z,r:z,n:z});assert.equal(await ready(),96);
  await ok('after',{lane:'lp',re:true,g:at(3),d:z,r:z,n:z});assert.equal(await ready(),99);
  const o=await on();assert.equal(okay(o.lane.rp,0),100);assert.equal(sum(Object.values(o.log).map(x=>x.nr||0)),1);
  // a correction works the order out again, and the later feeding must still fit
  const h=(await call(own,'history?ocn='+L)).list,a=h.filter(r=>r.type==='after').sort((x,y)=>x.seq-y.seq)[0];
  assert.equal(a.p.lane,'lp');assert.equal((await put(own,'fix',L,{seq:a.seq,p:{g:at(97),d:at(3),r:at(3),n:z}})).status,200);assert.equal(await ready(),100);
  assert.equal((await put(own,'fix',L,{seq:a.seq,p:{g:at(90),d:at(10),r:at(3),n:at(7)}})).status,400)});

test('without separate panels a replaced piece is printed again too, and older entries keep their count',async()=>{
  const at=n=>[n,0,0,0,0,0,0],z=at(0);
  for(const [ocn,re,first] of [['RP1',true,8],['RP2',undefined,9]]){const ok=async(t,p)=>{const r=await put(cu,t,ocn,p);assert.equal(r.status,200,t+': '+r.error)},ready=async()=>av(await get(own,ocn),0);
    await put(own,'new','',{style:'R',ocn,po:'P',g:'Baby girls',qty:10,q:at(10)});
    await ok('cut',{n:at(10)});await ok('panel',{g:at(10),d:z,r:z,n:z});await ok('psend',{n:at(10)});await ok('rec',{n:at(10)});
    await ok('after',{...(re?{re}:{}),g:at(8),d:at(2),r:at(1),n:at(1)});assert.equal(await ready(),first);
    if(re){await ok('psend',{n:at(1)});await ok('rec',{n:at(1)});await ok('after',{re,g:at(1),d:z,r:z,n:z});assert.equal(await ready(),9)}
    else assert.equal((await put(cu,'psend',ocn,{n:at(1)})).status,400);
    const c=(await call(own,'history?ocn='+ocn)).list.find(r=>r.type==='cut');assert.equal((await put(own,'fix',ocn,{seq:c.seq,p:{n:at(10)}})).status,200)}});

test('the cutting and finishing teams save as often as they like and change their own quantities',async()=>{
  const q=(n,m=0)=>[n,m,0,0,0,0,0],z=q(0),who=async(role,phone)=>{assert.equal((await call(own,'users',{name:role,phone,role,pin:'5937'})).status,200);return login(phone,'5937')};
  const c=await who('cu','9000000061'),io=await who('io','9000000062'),p=await who('pk','9000000063'),fm=await who('fm','9000000064');
  const ok=async(w,t,x)=>{const r=await put(w,t,'TM1',x);assert.equal(r.status,200,t+': '+r.error);return r},bad=async(w,t,x,s)=>assert.equal((await put(w,t,'TM1',x)).status,s,t),on=()=>get(own,'TM1');
  await put(own,'new','',{style:'T',ocn:'TM1',po:'P',g:'Baby girls',qty:100,q:q(100),work:'no'});
  const c1=await ok(c,'cut',{n:q(30)});await ok(c,'cut',{n:q(20)});await ok(c,'cut',{n:q(10)});let o=await on();assert.equal(o.cut.length,1);assert.equal(o.cut[0].q[0],60);
  await ok(c,'fix',{seq:c1.entry,p:{n:q(40)}});assert.equal((await on()).cut[0].q[0],70);
  await bad(c,'fix',{seq:c1.entry,p:{n:q(90)}},400);                                    // the cutting limit stays
  const u=await ok(c,'fix',{seq:c1.entry,p:{n:q(45)}});await ok(c,'undo',{seq:u.entry});assert.equal((await on()).cut[0].q[0],70);
  await ok(c,'panel',{g:q(70),d:z,r:z,n:z});const fd=await ok(io,'feed',{line:1,n:q(70)});await ok(io,'out',{line:1,n:q(60)});await ok(io,'chk',{a:q(50),b:z,c:z,d:z,why:{}});
  await bad(io,'fix',{seq:fd.entry,p:{line:1,n:q(65)}},403);                             // line entries still go to an owner
  const f1=await ok(p,'fin',{a:q(40),b:z,c:z,d:z,why:{}});await ok(p,'irec',{n:q(40)});const i1=await ok(p,'irn',{n:q(30)}),p1=await ok(p,'pk',{n:q(20)});
  await ok(p,'fix',{seq:p1.entry,p:{n:q(25)}});await ok(p,'fix',{seq:i1.entry,p:{n:q(35)}});await ok(p,'fix',{seq:f1.entry,p:{a:q(45),b:z,c:z,d:z,why:{}}});
  o=await on();assert.deepEqual([o.fin[0][0],o.irn[0],o.pk[0]],[45,35,25]);
  await bad(p,'fix',{seq:i1.entry,p:{n:q(10)}},400);await bad(p,'fix',{seq:c1.entry,p:null},403);await bad(c,'fix',{seq:p1.entry,p:null},403);
  const h=async w=>(await call(w,'history?ocn=TM1'));assert.deepEqual([...new Set((await h(p)).list.map(r=>r.type))],['fin','irec','irn','pk']);
  assert.equal((await h(io)).status,403);assert.equal((await h(fm)).status,403);await bad(fm,'fix',{seq:p1.entry,p:null},403);
  for(const t of ['edit','cancel'])await bad(c,t,{},403)});

test('the four panels of a pant are counted bundle by bundle, and a short bundle waits',async()=>{
  const at=n=>[n,0,0,0,0,0,0],z=at(0),L='PNT',on=()=>get(own,L),no4=[0,0,0,0];
  const w=(await call(own,'users',{name:'C4',phone:'9000000071',role:'cu',pin:'5937'})).status===200&&await login('9000000071','5937');
  const ok=async(t,p,by=w)=>{const r=await put(by,t,L,p);assert.equal(r.status,200,t+': '+r.error);return r},no=async(t,p,re,by=w)=>{const r=await put(by,t,L,p);assert.equal(r.status,400,t);assert.match(r.error,re)};
  await put(own,'new','',{style:'P',ocn:L,po:'P',g:'Baby girls',qty:120,q:at(120),work:'no'});await ok('bun',{v:50});const c1=await ok('cut',{n:at(110)});
  const d=(await on()).cut[0].d,b=(j,x)=>({d,i:0,j,...x});
  await no('bchk',b(0,{n:50,s:no4}),/not counted bundle by bundle/);await ok('pan',{v:['Front left','Front right','Back left','Back right']});
  await no('panel',{g:at(50),d:z,r:z,n:z},/bundle by bundle/);
  assert.equal((await put(await login('9000000062','5937'),'bchk',L,b(0,{n:50,s:no4}))).status,403);
  await ok('bchk',b(0,{n:50,s:no4}));await no('bchk',b(0,{n:50,s:no4}),/already ready/);
  await no('bchk',b(1,{n:51,s:no4}),/50 pieces now/);await no('bchk',b(1,{n:50,s:[51,0,0,0]}),/more than 50/);await no('bchk',b(1,{n:50,s:[1,0,0]}),/whole number/);await no('bchk',b(3,{n:1,s:no4}),/not there/);
  await no('bdec',b(1,{r:no4}),/Count this bundle first/);
  const k=await ok('bchk',b(1,{n:50,s:[0,0,2,1]}));let o=await on();assert.equal(av(o,0),50);                        // on hold: nothing to feed
  await no('feed',{line:1,n:at(51)},/only 50/,own);await no('pan',{v:false},/already started/);await no('bun',{v:20},/already counted/);
  await no('bdec',b(1,{r:[0,0,3,0]}),/More panels/);const dc=await ok('bdec',b(1,{r:[0,0,1,1]}));                     // one back left is not replaced
  o=await on();assert.deepEqual([o.pOk[0],o.pN[0]],[99,1]);assert.equal(o.bc[d+'|0|1'].ok,49);
  // The last bundle is counted with 10 pieces; what is cut later the same day is a new bundle.
  await ok('bchk',b(2,{n:10,s:no4}));await ok('cut',{n:at(6)});o=await on();assert.deepEqual(bundleList(o).map(x=>x.p),[50,50,10,6]);
  await no('cut',{n:at(11)},/left to cut/);                                                                            // the cutting limit stays
  // Corrections: less cut than counted is refused; an owner removes a decision and it is on hold again.
  const fix=(seq,p)=>put(own,'fix',L,{seq,p});assert.equal((await fix(c1.entry,{n:at(90)})).status,400);assert.equal((await fix(k.entry,null)).status,400);
  assert.equal((await fix(dc.entry,null)).status,200);o=await on();assert.equal(o.pOk[0],60);assert.equal(bundleList(o)[1].st,'hold');
  assert.equal((await fix(dc.entry,{})).status,200);o=await on();assert.equal(o.pOk[0],109);
  assert.equal((await put(w,'fix',L,{seq:dc.entry,p:null})).status,403);
  await ok('feed',{line:1,n:at(109)},own);await no('feed',{line:1,n:at(1)},/only 0/,own)});

test('the four panels work in one garment of a set too',async()=>{
  const at=n=>[n,0,0,0,0,0,0],no4=[0,0,0,0];await put(own,'new','',{style:'S',ocn:'PS',po:'P',g:'Baby girls',qty:20,q:at(20),parts:[{name:'Shirt',each:1},{name:'Pant',each:1}]});
  for(const [t,p] of [['cut',{n:at(20)}],['pan',{v:['A','B','C','D']}]])assert.equal((await put(own,t,'PS',{...p,part:1})).status,200);
  const d=(await get(own,'PS')).parts[1].cut[0].d;assert.equal((await put(own,'bchk','PS',{part:1,d,i:0,j:0,n:20,s:no4})).status,200);
  const o=await get(own,'PS');assert.equal(o.parts[1].pOk[0],20);assert.equal(o.parts[0].pan,undefined);assert.equal(o.parts[0].pOk[0],0)});

test('mistake pieces found while ironing wait in rework until they are fixed',async()=>{
  const q=n=>[n,0,0,0,0,0,0],z=q(0),L='IRW',on=()=>get(own,L),ok=async(t,p)=>{const r=await put(own,t,L,p);assert.equal(r.status,200,t+': '+r.error);return r},no=async(t,p,re)=>{const r=await put(own,t,L,p);assert.equal(r.status,400,t);assert.match(r.error,re)};
  await put(own,'new','',{style:'I',ocn:L,po:'P',g:'Baby girls',qty:20,q:q(20),work:'no'});const chk={a:q(20),b:z,c:z,d:z,why:{}};
  for(const [t,p] of [['cut',{n:q(20)}],['panel',{g:q(20),d:z,r:z,n:z}],['feed',{line:1,n:q(20)}],['out',{line:1,n:q(20)}],['chk',chk],['fin',chk],['irec',{n:q(20)}]])await ok(t,p);
  const old=await ok('irn',{n:q(5)});assert.equal((await on()).iRw,undefined);                 // an entry from before still works
  await no('irn',{n:q(14),w:q(2)},/only 15 waiting/);const e=await ok('irn',{n:q(12),w:q(3)});let o=await on();assert.deepEqual([o.irn[0],o.iRw[0]],[17,3]);
  await no('irn',{n:q(1),w:z},/only 0 waiting/);await no('pk',{n:q(18)},/only 17 ironed/);await no('irw',{n:q(4)},/only 3 in rework/);
  const back=await ok('irw',{n:q(2)});await ok('irn',{n:q(2),w:z});await ok('pk',{n:q(19)});o=await on();assert.deepEqual([o.irn[0],o.iRw[0],o.pk[0]],[19,1,19]);
  const fix=(seq,p)=>put(own,'fix',L,{seq,p});assert.equal((await fix(e.entry,{n:q(12),w:q(1)})).status,400);assert.equal((await fix(old.entry,{n:q(5),w:z})).status,200);
  assert.equal((await fix(e.entry,{n:q(13),w:q(2)})).status,200);o=await on();assert.deepEqual([o.irn[0],o.iRw[0]],[20,0]);assert.ok(back.entry)});

test('cut and sew: a garment has its own number of panels, and every one is counted',async()=>{
  const q=n=>[n,0,0,0,0,0,0],L='CNS',z5=[0,0,0,0,0],on=()=>get(own,L),ok=async(t,p)=>{const r=await put(own,t,L,p);assert.equal(r.status,200,t+': '+r.error)},no=async(t,p,re)=>{const r=await put(own,t,L,p);assert.equal(r.status,400,t);assert.match(r.error,re)};
  await put(own,'new','',{style:'C',ocn:L,po:'P',g:'Baby girls',qty:40,q:q(40),work:'no'});await ok('cut',{n:q(40)});
  await no('pan',{v:true},/2 to 16/);await no('pan',{v:false},/2 to 16/);await no('pan',{v:['Front']},/2 to 16/);await no('pan',{v:Array.from({length:17},(_,i)=>'P'+i)},/2 to 16/);await no('pan',{v:['Front 1','front 1']},/same name/);await no('pan',{v:['Front',' ']},/panel name/);await no('pan',{v:['Front',{}]},/panel name/);
  await ok('pan',{v:['Front left','Front right','Back left','Back right']});await ok('pan',{v:['Front 1','Front 2','Front 3','Back left','Back right']});
  const d=(await on()).cut[0].d,b=(j,x)=>({d,i:0,j,...x});await no('bchk',b(0,{n:20,s:[0,0,0,0]}),/whole number/);
  await ok('bchk',b(0,{n:20,s:[0,0,3,0,1]}));await no('pan',{v:['A','B']},/already started/);await no('bdec',b(0,{r:[0,0,0,0]}),/whole number/);await ok('bdec',b(0,{r:[0,0,1,0,1]}));
  await ok('bchk',b(1,{n:20,s:z5}));const o=await on();assert.deepEqual([o.pOk[0],o.pN[0]],[38,2])});

test('cartons: the buyer list, the cartons, their IDs and weights, without changing a floor quantity',async()=>{
  const {may,packLists,nextId}=await import('../public/rules.js'),q=n=>[n,0,0,0,0,0,0],L='CTN',on=()=>get(own,L),ok=async(t,p)=>{const r=await put(own,t,L,p);assert.equal(r.status,200,t+': '+r.error);return r},no=async(t,p,re)=>{const r=await put(own,t,L,p);assert.equal(r.status,400,t);assert.match(r.error,re)};
  await put(own,'new','',{style:'K',ocn:L,po:'P',g:'Baby girls',qty:40,q:q(40),work:'no'});const cut=await ok('cut',{n:q(20)});
  await no('cmk',{per:[1]},/buyer list first/);await no('pl',{rows:[['A','1','S',1.5]]},/whole number/);await no('pl',{rows:[['','1','S',1]]},/location/);await no('pl',{rows:[['A','1','S',0]]},/no pieces/);await no('pl',{rows:[['A','1','S',1]],i:{big:'large'}},/box size/);
  await ok('pl',{rows:[['AA','12','M',70],['AA','9','S',131],['BB','9','S',30],['BB','12','M',20],['BB','9','S',2],['CC','9','S',5],['DD','9','S',66]],i:{color:'Blue',other:'x'}});
  let c=(await on()).ctn;assert.deepEqual(c.Z.map(z=>z.s),['S','M']);assert.deepEqual(c.L.map(l=>[l.n,l.g,...l.q]),[['AA',1,131,70],['BB',1,32,20],['CC',1,5,0],['DD',2,66,0]]);assert.equal(c.i.color,'Blue');assert.equal(c.i.other,undefined);
  await no('pl',{rows:[['A','1','S',1]]},/already/);await no('cmk',{per:[65,0]},/one box/);await ok('cmk',{per:[65,60]});
  // Full boxes, up to 5 pressed in, the rest mixed. Every piece of the list is in a carton.
  c=(await on()).ctn;assert.deepEqual(c.c.map(x=>[x.l,...x.q]),[[0,65,0],[0,66,0],[0,0,60],[0,0,10],[1,32,20],[2,5,0],[3,66,0]]);
  c.L.forEach((l,i)=>l.q.forEach((n,k)=>assert.equal(c.c.filter(x=>x.l===i).reduce((a,x)=>a+x.q[k],0),n)));await no('cmk',{per:[65,60]},/already/);
  await no('ctn',{l:9,q:[1,0]},/location/);await no('ctn',{l:0,q:[0,0]},/pieces/);await no('ctn',{l:0,q:[-1,2]},/whole number/);await no('ctn',{k:99,l:0,q:[1,0]},/not there/);
  await ok('cset',{v:[{k:1,id:'26AB0999',kg:12.345},{k:2,id:nextId('26AB0999')}]});await no('cset',{v:[{k:3,id:'26AB1000'}]},/used twice/);await no('cset',{v:[{k:3,kg:-1}]},/gross weight/);await no('cset',{v:[{k:77,kg:1}]},/not there/);
  await ok('pli',{i:{small:'58x38x30',tare:'1.5'},g:[2,1,1,1]});await no('pli',{i:{},g:[1]},/packing list/);let P=packLists((await on()).ctn);assert.deepEqual(P.map(p=>[p.g,p.of]),[[1,3],[2,4]]);const a=P[1].c[0];assert.deepEqual([a.no,a.of,a.n,a.kg,a.net,a.id],[1,4,65,12.35,10.85,'26AB0999']);assert.ok(Math.abs(a.cbm-.083752)<1e-9);
  await ok('ctn',{k:1,l:0,q:[64,0],b:'S'});let x=(await on()).ctn.c[0];assert.deepEqual([x.kg,x.id,x.b],['','26AB0999','S']);await ok('ctn',{l:2,q:[0,3]});await ok('cdel',{k:8});await no('cdel',{k:8},/not there/);
  assert.equal(nextId('A099'),'A100');assert.equal(nextId('abc'),'');for(const t of ['pl','pli','cmk','ctn','cdel','cset']){assert.ok(may('pk',t,{})&&may('own',t,{})&&may('me',t,{})&&may('qm',t,{}));for(const r of ['fm','erp','cu','io','ac','fab','pm'])assert.ok(!may(r,t,{}),r+' '+t)}
  // Merchandising works on the cartons, and only looks at Packing.
  assert.ok(!may('me','pk',{}));assert.deepEqual(TM.pack.s.filter(s=>RO.find(r=>r[0]==='me')[2].includes(s)),['pack','carton','back']);
  // Accounts opens the packing lists only to print them, and ERP sees it all.
  assert.ok(RO.find(r=>r[0]==='ac')[2].includes('carton')&&RO.find(r=>r[0]==='erp')[2].includes('carton'));
  // Nothing on the floor moved, and an old entry can still be corrected.
  let o=await on();assert.deepEqual([o.cut[0].q[0],o.pk[0],o.q[0]],[20,0,40]);assert.equal((await put(own,'fix',L,{seq:cut.entry,p:{n:q(21)}})).status,200);o=await on();assert.equal(o.cut[0].q[0],21);assert.equal(o.ctn.c.length,7);
  await ok('pl',{rows:[]});assert.equal((await on()).ctn,undefined);
  await put(own,'new','',{style:'KS',ocn:'CTS',po:'P',g:'Baby girls',qty:4,q:q(4),parts:[{name:'Shirt',each:1},{name:'Pant',each:1}]});assert.equal((await put(own,'pl','CTS',{rows:[['A','1','S',4]]})).status,200);o=await get(own,'CTS');assert.ok(o.ctn&&!o.parts[0].ctn)});

test('rope program: apart from the fabric program, counted in metres, with its own approval',async()=>{
  const {apply,newOrder,ropeSum,ropeCols,undoes,may}=await import('../public/rules.js'),set={sizes:convert(seed()).sizes},q=[1000,0,0,0,0,0,0],make=m=>newOrder({style:'X',ocn:'X1',po:'P',g:'Baby boys',qty:1000,q,...m},set),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' '+b);
  const R=(m={})=>({p:'WAIST',n:'RED',u:null,d:'8 mm',q:'',a:5,l:'110',w:4,s:3,g:'',...m}),x=(n,P,pr='')=>({n,P,pr}),o=make({col:[{n:'RED',q:600},{n:'BLUE',q:400}]}),go=(P,pr)=>apply(o,o.rope?'ramd':'rope',{x:x(o.rope?o.rope.n:0,P,pr)},set);
  assert.throws(()=>go([]),/1 to 40/);go([R(),R({n:'BLUE',q:100,a:0,w:0,s:'',l:50,g:20})],100);assert.equal(o.fab,undefined);let s=ropeSum(o,o.rope);near(s.P[0].tot,600*1.05*1.1*1.04+3);assert.equal(s.P[0].rolls,8);near(s.P[1].tot,50);near(s.P[1].kg,1);assert.equal(s.P[1].rolls,1);near(s.tot,s.P[0].tot+50);
  for(const[m,re]of[[{p:''},/name of rope 1/],[{l:''},/length of WAIST, RED/],[{l:0},/length of/],[{q:1.5},/whole number/],[{a:51},/50 at most/],[{l:{}},/not a number/]])assert.throws(()=>go([R(m)]),re);assert.throws(()=>go({}),/1 to 40/);assert.throws(()=>go(Array(41).fill(R())),/1 to 40/);
  // The colours and pieces of the fabric program count when there is one. A colour that is gone counts the full quantity.
  apply(o,'fab',{x:{nm:'',roll:20,n:0,F:[{t:'S/J'}],C:[{n:'RED',q:700,o:[''],R:[{p:'BODY',f:0,a:0,k:.2,w:0,s:''}]}]}},set);assert.deepEqual(ropeCols(o),[{n:'RED',u:null,q:700}]);assert.equal(ropeSum(o,{P:[R(),R({n:'PINK'})]}).P.map(r=>r.q).join(),'700,1000');
  // In a set, each rope belongs to a garment.
  const k=make({parts:[{name:'Top',each:1},{name:'Pant',each:2}]});assert.throws(()=>apply(k,'rope',{x:x(0,[R()])},set),/garment of WAIST/);apply(k,'rope',{x:x(0,[R({n:'',u:1})])},set);assert.equal(ropeSum(k,k.rope).P[0].q,2000);
  assert.throws(()=>apply(o,'rask',{x:x(o.rope.n,[R(),R({n:'BLUE',q:100,a:0,w:0,s:'',l:50,g:20})],100)},set),/Nothing is changed/);apply(o,'rask',{x:x(o.rope.n,[R({l:120})])},set);near(o.rope.P[0].l,110);assert.throws(()=>go([R()]),/is waiting/);apply(o,'rno',{m:o.rope.ask.m,why:'no'},set);assert.equal(o.rope.no.why,'no');
  apply(o,'rask',{x:x(o.rope.n,[])},set);apply(o,'ryes',{m:o.rope.ask.m},set);assert.equal(o.rope.P.length,0);assert.equal(ropeSum(o,o.rope).tot,0);
  for(const [r] of RO){for(const t of ['rope','rask'])assert.equal(may(r,t,{}),['own','own2','fab'].includes(r),r+t);for(const t of ['ramd','ryes','rno'])assert.equal(may(r,t,{}),r==='own',r+t);assert.equal(undoes(r,'rope',{}),r==='own',r)}
  for(const r of ['erp','me','pm'])assert.ok(RO.find(x=>x[0]===r)[2].includes('rope'),r);for(const r of ['cu','io','pk','fm','ac','qm'])assert.ok(!RO.find(x=>x[0]===r)[2].includes('rope'),r);
  // The same on the server.
  assert.equal((await put(own,'new','',{style:'RP',ocn:'ROPE1',po:'P',g:'Baby girls',qty:4,q:[4,0,0,0,0,0,0]})).status,200);const y=(n,m)=>x(n,[R({n:'',...m})],50),F=async()=>(await get(own,'ROPE1')).rope;
  assert.match((await put(own,'rope','ROPE1',{x:y(0,{l:''})})).error,/length of WAIST/);assert.match((await put(own,'rope','ROPE1',{x:x(0,[])})).error,/1 to 40/);assert.equal((await put(own,'rope','ROPE1',{x:y(0)})).status,200);
  assert.deepEqual((await F()).P,[{p:'WAIST',n:'',u:null,d:'8 mm',q:'',a:5,l:110,w:4,s:3,g:''}]);assert.match((await put(own,'rope','ROPE1',{x:y(1)})).error,/needs approval/);assert.equal((await put(own,'rask','ROPE1',{x:y(1,{l:90})})).status,200);let r=await F();assert.equal(r.P[0].l,110);assert.equal(r.ask.P[0].l,90);
  assert.equal((await put(own,'ryes','ROPE1',{m:r.ask.m})).status,200);r=await F();assert.equal(r.P[0].l,90);assert.equal((await put(own,'ramd','ROPE1',{x:y(r.n)})).status,200);assert.equal((await F()).P[0].l,110);assert.equal((await get(own,'ROPE1')).fab,undefined);
});

test('fabric program: the same sums as the owner\'s Excel sheet, and only the fabric manager and owners fill it in',async()=>{
  const {apply,newOrder,may,fabSum}=await import('../public/rules.js'),set={sizes:convert(seed()).sizes},q=[1000,0,0,0,0,0,0];
  const o=newOrder({style:'X',ocn:'X1',po:'P',g:'Baby boys',qty:1000,q},set),was=JSON.stringify(o);
  const x=n=>({nm:'Tee',roll:20,n,F:[{t:'S/J',d:'',gsm:'180',cnt:'24',kd:'32',fd:'68'},{t:'1*1 RIB'}],C:[{n:'RED',q:'',o:['',''],R:[{p:'BODY',f:0,a:'5',k:'0.2',w:'10',s:''},{p:'FOLDING',f:0,a:5,k:.01,w:10,s:2},{p:'RIB',f:1,a:5,k:.02,w:'',s:''}]},{n:'WHITE',q:500,o:[120,''],R:[{p:'BODY',f:0,a:0,k:.2,w:0,s:''}]}]});
  const go=x=>apply(o,o.fab?'famd':'fab',{x},set,'2026-12-29'),no=(change,re)=>{const v=x(o.fab?o.fab.n:0);change(v);assert.throws(()=>go(v),re)};
  go(x(0));const s=fabSum(o,o.fab),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' '+b);
  near(s.C[0].R[0].tot,1000*1.05*.2*1.1);near(s.C[0].R[1].tot,1000*1.05*.01*1.1+2);assert.equal(s.L.length,3);near(s.L[0].req,231+13.55);assert.equal(s.L[0].rolls,13);near(s.L[1].req,21);assert.equal(s.L[1].rolls,2);
  near(s.L[2].req,100);assert.equal(s.L[2].ord,120);assert.equal(s.L[2].rolls,6);near(s.req,365.55);near(s.ord,385.55);assert.equal(s.rolls,21);
  const {fab,...rest}=o;assert.equal(JSON.stringify(rest),was);assert.equal(fab.n,1);assert.throws(()=>apply(o,'fab',{x:x(1)},set),/needs approval/);assert.throws(()=>apply({...o,fab:undefined},'famd',{x:x(0)},set),/no fabric program/);
  assert.throws(()=>go(x(0)),/Someone else/);go(x(1));assert.equal(o.fab.n,2);
  no(v=>v.C[0].n='',/colour 1/);no(v=>v.C[0].R[0].k='',/consumption of BODY, RED/);no(v=>v.C[0].R[0].k=0,/consumption/);no(v=>v.C[0].R[0].k='-1',/not a number/);no(v=>v.C[0].R[0].k={},/not a number/);no(v=>v.C[0].R[0].a=51,/50 at most/);no(v=>v.C[0].R[0].f=2,/Choose the fabric/);
  no(v=>v.F=[],/needs a fabric/);no(v=>v.C=[],/needs a fabric/);no(v=>v.C[1].q=1.5,/whole number/);no(v=>v.roll='',/one roll/);assert.throws(()=>go(null),/needs a fabric/);
  const k=newOrder({style:'Y',ocn:'X2',po:'P',g:'Baby boys',qty:1000,q,parts:[{name:'Top',each:1},{name:'Pant',each:2}]},set),y=x(0);assert.throws(()=>apply(k,'fab',{x:y},set),/Choose the garment/);y.C[0].g=1;y.C[1].g=0;apply(k,'fab',{x:y},set);near(fabSum(k,k.fab).C[0].q,2000);
  for(const [r] of RO)assert.equal(may(r,'fab',{}),['own','own2','fab'].includes(r),r);
  for(const [r] of RO)assert.equal(may(r,'famd',{}),r==='own',r);
  for(const k of ['fyes','fno'])for(const [r] of RO)assert.equal(may(r,k,{}),r==='own',r+k);for(const [r] of RO)assert.equal(may(r,'fask',{}),['own','own2','fab'].includes(r),r);
  for(const r of ['erp','me','pm'])assert.ok(RO.find(x=>x[0]===r)[2].includes('fabric'),r);
  assert.equal((await put(own,'new','',{style:'FP',ocn:'FP1',po:'P',g:'Baby boys',qty:1000,q})).status,200);const fm=await login('9000000077','5938');
  assert.equal((await put(cu,'fab','FP1',{x:x(0)})).status,403);const one=await put(fm,'fab','FP1',{x:x(0)});assert.equal(one.status,200);
  // Saved once: a change by the fabric manager only waits, and only Owner 1 lets it count.
  const nw=(n,k)=>({...x(n),nm:k}),F=async()=>(await get(fm,'FP1')).fab;assert.match((await put(fm,'fab','FP1',{x:x(1)})).error,/needs approval/);assert.equal((await put(fm,'undo','FP1',{seq:one.entry})).status,409);
  for(const t of ['famd','fyes','fno'])assert.equal((await put(fm,t,'FP1',{x:x(1),m:1})).status,403);assert.match((await put(fm,'fask','FP1',{x:x(1)})).error,/Nothing is changed/);
  assert.equal((await put(fm,'fask','FP1',{x:nw(1,'A'),why:'More rib'})).status,200);let v=await F();assert.equal(v.nm,'Tee');assert.equal(v.ask.nm,'A');assert.equal(v.ask.why,'More rib');
  assert.match((await put(own,'famd','FP1',{x:nw(1,'Z')})).error,/waiting/);assert.equal((await put(fm,'fask','FP1',{x:nw(1,'B')})).status,200);
  assert.match((await put(own,'fyes','FP1',{m:1})).error,/not waiting any more/);assert.equal((await put(own,'fyes','FP1',{m:2})).status,200);v=await F();assert.equal(v.nm,'B');assert.equal(v.n,2);assert.equal(v.ask,undefined);assert.equal(v.why,undefined);
  assert.equal((await put(fm,'fask','FP1',{x:nw(2,'C')})).status,200);assert.equal((await put(own,'fno','FP1',{m:3,why:'Too much'})).status,200);v=await F();assert.equal(v.nm,'B');assert.equal(v.no.why,'Too much');assert.equal(v.ask,undefined);
  assert.equal((await put(own,'famd','FP1',{x:nw(2,'D')})).status,200);assert.equal((await F()).nm,'D');assert.equal((await put(fm,'fask','FP1',{x:nw(2,'E')})).status,400);assert.equal((await put(fm,'fask','FP1',{x:nw(3,'E')})).status,200);assert.equal((await F()).ask.m,4)});

test('the Floor agent answers from the orders, only with what it knows, and changes nothing',async()=>{
  const {answer,behind,spoken}=await import('../public/agent.js'),{seed,ago}=await import('../public/rules.js'),L=seed().orders,was=JSON.stringify(L),say=(q,p)=>answer(q,L,p).lines.join('\n');
  assert.match(say('Where is 2101?'),/OCN 2101.*ordered/);assert.match(say('where is 21 01'),/OCN 2101/);assert.match(say('How is line 2?'),/^Line 2/);assert.equal(answer('how are the lines',L).lines.length,4);
  assert.match(say('daily briefing'),/open[\s\S]*Yesterday[\s\S]*Today so far/);assert.ok(answer('what is the weather',L).lost);assert.match(answer('Write a message to Lines',L).msg,/Hello Lines team/);assert.ok(answer('write a message to the team',L).teams.length);
  const o=L.find(o=>o.ocn==='2101');o.ship=ago(3);assert.equal(behind(L,null)[0].o,o);assert.match(say('what is delayed'),/3 days ago/);delete o.ship;
  assert.match(say('what is delayed',{connected:true,orders:[{no:'2101',steps:[{name:'CUTTING',cat:'new',due:ago(4)}]}]}),/CUTTING by 4 days/);
  assert.equal(spoken('OCN 2101: 1,040 pieces'),', O C N 2 1 0 1,: 1040 pieces');assert.equal(JSON.stringify(L),was);assert.deepEqual(answer('daily briefing',[]).lines,['There are no orders in the app yet.'])});

test('production only: cut pieces from a factory take the place of cutting, and go back',async()=>{
  const{newOrder,apply,settings,stage,jobSum,fed,ST,correct,may}=await import('../public/rules.js'),{report}=await import('../public/report.js'),{answer,behind}=await import('../public/agent.js'),set=settings(),q=(...a)=>[...a,...Array(7-a.length).fill(0)];
  const base={style:'J1',ocn:'J1',po:'',g:'Baby boys',qty:30,q:q(10,20),work:'no',job:{f:'Other <Knits>',by:'cut',end:'pk'}},o=newOrder(base,set),no=(t,p,re,x=o)=>assert.throws(()=>apply(x,t,p,set),re);
  assert.throws(()=>newOrder({...base,job:{f:'',by:'cut',end:'pk'}},set),/factory name/);assert.throws(()=>newOrder({...base,job:{f:'A',by:'x',end:'pk'}},set),/gives/);assert.throws(()=>newOrder({...base,job:{f:'A',by:'cut',end:'toString'}},set),/ends/);assert.throws(()=>newOrder({...base,parts:[{name:'a',each:2}]},set),/one garment/);
  assert.equal(stage(o)[0],'Waiting for cut pieces');no('cut',{n:q(5)},/gives the cut pieces/);no('xtr',{i:0,v:1},/gives/);no('fab',{x:{}},/gives/);no('jfab',{kg:5},/does not get fabric/);no('back',{g:q(1),r:q()},/only 0 finished/);
  apply(o,'jin',{n:q(8,20),b:q(2),dc:'77'},set);apply(o,'jin',{n:q(4),b:q()},set);assert.deepEqual(o.cut[0].q,q(12,20));assert.equal(o.cut.length,1);assert.equal(ST[0][2](o),0);assert.equal(stage(o)[0],'Cut pieces received');
  assert.deepEqual(o.pOk,q(12,20));for(const[t,p]of[['pan',{v:['F','B']}],['bchk',{}],['bdec',{}],['panel',{}]])no(t,p,/skip the panel check/);
  no('feed',{line:1,n:q(13)},/waiting to be fed/);apply(o,'feed',{line:1,n:q(12,20)},set);apply(o,'out',{line:1,n:q(12,20)},set);apply(o,'chk',{a:q(12,18),b:q(),c:q(),d:q(0,2),why:{Hole:2}},set);apply(o,'fin',{a:q(12,18),b:q(),c:q(),d:q()},set);apply(o,'irec',{n:q(12,18)},set);apply(o,'irn',{n:q(12,18)},set);apply(o,'pk',{n:q(12,18)},set);
  assert.equal(stage(o)[0],'Ready to send back');no('back',{g:q(0,19),r:q()},/only 18/);no('back',{g:q(),r:q(0,3)},/only 2 rejected/);
  const t=new Date(Date.now()+5.5*3600e3).toISOString().slice(0,10),m=report([o],t);assert.match(m.text,/For other factories: 32 cut pieces received/);assert.match(m.text,/^Cut: 0$/m);assert.ok(!m.html.includes('<Knits>'));assert.match(m.text,/30 pieces are ready to send back/);
  apply(o,'back',{g:q(10,10),r:q(0,2),dc:'9'},set);assert.deepEqual([jobSum(o).back,jobSum(o).rej,jobSum(o).left,jobSum(o).short],[20,2,10,2]);assert.match(answer('production only orders',[o],null).lines[1],/20 of 30 sent back/);
  apply(o,'jend',{v:true},set);assert.equal(stage(o)[2],'Packed');apply(o,'jend',{v:false},set);assert.equal(stage(o)[2],'Packing');apply(o,'back',{g:q(2,8),r:q()},set);assert.equal(stage(o)[0],'Sent back');
  no('edit',{style:'J1',po:'',q:q(10,20),job:{f:'A',end:'out'}},/already sent back/);
  const w=newOrder(base,set);w.date='2026-01-01';assert.match(behind([w],null)[0].why[0],/the cut pieces from Other/);
  assert.ok(may('cu','jin',{})&&may('pk','back',{})&&!may('me','jin',{})&&!may('pk','jin',{})&&!may('erp','back',{})&&!may('cu','back',{}))});

test('production only: with fabric we cut under the same limit, and our work can end sooner',async()=>{
  const{newOrder,apply,settings,stage,jobSum}=await import('../public/rules.js'),set=settings(),q=(...a)=>[...a,...Array(7-a.length).fill(0)],mk=end=>newOrder({style:'J2',ocn:'J2',po:'',g:'Baby boys',qty:20,q:q(20),work:'no',job:{f:'B',by:'fab',end}},set);
  for(const end of ['out','chk']){const o=mk(end),no=(t,p,re)=>assert.throws(()=>apply(o,t,p,set),re);assert.equal(stage(o)[0],'Waiting for fabric');no('jin',{n:q(1),b:q()},/does not get cut/);no('jfab',{kg:0},/weight/);no('jfab',{kg:5,rolls:1.5},/whole/);apply(o,'jfab',{c:'Red',kg:12.5,rolls:2,dc:''},set);assert.equal(jobSum(o).kg,12.5);
    no('cut',{n:q(22)},/only 21|21 left/);apply(o,'cut',{n:q(21)},set);apply(o,'panel',{g:q(21),d:q(),r:q(),n:q()},set);apply(o,'feed',{line:2,n:q(21)},set);apply(o,'out',{line:2,n:q(20)},set);
    if(end==='out'){no('chk',{a:q(1),b:q(),c:q(),d:q()},/ends after the line/);no('back',{g:q(18),r:q(3)},/only 20/);apply(o,'back',{g:q(18),r:q(2)},set);no('back',{g:q(1),r:q()},/only 0/);assert.equal(jobSum(o).left,1)}
    else{apply(o,'chk',{a:q(20),b:q(),c:q(),d:q()},set);no('fin',{a:q(1),b:q(),c:q(),d:q()},/ends after checking/);no('pk',{n:q(1)},/ends after checking/);apply(o,'back',{g:q(20),r:q()},set);assert.equal(stage(o)[0],'Sent back')}}});

test('production only on the server: who enters what, corrections, and a price only for owners',async()=>{
  const q=(...a)=>[...a,...Array(7-a.length).fill(0)];
  assert.equal((await put(own,'new','',{style:'JJ',ocn:'JOB1',po:'',g:'Baby boys',qty:10,q:q(10),work:'no',job:{f:'Factory X',by:'cut',end:'pk'}})).status,200);
  const a=await put(own,'jin','JOB1',{n:q(9),b:q(1),dc:'5'});assert.equal(a.status,200);assert.equal((await put(own,'jin','JOB1',{n:q(1),b:q()})).status,200);
  assert.equal((await put(own,'fix','JOB1',{seq:a.entry,p:{n:q(7),b:q(3)}})).status,200);const o=await get(own,'JOB1');assert.deepEqual(o.cut[0].q,q(8));assert.deepEqual(o.pOk,q(8));assert.equal(o.job.in[0].dc,'5');assert.deepEqual(o.job.in[0].b,q(3));
  assert.equal((await put(own,'price','JOB1',{v:38})).status,200);assert.ok((await call(own,'state')).prices.some(p=>p.key==='p:JOB1'&&p.data.v===38))});

test('pre-costing: each team fills in only its own rates, and other logins do not get them',async()=>{
  const {apply,newOrder,may,RO,CG,CP0,CT0,costSigned,costWaits,seesCost}=await import('../public/rules.js'),set={sizes:convert(seed()).sizes},o=newOrder({style:'X',ocn:'C1',po:'',g:'Baby boys',qty:10,q:[10,0,0,0,0,0,0]},set),who={n:'Team A',own:false},raj={n:'Raj',own:true};
  const X={h:()=>({s:'Name',b:'Buyer',g:'180'}),f:(r='')=>({w:'0.217',r:'.02',d:'2027-01-02',G:[2,1,1,1,1,3],R:CG.flatMap(([,p],g)=>Array.from({length:[2,1,1,1,1,3][g]},(_,i)=>[p,'','kg',i?'':r,'']))}),p:(r='')=>({R:CP0.map((p,i)=>[p,'pcs',i?'':r,''])}),t:(r='')=>({R:CT0.map((p,i)=>[p,'','','30 pcs cone',i?'':r,''])})};
  const go=(s,x,n=(s==='h'?o.inf:o.cost?.[s])?.n||0,w=who)=>apply(o,'cost',{s,n,x,who:w},set),yes=(s,n=o.cost[s].n)=>apply(o,'cok',{s,n,who:raj},set),before=JSON.stringify(o);
  assert.throws(()=>go('f',X.f()),/Type a rate/);assert.throws(()=>go('p',X.p('-1')),/line 1 is not a number/);assert.throws(()=>go('zz',{}),/Choose the part/);assert.throws(()=>go('t',{R:[]}),/has changed/);assert.throws(()=>go('f',{...X.f('1'),d:'x'}),/date/);assert.throws(()=>go('h',{s:'x'.repeat(81)}),/too long/);assert.equal(JSON.stringify(o),before);
  for(const G of[undefined,[2,1,1,1],[0,3,1,1,1,3],[2,1,1,1,1,2],[2,1,1,1,3],[11,1,1,1,1,1],[1.5,1.5,1,1,1,3]])assert.throws(()=>go('f',{...X.f('1'),G}),/has changed/);
  go('h',X.h());go('f',X.f('334'));assert.deepEqual(o.cost.f.G,[2,1,1,1,1,3]);assert.equal(o.cost.f.R.length,9);go('p',X.p('1.8'));go('t',X.t('0.49'));assert.equal(o.cost.f.w,.217);assert.equal(o.cost.f.r,.02);assert.deepEqual(o.inf,{s:'Name',b:'Buyer',g:'180',n:1});assert.equal(o.cost.h,undefined);
  // It comes with a new order, for one style and for a set.
  for(const m of [{},{parts:[{name:'Top',each:1},{name:'Pant',each:1}]}]){const k=newOrder({style:'X',ocn:'C2',po:'',g:'Baby boys',qty:10,q:[10,0,0,0,0,0,0],inf:{s:' Name ',b:'Buyer',g:'180'},...m},set);assert.deepEqual(k.inf,{s:'Name',b:'Buyer',g:'180',n:1});assert.ok(!k.parts||!k.parts[0].inf)}assert.equal(o.cost.f.R[0][3],334);assert.equal(o.cost.t.R[0][4],.49);
  // Every part waits for Raj. A change takes the approval away, and a change by Raj keeps it. An older page cannot save over a newer one.
  assert.deepEqual(costWaits(o),['f','p','t']);assert.equal(o.cost.f.pb.n,'Team A');yes('f');assert.equal(o.cost.f.ok.n,'Raj');assert.deepEqual(costWaits(o),['p','t']);assert.throws(()=>yes('f'),/already approved/);assert.throws(()=>yes('p',0),/changed just now/);assert.throws(()=>go('f',X.f('334')),/Nothing is changed/);go('f',X.f('335'));assert.equal(costSigned(o.cost,'f'),false);go('f',X.f('336'),undefined,raj);assert.equal(costSigned(o.cost,'f'),true);assert.equal(o.cost.f.pb.n,'Team A');assert.throws(()=>go('f',X.f('1'),0),/Someone else/);go('f',X.f(''));assert.equal(costSigned(o.cost,'f'),false);assert.throws(()=>yes('f'),/no rates/);
  const {cost,inf,...rest}=o;assert.equal(JSON.stringify(rest),before);
  const W={h:['own','me'],f:['own','fab'],p:['own','pm'],t:['own','erp']};for(const[r]of RO){for(const s in W)assert.equal(may(r,'cost',{s}),W[s].includes(r),r+s);assert.equal(may(r,'cost',{s:'constructor'}),false);assert.equal(may(r,'cost',{}),false);assert.equal(may(r,'cok',{s:'f'}),r==='own',r);assert.equal(seesCost(r),['own','fab','pm','erp','me'].includes(r),r)}
  // On the server: a cutting login gets the order without the rates, the production manager cannot save the fabric part.
  await put(own,'new','',{style:'CS',ocn:'COST1',po:'P',g:'Baby girls',qty:4,q:[4,0,0,0,0,0,0]});assert.equal((await put(own,'cost','COST1',{s:'f',n:0,x:X.f('334')})).status,200);
  const L={};for(const[r,n]of[['cu','9000000091'],['pm','9000000092'],['erp','9000000093']]){assert.equal((await call(own,'users',{name:'C '+r,phone:n,role:r,pin:'5937'})).status,200);L[r]=await login(n,'5937')}
  const c=await get(L.cu,'COST1');assert.equal(c.ocn,'COST1');assert.equal(c.cost,undefined);assert.equal((await get(L.pm,'COST1')).cost.f.R[0][3],334);assert.equal((await put(L.pm,'cost','COST1',{s:'f',n:1,x:X.f('1')})).status,403);assert.equal((await put(L.cu,'cost','COST1',{s:'p',n:0,x:X.p('1')})).status,403);
  assert.equal((await put(L.pm,'cost','COST1',{s:'p',n:0,x:X.p('1.8')})).status,200);assert.equal((await put(L.erp,'cost','COST1',{s:'t',n:0,x:X.t('0.49')})).status,200);let k=(await get(own,'COST1')).cost;assert.deepEqual(Object.keys(k).sort(),['f','p','t']);
  // The name is that of the login, whatever the page sends, and only Raj approves.
  assert.equal(k.p.pb.n,'C pm');assert.equal(k.p.ok,undefined);assert.ok(k.f.ok);assert.equal((await put(L.pm,'cost','COST1',{s:'p',n:1,x:X.p('2'),who:{n:'Raj',own:true}})).status,200);k=(await get(own,'COST1')).cost;assert.equal(k.p.pb.n,'C pm');assert.equal(k.p.ok,undefined);
  assert.equal((await put(L.pm,'cok','COST1',{s:'p',n:2})).status,403);assert.equal((await put(own,'cok','COST1',{s:'p',n:2})).status,200);assert.ok((await get(own,'COST1')).cost.p.ok.n);
  // Owner 2 and Owner 3 get no rates, not in the order and not in the saved entries, and cannot save them.
  for(const[r,n]of[['own2','9000000094'],['own3','9000000095']]){assert.equal((await call(own,'users',{name:'C '+r,phone:n,role:r,pin:'5937'})).status,200);const u=await login(n,'5937');assert.equal((await get(u,'COST1')).cost,undefined);const h=await call(u,'history?ocn=COST1');assert.ok(Array.isArray(h.list)&&!h.list.some(e=>['cost','cok'].includes(e.type)),r);assert.ok(!JSON.stringify(await call(u,'state')).includes('pcs cone'));for(const s of ['h','f','p','t'])assert.equal((await put(u,'cost','COST1',{s,n:0,x:{}})).status,403);assert.equal((await put(u,'cok','COST1',{s:'f',n:1})).status,403)}
  assert.ok((await call(own,'history?ocn=COST1')).list.some(e=>e.type==='cost'));assert.ok((await call(L.erp,'history?ocn=COST1')).list.some(e=>e.type==='cost'));
});
