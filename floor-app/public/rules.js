// Rules of the floor, used by both the screens and the server.
// The server runs apply() on every entry, so a phone can never save a quantity
// that the balances do not allow.
export const sum=a=>a.reduce((x,y)=>x+(+y||0),0);
// The factory day is always India time, whatever the phone or server clock zone is.
export const ago=n=>new Date(Date.now()+5.5*3600e3-n*864e5).toISOString().slice(0,10),today=()=>ago(0);
const GC={'Baby boys':'#bfe3f5','Baby girls':'#f9cfe0','Younger boys':'#cbe9be','Younger girls':'#fbe3a0','Older boys':'#cbcff6','Older girls':'#f7c6a0'},GN=Object.keys(GC),fam=g=>g.split(' ')[0];
const yr=(a,b)=>{const r=[];for(let i=a;i<=b;i++)r.push(i+' to '+(i+1)+' years');return r};
const TM={cut:{n:'Cutting',c:'--cut',s:['cut','days','stick','panel','print','after']},inw:{n:'Inward and outward',c:'--inw',s:['feed','out','check']},pack:{n:'Packing',c:'--pack',s:['final','iron','pack']},own:{n:'Reports',c:'--own',s:['dash','mail']},plan:{n:'Planning',c:'--own',s:['psum','pord','ptime','pboard']}};
const NM={orders:'Order entry',neworder:'New order',cut:'Cutting entry',days:'Day by day',stick:'Stickers',panel:'Panel check',after:'After printing or embroidery',print:'Printing or embroidery',feed:'Feed to line',out:'Line output',check:'Checking',final:'Final checking',iron:'Ironing',pack:'Packing',dash:'Dashboard',mail:'Morning email',psum:'Plan summary',pord:'Order details',ptime:'Timeline',pboard:'Board',sizes:'Sizes',reasons:'Rejection reasons',fix:'Corrections',users:'Users and logins'};
const ALL=Object.keys(NM),A=TM.cut.s,B=TM.inw.s,C=TM.pack.s;
const RO=[['own','Owner 1',ALL,ALL],['own2','Owner 2',ALL,ALL],['pm','Production manager',['orders',...A,...B,'dash',...TM.plan.s],[]],['fm','Finishing manager',['orders',...C,'dash'],[]],['qm','Quality manager',['orders',...A,...B,...C,'dash','mail',...TM.plan.s],[]],['ac','Accounts team',['orders','dash'],[]],['me','Merchandising team',['orders','neworder','dash',...TM.plan.s],['orders','neworder']],['cu','Cutting',['orders',...A],A],['io','Inward and outward',['orders',...B],B],['pk','Packing',['orders',...C],C],['erp','ERP login',ALL.filter(x=>x!=='neworder'),[]],['fab','Fabric manager',['orders','dash',...TM.plan.s],[]]];
const z=n=>Array(n).fill(0);
function mk(po,ocn,group,sizes,q,d){const n=sizes.length;return{po,ocn,style:'',group,sizes:[...sizes],q,date:d,ex:5,cut:[],bun:20,pOk:z(n),pD:z(n),pN:z(n),print:true,sent:z(n),rec:z(n),aOk:z(n),aD:z(n),aR:z(n),aN:z(n),feed:[],out:[],chk:[z(n),z(n),z(n),z(n)],fin:[z(n),z(n),z(n),z(n)],iRec:z(n),irn:z(n),pk:z(n)}}
const exq=(o,i)=>Math.ceil(o.q[i]*o.ex/100-1e-9),cutT=(o,i)=>sum(o.cut.map(c=>c.q[i])),sent=(o,i)=>o.sent[i],good=(o,i)=>o.rec[i],
  // Two or more printed panels (left and right, front and back) are counted one by one in o.lane.
  // Otherwise the order itself holds the counts. rp: replaced pieces that go to printing again.
  lanes=o=>o.lane?Object.keys(o.lane):[''],lane=(o,k)=>k?o.lane[k]:o,redo=(l,i)=>l.rp?l.rp[i]:0,
  toSend=(o,l,i)=>o.pOk[i]+redo(l,i)-l.sent[i],toCheck=(l,i)=>l.rec[i]-l.aOk[i]-l.aD[i],okay=(l,i)=>l.aOk[i]+l.aR[i]-redo(l,i),
  // A garment needs every panel, so the lowest good count is what can go to the line.
  av=(o,i)=>o.print?Math.min(...lanes(o).map(k=>okay(lane(o,k),i))):o.pOk[i],lost=(o,i)=>Math.max(...lanes(o).map(k=>lane(o,k).aN[i])),
  moved=o=>lanes(o).some(k=>sum(lane(o,k).sent))||o.feed.length>0,
  dmg=(o,i)=>o.aD[i]-o.aR[i]-o.aN[i],fed=(o,i,l)=>sum(o.feed.filter(x=>x.i===i&&(!l||x.line===l)).map(x=>x.q)),outT=(o,i,l)=>sum(o.out.filter(x=>!l||x.line===l).map(x=>x.q[i])),all=(o,fn)=>sum(o.sizes.map((_,i)=>fn(o,i))),chd=(a,i)=>a[0][i]+a[1][i]+a[2][i]+a[3][i];
