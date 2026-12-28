// The Planning pages: what Jira says about each order. View only.
import {today} from './rules.js';
const day=s=>Date.parse(s)/864e5,MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const isDone=s=>s.cat==='done',late=s=>!isDone(s)&&s.due&&s.due<today()?day(today())-day(s.due):0;
const left=o=>o.steps.filter(s=>!isDone(s)),next=o=>left(o).find(s=>s.due);

// h: the small helpers of app.js, get(): {data, error, S, sel}
export function planPages(h,get){
  const{esc,bt,st,f,dm}=h,date=s=>s?dm(s):'No date';
  const days=n=>n+(n===1?' day':' days');
  const mark=s=>`<span class="ps ${late(s)?'late':s.cat}">${esc(s.status)}</span>`;
  const lateTag=s=>late(s)?`<span class="bad">${days(late(s))} late</span>`:'';
  const bar=o=>{const n=o.steps.length,d=n-left(o).length;return`<span class="pb" role="img" aria-label="${d} of ${n} steps done"><i style="width:${n?d/n*100:0}%"></i></span>`};
  const top=x=>{const{data}=get();return`<div class="fx pt">${x||''}<span class="sp"></span><p class="note">${data.old?`<span class="bad">${esc(data.old)}</span> Showing the copy from `:'Read from Jira at '}${new Date(data.at).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})}. View only: change steps in Jira.</p>${bt('replan','Refresh')}</div>`};
  const choose=(all,v)=>`<label class="pc1">Order<select id="po" data-s="po">${all?`<option value="">All orders</option>`:''}${get().data.orders.map(o=>`<option value="${esc(o.key)}" ${o.key===v?'selected':''}>${esc(o.name)}</option>`).join('')}</select></label>`;
  const one=()=>get().data.orders.find(o=>o.key===get().sel.po);
  // Every page waits for Jira in the same way.
  const page=fn=>()=>{const{data,error}=get();
    if(!data)return error?`<div class="box"><h2>Jira could not be read</h2><p>${esc(error)}</p><div class="fx">${bt('replan','Try again','p')}</div></div>`:'<p class="note">Reading the orders from Jira…</p>';
    if(!data.connected)return'<div class="box"><h2>Jira is not connected yet</h2><p>An owner needs to add the view-only Jira key. Then the orders and their steps show here.</p></div>';
    if(!data.orders.length)return top()+'<p class="note">There are no orders in this Jira project.</p>';
    return fn(data)};
  return{
  psum:page(d=>{const all=[...d.orders.flatMap(o=>o.steps.map(s=>({...s,o}))),...d.loose.map(s=>({...s,o:null}))],L=all.filter(late).sort((a,b)=>late(b)-late(a)),t=day(today()),soon=all.filter(s=>!isDone(s)&&s.due&&day(s.due)>=t&&day(s.due)<=t+7).sort((a,b)=>a.due<b.due?-1:1);
    const list=(a,late_)=>a.length?`<div class="wrap"><table class="l stack"><thead><tr><th>Step</th><th>Order</th><th>${late_?'Was due':'Due'}</th><th>Status in Jira</th>${late_?'<th>Late by</th>':''}</tr></thead><tbody>${a.map(s=>`<tr><td>${esc(s.name)}</td><td data-l="Order">${s.o?esc(s.o.no):'Not linked'}</td><td data-l="${late_?'Was due':'Due'}">${date(s.due)}</td><td data-l="Status in Jira">${mark(s)}</td>${late_?`<td data-l="Late by" class="bad">${days(late(s))}</td>`:''}</tr>`).join('')}</tbody></table></div>`:`<p class="note">${late_?'No step is late.':'Nothing is due in the next 7 days.'}</p>`;
    return top()+st([[d.orders.length,'Orders'],[`${all.filter(isDone).length} of ${all.length}`,'Steps done'],[L.length,'Steps late'],[soon.length,'Due in the next 7 days']])
    +`<h2>Orders</h2><div class="wrap"><table class="l stack"><thead><tr><th>Order</th><th>Delivery</th><th>Steps done</th><th>Late</th><th>Next step</th><th></th></tr></thead><tbody>${d.orders.map(o=>{const n=o.steps.filter(late).length,x=next(o);return`<tr><td>${esc(o.name)}</td><td data-l="Delivery">${date(o.due)}</td><td data-l="Steps done"><span class="pw">${bar(o)}${o.steps.length-left(o).length} of ${o.steps.length}</span></td><td data-l="Late" ${n?'class="bad"':''}>${n||'None'}</td><td data-l="Next step">${x?esc(x.name)+', '+date(x.due):'–'}</td><td data-l="">${bt('porder','See steps','',`data-v="${esc(o.key)}"`)}</td></tr>`}).join('')}</tbody></table></div>`
    +`<h2>Late steps</h2>${list(L,true)}<h2>Due in the next 7 days</h2>${list(soon)}`}),
  pord:page(d=>{const o=one()||d.orders[0],fl=get().S.orders.find(x=>x.ocn.trim().toUpperCase()===o.no.toUpperCase()),n=o.steps.filter(late).length,fld=(l,v)=>v?`<div class="fld">${l}<b>${v}</b></div>`:'';
    return top(choose(false,o.key))+`<div class="strip">${fld('Order number',esc(o.no))}${fld('Buyer',esc(o.buyer))}${fld('Fabric',esc(o.fabric))}${fld('Order quantity',esc(o.qty))}${fld('Delivery date',date(o.due))}${fld('Status in Jira',mark(o))}</div>`
    +st([[`${o.steps.length-left(o).length} of ${o.steps.length}`,'Steps done'],[n,'Steps late'],[o.due?Math.max(0,day(o.due)-day(today())):'–','Days to delivery']])
    +(fl?`<div class="fx"><p>This order is on the floor.</p>${bt('pfloor','See it on the floor','',`data-v="${esc(fl.ocn)}"`)}</div>`:'<p class="note">Not in the floor app yet. When the order is entered with this same number as its OCN, it is linked here.</p>')
    +`<div class="wrap"><table class="l stack"><thead><tr><th>Step</th><th>Start</th><th>Due</th><th>Status in Jira</th><th></th></tr></thead><tbody>${o.steps.map(s=>`<tr><td>${esc(s.name)}${s.subs.length?`<ul class="su">${s.subs.map(x=>`<li>${esc(x.name)} ${mark(x)}</li>`).join('')}</ul>`:''}</td><td data-l="Start">${date(s.start)}</td><td data-l="Due">${date(s.due)}</td><td data-l="Status in Jira">${mark(s)}</td><td data-l="">${lateTag(s)}</td></tr>`).join('')}</tbody></table></div>`}),
  ptime:page(d=>{const o=one(),rows=(o?o.steps:d.orders).filter(s=>s.due),none=(o?o.steps:d.orders).length-rows.length;
    if(!rows.length)return top(choose(true,o?.key))+'<p class="note">These steps have no dates in Jira.</p>';
    const from=s=>day(s.start&&s.start<=s.due?s.start:s.due),t=day(today()),a=Math.min(t,...rows.map(from))-1,b=Math.max(t,...rows.map(s=>day(s.due)))+2,x=v=>((v-a)/(b-a)*100).toFixed(3)+'%';
    const tw=new Date(t*864e5),now=tw.getUTCDate()+' '+MO[tw.getUTCMonth()],at=(t+.5-a)/(b-a);
    const ticks=[];for(let v=a;v<b;v++){const w=new Date(v*864e5),n=w.getUTCDate();if((n===1||n===11||n===21)&&v<b-(b-a)*.05)ticks.push([v,n+' '+MO[w.getUTCMonth()]])}
    const grid=ticks.map(k=>`<i class="gl" style="left:${x(k[0])}"></i>`).join('')+`<i class="gl now" style="left:${x(t+.5)}"></i>`;
    return top(choose(true,o?.key))+`<div class="key"><span style="--c:var(--s4)">Done</span><span style="--c:var(--s1)">Still to finish</span><span style="--c:var(--s5)">Late</span><span style="--c:var(--ink)">Today, ${now} ${tw.getUTCFullYear()}</span></div>
<div class="wrap tl" tabindex="0" role="region" aria-label="Timeline, scroll sideways"><div class="ti"><div class="tr th"><b>${o?'Step':'Order'}</b><div><strong class="nw" style="left:${x(t+.5)};translate:${at<.12?'-12px':at>.88?'calc(-100% + 12px)':'-50%'} 0">Today, ${now}</strong><i class="gl now" style="left:${x(t+.5)}"></i>${ticks.map(k=>`<span style="left:${x(k[0])}">${k[1]}</span>`).join('')}</div></div>${rows.map(s=>{const l=late(s),n=o?0:s.steps.filter(late).length,dn=o?0:s.steps.filter(isDone).length,say=`${s.name}: ${date(s.start)} to ${date(s.due)}, ${s.status}${l?', '+days(l)+' late':''}`;
      return`<div class="tr"><b>${o?esc(s.name):bt('ptl',esc(s.no),'lk',`data-v="${esc(s.key)}"`)}</b><div>${grid}<i class="tb ${isDone(s)?'done':l?'late':''}" style="left:${x(from(s))};width:${((day(s.due)+1-from(s))/(b-a)*100).toFixed(3)}%" role="img" aria-label="${esc(say)}" title="${esc(say)}">${o?'':`<u style="width:${s.steps.length?dn/s.steps.length*100:0}%"></u>`}</i>${n?`<em style="left:${x(from(s))}">${n} late</em>`:''}</div></div>`}).join('')}</div></div>${o?'':'<p class="note">The dark part of each bar is the share of steps done. Tap an order to see its steps.</p>'}${none?`<p class="note">${none} without dates in Jira ${none===1?'is':'are'} not shown.</p>`:''}`}),
  pboard:page(d=>{const o=one(),all=o?o.steps:[...d.orders.flatMap(q=>q.steps.map(s=>({...s,o:q}))),...d.loose].sort((p,q)=>(p.due||'9999')<(q.due||'9999')?-1:(p.due||'9999')>(q.due||'9999')?1:0);
    return top(choose(true,o?.key))+`<div class="bd" tabindex="0" role="region" aria-label="Board, scroll sideways">${d.cols.map(c=>{const L=all.filter(s=>s.status===c);return`<section class="cd"><div class="hd"><h2>${esc(c)}</h2><b>${f(L.length)}</b></div><ul>${L.map(s=>`<li><b>${esc(s.name)}</b>${s.o?`<span>${esc(s.o.no)}</span>`:''}<span>${s.due?'Due '+dm(s.due):'No date'} ${lateTag(s)}</span></li>`).join('')||'<li class="no">Nothing here.</li>'}</ul></section>`}).join('')}</div>`})}}
