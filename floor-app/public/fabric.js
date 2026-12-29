// Fabric program: how many kg of each fabric and colour an order needs. The rules and the sums are in rules.js (fabSum).
import {FT,fabBase,fabSum,sum} from './rules.js';
import {writeXlsx} from './xlsx.js';
const HEAD=[['t','Fabric type'],['d','Fabric details'],['gsm','GSM'],['cnt','Count'],['kd','K dia'],['fd','F dia']];
const COLS=['PART','FABRIC','ORDER QTY (PCS)','ALLOW. %','QTY WITH ALLOWANCE','CONSUMPTION (KG/PC)','FABRIC (KG)','WASTAGE %','FABRIC + WASTAGE (KG)','SAMPLE (KG)','TOTAL (KG)'];
const SUMS=['COLOUR','FABRIC','REQUIRED (KG)','ORDER (KG)','ROLLS'];
export function fabricPages({esc,bt,f,nm,strip,toast,render,send,print},now){
  const o=()=>now().o,ed=()=>now().can,copy=x=>JSON.parse(JSON.stringify(x)),k1=n=>n.toLocaleString('en-IN',{minimumFractionDigits:1,maximumFractionDigits:1});
  let T='fill',D={},gone='';
  // A new program: usual parts and percentages, all of them can be changed. A set starts with one block for each garment.
  const row=(p,f,a,w)=>({p,f,a,k:'',w,s:''});
  const parts=()=>[row('BODY',0,5,8),row('FOLDING',0,5,8),row('RIB',1,5,10)];
  const fresh=()=>({nm:'',roll:20,F:[{t:'S/J',d:'',gsm:'',cnt:'',kd:'',fd:''},{t:'1*1 RIB',d:'',gsm:'',cnt:'',kd:'',fd:''}],C:(o().parts||[null]).map((_,g)=>({n:'',g:o().parts?g:null,q:'',R:parts(),o:['','']})),n:0});
  // What is typed but not saved yet, for the order on the screen.
  const x=()=>{if(D.k!==o().ocn)D={k:o().ocn,x:o().fab?copy(o().fab):fresh(),typed:false};else if(!D.typed&&o().fab&&o().fab.n!==D.x.n)D.x=copy(o().fab);return D.x};
  const inp=(path,v,l,more='')=>`<input id="fb-${path.replace(/\./g,'-')}" data-fb="${path}" autocomplete="off" value="${esc(String(v??''))}" aria-label="${esc(l)}" ${more}>`;
  const num='inputmode="decimal" class="fbn"',lab=(l,h)=>`<label>${l}${h}</label>`,sel=(path,L,v,l)=>`<select id="fb-${path.replace(/\./g,'-')}" data-fb="${path}" aria-label="${esc(l)}">${L.map(([i,n])=>`<option value="${i}" ${i===v?'selected':''}>${esc(n)}</option>`).join('')}</select>`;
  const colour=(c,i)=>c.n||'Colour '+(i+1),garment=c=>o().parts&&c.g!=null?o().parts[c.g].name:'';
  const rm=(a,v,l,t='Remove')=>bt(a,gone===a+v?'Tap again to remove':t,'',`data-v="${v}" aria-label="Remove ${esc(l)}"`);
  function fill(){const p=x(),others=now().S.orders.filter(q=>q.fab&&q.ocn!==o().ocn),S=fabSum(o(),p);
    return(others.length?`<div class="box"><h2>Start from another style</h2><p>Takes its fabrics, parts, consumption and percentages. The quantities come from this order.</p><div class="fx">${others.slice(0,8).map(q=>bt('fbcopy',nm(q),'',`data-v="${esc(q.ocn)}"`)).join('')}</div></div>`:'')
     +`<div class="box"><h2>Style</h2><div class="row">${lab('Style name',inp('nm',p.nm,'Style name'))}${lab('Weight of one roll, kg',inp('roll',p.roll,'Weight of one roll, kg',num))}</div></div>
<div class="box"><h2>Fabrics</h2>${p.F.map((F,i)=>`<div class="fbf"><div class="row">${HEAD.map(([k,l])=>lab(l,inp(`F.${i}.${k}`,F[k],`${l}, fabric ${i+1}`,k==='t'?'list="fb-types"':''))).join('')}</div>${p.F.length>1?`<div class="fx"><span class="sp"></span>${rm('fbdf',i,F.t||'fabric '+(i+1),'Remove this fabric')}</div>`:''}</div>`).join('')}<datalist id="fb-types">${FT.map(t=>`<option value="${t}">`).join('')}</datalist><div class="fx">${bt('fbaf','Add a fabric')}</div></div>
${p.C.map((c,i)=>`<div class="box"><h2>${i+1}. ${esc(colour(c,i))}${garment(c)?', '+esc(garment(c)):''}</h2><div class="row">${lab('Colour',inp(`C.${i}.n`,c.n,`Colour ${i+1}`))}${o().parts?lab('Garment',sel(`C.${i}.g`,o().parts.map((g,k)=>[k,g.name]),c.g,`Garment of colour ${i+1}`)):''}${lab('Pieces of this colour',inp(`C.${i}.q`,c.q,`Pieces of colour ${i+1}`,`inputmode="numeric" class="fbn" placeholder="${fabBase(o(),c)}"`))}</div><p class="note">Leave the pieces empty to use the order quantity, ${f(fabBase(o(),c))}.</p>
<div class="wrap"><table class="stack fbt"><thead><tr><th>Part</th><th>Fabric</th><th>Allowance %</th><th>Consumption, kg for one piece</th><th>Wastage %</th><th>Sample, kg</th><th>Total, kg</th><th></th></tr></thead><tbody>${c.R.map((r,j)=>{const at=`C.${i}.R.${j}.`,n=`${r.p||'part '+(j+1)}, ${colour(c,i)}`;return`<tr><td>${inp(at+'p',r.p,`Part ${j+1}, ${colour(c,i)}`)}</td><td data-l="Fabric">${sel(at+'f',p.F.map((F,k)=>[k,F.t||'Fabric '+(k+1)]),r.f,'Fabric, '+n)}</td><td data-l="Allowance %">${inp(at+'a',r.a,'Allowance %, '+n,num)}</td><td data-l="Consumption, kg">${inp(at+'k',r.k,'Consumption, '+n,num+' placeholder="0.000"')}</td><td data-l="Wastage %">${inp(at+'w',r.w,'Wastage %, '+n,num)}</td><td data-l="Sample, kg">${inp(at+'s',r.s,'Sample, '+n,num+' placeholder="0"')}</td><td data-l="Total, kg"><b id="fb-t-${i}-${j}">${k1(S.C[i].R[j].tot)}</b></td><td>${c.R.length>1?rm('fbdr',i+'.'+j,n):''}</td></tr>`}).join('')}</tbody></table></div><div class="fx">${bt('fbar','Add a part','',`data-v="${i}"`)}<span class="sp"></span>${p.C.length>1?rm('fbdc',i,colour(c,i),'Remove this colour'):''}</div></div>`).join('')}
<div class="fx">${bt('fbac','Add a colour')}<p class="note">A new colour copies the parts of the colour above it.</p></div>
<div class="box"><h2>Fabric to order</h2><p>The app fills this in. Type an order weight only if you want to order another weight.</p><div class="wrap"><table class="stack fbt"><thead><tr><th>Colour</th><th>Fabric</th><th>Required, kg</th><th>Order, kg</th><th>Rolls</th></tr></thead><tbody>${S.L.map(l=>`<tr><td>${esc(colour(p.C[l.c],l.c))}${garment(p.C[l.c])?', '+esc(garment(p.C[l.c])):''}</td><td data-l="Fabric">${esc(p.F[l.f].t)}</td><td data-l="Required, kg"><b id="fb-r-${l.c}-${l.f}">${k1(l.req)}</b></td><td data-l="Order, kg">${inp(`C.${l.c}.o.${l.f}`,p.C[l.c].o[l.f],`Order kg, ${colour(p.C[l.c],l.c)}, ${p.F[l.f].t}`,`${num} placeholder="${l.req.toFixed(1)}"`)}</td><td data-l="Rolls"><b id="fb-l-${l.c}-${l.f}">${f(l.rolls)}</b></td></tr>`).join('')}<tr class="tot"><td>Total</td><td></td><td data-l="Required, kg" id="fb-req">${k1(S.req)}</td><td data-l="Order, kg" id="fb-ord">${k1(S.ord)}</td><td data-l="Rolls" id="fb-rolls">${f(S.rolls)}</td></tr></tbody></table></div></div>
<div class="fx ft"><p class="note">Save any time. You can change it later.</p><span class="sp"></span><div class="fx sav">${bt('fbsave','Save fabric program','p')}</div></div>`}
  // Only the sums change while a person types, so the box in use is not touched.
  function live(){const S=fabSum(o(),D.x),put=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t};
    S.C.forEach((c,i)=>c.R.forEach((r,j)=>put(`fb-t-${i}-${j}`,k1(r.tot))));S.L.forEach(l=>{put(`fb-r-${l.c}-${l.f}`,k1(l.req));put(`fb-l-${l.c}-${l.f}`,f(l.rolls));const e=document.getElementById(`fb-C-${l.c}-o-${l.f}`);if(e)e.placeholder=l.req.toFixed(1)});
    put('fb-req',k1(S.req));put('fb-ord',k1(S.ord));put('fb-rolls',f(S.rolls))}
  const pc=n=>n+'%',top=p=>[['STYLE NO',o().style],['STYLE NAME',p.nm],['OCN NUMBER',o().ocn],['PO NUMBER',o().po],['ORDER QUANTITY',f(sum(o().q))+(o().parts?' sets':' pieces')]];
  const lineOf=(p,r,q)=>[r.p,p.F[r.f].t,q,pc(+r.a||0),Math.round(r.qa*10)/10,+r.k||0,r.kg,pc(+r.w||0),r.kw,+r.s||0,r.tot];
  const show=(v,i)=>i<2||typeof v==='string'?esc(v):i===5?v.toFixed(3):i===9&&!v?'':i===2||i===4?f(v):k1(v);
  function sheet(){const p=o().fab,S=fabSum(o(),p),img=o().img;
    return`<div class="pls fbs"><h2>FABRIC PROGRAM</h2><div class="fbh"><table>${top(p).map(([a,b])=>`<tr><th>${a}</th><td><b>${esc(b||'–')}</b></td></tr>`).join('')}</table><table><tr>${HEAD.map(([,l])=>`<th>${l.toUpperCase()}</th>`).join('')}</tr>${p.F.map(F=>`<tr>${HEAD.map(([k])=>`<td>${esc(F[k]||'–')}</td>`).join('')}</tr>`).join('')}</table>${img?`<img src="${esc(img)}" alt="Picture of the style">`:''}</div>
${S.C.map((c,i)=>`<table class="fbc"><thead><tr><td colspan="${COLS.length}"><b>${i+1}. ${esc(colour(p.C[i],i))}${garment(p.C[i])?', '+esc(garment(p.C[i])):''}</b></td></tr><tr>${COLS.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${c.R.map(r=>`<tr>${lineOf(p,r,c.q).map((v,k)=>`<td>${show(v,k)}</td>`).join('')}</tr>`).join('')}</tbody></table>`).join('')}
<table class="fbc"><thead><tr><td colspan="5"><b>FABRIC TO ORDER</b></td></tr><tr>${SUMS.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${S.L.map(l=>`<tr><td>${esc(colour(p.C[l.c],l.c))}${garment(p.C[l.c])?', '+esc(garment(p.C[l.c])):''}</td><td>${esc(p.F[l.f].t)}</td><td>${k1(l.req)}</td><td><b>${k1(l.ord)}</b></td><td>${f(l.rolls)}</td></tr>`).join('')}<tr><td><b>TOTAL</b></td><td></td><td><b>${k1(S.req)}</b></td><td><b>${k1(S.ord)}</b></td><td><b>${f(S.rolls)}</b></td></tr></tbody></table><p>One roll is ${esc(String(p.roll))} kg. Part rolls are counted as full rolls.</p></div>`}
  const book=()=>{const p=o().fab,S=fabSum(o(),p),B=a=>a.map(b=>({b})),r2=n=>typeof n==='number'?Math.round(n*1000)/1000:n;
    return[{name:'Fabric program',wide:[24,16,14,10,14,14,12,11,14,12,12],rows:[B(['FABRIC PROGRAM']),...top(p).map(([a,b])=>[{b:a},b||'']),[],B(HEAD.map(h=>h[1].toUpperCase())),...p.F.map(F=>HEAD.map(([k])=>F[k])),...S.C.flatMap((c,i)=>[[],B([`${i+1}. ${colour(p.C[i],i)}${garment(p.C[i])?', '+garment(p.C[i]):''}`]),B(COLS),...c.R.map(r=>lineOf(p,r,c.q).map(r2))]),[],B(SUMS),...S.L.map(l=>[colour(p.C[l.c],l.c),p.F[l.f].t,r2(l.req),r2(l.ord),l.rolls]),B(['TOTAL','',r2(S.req),r2(S.ord),S.rolls])]}]};
  const changed=()=>{D.typed=true;gone='';render()},ask=(k,go)=>{if(gone!==k){gone=k;return render()}go();changed()};
  const act={
    fbtab(v){T=v;gone='';render()},fbgo(v){gone='';now().show(v)},
    fbaf(){x().F.push({t:'',d:'',gsm:'',cnt:'',kd:'',fd:''});D.x.C.forEach(c=>c.o.push(''));changed()},
    fbdf(v){const i=+v;ask('fbdf'+v,()=>{D.x.F.splice(i,1);D.x.C.forEach(c=>{c.o.splice(i,1);c.R.forEach(r=>{if(r.f>i)r.f--;else if(r.f===i)r.f=0})})})},
    fbar(v){x().C[v].R.push(row('',0,5,8));changed()},
    fbdr(v){const[i,j]=v.split('.');ask('fbdr'+v,()=>D.x.C[i].R.splice(+j,1))},
    fbac(){const c=copy(x().C.at(-1));c.n='';c.o=c.o.map(()=>'');c.R.forEach(r=>r.s='');D.x.C.push(c);changed()},
    fbdc(v){ask('fbdc'+v,()=>D.x.C.splice(+v,1))},
    fbcopy(v){const s=now().S.orders.find(q=>q.ocn===v),p=copy(s.fab),n=x().n,G=o().parts;p.n=n;p.nm=D.x.nm;p.C.forEach((c,i)=>{c.n=D.x.C[i]?D.x.C[i].n:'';c.q='';c.o=c.o.map(()=>'');c.g=G?Math.min(c.g??i,G.length-1):null;c.R.forEach(r=>r.s='')});D.x=p;changed();toast('Copied from '+(s.style||s.ocn)+'. Type the colours, check the numbers, then save.')},
    fbsave(){send('fab',{x:x()},'The fabric program is saved.',()=>{D={};T='sheet'})},
    fbprint(){print(sheet(),'landscape')},
    fbxl(){const a=document.createElement('a');a.href=URL.createObjectURL(writeXlsx(book()));a.download=`Fabric program ${o().style||o().ocn}.xlsx`.replace(/[\\/:*?"<>|]/g,'-');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1e4)}};
  document.addEventListener('input',e=>{const t=e.target,y=t.dataset&&t.dataset.fb;if(!y||!now().on||!ed())return;const K=y.split('.'),l=K.pop(),at=K.reduce((a,k)=>a[k],x());
    if(t.classList.contains('fbn'))t.value=t.value.replace(/[^\d.]/g,'').replace(/(\..*)\./g,'$1').slice(0,8);
    at[l]=t.tagName==='SELECT'?+t.value:t.value;D.typed=true;live()});
  // A new name or another fabric also changes the headings and the list at the bottom.
  document.addEventListener('change',e=>{const y=e.target.dataset&&e.target.dataset.fb;if(y&&now().on&&/\.(t|f|g|q|n)$/.test(y)&&y!=='nm')setTimeout(()=>{const id=document.activeElement?.id;render();if(id)document.getElementById(id)?.focus()})});
  return{act,page(){const has=!!o().fab,w=now().S.orders.filter(q=>q.fab&&q.ocn!==o().ocn);if(!has)T='fill';if(!ed())T='sheet';
    const tabs=ed()&&has?`<div class="fx cts">${[['fill','1. Fill in'],['sheet','2. Sheet']].map(([k,l])=>bt('fbtab',l,k===T?'p':'',`data-v="${k}" aria-pressed="${k===T}"`)).join('')}</div>`:'';
    if(T==='fill')return strip()+tabs+fill();
    return strip()+tabs+(has?(D.k===o().ocn&&D.typed?'<p class="bad">You have changes that are not saved. This sheet shows the last saved program.</p>':'')+`<div class="fx"><span class="sp"></span>${bt('fbprint','Print')}${bt('fbxl','Download Excel','p')}</div><div class="wrap paper">${sheet()}</div>`:`<div class="box"><h2>No fabric program yet</h2><p>The fabric manager has not filled it in for this style.</p>${w.length?`<div class="fx">${w.map(q=>bt('fbgo',nm(q),'',`data-v="${esc(q.ocn)}"`)).join('')}</div>`:''}</div>`)}}}