// Mistake pieces found while ironing. They are out for fixing until they come back to ironing.
const irw=(o,i)=>o.iRw?o.iRw[i]:0;
const WH=['Hole','Wrong stitching','Stain','Print problem','Size problem','Other'],rj=(k,r,n)=>({k,r,n}),SR={2101:[rj('chk','Hole',4),rj('chk','Wrong stitching',3),rj('chk','Stain',2),rj('chk','Print problem',1),rj('fin','Wrong stitching',3),rj('fin','Stain',2)],2102:[rj('chk','Hole',1),rj('chk','Wrong stitching',1)]};
const ST=[['cut','Cut',o=>all(o,cutT)],['out','Line output',o=>sum(o.out.map(x=>sum(x.q)))],['fin','Final okay',o=>sum(o.fin[0])],['pk','Packed',o=>sum(o.pk)]];
const QS=[['rw','Rework',o=>sum(o.chk[1])+sum(o.fin[1])+sum(o.iRw||[])],['oil','Oil',o=>sum(o.chk[2])+sum(o.fin[2])],['rej','Rejection',o=>sum(o.chk[3])+sum(o.fin[3])],['nr','Not replaced',o=>sum(o.pN)+sum(o.aN)]];
function conv(o){(o.lots||[]).forEach(l=>l.q.forEach((q,i)=>{o.sent[i]+=q;if(l.good){o.rec[i]+=q;o.aD[i]+=q-l.good[i]}}));delete o.lots}
function seed(){const S={Baby:['0 to 3 months','3 to 6 months','6 to 9 months','9 to 12 months','12 to 18 months','18 to 24 months','24 to 36 months'],Younger:yr(1,7),Older:yr(6,15)};
const a=mk('4501','2101','Baby boys',S.Baby,[95,133,152,190,190,95,95],ago(6));const g=[99,139,158,198,198,99,99],c=[100,140,160,200,200,100,100];
a.cut=[{d:ago(5),q:[40,50,60,70,70,30,30]},{d:ago(4),q:[40,50,50,70,70,40,40]},{d:ago(3),q:[20,40,50,60,60,30,30]}];a.pOk=c;a.lots=[{d:ago(3),q:[...c],good:g}];a.aOk=[...g];a.aN=[1,1,2,2,2,1,1];a.feed=g.map((q,i)=>({line:1,i,q,d:ago(1)}));a.out=[{line:1,d:today(),q:[96,135,153,192,192,96,96]}];
a.chk=[[91,127,143,180,179,90,90],[3,5,6,7,8,3,3],[1,2,2,3,3,2,2],[1,1,2,2,2,1,1]];a.fin=[[89,123,137,174,173,88,86],[1,2,3,3,3,1,2],[1,1,2,2,2,1,1],[0,1,1,1,1,0,1]];a.iRec=[...a.fin[0]];a.irn=[62,90,101,128,127,65,67];a.pk=[60,85,95,120,120,60,60];
const b=mk('4502','2102','Older girls',S.Older,[40,50,60,70,80,80,70,60,50,40],ago(5)),bc=[42,53,63,74,84,84,74,63,53,42];b.cut=[{d:ago(3),q:bc}];b.pOk=[...bc];b.print=false;b.feed=bc.slice(0,6).map((q,i)=>({line:2,i,q,d:ago(1)}));b.out=[{line:2,d:today(),q:[36,43,50,57,62,62,0,0,0,0]}];b.chk=[[30,36,42,48,52,50,0,0,0,0],[1,1,1,2,1,2,0,0,0,0],[0,1,1,1,0,1,0,0,0,0],[0,0,1,0,1,0,0,0,0,0]];
const k=mk('4503','2103','Younger boys',S.Younger,[45,60,75,90,90,45,45],ago(4)),kc=[48,63,79,95,95,48,48];k.cut=[{d:ago(2),q:kc}];k.pOk=[...kc];k.print=false;k.feed=[48,63,79,95,65].map((q,i)=>({line:3,i,q,d:today()}));k.out=[{line:3,d:today(),q:[48,62,77,90,58,0,0]}];
const e=mk('4504','2104','Younger girls',S.Younger,[80,110,130,160,160,80,80],ago(3)),ec=[84,116,137,168,168,84,84];e.cut=[{d:ago(2),q:[40,56,67,88,88,44,44]},{d:ago(1),q:[44,60,70,80,80,40,40]}];e.pOk=ec;e.lots=[{d:ago(1),q:[20,28,32,40,40,20,20],good:[20,28,31,40,39,20,20]},{d:today(),q:[20,28,32,40,40,20,20],good:null}];
const h=mk('4505','2105','Older boys',S.Older,[90,110,120,130,150,150,130,120,110,90],ago(2));h.cut=[{d:today(),q:[40,50,60,60,70,70,60,60,50,40]}];
[a,b,k,e,h].forEach((o,i)=>o.style='SC-10'+(i+1));[a,e].forEach(conv);[a,b,k,e,h].forEach(o=>o.rej=SR[o.ocn]||[]);
// Two set packs: different garments, and three of the same garment.
const m=setOrder({...mk('4506','2106','Younger boys',S.Younger,[40,50,60,60,50,40,0],ago(4)),style:'SC-106'},[{name:'T-shirt',each:1},{name:'Shorts',each:1}]),w=setOrder({...mk('4507','2107','Baby girls',S.Baby,[20,30,40,40,30,20,20],ago(4)),style:'SC-107'},[{name:'T-shirt',each:3}]);
const run=(p,out,irn)=>{p.print=false;p.cut=[{d:ago(2),q:[...p.q]}];p.pOk=[...p.q];p.feed=p.q.flatMap((q,i)=>q?[{line:4,i,q,d:ago(1)}]:[]);p.out=[{line:4,d:today(),q:out}];p.chk[0]=[...out];p.fin[0]=[...out];p.iRec=[...out];p.irn=irn};
run(m.parts[0],[40,50,60,60,50,40,0],[40,50,40,0,0,0,0]);run(m.parts[1],[40,50,40,0,0,0,0],[40,40,10,0,0,0,0]);run(w.parts[0],[60,90,120,120,0,0,0],[60,90,100,0,0,0,0]);
const pack=(o,n)=>{o.pk=n;o.parts.forEach(p=>p.pk=n.map(x=>x*p.each))};pack(m,[30,30,0,0,0,0,0]);pack(w,[10,20,0,0,0,0,0]);
return{v:1,why:[...WH],sizes:S,orders:[a,b,k,e,h,m,w]}}
// The work done on the cut panels. An order, or a garment in a set, can have several.
const WK={pr:'Printing',fp:'Front printing',bp:'Back printing',lp:'Left panel printing',rp:'Right panel printing',em:'Embroidery'},PN={fp:'Front panel',bp:'Back panel',lp:'Left panel',rp:'Right panel'};
const workName=w=>{const L=Object.keys(WK).filter(k=>w&&w.includes(k)),P=L.filter(k=>!['pr','em'].includes(k)).map(k=>WK[k].slice(0,-9).toLowerCase()),n=P.length;
  const s=n?(n>1?P.slice(0,-1).join(', ')+' and '+P[n-1]:P[0])+' printing':L.includes('pr')?'printing':'',t=s+(L.includes('em')?(s?', and ':'')+'embroidery':'');return t&&t[0].toUpperCase()+t.slice(1)};
