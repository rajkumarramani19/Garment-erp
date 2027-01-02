// Rules of the floor, used by both the screens and the server.
// The server runs apply() on every entry, so a phone can never save a quantity
// that the balances do not allow.
export const sum=a=>a.reduce((x,y)=>x+(+y||0),0);
// The factory day is always India time, whatever the phone or server clock zone is.
export const ago=n=>new Date(Date.now()+5.5*3600e3-n*864e5).toISOString().slice(0,10),today=()=>ago(0);
const GC={'Baby boys':'#bfe3f5','Baby girls':'#f9cfe0','Younger boys':'#cbe9be','Younger girls':'#fbe3a0','Older boys':'#cbcff6','Older girls':'#f7c6a0'},GN=Object.keys(GC),fam=g=>g.split(' ')[0];
const yr=(a,b)=>{const r=[];for(let i=a;i<=b;i++)r.push(i+' to '+(i+1)+' years');return r};
const TM={cut:{n:'Cutting',c:'--cut',s:['cut','days','stick','panel','print','after','recv']},inw:{n:'Inward and outward',c:'--inw',s:['feed','out','check']},pack:{n:'Packing',c:'--pack',s:['final','iron','pack','carton','back']},own:{n:'Reports',c:'--own',s:['dash','hand','mail']},plan:{n:'TNA',c:'--own',s:['psum','pord','ptime','pboard']}};
const NM={orders:'Order entry',neworder:'New order',cut:'Cutting entry',days:'Day by day',stick:'Stickers',panel:'Panel check',after:'After printing or embroidery',print:'Printing or embroidery',feed:'Feed to line',out:'Line output',check:'Checking',final:'Final checking',iron:'Ironing',pack:'Packing',carton:'Cartons and stickers',recv:'Received from factory',back:'Send back to factory',dash:'Production dashboard',hand:'Order in hand dashboard',mail:'Morning email',psum:'Plan summary',pord:'Order details',ptime:'Timeline',pboard:'Board',fabric:'Fabric program',rope:'Rope program',cost:'Pre-costing',sizes:'Sizes',reasons:'Rejection reasons',fix:'Corrections',users:'Users and logins'};
const ALL=Object.keys(NM),NC=ALL.filter(x=>x!=='cost'),A=TM.cut.s,B=TM.inw.s,C=TM.pack.s;
const RO=[['own','Owner 1',ALL,ALL],['own2','Owner 2',NC,NC],['own3','Owner 3, view only',NC.filter(x=>x!=='neworder'),[]],['pm','Production manager',['orders',...A,...B,'back','dash',...TM.plan.s,'fabric','rope','cost'],['cost']],['fm','Finishing manager',['orders',...C,'dash'],[]],['qm','Quality manager',['orders',...A,...B,...C,'dash','mail',...TM.plan.s],['carton']],['ac','Accounts team',['dash','carton'],[]],['me','Merchandising team',['orders','neworder','pack','carton','recv','back','dash',...TM.plan.s,'fabric','rope','cost'],['orders','neworder','carton','cost']],['cu','Cutting',['orders',...A],A],['io','Inward and outward',['orders',...B],B],['pk','Packing',['orders',...C],C],['erp','ERP login',ALL.filter(x=>x!=='neworder'),['cost']],['fab','Fabric manager',['orders','dash',...TM.plan.s,'fabric','rope','cost'],['fabric','rope','cost']]];
const z=n=>Array(n).fill(0);
function mk(po,ocn,group,sizes,q,d){const n=sizes.length;return{po,ocn,style:'',group,sizes:[...sizes],q,date:d,ex:5,cut:[],bun:20,pOk:z(n),pD:z(n),pN:z(n),print:true,sent:z(n),rec:z(n),aOk:z(n),aD:z(n),aR:z(n),aN:z(n),feed:[],out:[],chk:[z(n),z(n),z(n),z(n)],fin:[z(n),z(n),z(n),z(n)],iRec:z(n),irn:z(n),pk:z(n)}}
// The order quantity. The size breakup comes about two weeks after the order is confirmed: until then only the total is known (o.tq).
const oq=o=>o.tq||sum(o.q);
// The percentage for every size, and the extra pieces added to one size (o.xq).
const exq=(o,i)=>Math.ceil(o.q[i]*o.ex/100-1e-9)+(o.xq?o.xq[i]:0),cutT=(o,i)=>sum(o.cut.map(c=>c.q[i])),sent=(o,i)=>o.sent[i],good=(o,i)=>o.rec[i],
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
// Production only: orders from another factory (o.job). f: that factory, by: what it gives, 'cut' pieces or 'fab' fabric,
// end: where our work ends, in: cut pieces received {d, dc: challan, q: good, b: short or damaged on arrival}, fab: fabric received {d, dc, c: colour, kg, rolls},
// back: pieces sent back {d, dc, g: good, r: rejected}, done: closed by hand. Good cut pieces received stand in o.cut and at once in o.pOk, because they skip the panel check (the owner's wish), so the rest of the floor works as for our own orders.
// Our own orders have no o.job, and nothing changes for them.
const ENDS={out:'After the line',chk:'After checking',pk:'After packing'},JW={cut:'cut pieces',fab:'fabric'};
const gave=o=>!!o.job&&o.job.by==='cut',ourCut=(o,i)=>gave(o)?0:cutT(o,i),jb=(o,k,i)=>o.job?sum(o.job.back.map(x=>x[k][i])):0;
// Finished for us, rejected or not replaced with us, and what can go back now, for one size.
const jDone=(o,i)=>o.job.end==='out'?outT(o,i):o.job.end==='chk'?o.chk[0][i]:o.pk[i],
  jBad=(o,i)=>o.pN[i]+(o.print?lost(o,i):0)+o.chk[3][i]+o.fin[3][i],
  // Without checking here, pieces can also be found bad straight after the line.
  jReady=(o,i)=>jDone(o,i)-jb(o,'g',i)-Math.max(0,jb(o,'r',i)-jBad(o,i)),jBadLeft=(o,i)=>Math.max(0,jBad(o,i)-jb(o,'r',i));
