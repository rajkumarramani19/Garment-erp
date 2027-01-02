// Stands in for the server in the one-file preview. It uses the real rules, but
// everything stays in this one browser. Never used by the real app.
import {seesCost,CT0,CP0,undoes,price,seesPrice,today,Bad,RO,apply,applySettings,convert,correct,history,may,mender,mends,newOrder,seed,settings} from '../public/rules.js';
import {shape} from '../src/jira.js';
import {jiraSample} from './jira-sample.js';
const PIN='2580',users=RO.map((r,i)=>({id:i+1,name:r[1],phone:String(9000000001+i),role:r[0],active:1,pin:PIN}));
let docs=new Map(),seq=0,me=users[0],done=new Map(),log=[];
const copy=x=>JSON.parse(JSON.stringify(x)),put=(key,data)=>docs.set(key,{key,data,seq:++seq});
const note=(key,type,p,before)=>log.push({seq,ver:seq,key,type,p:copy(p),before,by:me?.id,name:me?.name,at:Date.now()});
function load(S){for(const k of docs.keys())if(docs.get(k).data){put(k,null);note(k,'sample',{},null)}S=convert(copy(S));{const o=S.orders.find(o=>o.ocn==='2101');if(o){o.inf={s:'SAMPLE T-SHIRT',b:'SAMPLE BUYER',g:'160',n:1};o.col=[{n:'Sky blue',q:'',g:null},{n:'White',q:'',g:null}]}}S.orders.unshift(pant(9),pant(8));S.orders.push(wait());S.orders.unshift(job(2),job(1));
  // Invented delivery dates and prices in dollars.
  const PR=Object.entries({2101:['2027-01-08',2.1],2102:['2027-01-20',2.85],2103:['2027-01-28',2.4],2106:['2027-02-10',4.6],2107:['2027-02-18',5.2],2104:['2027-02-25',2.65],2108:['2027-03-12',3.1],2109:['2027-03-12',3.35],2105:['2027-04-15',2.95]});PR.forEach(([k,[d]])=>{const o=S.orders.find(o=>o.ocn===k);if(o)o.ship=d});put('settings',{why:S.why,sizes:S.sizes});S.orders.forEach(o=>{put('o:'+o.ocn.toUpperCase(),o);note('o:'+o.ocn.toUpperCase(),'sample',{},null)});PR.forEach(([k,[,v]])=>{const o=docs.get('o:'+k)?.data;if(o)put('p:'+k,{v,n:o.n})});teams()}
// Two pants to try the panel check on: a plain one with 4 panels, and cut and sew with 3 in the front alone.
function pant(k){const set=settings(),q=[50,100,150,100,50,0,0],o=newOrder({style:'SC-10'+k,ocn:'210'+k,po:'450'+k,g:'Younger boys',qty:450,q,work:'no'},set);o.n+=1e6+k;return o}
// An order that is confirmed, but its PO and sizes have not come yet.
function wait(){const o=newOrder({style:'SC-110',ocn:'2110',po:'',g:'Older girls',qty:1200,later:true,col:[{n:'Navy',q:700},{n:'Pink',q:500}],q:settings().sizes.Older.map(()=>0),work:'no'},settings());o.n=1;return o}
// Production only orders for two invented factories: one gives cut pieces, the other fabric.
function job(k){const set=settings(),cut=k===1,o=newOrder({style:cut?'SC-111':'SC-112',ocn:'211'+k,po:cut?'JW-501':'JW-88',g:'Younger girls',qty:cut?600:400,q:cut?[100,150,150,100,100,0,0]:[50,100,100,100,50,0,0],work:'no',ship:cut?'2027-01-22':'2027-02-05',col:[{n:cut?'Peach':'Sea green',q:''}],job:{f:cut?'Sample Knits Factory':'Example Garments',by:cut?'cut':'fab',end:cut?'pk':'chk'}},set);o.n+=2e6+k;return o}
// What the teams entered on them.
function jobWork(go){const q=(...a)=>[...a,...Array(7-a.length).fill(0)],all=(ocn,n,to)=>{const d=today(),c=(t,p)=>go('cu',ocn,t,p),i=(t,p)=>go('io',ocn,t,p);c('bun',{v:150});if(ocn==='2112')c('pan',{v:['Front','Back']});if(ocn==='2112')n.forEach((x,k)=>x&&c('bchk',{d,i:k,j:0,n:x,s:[0,0]}));i('feed',{line:to,n});i('out',{line:to,n});i('chk',{a:n.map((x,k)=>k===1?x-2:x),b:q(),c:q(),d:q(0,2),why:{Stain:2}})};
  go('cu','2111','jin',{n:q(100,148,100),b:q(0,2),dc:'K-1041'});go('own','2111','price',{v:38});go('own','2112','price',{v:52.5});
  const a=q(100,148),z=q();all('2111',a,4);go('pk','2111','fin',{a:q(100,146),b:z,c:z,d:z});go('pk','2111','irec',{n:q(100,146)});go('pk','2111','irn',{n:q(100,120)});go('pk','2111','pk',{n:q(100,110)});go('pk','2111','back',{g:q(80,60),r:q(0,1),dc:'SC-21'});
  go('cu','2112','jfab',{c:'Sea green',kg:82.5,rolls:4,dc:'EG-310'});go('cu','2112','cut',{n:q(50,100,40)});all('2112',q(50,100,40),3)}