const STEP=['New','Cutting','Printing','Lines','Packing','Packed'];
// A set is only as far as the garment that is furthest behind.
function stage(o){if(o.parts&&sum(o.pk)<sum(o.q))return o.parts.map(stage).sort((a,b)=>STEP.indexOf(a[2])-STEP.indexOf(b[2]))[0];if(sum(o.pk)>=sum(o.q))return['Packed','--pack','Packed'];if(sum(o.pk)+sum(o.irn)+all(o,(o,i)=>chd(o.fin,i)))return['Packing','--pack','Packing'];if(o.feed.length){const l=[...new Set(o.feed.map(x=>x.line))].sort();return['Line '+l.join(', '),'--inw','Lines']}if(moved(o))return[workName(o.work)||'Printing or embroidery','--cut','Printing'];if(o.cut.length)return['Cutting','--cut','Cutting'];return['New','--own','New']}
export const settings=()=>({why:[...WH],sizes:seed().sizes});
// The day an entry counts for. It is today, except when old entries are gone through again.
let clock=null;const now=()=>clock||today();
const lg=(o,k,n)=>{const t=now(),d=(o.log=o.log||{})[t]=o.log[t]||{};d[k]=(d[k]||0)+n};

// Set packs. The order counts sets; each garment in it (o.parts) is followed like an
// order of its own, in pieces, and packing joins them. "each" is its pieces in one set.
const units=L=>L.flatMap(o=>o.parts||[o]),ready=(p,i)=>p.irn[i]-p.pk[i];
const full=(o,i)=>Math.min(...o.parts.map(p=>Math.floor(ready(p,i)/p.each)));
// Ironed pieces that cannot be packed yet, and the garments they wait for.
function waiting(o){const left=o.parts.map(()=>0),short=new Set();
  o.sizes.forEach((_,i)=>{const n=full(o,i),more=o.parts.map(p=>Math.floor(ready(p,i)/p.each)>n);
    if(more.some(Boolean))o.parts.forEach((p,k)=>{if(more[k])left[k]+=ready(p,i)-n*p.each;else short.add(k)})});
  return{left,short:[...short].sort().map(k=>o.parts[k])}}