const jobSum=o=>{const got=all(o,cutT),back=all(o,(o,i)=>jb(o,'g',i)),rej=all(o,(o,i)=>jb(o,'r',i));
  return{got,back,rej,short:sum(o.job.in.map(x=>sum(x.b))),left:got-back-rej,ready:all(o,jReady),bad:all(o,jBadLeft),kg:Math.round(sum(o.job.fab.map(x=>x.kg))*100)/100,rolls:sum(o.job.fab.map(x=>x.rolls))}};
// Nothing has come from the factory yet.
// What is finished for the customer: packed, or sent back when the order is production only.
const gone=o=>o.job?jobSum(o).back:sum(o.pk);
const jWait=o=>!!o.job&&!o.cut.length&&!o.job.in.length&&!o.job.fab.length;
const ST=[['cut','Cut',o=>all(o,ourCut)],['out','Line output',o=>sum(o.out.map(x=>sum(x.q)))],['fin','Final okay',o=>sum(o.fin[0])],['pk','Packed',o=>sum(o.pk)]];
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
function jStage(o){const s=jobSum(o);if(o.job.done||s.back>=oq(o))return['Sent back','--pack','Packed'];if(o.tq)return['Waiting for sizes','--co','New'];if(jWait(o))return['Waiting for '+JW[o.job.by],'--co','New'];
  if(sum(o.pk)>=oq(o)||(s.ready>0||s.back)&&all(o,(o,i)=>fed(o,i)-outT(o,i))<=0)return[s.ready>0?'Ready to send back':'Partly sent back','--pack','Packing'];return null}
function stage(o){if(o.job){const s=jStage(o);if(s)return s;if(gave(o)&&!o.feed.length&&!moved(o))return['Cut pieces received','--cut','Cutting']}if(o.tq)return[o.po?'Waiting for sizes':'Waiting for PO','--co','New'];if(o.parts&&sum(o.pk)<oq(o))return o.parts.map(stage).sort((a,b)=>STEP.indexOf(a[2])-STEP.indexOf(b[2]))[0];if(sum(o.pk)>=oq(o))return['Packed','--pack','Packed'];if(sum(o.pk)+sum(o.irn)+all(o,(o,i)=>chd(o.fin,i)))return['Packing','--pack','Packing'];if(o.feed.length){const l=[...new Set(o.feed.map(x=>x.line))].sort();return['Line '+l.join(', '),'--inw','Lines']}if(moved(o))return[workName(o.work)||'Printing or embroidery','--cut','Printing'];if(o.cut.length)return['Cutting','--cut','Cutting'];return['New','--own','New']}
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
export const right=(type,p)=>type==='fixd'?(p.k==='fin'?'final':'check'):({new:'neworder',pic:'neworder',late:'neworder',cut:'cut',ex:'cut',xtr:'cut',bun:'stick',panel:'panel',pan:'panel',bchk:'panel',bdec:'panel',needp:'panel',psend:'print',rec:'print',after:'after',feed:'feed',run:'feed',out:'out',chk:'check',fin:'final',jin:'recv',jfab:'recv',back:'back',jend:'back',irec:'iron',irn:'iron',irw:'iron',pk:'pack',pl:'carton',pli:'carton',cmk:'carton',ctn:'carton',cdel:'carton',cset:'carton',price:'hand',fab:'fabric',fask:'fabric',famd:'fabric',fyes:'fabric',fno:'fabric',rope:'rope',rask:'rope',ramd:'rope',ryes:'rope',rno:'rope',cost:'cost',cok:'cost',size:'sizes',why:'reasons',fix:'fix',edit:'fix',ocn:'fix',cancel:'fix',restore:'fix'})[type];
// A saved fabric or rope program is changed, a change is approved, and an OCN number is changed only by Raj: the login type Owner 1.
// Who fills in which part of the pre-costing, as the owner said: fabric manager, production manager, and the ERP login for the trims.
// h, the order details, comes from New order. Merchandising and Raj (Owner 1) add it to orders from before.
// Owner 2 and Owner 3 do not get this page (the owner's wish).
const CW={h:['own','me'],f:['own','fab'],p:['own','pm'],t:['own','erp']};
const RAJ=['cok','famd','fyes','fno','ramd','ryes','rno','ocn'];
// Taking back the first saving would open the program again without approval. A changed OCN number is changed again, not undone.
export const undoes=(role,type,p)=>type!=='ocn'&&may(role,({fab:'famd',rope:'ramd'})[type]||type,p);
export const seesCost=role=>!!RO.find(r=>r[0]===role)?.[2].includes('cost');
// The saved entries on Corrections hold the rates too, so they go only to the same logins.
export const seesEntry=(role,type)=>!['cost','cok'].includes(type)||seesCost(role);
export const may=(role,type,p)=>{const r=RO.find(r=>r[0]===role);return !!r&&r[3].includes(right(type,p))&&(!RAJ.includes(type)||role==='own')&&(type!=='cost'||!!p&&Object.hasOwn(CW,p.s)&&CW[p.s].includes(role))};
// The cutting and finishing teams change their own saved quantities on these pages. Everything else is corrected by an owner.
const MEND=['cut','final','iron','pack','recv','back'];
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
// Style name, buyer and GSM come with the order (o.inf), and the pre-costing takes them from there.
const info=x=>({s:some(x.s,80),b:some(x.b,80),g:some(x.g,80)});
export function newOrder(p,set){const i=p.inf==null?null:info(p.inf),o=makeOrder(p,set);if(i&&(i.s||i.b||i.g))o.inf={...i,n:1};return o}
function makeOrder(p,set){
  const style=text(p.style,'style number'),ocn=text(p.ocn,'OCN number'),po=some(p.po,40);
  if(!GN.includes(p.g))throw new Bad('Choose a group.');
  const s=set.sizes[fam(p.g)];
  if(!Array.isArray(p.q)||p.q.length!==s.length||!p.q.every(int))throw new Bad('The sizes have changed. Open the order again.');
  const later=p.later===true&&!sum(p.q);
  if(!int(p.qty)||!p.qty||!later&&sum(p.q)!==p.qty)throw new Bad('The sizes must add up to the order quantity.');
  const o=Object.assign(mk(po,ocn,p.g,s,p.q,today()),{style,img:'',rej:[],log:{},n:Date.now()});
  if(later)o.tq=p.qty;
  if(p.job!=null){const j=p.job;if(p.parts!=null)throw new Bad('A production only order has one garment. Enter each garment of a set as its own order.');
    if(!j||!Object.hasOwn(JW,j.by))throw new Bad('Choose what the factory gives: cut pieces or fabric.');if(!Object.hasOwn(ENDS,j.end))throw new Bad('Choose where our work ends.');
    o.job={f:text(j.f,'factory name',60),by:j.by,end:j.end,in:[],fab:[],back:[]}}
  if(p.parts==null)return setShip(setCol(setWork(o,p.work),p.col),p.ship);
  if(!Array.isArray(p.parts)||!p.parts.length||p.parts.length>6)throw new Bad('A set pack has 1 to 6 garments.');
  const parts=p.parts.map(x=>({name:text(x&&x.name,'garment name',30),each:x.each,work:x.work}));
  if(!parts.every(x=>int(x.each)&&x.each>=1&&x.each<=20))throw new Bad('Pieces in one set must be from 1 to 20.');
  if(new Set(parts.map(x=>x.name.toLowerCase())).size<parts.length)throw new Bad('Two garments have the same name.');
  if(sum(parts.map(x=>x.each))<2)throw new Bad('A set pack needs at least 2 pieces in one set.');
  if(!parts.every(x=>x.each*p.qty<=MAX))throw new Bad('The order quantity is too large.');
  const pack={...setOrder(o,parts),n:o.n};if(later){pack.tq=p.qty;pack.parts.forEach(g=>g.tq=p.qty*g.each)}pack.parts.forEach((g,i)=>setWork(g,parts[i].work));return setShip(setCol(pack,p.col),p.ship)}
