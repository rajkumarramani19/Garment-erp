// The morning email: the same text is shown on the Morning email page and sent by the server.
// No prices or values in it. All styles are written on the parts, because mail programs drop style sheets.
import {JW,gave,gone,jWait,jobSum,EN,ST,QS,sum,all,units,fed,outT,oq,stage,waiting,lanes,lane,dmg,irw,workName} from './rules.js';
import {lateLines,MEANS} from './behind.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';'),f=n=>(+n||0).toLocaleString('en-IN'),dm=s=>s.split('-').reverse().join('-');
const nm=o=>o.style?`${esc(o.style)} (OCN ${esc(o.ocn)})`:'OCN '+esc(o.ocn);
export const dayOn=(o,k,t)=>k==='cut'?gave(o)?0:sum(o.cut.filter(c=>c.d===t).map(c=>sum(c.q))):k==='feed'?sum(o.feed.filter(x=>x.d===t).map(x=>x.q)):k==='out'?sum(o.out.filter(x=>x.d===t).map(x=>sum(x.q))):((o.log||{})[t]||{})[k]||0;
// Each line: a pieces fed and b pieces out of the styles in it, n pieces out on this day, e: output is entered.
export const lineList=(L,t)=>[1,2,3,4].map(l=>{const r={l,a:0,b:0,n:0,e:false,os:[]};units(L).forEach(o=>{const a=all(o,(o,i)=>fed(o,i,l)),b=all(o,(o,i)=>outT(o,i,l)),T=o.out.filter(q=>q.line===l&&q.d===t);
  if(a-b>0||T.length){r.a+=a;r.b+=b;r.os.push(o)}if(T.length){r.e=true;r.n+=sum(T.map(x=>sum(x.q)))}});return r});
export const held=(o,w)=>o.parts.map((p,k)=>w.left[k]?`${f(w.left[k])} ${esc(p.name)} pieces`:'').filter(Boolean).join(' and ');
// What needs attention, for the bell, the dashboard and the email. L: the lines, late: the words for a line without output.
export function holds(orders,L,late){const al=[];
  L.forEach(x=>{if(!x.os.length)al.push(`Line ${x.l} has no feeding`);else if(!x.e)al.push(`Line ${x.l} ${late}`)});
  const top=[...L].sort((a,b)=>b.a-b.b-a.a+a.b)[0];if(top.a-top.b)al.push(`${f(top.a-top.b)} pieces are still in Line ${top.l}, the highest of the four`);
  orders.filter(o=>o.parts).forEach(o=>{const w=waiting(o);if(w.short.length)al.push(`${nm(o)}: ${held(o,w)} are ironed and waiting for ${w.short.map(p=>esc(p.name)).join(' and ')}`)});
  units(orders).forEach(o=>{const r=sum(o.chk[1])+sum(o.fin[1])+all(o,irw),q=sum(o.chk[2])+sum(o.fin[2]);if(r+q)al.push(`${nm(o)}: ${r} rework and ${q} oil pieces`);
    const p=sum(lanes(o).map(k=>sum(lane(o,k).sent)-sum(lane(o,k).rec)));if(p)al.push(`${nm(o)}: ${f(p)} ${o.lane?'panels':'pieces'} are at printing or embroidery`);
    const u=sum(o.pD)+(o.print?sum(lanes(o).map(k=>all(o,(o,i)=>dmg(lane(o,k),i)))):0);if(u)al.push(`${nm(o)}: ${f(u)} damaged pieces, replace or not still to decide`)});
  orders.filter(o=>o.job&&!o.job.done).forEach(o=>{const s=jobSum(o);if(jWait(o))al.push(`${nm(o)}: waiting for ${JW[o.job.by]} from ${esc(o.job.f)}`);if(s.ready>0)al.push(`${nm(o)}: ${f(s.ready)} pieces are ready to send back to ${esc(o.job.f)}`)});
  return al}