const garment=(o,name,each)=>Object.assign(mk(o.po,o.ocn,o.group,o.sizes,o.q.map(n=>n*each),o.date),{name,each,style:o.style+' '+name,rej:[],log:{}});
function setOrder(o,parts){const{po,ocn,style,group,sizes,q,date}=o;return{po,ocn,style,group,sizes,q,date,img:'',rej:[],log:{},pk:z(sizes.length),parts:parts.map(p=>garment(o,p.name,p.each))}}

// Turns data saved by the mock-up (localStorage "floor1") into today's shape.
export function convert(S){
  if(!S||S.v!==1||!Array.isArray(S.orders))throw new Bad('This is not data from the floor app mock-up.');
  S.why=S.why||[...WH];
  S.orders.forEach((o,k)=>{o.n=Date.now()-k;if(o.parts){o.log={};if(sum(o.pk))lg(o,'pk',sum(o.pk))}});
  units(S.orders).forEach(o=>{const n=o.sizes.length;
    if(!o.rej){const a=SR[o.ocn]||[];o.rej=sum(a.map(x=>x.n))===sum(o.chk[3])+sum(o.fin[3])?a:[]}
    if(o.style==null)o.style=/^210[1-5]$/.test(o.ocn)?'SC-10'+o.ocn[3]:'';
    for(const x of ['aR','pN','aN','sent','rec'])o[x]=o[x]||z(n);
    conv(o);o.log={};
    if(S.lv===2){for(const d in S.log||{})if(S.log[d][o.ocn])o.log[d]=S.log[d][o.ocn]}
    else[...ST.slice(2),...QS].forEach(x=>{const n=x[2](o);if(n)lg(o,x[0],n)})});
  return S}

// Panel check goes panel by panel: o.pan has the names of the panels, four for a plain pant and more for
// cut and sew. Orders started before this (entry type panel, no o.pan) are finished the earlier way. Every bundle is counted on its own: o.bc holds, under
// "day of cutting|size|bundle of that day and size", its pieces n, the short panels s, how many of those
// were replaced r, and ok, the full garments, once it is decided. Until then the bundle is on hold.
const P4=['Front left','Front right','Back left','Back right'];
// Every bundle of an order with its number, as on the stickers. A counted bundle keeps its size.
function bundleList(o){const R=[];let no=1;o.cut.forEach((c,day)=>c.q.forEach((q,i)=>{for(let r=q,j=0;r>0;j++){const k=c.d+'|'+i+'|'+j,b=o.bc&&o.bc[k],p=Math.min(r,b?b.n:o.bun);R.push({no:no++,k,day,d:c.d,i,j,p,c:b,st:!b?'new':b.ok==null?'hold':'ready'});r-=p}}));return R}

export class Bad extends Error{}
const MAX=999999,int=v=>Number.isInteger(v)&&v>=0&&v<=MAX;
const text=(v,what,len=40)=>{v=typeof v==='string'?v.trim():'';if(!v)throw new Bad(`Type the ${what}.`);if(v.length>len)throw new Bad(`The ${what} is too long.`);return v};
const line=l=>{if(![1,2,3,4].includes(l))throw new Bad('Choose a line.');return l};
// Reads the typed columns, checks them size by size, and returns one row per size.
function rows(o,p,keys,check){
  for(const k of keys)if(!Array.isArray(p[k])||p[k].length!==o.sizes.length||!p[k].every(int))throw new Bad('A quantity is not a whole number.');
  const V=o.sizes.map((_,i)=>Object.fromEntries(keys.map(k=>[k,p[k][i]])));
  V.forEach((v,i)=>{const e=check(i,v);if(e)throw new Bad(o.sizes[i]+': '+e)});
  if(!V.some(v=>Object.values(v).some(Boolean)))throw new Bad('Type a quantity first.');
  return V}
const add=(a,V,k)=>V.forEach((v,i)=>a[i]+=v[k]),sv=(V,k)=>sum(V.map(v=>v[k]));
const most=(n,max,t)=>n>max?`only ${max} ${t}`:'';