// The delivery date of an order (o.ship), such as 2027-02-10, or '' while it is not known.
function setShip(o,v){if(v==null)return o;if(v===''){delete o.ship;return o}
  if(typeof v!=='string'||!/^20\d\d-\d\d-\d\d$/.test(v)||!(new Date(v+'T00:00:00Z').toJSON()||'').startsWith(v))throw new Bad('Choose the delivery date again.');o.ship=v;return o}
// The price for one piece, or one set, in dollars. Only owners type it and see it, so it is never in the order itself:
// it has its own row, p:<OCN>, which the server sends only to owners. n says which order it belongs to, if an OCN is used again.
export const seesPrice=role=>['own','own2','own3'].includes(role);
export function price(o,p){if(p.v==='')return null;if(typeof p.v!=='number'||!(p.v>0&&p.v<=100000))throw new Bad('Type the price in dollars, such as 2.35.');return{v:Math.round(p.v*1e4)/1e4,n:o.n}}
// The colours of an order (o.col): {n: name, q: pieces or '', g: garment of a set}. They do not change any floor quantity; the fabric program starts from them.
// Two or more colours in one garment: pieces for all of them, adding up to its quantity, or for none if they are not known yet.
function setCol(o,L){if(L==null)return o;if(!Array.isArray(L)||L.length>30)throw new Bad('Type the colours again.');
  const C=L.map(c=>{const n=text(c&&c.n,'name of each colour',40),q=c.q===''||c.q==null?'':c.q;if(q!==''&&(!int(q)||!q))throw new Bad(`The pieces of ${n} must be a whole number.`);if(o.parts&&!(int(c.g)&&o.parts[c.g]))throw new Bad(`Choose the garment of ${n}.`);return{n,q,...(o.parts?{g:c.g}:{})}});
  (o.parts||[null]).forEach((p,g)=>{const M=C.filter(c=>!p||c.g===g),T=M.filter(c=>c.q!==''),all=oq(o)*(p?p.each:1),w=p?p.name+': the':'The';if(new Set(M.map(c=>c.n.toLowerCase())).size<M.length)throw new Bad(w+' same colour is there twice.');
    if(M.length===1)M[0].q='';else if(T.length&&(T.length<M.length||sum(T.map(c=>c.q))!==all))throw new Bad(`${w} pieces of the colours must add up to ${all}. If you do not know them yet, leave all of them empty.`)});
  if(C.length)o.col=C;else delete o.col;return o}

export function applySettings(set,type,p){
  if(type==='why'){const s=text(p.s,'reason');if(set.why.includes(s))throw new Bad('That reason is already there.');set.why.push(s)}
  else{const s=text(p.s,'size'),L=Object.hasOwn(set.sizes,p.f)?set.sizes[p.f]:null;if(!L)throw new Bad('Choose a group.');if(L.includes(s))throw new Bad('That size is already there.');L.push(s)}
  return set}