// Entries by the teams, so that their Saved entries lists have something to change.
function teams(){const was=me,d=today();let n=0;const go=(role,ocn,type,p)=>{me=users.find(u=>u.role===role);entry({id:'pre'+seq+'-'+n++,type,ocn,p,since:0})},c=(t,p)=>go('cu','2108',t,p),z7=(...a)=>[...a,...Array(7-a.length).fill(0)];
  c('bun',{v:50});c('cut',{n:z7(50,100,100)});c('cut',{n:z7(0,0,50,100,50)});c('pan',{v:['Front left','Front right','Back left','Back right']});c('bchk',{d,i:0,j:0,n:50,s:[0,0,0,0]});c('bchk',{d,i:1,j:0,n:50,s:[0,1,0,0]});
  const w=(t,p)=>go('cu','2109',t,p);w('bun',{v:50});w('cut',{n:z7(50,100,150,100,50)});w('pan',{v:['Front 1','Front 2','Front 3','Back left','Back right']});
  go('pk','2101','irn',{n:z7(6,8,10),w:z7(1,2)});go('pk','2101','pk',{n:z7(2,5,6)});carton(go);fabric(go);costing(go);jobWork(go);me=was}
// An invented fabric program, to try the page on.
function fabric(go){const R=(k)=>[{p:'BODY',f:0,a:5,k,w:8,s:''},{p:'FOLDING',f:0,a:5,k:.004,w:8,s:''},{p:'RIB',f:1,a:5,k:.01,w:10,s:''}];
  go('fab','2101','fab',{x:{nm:'Sample T-shirt with print',roll:20,n:0,F:[{t:'S/J',d:'100% cotton single jersey',gsm:'160',cnt:'30',kd:'30',fd:'64'},{t:'1*1 RIB',d:'95% cotton 5% elastane 1*1 rib',gsm:'220',cnt:'30',kd:'32',fd:'34'}],C:[{n:'SKY BLUE',g:null,q:'',R:R(.11),o:['','']},{n:'WHITE',g:null,q:'',R:R(.11),o:['','']}]}});
  // A pant with a rope at the waist.
  go('fab','2109','fab',{x:{nm:'Sample pant',roll:20,n:0,F:[{t:'Fleece',d:'80% cotton 20% polyester fleece',gsm:'280',cnt:'30',kd:'30',fd:'68'}],C:[{n:'NAVY',g:null,q:250,R:[{p:'BODY',f:0,a:5,k:.26,w:8,s:''}],o:['']},{n:'GREY',g:null,q:200,R:[{p:'BODY',f:0,a:5,k:.26,w:8,s:''}],o:['']}]}});
  go('fab','2109','rope',{x:{pr:100,n:0,P:['NAVY','GREY'].map(n=>({p:'WAIST ROPE',n,u:null,d:'Cotton round rope, 6 mm',q:'',a:5,l:110,w:5,s:'',g:''}))}})}