// The screen a login must be allowed to enter on, for each kind of entry.
export const right=(type,p)=>type==='fixd'?(p.k==='fin'?'final':'check'):({new:'neworder',pic:'neworder',cut:'cut',ex:'cut',bun:'stick',panel:'panel',pan:'panel',bchk:'panel',bdec:'panel',needp:'panel',psend:'print',rec:'print',after:'after',feed:'feed',run:'feed',out:'out',chk:'check',fin:'final',irec:'iron',irn:'iron',irw:'iron',pk:'pack',size:'sizes',why:'reasons',fix:'fix',edit:'fix',cancel:'fix',restore:'fix'})[type];
export const may=(role,type,p)=>{const r=RO.find(r=>r[0]===role);return !!r&&r[3].includes(right(type,p))};
// The cutting and finishing teams change their own saved quantities on these pages. Everything else is corrected by an owner.
const MEND=['cut','final','iron','pack'];
export const mender=role=>may(role,'fix')||MEND.some(s=>RO.find(r=>r[0]===role)?.[3].includes(s)),
  mends=(role,r)=>may(role,'fix')||!!r&&!!FIX[r.type]&&MEND.includes(right(r.type,r.was||r.p))&&may(role,r.type,r.was||r.p);

// w: what was chosen, 'no' for none, or nothing at all when it is decided later on Panel check.
function setWork(o,w){if(w==null)return o;
  if(w==='no'){o.print=false;delete o.work;delete o.lane;return o}
  if(!Array.isArray(w)||!w.every(k=>typeof k==='string'&&Object.hasOwn(WK,k)))throw new Bad('Choose the printing or embroidery from the list.');
  const L=Object.keys(WK).filter(k=>w.includes(k));const P=L.filter(k=>PN[k]),two=P.length>1?P:[''];
  if(two.join()!==lanes(o).join()){if(moved(o))throw new Bad('Pieces were already sent, so the panels cannot change now.');
    delete o.lane;if(P.length>1)o.lane=Object.fromEntries(P.map(k=>[k,Object.fromEntries(['sent','rec','aOk','aD','aR','aN','rp'].map(x=>[x,z(o.sizes.length)]))]))}
  if(L.length)o.work=L;else delete o.work;return o}
export function newOrder(p,set){
  const style=text(p.style,'style number'),ocn=text(p.ocn,'OCN number'),po=text(p.po,'PO number');
  if(!GN.includes(p.g))throw new Bad('Choose a group.');
  const s=set.sizes[fam(p.g)];
  if(!Array.isArray(p.q)||p.q.length!==s.length||!p.q.every(int))throw new Bad('The sizes have changed. Open the order again.');
  if(!int(p.qty)||!p.qty||sum(p.q)!==p.qty)throw new Bad('The sizes must add up to the order quantity.');
  const o=Object.assign(mk(po,ocn,p.g,s,p.q,today()),{style,img:'',rej:[],log:{},n:Date.now()});
  if(p.parts==null)return setWork(o,p.work);
  if(!Array.isArray(p.parts)||!p.parts.length||p.parts.length>6)throw new Bad('A set pack has 1 to 6 garments.');
  const parts=p.parts.map(x=>({name:text(x&&x.name,'garment name',30),each:x.each,work:x.work}));
  if(!parts.every(x=>int(x.each)&&x.each>=1&&x.each<=20))throw new Bad('Pieces in one set must be from 1 to 20.');
  if(new Set(parts.map(x=>x.name.toLowerCase())).size<parts.length)throw new Bad('Two garments have the same name.');
  if(sum(parts.map(x=>x.each))<2)throw new Bad('A set pack needs at least 2 pieces in one set.');
  if(!parts.every(x=>x.each*p.qty<=MAX))throw new Bad('The order quantity is too large.');
  const pack={...setOrder(o,parts),n:o.n};pack.parts.forEach((g,i)=>setWork(g,parts[i].work));return pack}

export function applySettings(set,type,p){
  if(type==='why'){const s=text(p.s,'reason');if(set.why.includes(s))throw new Bad('That reason is already there.');set.why.push(s)}
  else{const s=text(p.s,'size'),L=Object.hasOwn(set.sizes,p.f)?set.sizes[p.f]:null;if(!L)throw new Bad('Choose a group.');if(L.includes(s))throw new Bad('That size is already there.');L.push(s)}
  return set}