// Changes order o by one entry, or throws Bad with the reason it is refused.
export function apply(o,type,p,set,day){clock=day||null;try{return enter(o,type,p,set)}finally{clock=null}}
function enter(o,type,p,set){
  if(type==='edit')return edit(o,p);
  if(type==='late')return addLate(o,p);
  if(type==='ocn'){const v=text(p.v,'OCN number');if(v===o.ocn)throw new Bad('That is already the OCN number.');o.ocn=v;(o.parts||[]).forEach(g=>g.ocn=v);return o}
  if(o.tq&&(type==='cut'||type==='xtr'))throw new Bad('The size breakup is not added yet, so cutting cannot start.');
  if(gave(o)&&['cut','ex','xtr'].includes(type))throw new Bad('This factory gives the cut pieces. Enter them on Received from factory.');
  if(gave(o)&&['pan','bchk','bdec','panel'].includes(type))throw new Bad('Cut pieces from a factory skip the panel check.');
  if(gave(o)&&['fab','rope'].includes(type))throw new Bad('This factory gives the cut pieces, so no program is needed.');
  if(o.job&&(['irec','irn','irw','pk','fin'].includes(type)&&o.job.end!=='pk'||type==='chk'&&o.job.end==='out'))throw new Bad(`Our work on this order ends ${ENDS[o.job.end].toLowerCase()}.`);
  if(Object.hasOwn(CT,type)){CT[type](o,p);return o}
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
    // The cutting limit is the order quantity plus the allowed excess and any extra pieces added to that size. Do not change without asking the owner.
    cut(){const V=rows(o,p,['n'],(i,v)=>most(v.n,o.q[i]+exq(o,i)-cutT(o,i),'left to cut. If more are really cut, add them as extra pieces on the Cutting page.')),t=now(),c=o.cut.find(x=>x.d===t);if(c)add(c.q,V,'n');else o.cut.push({d:t,q:V.map(v=>v.n)})},
    ex(){if(!(typeof p.v==='number'&&p.v>=0&&p.v<=50))throw new Bad('Type an excess from 0 to 50 percent.');o.ex=p.v},
    // Extra pieces for one size: v is the total for that size, never less than what is already cut needs.
    xtr(){if(!int(p.i)||p.i>=o.sizes.length||!int(p.v))throw new Bad('Type the extra pieces for one size.');const x=o.xq?[...o.xq]:z(o.sizes.length),was=x[p.i];if(p.v===was)throw new Bad('These extra pieces are already added.');
      if(p.v<was&&cutT(o,p.i)>o.q[p.i]+exq(o,p.i)-was+p.v)throw new Bad(`${o.sizes[p.i]}: these extra pieces are already cut.`);x[p.i]=p.v;if(sum(x))o.xq=x;else delete o.xq},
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
    pk(){const V=rows(o,p,['n'],(i,v)=>most(v.n,o.irn[i]-o.pk[i],'ironed and ready.'));add(o.pk,V,'n');lg(o,'pk',sv(V,'n'))},
    // Cut pieces from the other factory. There is no cutting limit here: what came is what came.
    jin(){if(!gave(o))throw new Bad('This order does not get cut pieces from a factory.');if(o.tq)throw new Bad('Add the sizes of this order first.');const V=rows(o,p,['n','b'],()=>''),t=now(),c=o.cut.find(x=>x.d===t),q=V.map(v=>v.n);
      if(sum(q)){if(c)add(c.q,V,'n');else o.cut.push({d:t,q});add(o.pOk,V,'n')}o.job.in.push({d:t,dc:some(p.dc,30),q:[...q],b:V.map(v=>v.b)});delete o.job.done;lg(o,'jin',sum(q))},
    jfab(){if(!o.job||gave(o))throw new Bad('This order does not get fabric from a factory.');const kg=amount(p.kg,'weight in kg',100000),rolls=p.rolls===''||p.rolls==null?0:p.rolls;if(!kg)throw new Bad('Type the weight in kg.');if(!int(rolls))throw new Bad('The rolls must be a whole number.');
      o.job.fab.push({d:now(),dc:some(p.dc,30),c:some(p.c,40),kg,rolls});delete o.job.done;lg(o,'jfab',1)},
    back(){if(!o.job)throw new Bad('Only production only orders are sent back.');const out=o.job.end==='out';
      const V=rows(o,p,['g','r'],(i,v)=>{const bad=jBadLeft(o,i),a=Math.max(0,jReady(o,i));return out?most(v.g+Math.max(0,v.r-bad),a,'finished and ready to send back.'):most(v.g,a,'finished and ready to send back.')||most(v.r,bad,'rejected pieces with us.')});
      o.job.back.push({d:now(),dc:some(p.dc,30),g:V.map(v=>v.g),r:V.map(v=>v.r)});lg(o,'jbk',sv(V,'g'));lg(o,'jbr',sv(V,'r'))},
    // Closes the order when fewer pieces go back than were ordered, or opens it again.
    jend(){if(!o.job)throw new Bad('Only production only orders are closed here.');if(p.v===true){if(!o.job.back.length)throw new Bad('Nothing is sent back yet.');o.job.done=now()}else delete o.job.done}};
  if(!Object.hasOwn(T,type))throw new Bad('The app does not know this entry.');
  T[type]();return o}

// ---------- cartons for export, after packing. All of it is in o.ctn, and none of it changes a floor quantity:
// L: the locations of the buyer's list {n: name, g: packing list number, q: pieces by size}, Z: the buyer's sizes {s, c: item code, per: pieces in a box},
// i: details for the stickers and reports, c: the cartons {k, l: location, q: pieces by size, b: 'B' or 'S' box, id, kg: gross weight}, n: the last k.
const CI=['style','po','ref','desc','item','color','shade','company','supplier','brand','hit','season','made','big','small','tare','exporter','consignee','buyer','notify','pp','ship','agency','test','gsm','gsm2','metal','pull','pre'];
const some=(v,len)=>{v=typeof v==='string'?v.trim():'';if(v.length>len)throw new Bad('A text is too long.');return v};
const dims=s=>{const m=/^(\d{1,3})\s*[xX*]\s*(\d{1,3})\s*[xX*]\s*(\d{1,3})$/.exec(s||'');return m&&m.slice(1).map(Number)};
const details=(o,v)=>{if(!v||typeof v!=='object')return;for(const k of CI)if(Object.hasOwn(v,k)){const s=some(v[k],400);
  if((k==='big'||k==='small')&&!dims(s))throw new Bad('Type the box size like 58 x 38 x 38.');if(k==='tare'&&!(+s>=0&&+s<20&&s))throw new Bad('Type the empty box weight in kg.');o.ctn.i[k]=s}};
const need=o=>{if(!o.ctn)throw new Bad('Add the buyer list first.');return o.ctn};
const pcs=(c,q)=>{if(!Array.isArray(q)||q.length!==c.Z.length||!q.every(int))throw new Bad('A quantity is not a whole number.');if(!sum(q))throw new Bad('Type the pieces in the carton.');return[...q]};
const kilo=v=>{if(v===''||v==null)return'';if(!(typeof v==='number'&&v>0&&v<200))throw new Bad('Type a gross weight up to 200 kg.');return Math.round(v*100)/100};
const nextId=s=>{const m=/^(.*?)(\d{1,15})$/.exec(s);return m?m[1]+String(+m[2]+1).padStart(m[2].length,'0'):''};
// Fills boxes for one location: full boxes of one size first, up to 5 pieces more are pressed in, then what is left over is mixed.
function boxes(Z,q){const R=[],left=[];q.forEach((n,i)=>{const per=Z[i].per;let last=null;while(n>=per){last=z(Z.length);last[i]=per;R.push(last);n-=per}if(last&&n&&n<=5){last[i]+=n;n=0}left.push(n)});
  let b=null,room=0;left.forEach((n,i)=>{while(n>0){if(!b||room*Z[i].per<1-1e-9){b=z(Z.length);R.push(b);room=1}const x=Math.min(n,Math.floor(room*Z[i].per+1e-9));b[i]+=x;n-=x;room-=x/Z[i].per}});
  if(R.length>1&&sum(R.at(-1))<=5){const x=R.pop();x.forEach((n,i)=>R.at(-1)[i]+=n)}return R}