// Invented pre-costing rates, for the page and its paper.
function costing(go){const d=today(),S=(a,b)=>[[a,d],[b,d],['Sample merchandiser',d]],f=Array.from({length:25},(_,i)=>[['Yarn','Knitting','Dyeing','Sentour','Compacting'][i/5|0],'','','','']),c=(r,s,x)=>go(r,'2101','cost',{s,n:0,x});
  [[0,"30'S COMBED",'kg',300],[1,"30'S COMBED + LYCRA",'kg',320],[5,'SINGLE JERSEY','kg',15],[6,'1*1 RIB','kg',18],[10,'SINGLE JERSEY','kg',90,'DYEING AND BIOWASH'],[11,'SINGLE JERSEY','kg',110,'AOP'],[12,'1*1 RIB','kg',90,'DYEING'],[15,'SINGLE JERSEY','kg',18],[20,'SINGLE JERSEY','kg',10,'OPEN WIDTH'],[21,'1*1 RIB','kg',6,'TUBULAR']].forEach(([i,...v])=>v.forEach((x,j)=>{f[i][j+1]=x}));
  c('fab','f',{w:.15,r:.012,d,R:f,S:S('Sample fabric person','Sample fabric head')});
  const P=[2,.3,14,3,1.5,1,2,2.5,8,.5,.5];c('pm','p',{R:CP0.map((n,i)=>[n,'pcs',P[i]??'','']),S:S('Sample production person','Sample production head')});
  const T=[['1',.5],['1',.25],['1',.6],['30 pcs cone',3],['50 cm per pcs',.25],['',''],['1',.7],['1',.2],['',''],['1',1],['1',.5],['1',1.5],['1',.05],['1',1.5],['50 pcs per box',2.5],['2 per box',.05],['2 per box',.05],['2 per box',.02],['15 box per tape',.1],['1',.1]];c('erp','t',{R:CT0.map((n,i)=>[n,'',T[i]&&T[i][0]?'pcs':'',...(T[i]||['','']),'']),S:S('Sample trims person','Sample trims head')})}
// An invented buyer list, so that the cartons, stickers and reports can be tried.
function carton(go){const c=(t,p)=>go('pk','2101',t,p),Z=docs.get('o:2101').data.sizes,L={DUBAI:[31,43,49,62,62,31,31],JEDDAH:[26,36,42,52,52,26,26],RIYADH:[23,32,36,46,46,23,23],KUWAIT:[15,22,25,30,30,15,15]};
  c('pl',{rows:Object.entries(L).flatMap(([l,q])=>q.map((n,i)=>[l,String(5001+i),Z[i].replace(/^(\d+) to (\d+) months$/,'$1-$2M'),n])),i:{style:'SC-101',po:'4501',ref:'100200',item:'T-shirt',desc:'Baby T-shirt with front print',color:'Blue',shade:'Light',company:'Sample Buyer Limited',supplier:'000000',brand:'Sample kids',hit:'S1',season:'Summer 27',exporter:'Sunsai Creations',consignee:'Sample Buyer Limited\nSample street 1',buyer:'Sample Trading',notify:'Sample Buyer Limited',gsm:'180',gsm2:'178'}});
  c('cmk',{per:[65,65,65,60,60,55,55]});const sm=docs.get('o:2101').data.ctn.c.reduce((a,x)=>x.q.reduce((s,n)=>s+n,0)<a.q.reduce((s,n)=>s+n,0)?x:a);c('ctn',{k:sm.k,l:sm.l,q:[...sm.q],b:'S'});const L2=docs.get('o:2101').data.ctn.c;c('cset',{v:L2.slice(0,-1).map((x,i)=>({k:x.k,id:'27SC'+String(1001+i),kg:Math.round((1.5+x.q.reduce((a,b)=>a+b,0)*.17)*10)/10}))})}