// Changes order o by one entry, or throws Bad with the reason it is refused.
export function apply(o,type,p,set,day){clock=day||null;try{return enter(o,type,p,set)}finally{clock=null}}
function enter(o,type,p,set){
  if(type==='edit')return edit(o,p);
  if(o.parts){
    if(type!=='pk'){const g=int(p.part)&&o.parts[p.part];if(!g)throw new Bad('Choose the garment first.');enter(g,type,p,set);return o}
    const V=rows(o,p,['n'],(i,v)=>most(v.n,full(o,i),'full sets are ready.'));
    add(o.pk,V,'n');lg(o,'pk',sv(V,'n'));
    o.parts.forEach(g=>{V.forEach((v,i)=>g.pk[i]+=v.n*g.each);lg(g,'pk',sv(V,'n')*g.each)});return o}
  const noPrint=()=>{if(!o.print)throw new Bad('This order has no printing or embroidery.')};
  const panel=()=>{if(!o.lane)return o;if(typeof p.lane!=='string'||!Object.hasOwn(o.lane,p.lane))throw new Bad('Choose the panel first.');return o.lane[p.lane]};
  const qc=(k,fr)=>{const a=o[k],V=rows(o,p,['a','b','c','d'],(i,v)=>most(v.a+v.b+v.c+v.d,fr(i)-chd(a,i),'to check.'));
    const w=p.why||{},W=Object.keys(w).filter(r=>w[r]);
    if(!W.every(r=>set.why.includes(r)&&int(w[r])))throw new Bad('A rejection reason is not in the list.');
    const n=sv(V,'d')-sum(W.map(r=>w[r]));
    if(n>0)throw new Bad(`Give the reason for ${n} rejected ${n===1?'piece':'pieces'}.`);
    if(n<0)throw new Bad(`The reasons are ${-n} more than the rejected pieces.`);
    lg(o,k,sv(V,'a'));lg(o,'rw',sv(V,'b'));lg(o,'oil',sv(V,'c'));lg(o,'rej',sv(V,'d'));
    ['a','b','c','d'].forEach((q,j)=>add(a[j],V,q));
    W.forEach(r=>o.rej.push({k,r,n:w[r],d:now()}))};
  const each=a=>{if(!Array.isArray(a)||a.length!==o.pan.length||!a.every(int))throw new Bad('A quantity is not a whole number.')};
  const bundle=()=>{if(!o.pan)throw new Bad('This garment is not counted bundle by bundle.');const c=o.cut.find(c=>c.d===p.d);if(!c||!int(p.i)||p.i>=o.sizes.length||!int(p.j))throw new Bad('This bundle is not there any more.');
    let r=c.q[p.i];const key=j=>p.d+'|'+p.i+'|'+j;for(let j=0;j<p.j&&r>0;j++){const b=o.bc&&o.bc[key(j)];r-=Math.min(r,b?b.n:o.bun)}return[key(p.j),Math.min(r,o.bun)]};
  // The lowest panel is the number of full garments. Only these go on.
  const close=(b,r)=>{b.r=r;b.ok=b.n-Math.max(...b.s.map((x,k)=>x-r[k]));o.pOk[p.i]+=b.ok;o.pN[p.i]+=b.n-b.ok;lg(o,'pan',b.ok);lg(o,'nr',b.n-b.ok)};
  const T={
    // The cutting limit is the order quantity plus the allowed excess. Do not change without asking the owner.
    cut(){const V=rows(o,p,['n'],(i,v)=>most(v.n,o.q[i]+exq(o,i)-cutT(o,i),'left to cut. Raise the excess if you cut more.')),t=now(),c=o.cut.find(x=>x.d===t);if(c)add(c.q,V,'n');else o.cut.push({d:t,q:V.map(v=>v.n)})},
    ex(){if(!(typeof p.v==='number'&&p.v>=0&&p.v<=50))throw new Bad('Type an excess from 0 to 50 percent.');o.ex=p.v},
    bun(){if(!int(p.v)||p.v<1||p.v>1000)throw new Bad('Type a number from 1 to 1,000.');if(o.bc&&p.v!==o.bun)throw new Bad('Bundles are already counted, so the bundle size cannot change now.');o.bun=p.v},
    pan(){if(o.bc&&Object.keys(o.bc).length||sum(o.pOk)+sum(o.pD)+sum(o.pN))throw new Bad('Panel check has already started, so this cannot change now.');
      if(!Array.isArray(p.v)||p.v.length<2||p.v.length>16)throw new Bad('A garment has 2 to 16 panels.');
      const L=p.v.map(s=>text(s,'panel name',24));if(new Set(L.map(s=>s.toLowerCase())).size<L.length)throw new Bad('Two panels have the same name.');o.pan=L},
    // Counts every panel of one bundle. s: how many of each panel are damaged or missing.
    bchk(){const [k,left]=bundle(),b=o.bc&&o.bc[k];if(b&&b.ok!=null)throw new Bad('This bundle is already ready.');
      if(!left)throw new Bad('This bundle is not there any more.');if(!int(p.n)||!p.n||p.n>left||b&&p.n!==b.n)throw new Bad(`This bundle has ${left} pieces now. Count it again.`);
      each(p.s);if(p.s.some(x=>x>p.n))throw new Bad(`A panel cannot be short by more than ${p.n}.`);
      (o.bc=o.bc||{})[k]={n:p.n,s:[...p.s]};if(!sum(p.s))close(o.bc[k],p.s.map(()=>0))},
    // Decides on the short panels: r were cut again, the rest are not replaced.
    bdec(){const b=o.bc&&o.bc[bundle()[0]];if(!b)throw new Bad('Count this bundle first.');if(b.ok!=null)throw new Bad('This bundle is already ready.');
      each(p.r);if(p.r.some((x,k)=>x>b.s[k]))throw new Bad('More panels are replaced than were short.');close(b,[...p.r])},
    panel(){if(o.pan)throw new Bad('This garment is counted bundle by bundle.');const V=rows(o,p,['g','d','r','n'],(i,v)=>most(v.g+v.d,cutT(o,i)-o.pOk[i]-o.pD[i]-o.pN[i],'to check.')||most(v.r+v.n,o.pD[i]+v.d,'damaged to close.'));
      lg(o,'pan',sv(V,'g')+sv(V,'r'));lg(o,'nr',sv(V,'n'));V.forEach((v,i)=>{o.pOk[i]+=v.g+v.r;o.pD[i]+=v.d-v.r-v.n;o.pN[i]+=v.n})},
    needp(){const v=p.v===true;if(v!==o.print&&moved(o))throw new Bad('This order has already moved on, so the next step cannot change.');o.print=v;setWork(o,v?p.w:'no')},
    psend(){noPrint();const l=panel(),V=rows(o,p,['n'],(i,v)=>most(v.n,toSend(o,l,i),'ready for printing or embroidery.'));add(l.sent,V,'n');lg(o,'sent',sv(V,'n'))},
    rec(){noPrint();const l=panel(),V=rows(o,p,['n'],(i,v)=>most(v.n,l.sent[i]-l.rec[i],'at printing or embroidery.'));add(l.rec,V,'n');lg(o,'rec',sv(V,'n'))},
    after(){noPrint();const l=panel(),V=rows(o,p,['g','d','r','n'],(i,v)=>most(v.g+v.d,toCheck(l,i),'to check.')||most(v.r+v.n,dmg(l,i)+v.d,'damaged to close.')),was=all(o,lost);
      add(l.aOk,V,'g');add(l.aD,V,'d');add(l.aR,V,'r');add(l.aN,V,'n');
      // Replaced pieces go to printing again. Entries from before 28 December 2026 have no p.re: there they went straight to the line.
      if((o.lane||p.re===true)&&sv(V,'r')){l.rp=l.rp||z(o.sizes.length);add(l.rp,V,'r')}lg(o,'nr',all(o,lost)-was)},
    feed(){const l=line(p.line);rows(o,p,['n'],(i,v)=>most(v.n,av(o,i)-fed(o,i),'waiting to be fed.')).forEach((v,i)=>{if(v.n)o.feed.push({line:l,i,q:v.n,d:now()})})},
    // Marks a size in a line as running or backup. No quantity changes.
    run(){const l=line(p.line);if(!int(p.i)||p.i>=o.sizes.length)throw new Bad('Choose a size.');(o.run=o.run||{})[l+'|'+p.i]=p.v===true},
    out(){const l=line(p.line),V=rows(o,p,['n'],(i,v)=>most(v.n,fed(o,i,l)-outT(o,i,l),'in the line.'));o.out.push({line:l,d:now(),q:V.map(v=>v.n)})},
    chk(){qc('chk',i=>outT(o,i))},
    fin(){qc('fin',i=>o.chk[0][i])},
    // Only what the person saw on the screen goes back, not pieces added since.
    fixd(){const a=o[p.k==='fin'?'fin':'chk'],V=rows(o,p,['b','c'],(i,v)=>most(v.b,a[1][i],'in rework.')||most(v.c,a[2][i],'in oil.'));V.forEach((v,i)=>{a[1][i]-=v.b;a[2][i]-=v.c})},
    irec(){const V=rows(o,p,['n'],(i,v)=>most(v.n,o.fin[0][i]-o.iRec[i],'came from final checking.'));add(o.iRec,V,'n')},
    // Entries from before 29 December 2026 have no w (rework).
    irn(){const V=rows(o,p,p.w==null?['n']:['n','w'],(i,v)=>most(v.n+(v.w||0),o.iRec[i]-o.irn[i]-irw(o,i),'waiting.'));add(o.irn,V,'n');lg(o,'irn',sv(V,'n'));
      if(p.w!=null&&sv(V,'w')){o.iRw=o.iRw||z(o.sizes.length);add(o.iRw,V,'w');lg(o,'rw',sv(V,'w'))}},
    irw(){rows(o,p,['n'],(i,v)=>most(v.n,irw(o,i),'in rework.')).forEach((v,i)=>{if(v.n)o.iRw[i]-=v.n})},
    pk(){const V=rows(o,p,['n'],(i,v)=>most(v.n,o.irn[i]-o.pk[i],'ironed and ready.'));add(o.pk,V,'n');lg(o,'pk',sv(V,'n'))}};
  if(!Object.hasOwn(T,type))throw new Bad('The app does not know this entry.');
  T[type]();return o}