const CT={
  // p.rows: [location, item code, size, pieces]. An empty list removes everything, to start again.
  pl(o,p){if(!Array.isArray(p.rows)||p.rows.length>1000)throw new Bad('That list is too long.');if(!p.rows.length){need(o);delete o.ctn;return}
    if(o.ctn)throw new Bad('This order already has a buyer list.');const L=[],Z=[];
    for(const x of p.rows){if(!Array.isArray(x)||!int(x[3]))throw new Bad('A quantity in the list is not a whole number.');const n=text(x[0],'location',20),c=some(x[1],30),s=text(x[2],'size',30);
      let i=Z.findIndex(z=>z.s===s&&z.c===c);if(i<0){i=Z.push({s,c,per:50})-1;L.forEach(l=>l.q.push(0))}let l=L.find(l=>l.n===n);if(!l)L.push(l={n,g:1,q:z(Z.length)});l.q[i]+=x[3]}
    if(L.length>40||Z.length>20)throw new Bad('That list has too many locations or sizes.');if(!sum(L.flatMap(l=>l.q)))throw new Bad('The list has no pieces.');
    const at=Z.map((_,i)=>i).sort((a,b)=>/^\d+$/.test(Z[a].c)&&/^\d+$/.test(Z[b].c)?Z[a].c-Z[b].c||a-b:a-b);L.forEach((l,k)=>{l.q=at.map(i=>l.q[i]);l.g=Math.floor(k/3)+1});
    o.ctn={L,Z:at.map(i=>Z[i]),i:{style:o.style,po:o.po,big:'58 x 38 x 38',small:'58 x 38 x 30',tare:'1.5',made:'MADE IN INDIA'},c:[],n:0};details(o,p.i);if(p.g||p.per)CT.pli(o,{g:p.g,per:p.per})},
  pli(o,p){const c=need(o);details(o,p.i);
    if(p.g!=null){if(!Array.isArray(p.g)||p.g.length!==c.L.length||!p.g.every(n=>int(n)&&n>=1&&n<=20))throw new Bad('Choose the packing list for each location.');c.L.forEach((l,k)=>l.g=p.g[k])}
    if(p.per!=null){if(!Array.isArray(p.per)||p.per.length!==c.Z.length||!p.per.every(n=>int(n)&&n>=1&&n<=1000))throw new Bad('Type how many pieces fit in one box for each size.');c.Z.forEach((s,k)=>s.per=p.per[k])}},
  // Makes the cartons of every location that has none yet.
  cmk(o,p){const c=need(o),L=c.L.map((_,l)=>l).filter(l=>!c.c.some(x=>x.l===l)&&sum(c.L[l].q));CT.pli(o,{per:p.per});if(!L.length)throw new Bad('Every location has cartons already.');
    L.forEach(l=>boxes(c.Z,c.L[l].q).forEach(q=>c.c.push({k:++c.n,l,q,b:'B',id:'',kg:''})));if(c.c.length>2000)throw new Bad('That is too many cartons.')},
  // Adds a carton, or changes the one with number k.
  ctn(o,p){const c=need(o);if(!int(p.l)||!c.L[p.l])throw new Bad('Choose the location.');const q=pcs(c,p.q),b=p.b==='S'?'S':'B';
    if(p.k==null)return void c.c.push({k:++c.n,l:p.l,q,b,id:'',kg:''});const x=c.c.find(x=>x.k===p.k);if(!x)throw new Bad('This carton is not there any more.');
    // Other pieces in the box means another weight.
    if(x.q.join()!==q.join())x.kg='';x.q=q;x.b=b},
  cdel(o,p){const c=need(o),i=c.c.findIndex(x=>x.k===p.k);if(i<0)throw new Bad('This carton is not there any more.');c.c.splice(i,1)},
  cset(o,p){const c=need(o);if(!Array.isArray(p.v)||!p.v.length)throw new Bad('Type a carton ID or a weight first.');
    p.v.forEach(v=>{const x=c.c.find(x=>x.k===(v&&v.k));if(!x)throw new Bad('A carton is not there any more.');if(v.id!=null)x.id=some(v.id,40);if(v.kg!==undefined)x.kg=kilo(v.kg)});
    const S=new Set();c.c.forEach(x=>{if(x.id&&S.has(x.id))throw new Bad(`Carton ID ${x.id} is used twice.`);S.add(x.id)})}};
// The cartons of each packing list, numbered from 1 in the order of its locations.
function packLists(c){return[...new Set(c.L.map(l=>l.g))].sort((a,b)=>a-b).map(g=>{const L=c.L.map((l,i)=>i).filter(i=>c.L[i].g===g),R=L.flatMap(l=>c.c.filter(x=>x.l===l));
  return{g,L,of:R.length,c:R.map((x,i)=>{const d=dims(x.b==='S'?c.i.small:c.i.big)||[0,0,0];return{...x,no:i+1,of:R.length,n:sum(x.q),d,cbm:d[0]*d[1]*d[2]/1e6,net:x.kg===''?'':Math.round((x.kg-(+c.i.tare||0))*100)/100}})}})}

// ---------- fabric program, before cutting. All of it is in o.fab, and it changes no floor quantity:
// nm: style name, roll: kg in one roll, F: the fabrics {t: type, d: details, gsm, cnt: count, kd, fd: knitting and finished dia},
// C: the colours {n: name, g: garment of a set, q: pieces or '' for the order quantity, o: order kg by fabric or '' for what is required,
// b: the order quantity when it was saved, R: the parts {p: name, f: fabric, a: allowance %, k: kg for one piece, w: wastage %, s: sample kg}}, n: how often it was saved.
const FT=['S/J','1*1 RIB','2*2 RIB','LOOP KNIT','COLLAR KNIT'];
const fabBase=(o,c)=>oq(o)*(o.parts&&o.parts[c.g]?o.parts[c.g].each:1);
// The same sums as the owner's Excel sheet: pieces with allowance x kg for one piece, plus wastage, plus sample.
function fabSum(o,x){const roll=+x.roll||0,C=x.C.map(c=>{const q=c.q===''?fabBase(o,c):+c.q;return{q,R:c.R.map(r=>{const qa=q*(1+(+r.a||0)/100),kg=qa*(+r.k||0),kw=kg*(1+(+r.w||0)/100);return{...r,qa,kg,kw,tot:kw+(+r.s||0)}})}});
  const L=C.flatMap((c,i)=>x.F.map((_,f)=>{const R=c.R.filter(r=>r.f===f),req=sum(R.map(r=>r.tot)),own=x.C[i].o[f],ord=own===''||own==null?req:+own;return R.length&&{c:i,f,req,ord,rolls:roll?Math.ceil(ord/roll-1e-9):0}}).filter(Boolean));
  return{C,L,req:sum(L.map(l=>l.req)),ord:sum(L.map(l=>l.ord)),rolls:sum(L.map(l=>l.rolls))}}