const rowsOf=key=>copy(log.filter(e=>e.key===key).map(({before,...e})=>e.type==='pic'?{...e,p:{img:e.p.pic}}:e));
const no=(status,error)=>{throw Object.assign(new Error(error),{status})};
const gone=()=>log.filter((c,i)=>c.type==='cancel'&&!docs.get(c.key).data&&!log.slice(i+1).some(x=>x.key===c.key&&['cancel','sample'].includes(x.type))).reverse();
const sync=since=>{const L=[...docs.values()].filter(d=>d.seq>since&&(since||d.data)).map(({key,data})=>copy({key,data})),pr=r=>r.key.startsWith('p:');if(!seesCost(me.role))L.forEach(r=>{if(r.data)delete r.data.cost});return{docs:L.filter(r=>!pr(r)),...(seesPrice(me.role)?{prices:L.filter(pr)}:{}),seq}};
const list=()=>({users:users.map(({pin,...u})=>({...u}))});
function entry({id,type,ocn,p,since}){
  if(done.has(id))return{...sync(since),entry:done.get(id)};
  const set=()=>copy(docs.get('settings')?.data||settings());let key,after;
  if(type==='undo'){const e=log.find(e=>e.seq===p.seq);if(!e||e.by!==me.id||docs.get(e.key).seq!==e.seq||!(e.type==='fix'?mender(me.role):undoes(me.role,e.type,e.p)))no(409,'This entry cannot be undone now.');key=e.key;after=e.before}
  else{
    if(!(type==='fix'?mender(me.role):may(me.role,type,p)))no(403,'Your login can view this screen, but not enter.');
    const isSet=type==='size'||type==='why';key=isSet?'settings':(type==='price'?'p:':'o:')+String(type==='new'?p.ocn:ocn).trim().toUpperCase();
    const old=docs.get(key)?.data;
    if(isSet)after=applySettings(set(),type,p);
    else if(type==='price'){const o=docs.get('o:'+ocn.trim().toUpperCase())?.data;if(!o)no(404,'This order is not there any more.');after=price(o,p)}
    else if(type==='new'){if(old)no(409,'OCN '+p.ocn+' is already entered.');after=newOrder(p,set())}
    else if(type==='restore'){if(old)no(409,'OCN '+ocn+' is in use again, so the cancelled order cannot come back.');const c=gone().find(c=>c.key===key);if(!c)no(404,'This order is not in the cancelled list.');after=copy(c.before)}
    else if(type==='cancel')after=null;
    else if(type==='fix'){if(!mends(me.role,rowsOf(key).find(r=>r.seq===p.seq)))no(403,'Your login cannot change this entry.');const rows=rowsOf(key),{base}=history(rows),nx=log.find(e=>e.key===key&&e.seq>base.seq),c=correct(rows,JSON.stringify(nx?nx.before:old),JSON.stringify(old),p,set());after=c.after;p=c.p}
    else{if(!old)no(404,'This order is not there any more.');after=copy(old);if(type!=='pic')apply(after,type,p,set())}
    if(p.pic)after.img=p.pic}
  if(type==='ocn'){p={v:after.ocn,was:docs.get(key).data.ocn};const to='o:'+after.ocn.toUpperCase();
    if(to!==key){if(docs.get(to)?.data)no(409,'OCN '+after.ocn+' is already used by another order.');if(log.some(e=>e.key===to&&e.type!=='ocn'))no(409,'OCN '+after.ocn+' belongs to a cancelled order. Choose another number.');
      const mv=(a,b)=>{const d=docs.get(a);log.forEach(e=>{if(e.key===a)e.key=b});put(b,d.data);put(a,null)};mv(key,to);const q=k=>'p:'+k.slice(2);if(docs.get(q(key))?.data)mv(q(key),q(to));key=to}}
  const before=docs.get(key)?.data??null;put(key,after);note(key,type,p,before);done.set(id,seq);
  return{...sync(since),entry:seq}}
load(seed());
function saveUser(b){
  const phone=String(b.phone).replace(/\D/g,'').slice(-10),u=users.find(u=>u.id===b.id);
  if(!b.name.trim())no(400,'Type the name.');if(phone.length!==10)no(400,'Type a 10 digit mobile number.');
  if((!u||b.pin)&&!/^\d{4,6}$/.test(b.pin))no(400,'The PIN must be 4 to 6 digits.');
  if(users.some(x=>x.phone===phone&&x!==u))no(409,'That phone number already has a login.');
  if(u===me&&(b.active===false||b.role!==me.role))no(400,'You cannot switch off or change the type of your own login.');
  const n={name:b.name.trim(),phone,role:b.role,active:b.active===false?0:1};
  if(u)Object.assign(u,n,b.pin?{pin:b.pin}:{});else users.push({id:users.length+1,...n,pin:b.pin});
  names();return list()}