// The owner changes the details of an order. The cutting limit stays as it is, so
// the new quantity plus the excess must still cover what is already cut.
function edit(o,p){
  const style=text(p.style,'style number'),po=text(p.po,'PO number');
  if(!Array.isArray(p.q)||p.q.length!==o.sizes.length||!p.q.every(int)||!sum(p.q))throw new Bad('Type the quantity for each size.');
  o.style=style;o.po=po;o.q=[...p.q];
  (o.parts||[]).forEach(g=>{g.style=style+' '+g.name;g.po=po;g.q=p.q.map(n=>n*g.each)});
  units([o]).forEach(g=>g.sizes.forEach((s,i)=>{const c=cutT(g,i);
    if(g.q[i]>MAX)throw new Bad('The order quantity is too large.');
    if(c>g.q[i]+exq(g,i))throw new Bad(`${s}: ${c} ${g.name?g.name+' pieces ':''}are already cut, more than the new quantity and its excess.`)}));
  return o}

// ---------- corrections
const QC={a:'Okay',b:'Rework',c:'Oil',d:'Rejection'},PC={g:'Good',d:'Damaged',r:'Replaced',n:'Not replaced'},N={n:'Pieces'};
// The quantities in each kind of entry that an owner can correct.
const FIX={cut:N,panel:PC,bchk:{},bdec:{},psend:N,rec:N,after:PC,feed:N,out:N,chk:QC,fin:QC,fixd:{b:'Rework',c:'Oil'},irec:N,irn:{n:'Ironed',w:'Rework'},irw:N,pk:N};
const EN={cut:'Cutting',panel:'Panel check',pan:'How panels are counted',bchk:'Bundle count',bdec:'Short panels decided',psend:'Sent to printing or embroidery',rec:'Received from printing or embroidery',after:'After printing or embroidery',feed:'Feed to line',out:'Line output',chk:'Checking',fin:'Final checking',fixd:'Fixed, back to check',irec:'Received by ironing',irn:'Ironing',irw:'Rework fixed, back to ironing',pk:'Packing',ex:'Excess allowed',bun:'Bundle size',needp:'Next step',pic:'Picture',edit:'Order details',run:'Running or backup'};
const dayOf=at=>new Date(at+5.5*3600e3).toISOString().slice(0,10);
// rows: every entry of one order, oldest first, as {seq,ver,at,type,p,...}.
// base is the entry that started the order. live is what still counts after it, with
// undone entries left out; p is the corrected quantity (null if removed), was the first one.
export function history(rows){
  const off=new Set(rows.filter(r=>r.type==='undo').map(r=>r.p.seq)),L=rows.filter(r=>r.type!=='undo'&&!off.has(r.seq));
  const b=L.findLastIndex(r=>r.type==='new'||r.type==='sample'),after=L.slice(b+1),fixed=new Map(after.filter(r=>r.type==='fix').map(r=>[r.p.seq,r]));
  return{base:L[b],live:after.filter(r=>!['fix','cancel','restore'].includes(r.type)).map(r=>{const x=fixed.get(r.seq);return{...r,was:r.p,p:x?x.p.p:r.p,fix:x||null}})}}