// The first saving (fab) counts at once. After that a change is asked for (fask) and waits in o.fab.ask, with its number m and the
// reason why, until Raj approves it (fyes) or not (fno). Raj can also change the program directly (famd). The saved sheet stays until then.
// The rope program goes the same way: rope, rask, ryes, rno and ramd, in o.rope.
function approval(key,name,keys,build,[one,ask,yes,no,own]){
  const saved=o=>{if(!o[key])throw new Bad(`There is no ${name} yet.`);return o[key]},same=(a,b)=>keys.every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
  const asked=(o,p)=>{const a=saved(o).ask;if(!a||a.m!==p.m)throw new Bad('This change is not waiting any more, or it was changed. Look at it again.');return a};
  CT[one]=(o,p)=>{if(o[key])throw new Bad(`This ${name} is already saved. A change needs approval.`);o[key]=build(o,p)};
  CT[own]=(o,p)=>{if(saved(o).ask)throw new Bad('A change is waiting. Approve it or not first.');const m=o[key].m;o[key]={...build(o,p),...(m?{m}:{})}};
  CT[ask]=(o,p)=>{const F=saved(o),{n,...x}=build(o,p),m=(F.m||0)+1;if(same(x,F))throw new Bad('Nothing is changed yet.');delete F.no;F.m=m;F.ask={...x,m,why:some(p.why,200),d:now()}};
  CT[yes]=(o,p)=>{const{m,why,d,...x}=asked(o,p);o[key]={...x,n:o[key].n+1,m}};
  CT[no]=(o,p)=>{asked(o,p);o[key].no={why:some(p.why,200),d:now()};delete o[key].ask}}
approval('fab','fabric program',['nm','roll','F','C'],program,['fab','fask','fyes','fno','famd']);
approval('rope','rope program',['pr','P'],ropes,['rope','rask','ryes','rno','ramd']);
const amount=(v,what,max,empty)=>{if(v===''||v==null){if(empty)return'';throw new Bad(`Type the ${what}.`)}if(!['number','string'].includes(typeof v)||!/^\d*\.?\d+$|^\d+\.$/.test(String(v)))throw new Bad(`The ${what} is not a number.`);if(+v>max)throw new Bad(`The ${what} can be ${max} at most.`);return+v};
function program(o,p){const x=p.x,list=(a,max)=>Array.isArray(a)&&a.length>0&&a.length<=max&&a.every(v=>v&&typeof v==='object');
  if(!x||!list(x.F,10)||!list(x.C,20)||!x.C.every(c=>list(c.R,20)&&Array.isArray(c.o)))throw new Bad('The fabric program needs a fabric, a colour and a part.');
  if((o.fab?o.fab.n:0)!==x.n)throw new Bad('Someone else saved this fabric program just now. Open the page again and look at it first.');
  const num=amount;
  const F=x.F.map((v,i)=>({t:text(v.t,`fabric type of fabric ${i+1}`,30),d:some(v.d,80),gsm:some(v.gsm,20),cnt:some(v.cnt,20),kd:some(v.kd,20),fd:some(v.fd,20)}));
  const C=x.C.map((c,i)=>{const n=text(c.n,`name of colour ${i+1}`,40);if(o.parts&&!(int(c.g)&&o.parts[c.g]))throw new Bad(`Choose the garment of ${n}.`);const q=num(c.q,`pieces of ${n}`,MAX,true);if(q!==''&&(!int(q)||!q))throw new Bad(`The pieces of ${n} must be a whole number.`);
    return{n,g:o.parts?c.g:null,q,R:c.R.map(r=>{const p=text(r.p,`part name in ${n}`,30),at=` of ${p}, ${n}`;if(!int(r.f)||!F[r.f])throw new Bad(`Choose the fabric${at}.`);const k=num(r.k,'consumption'+at,20);if(!k)throw new Bad(`Type the consumption${at}.`);
      return{p,f:r.f,a:num(r.a,'allowance'+at,50,true)||0,k,w:num(r.w,'wastage'+at,50,true)||0,s:num(r.s,'sample weight'+at,1000,true)||''}}),o:F.map((_,f)=>num(c.o[f],`order weight of ${n}`,MAX,true))}});
  const roll=num(x.roll,'weight of one roll',1000);if(!roll)throw new Bad('Type the weight of one roll.');
  return{nm:some(x.nm,80),roll,F,C,b:oq(o),n:x.n+1}}

// ---------- rope program (drawcord), apart from the fabric program, in metres. All of it is in o.rope:
// pr: metres in one roll or '', P: the ropes {p: name, n: colour, u: garment of a set, d: details, q: pieces or '' for the pieces of the colour,
// a: allowance %, l: cm for one piece, w: wastage %, s: sample metres, g: grams for one metre}, b: the order quantity when it was saved, n: how often it was saved.
// The colours come from the fabric program, or from the order before there is one.
const ropeCols=o=>{const L=o.fab?o.fab.C:o.col||[];return L.map(c=>({n:c.n,u:o.parts?c.g??0:null,q:c.q===''||c.q==null?fabBase(o,{g:c.g??0}):+c.q}))};
// Pieces with allowance x cm for one piece / 100, plus wastage, plus sample. A colour that is not there any more counts the full quantity.
function ropeSum(o,x){const C=ropeCols(o),roll=+x.pr||0,P=x.P.map(r=>{const c=C.find(c=>c.n===r.n&&c.u===r.u),q=r.q!==''?+r.q:c?c.q:fabBase(o,{g:r.u}),qa=q*(1+(+r.a||0)/100),m=qa*(+r.l||0)/100,mw=m*(1+(+r.w||0)/100),tot=mw+(+r.s||0);return{...r,q,qa,m,mw,tot,kg:tot*(+r.g||0)/1000,rolls:roll?Math.ceil(tot/roll-1e-9):0}});
  return{P,tot:sum(P.map(r=>r.tot)),kg:sum(P.map(r=>r.kg)),rolls:sum(P.map(r=>r.rolls))}}