let mailed=null;
function answer(path,b){
  if(path==='login'){const u=users.find(u=>u.phone===String(b.phone).replace(/\D/g,'').slice(-10)&&u.pin===b.pin&&u.active);if(!u)no(401,'The phone number or PIN is not right.');me=u;return{user:{id:u.id,name:u.name,role:u.role}}}
  if(path==='me')return{user:me&&{id:me.id,name:me.name,role:me.role},test:true,setup:false};
  if(path==='logout'){me=null;return{}}
  if(!me)no(401,'Please log in again.');
  if(path.startsWith('state'))return sync(+path.split('=')[1]||0);
  if(path.startsWith('history'))return{list:history(rowsOf('o:'+decodeURIComponent(path.split('=')[1]).trim().toUpperCase())).live.filter(r=>RO.find(x=>x[0]===me.role)[2].includes('fix')||mends(me.role,r)),gone:gone().map(c=>({ocn:c.before.ocn,style:c.before.style,at:c.at,name:c.name}))};
  if(path==='plan'){if(!RO.find(r=>r[0]===me.role)[2].includes('psum'))no(403,'Your login cannot see this.');return{connected:true,at:Date.now(),...shape(jiraSample())}}
  if(path==='entry')return entry(b);
  if(path==='users'){const r=RO.find(r=>r[0]===me.role)[3].includes('users');if(b&&!r)no(403,'Only an owner can do this.');return b?saveUser(b):r?list():{users:list().users.map(({phone,...u})=>me.role==='own3'?{phone,...u}:u)}}
  if(path==='mail'){if(b)mailed={at:Date.now(),day:new Date(Date.now()+5.5*3600e3-864e5).toISOString().slice(0,10),ok:true};return{ready:true,last:mailed,desk:{1:[],0:[['new',2,['2109','2110']],['fab',2,['2101','2109']]]}}}
  if(path==='sample'){if(!['own','own2'].includes(me.role))no(403,'Only an owner can do this.');load(seed());return sync(0)}
  no(404,'Not found.')}
// An example of the new version bar, a few seconds after opening.
let etag='1';setTimeout(()=>{etag='2';document.dispatchEvent(new Event('visibilitychange'))},4000);
window.previewUpdate=()=>{document.querySelector('#upd').remove();document.body.classList.remove('upd');etag='1'};
window.fetch=async(url,o={})=>{if(o.method==='HEAD')return new Response(null,{headers:{etag}});let d,status=200;
  try{d=answer(String(url).replace('/api/',''),o.body&&JSON.parse(o.body))}catch(e){status=e.status||(e instanceof Bad?400:500);d={error:e.message}}
  return new Response(JSON.stringify(d),{status})};
// A row above the app to look at it as any login.
const bar=document.createElement('div');bar.className='g fx';bar.style.paddingTop='10px';document.body.prepend(bar);
const names=()=>bar.innerHTML=`<label style="flex:0 1 320px">Preview: see the app as<select id="as">${users.filter(u=>u.active).map(u=>`<option value="${u.id}"></option>`).join('')}</select></label>`,
 fill=()=>{const s=bar.querySelector('select');[...s.options].forEach(o=>{const u=users.find(u=>u.id==o.value);o.textContent=u.name});if(me)s.value=me.id};
names();fill();new MutationObserver(fill).observe(bar,{childList:true});
bar.addEventListener('change',async e=>{e.stopPropagation();const u=users.find(u=>u.id==e.target.value),wait=()=>new Promise(r=>setTimeout(r,20));
  document.querySelector('[data-a=out]')?.click();for(let i=0;i<50&&!document.querySelector('#lg');i++)await wait();
  document.querySelector('#l-phone').value=u.phone;document.querySelector('#l-pin').value=u.pin;document.querySelector('#lg button').click()});
// Some preview windows block forms, so the button sends the form itself.
document.addEventListener('click',e=>{const b=e.target.closest('form button:not([type=button])');if(b){e.preventDefault();b.form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))}});