function replay(start,live,set,seq){const o=JSON.parse(start);
  live.forEach(r=>{if(!r.p)return;if(r.type==='pic'){o.img=r.p.img;return}
    try{apply(o,r.type,r.p,set,dayOf(r.at))}
    catch(e){if(!(e instanceof Bad)||r.seq===seq)throw e;
      throw new Bad(`A later entry would not fit: ${EN[r.type]} on ${dayOf(r.at).split('-').reverse().join('-')}. ${e.message} Correct that entry first.`)}});
  return o}
// Corrects one old entry: the order is worked out again from its start, each entry on its
// own day and under the same rules. start and now_ are the saved texts of the order.
export function correct(rows,start,now_,p,set){
  const {live}=history(rows),t=live.find(r=>r.seq===p.seq&&FIX[r.type]);
  if(!t)throw new Bad('This entry cannot be corrected.');
  if(JSON.stringify(replay(start,live,set))!==now_)throw new Bad('This order cannot be worked out again safely, so nothing was changed.');
  if(p.p==null){if(!t.p)throw new Bad('This entry is already removed.');t.p=null}
  else{t.p={...t.was};for(const k of [...Object.keys(FIX[t.type]),...(['feed','out'].includes(t.type)?['line']:[]),...(['chk','fin'].includes(t.type)?['why']:[])])t.p[k]=p.p[k]}
  return{after:replay(start,live,set,p.seq),p:{seq:p.seq,p:t.p}}}

export {irw,P4,bundleList,PN,lanes,lane,toSend,toCheck,okay,lost,moved,WK,workName,EN,FIX,GC,GN,fam,TM,NM,ALL,A,B,C,RO,WH,ST,QS,exq,cutT,sent,good,av,dmg,fed,outT,all,chd,seed,stage,units,ready,full,waiting};