function ropes(o,p){const x=p.x;if(!x||!Array.isArray(x.P)||x.P.length>40||!x.P.every(v=>v&&typeof v==='object')||!x.P.length&&!o.rope)throw new Bad('The rope program needs 1 to 40 ropes.');
  if((o.rope?o.rope.n:0)!==x.n)throw new Bad('Someone else saved this rope program just now. Open the page again and look at it first.');
  const P=x.P.map((r,i)=>{const p=text(r.p,`name of rope ${i+1}`,30),n=some(r.n,40);if(o.parts&&!(int(r.u)&&o.parts[r.u]))throw new Bad(`Choose the garment of ${p}.`);const at=` of ${p}${n?', '+n:''}`,q=amount(r.q,'pieces'+at,MAX,true),l=amount(r.l,'length'+at,1000);if(q!==''&&(!int(q)||!q))throw new Bad(`The pieces${at} must be a whole number.`);if(!l)throw new Bad(`Type the length${at}.`);
    return{p,n,u:o.parts?r.u:null,d:some(r.d,80),q,a:amount(r.a,'allowance'+at,50,true)||0,l,w:amount(r.w,'wastage'+at,50,true)||0,s:amount(r.s,'sample metres'+at,10000,true)||'',g:amount(r.g,'weight'+at,1000,true)||''}});
  return{pr:amount(x.pr,'metres in one roll',MAX,true)||'',P,b:oq(o),n:x.n+1}}

// ---------- pre-costing: the rates of each team, in o.cost, nothing is added up. The order info is in o.inf: s style name, b buyer, g GSM.
// f, p and t: R the lines
// (20 production and 28 trims lines, like the owner's sheet; fabric has as many as the team adds, G counts them for each process in CG, 1 to CGM), pb the login that typed it last and ok the approval by Raj,
// each {n: name, d: date}. A G of 5 is from before AOP had its own lines (an app that is still open may send one). A change by anyone else takes the approval away. f also has w, the weight of one piece in kg, r, the rib in it in kg, and d, the date. n counts the savings of each part.
const CG=[['1. YARN','Yarn'],['2. KNITTING','Knitting'],['3. DYEING','Dyeing'],['4. AOP','AOP'],['5. STENTER','Stenter'],['6. COMPACTING','Compacting']];
const fillTo=(a,n)=>[...a,...Array(n-a.length).fill('')];
const CP0=fillTo(['Cutting','Sticker','Power Table','Singer','Checking','Final Checking','Ironing','Packing','Printing','Cut panel checking','Print panel checking','Rope inserting','Gaja','Bartack'],20);
const CT0=fillTo(['Main label','Size label','Wash care label','Sewing thread','Mobilon tape','Elastic','Tag','PVC sticker','Rope','Size sticker','Disclaimer tag','Barcode sticker','Tag loop','Polybag','Carton box','Carton sticker','Carton barcode','Country sticker','Gum tape','Spec ok'],28);
const CGM=10,CL={f:[0,5,3],p:[20,4,2],t:[28,6,4]};
const costRates=(c,s)=>c[s].R.some(r=>r[CL[s][2]]!=='');
// A part waits for Raj (Owner 1) from the first saving, and is signed once he approves it.
const costWaits=o=>['f','p','t'].filter(s=>o.cost&&o.cost[s]&&!o.cost[s].ok&&costRates(o.cost,s)),costSigned=(c,s)=>!!c[s]&&!!c[s].ok;
// The name on the sheet is that of the login. The server puts it in, never the page.
export const signer=(type,p,me)=>{if(type==='cost'||type==='cok')p.who={n:me.name,own:me.role==='own'};return p};
CT.cok=(o,p)=>{const c=Object.hasOwn(CL,p.s)&&o.cost&&o.cost[p.s];if(!c)throw new Bad('This part is not filled in yet.');if(c.n!==p.n)throw new Bad('This part was changed just now. Look at it again, then approve it.');if(c.ok)throw new Bad('This part is already approved.');if(!costRates(o.cost,p.s))throw new Bad('There are no rates in this part yet.');c.ok={n:p.who.n,d:now()}};
CT.cost=(o,p)=>{const s=p.s,x=p.x,day=v=>{if(v===''||v==null)return'';if(typeof v!=='string'||!/^20\d\d-\d\d-\d\d$/.test(v))throw new Bad('Choose the date again.');return v},was=s==='h'?o.inf:o.cost&&o.cost[s];if(!Object.hasOwn(CW,s)||!x)throw new Bad('Choose the part of the pre-costing.');
  if((was?was.n:0)!==p.n)throw new Bad('Someone else saved this part just now. Open the page again and look at it first.');let y;
  if(s==='h'){o.inf={...info(x),n:p.n+1};return}
  {const[m,w,k]=CL[s],G=s==='f'?x.G:null,n=G?sum(Array.isArray(G)&&(G.length===CG.length||G.length===5)&&G.every(c=>Number.isInteger(c)&&c>0&&c<=CGM)?G:[-1]):m,ok=(a,n,w)=>Array.isArray(a)&&a.length===n&&a.every(r=>Array.isArray(r)&&r.length===w);if(!ok(x.R,n,w))throw new Bad('The pre-costing sheet has changed. Open the page again.');
    y={R:x.R.map((r,i)=>r.map((v,j)=>j===k?amount(v,`rate on line ${i+1}`,100000,true):some(v,80))),...(s==='f'?{G:[...G],w:amount(x.w,'weight of one piece',100,true),r:amount(x.r,'rib weight of one piece',100,true),d:day(x.d)}:{})};if(!was&&!y.R.some(r=>r[k]!==''))throw new Bad('Type a rate first.');
    if(was&&Object.keys(y).every(k=>JSON.stringify(y[k])===JSON.stringify(was[k])))throw new Bad('Nothing is changed yet.')}
  const me={n:p.who.n,d:now()},own=p.who.own;o.cost={...o.cost,[s]:{...y,n:p.n+1,pb:own&&was?was.pb:me,...(own&&y.R.some(r=>r[CL[s][2]]!=='')?{ok:me}:{})}}};