const STEPS=[['cut','Cutting'],['jin','Cut pieces received from a factory'],['pan','Panel check, good'],['sent','Sent to printing or embroidery'],['rec','Received from printing or embroidery'],['feed','Feed to line'],['out','Line output'],['chk','Checking, okay'],['fin','Final checking, okay'],['irn','Ironing'],['pk','Packing'],['jbk','Sent back to a factory']];
// Work that is not a floor quantity: orders, programs, cartons, corrections. Prices are left out.
const DESK={new:'New orders entered',jfab:'Fabric received from a factory',...Object.fromEntries(['late','edit','ocn','fab','fask','famd','fyes','fno','rope','rask','ramd','ryes','rno','pl','cmk','cset','ctn','cdel','xtr'].map(k=>[k,EN[k]])),fix:'Quantities corrected',cancel:'Orders cancelled',restore:'Orders brought back',ctn:'Cartons changed'};
export const DESKS=Object.keys(DESK);
// The report of one day. orders: all orders of the app. desk: [type, how many, OCN numbers] of that day. plan: what Jira says, or null.
export function report(orders,t,desk=[],plan=null){const bh=lateLines(orders,plan);desk=desk.filter(d=>DESK[d[0]]).sort((a,b)=>DESKS.indexOf(a[0])-DESKS.indexOf(b[0]));
  const U=units(orders),day=k=>sum(U.map(o=>dayOn(o,k,t))),L=lineList(orders,t),any=o=>(o.parts||[o]).some(u=>STEPS.some(s=>dayOn(u,s[0],t)));
  const open=orders.filter(o=>stage(o)[2]!=='Packed'||any(o)),busy=open.filter(any),idle=open.filter(o=>!any(o)),al=holds(orders,L,'has no output entered for this day'),quiet=!STEPS.some(s=>day(s[0])),none=quiet&&!desk.length;
  const td='padding:9px 8px;border-top:1px solid #d5dbe6;font-size:16px;text-align:',B=(l,r)=>`<tr><td style="${td}left">${l}</td><td style="${td}right;white-space:nowrap"><b>${r}</b></td></tr>`;
  const T=x=>`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${x}</table>`,H=x=>`<h2 style="margin:28px 0 8px;font-size:18px;color:#1f4e6e">${x}</h2>`,note=x=>`<span style="font-size:14px;color:#4a5568">${x}</span>`;
  const done=u=>STEPS.map(s=>[s[1],dayOn(u,s[0],t)]).filter(x=>x[1]).map(x=>`${x[0]} ${f(x[1])}`).join(' &middot; ');
  const style=o=>`<tr><td style="${td}left"><b>${nm(o)}</b><br>${(o.parts||[o]).filter(any).map(u=>(o.parts?`${esc(u.name)}: `:'')+done(u)).join('<br>')}<br>${note(`Now in: ${esc(stage(o)[0])}. ${o.job?`Production only for ${esc(o.job.f)}. Sent back`:'Packed'} ${f(gone(o))} of ${f(oq(o))}${o.parts?' sets':''}, still needed ${f(Math.max(0,oq(o)-gone(o)))}.`)}</td></tr>`;
  const no=L.filter(x=>x.os.length&&!x.e).map(x=>'Line '+x.l),lead=none?'No entries were made in the app on this day.':quiet?'No cutting, line or packing quantities were entered on this day. The other work is listed below.':`<b>${f(day('out'))}</b> pieces came off the lines and <b>${f(day('pk'))}</b> were packed. ${no.length?`Output is not entered for ${no.join(', ')}.`:'Every running line entered its output.'}`;
  const big=T([ST.slice(0,2),ST.slice(2)].map(R=>`<tr>${R.map(s=>`<td width="50%" style="padding:12px 4px;text-align:center;background:#e8eefb"><b style="font-size:34px;line-height:1.1;color:#1f4e6e">${f(day(s[0]))}</b><br>${note(s[1])}</td>`).join('')}</tr>`).join(''));
  const html=`<div style="max-width:640px;margin:0 auto;padding:20px;background:#ffffff;color:#1a2433;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.45"><h1 style="margin:0 0 10px;font-size:32px;line-height:1.2;color:#1f4e6e">Floor report for ${dm(t)}</h1><p style="margin:0 0 18px;font-size:16px">${lead}</p>`
    +H('Daily output')+big
    +H('Orders that are behind')+(bh.length?`<ul style="margin:0;padding-left:22px">${bh.slice(0,15).map(x=>`<li style="margin:6px 0">${esc(x)}</li>`).join('')}</ul>${bh.length>15?`<p style="margin:0">And ${bh.length-15} more.</p>`:''}`:'<p style="margin:0">None.</p>')+`<p style="margin:8px 0 0">${note(MEANS+(plan&&plan.connected?'':' The TNA steps could not be read this time.'))}</p>`
    +H('What was done')+T(STEPS.filter(s=>day(s[0])||['cut','out','pk'].includes(s[0])).map(s=>B(s[1],f(day(s[0])))).join(''))
    +(desk.length?H('Orders, programs and corrections')+T(desk.map(d=>B(`${DESK[d[0]]}<br>${note('OCN '+d[2].map(esc).join(', '))}`,f(d[1]))).join('')):'')
    +H('Lines')+T(L.map(x=>B(`<b>Line ${x.l}</b><br>${note(x.os.length?x.os.map(o=>esc(o.style||o.ocn)).join(', ')+`. Still in the line: ${f(x.a-x.b)}`:'No feeding')}`,x.os.length?x.e?f(x.n)+' out':'Not entered':'–')).join(''))
    +H('Each style')+(busy.length?T(busy.map(style).join('')):'<p style="margin:0">No work was entered.</p>')+(idle.length?`<p style="margin:10px 0 0">${note('No entry on this day: '+idle.map(o=>`${nm(o)}, ${esc(stage(o)[0])}`).join('; ')+'.')}</p>`:'')
    +H('Quality')+T(QS.map(q=>B(q[1],f(day(q[0])))).join(''))
    +H('Needs your attention')+(al.length?`<ul style="margin:0;padding-left:22px">${al.map(x=>`<li style="margin:6px 0">${x}</li>`).join('')}</ul>`:'<p style="margin:0">Nothing.</p>')
    +`<p style="margin:28px 0 0">${note('Sent by the Floor app of Sunsai Creations. "Now", "still", "behind" and "needs your attention" are as at the time of sending.')}</p></div>`;
  const text=html.replace(/<li[^>]*>/g,'\n- ').replace(/<\/(h1|h2|p|tr|ul)>|<br>/g,'\n').replace(/<\/td><td[^>]*>/g,': ').replace(/<[^>]+>/g,'').replace(/&middot;/g,',').replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(n)).replace(/ ,/g,',').replace(/\n{3,}/g,'\n\n').trim();
  return{subject:`Floor report ${dm(t)}: ${none?'no entries':quiet?'orders and programs only':`${f(day('out'))} output, ${f(day('pk'))} packed`}`,html,text}}