// The PO and the size breakup come about two weeks after the order is confirmed. Merchandising adds them then, together or one by one.
// What is there already is changed only by an owner. The sizes may add up to another quantity (p.qty) than the one confirmed.
function addLate(o,p){const po=some(p.po,40),q=p.q,col=p.col&&p.col.length?p.col:null,open=!o.col||o.tq;if(!po&&q==null&&!col&&!p.ship)throw new Bad('Type the PO number or the sizes.');
  if(p.ship&&o.ship)throw new Bad('This order has a delivery date already. An owner can change it.');
  if(col&&!open)throw new Bad('This order has its colours already. An owner can change them.');
  if(po&&o.po)throw new Bad('This order has a PO number already. An owner can change it.');
  if(q!=null){if(!o.tq)throw new Bad('This order has its sizes already. An owner can change them.');
    if(!Array.isArray(q)||q.length!==o.sizes.length||!q.every(int)||!sum(q)||sum(q)!==p.qty)throw new Bad('The sizes must add up to the order quantity.');setSizes(o,q)}
  if(col)setCol(o,col);if(p.ship)setShip(o,p.ship);
  if(po){o.po=po;(o.parts||[]).forEach(g=>g.po=po);if(o.ctn&&!o.ctn.i.po)o.ctn.i.po=po}return o}
function setSizes(o,q){if(!(o.parts||[{each:1}]).every(g=>g.each*sum(q)<=MAX))throw new Bad('The order quantity is too large.');delete o.tq;o.q=[...q];(o.parts||[]).forEach(g=>{delete g.tq;g.q=q.map(n=>n*g.each)})}

// The owner changes the details of an order. The cutting limit stays as it is, so
// the new quantity plus the excess must still cover what is already cut.
function edit(o,p){
  const style=text(p.style,'style number'),po=some(p.po,40);
  if(!Array.isArray(p.q)||p.q.length!==o.sizes.length||!p.q.every(int)||!sum(p.q)&&!o.tq)throw new Bad('Type the quantity for each size.');
  if(p.job!=null){if(!o.job)throw new Bad('This is not a production only order.');const e=p.job.end;if(!Object.hasOwn(ENDS,e))throw new Bad('Choose where our work ends.');
    if(e!==o.job.end){if(o.job.back.length)throw new Bad('Pieces were already sent back, so where our work ends cannot change now.');
      if(e!=='pk'&&sum(o.fin.flat())||e==='out'&&sum(o.chk.flat()))throw new Bad('Pieces already went further than that, so where our work ends cannot change to this.')}
    o.job.f=text(p.job.f,'factory name',60);o.job.end=e}
  o.style=style;o.po=po;if(sum(p.q))setSizes(o,p.q);
  (o.parts||[]).forEach(g=>{g.style=style+' '+g.name;g.po=po});
  units([o]).forEach(g=>g.sizes.forEach((s,i)=>{const c=cutT(g,i);
    if(g.q[i]>MAX)throw new Bad('The order quantity is too large.');
    if(!gave(g)&&c>g.q[i]+exq(g,i))throw new Bad(`${s}: ${c} ${g.name?g.name+' pieces ':''}are already cut, more than the new quantity and its excess.`)}));
  return setShip(setCol(o,p.col),p.ship)}

// ---------- corrections
const QC={a:'Okay',b:'Rework',c:'Oil',d:'Rejection'},PC={g:'Good',d:'Damaged',r:'Replaced',n:'Not replaced'},N={n:'Pieces'};
// The quantities in each kind of entry that an owner can correct.
const FIX={cut:N,panel:PC,bchk:{},bdec:{},psend:N,rec:N,after:PC,feed:N,out:N,chk:QC,fin:QC,fixd:{b:'Rework',c:'Oil'},irec:N,irn:{n:'Ironed',w:'Rework'},irw:N,pk:N,jin:{n:'Good pieces',b:'Short or damaged'},jfab:{},back:{g:'Good pieces',r:'Rejected'}};
const EN={cut:'Cutting',panel:'Panel check',pan:'How panels are counted',bchk:'Bundle count',bdec:'Short panels decided',psend:'Sent to printing or embroidery',rec:'Received from printing or embroidery',after:'After printing or embroidery',feed:'Feed to line',out:'Line output',chk:'Checking',fin:'Final checking',fixd:'Fixed, back to check',irec:'Received by ironing',irn:'Ironing',irw:'Rework fixed, back to ironing',pk:'Packing',jin:'Cut pieces received',jfab:'Fabric received',back:'Sent back to factory',jend:'Order closed or opened',ex:'Excess allowed',xtr:'Extra pieces',bun:'Bundle size',needp:'Next step',pic:'Picture',late:'Missing details added',edit:'Order details',ocn:'OCN number',pl:'Buyer packing list',pli:'Carton details',cmk:'Cartons made',ctn:'Carton changed',cdel:'Carton removed',cset:'Carton ID and weight',fab:'Fabric program',fask:'Fabric change asked',famd:'Fabric program changed',fyes:'Fabric change approved',fno:'Fabric change not approved',rope:'Rope program',rask:'Rope change asked',ramd:'Rope program changed',ryes:'Rope change approved',rno:'Rope change not approved',cost:'Pre-costing',cok:'Pre-costing approved',run:'Running or backup'};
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

export {CG,CGM,CP0,CT0,costSigned,costWaits,ENDS,JW,gave,ourCut,jb,jReady,jBadLeft,jobSum,jWait,gone,oq,FT,fabBase,fabSum,ropeCols,ropeSum,packLists,nextId,irw,P4,bundleList,PN,lanes,lane,toSend,toCheck,okay,lost,moved,WK,workName,EN,FIX,GC,GN,fam,TM,NM,ALL,A,B,C,RO,WH,ST,QS,exq,cutT,sent,good,av,dmg,fed,outT,all,chd,seed,stage,units,ready,full,waiting};
