// The morning email: the same text is shown on the Morning email page and sent by the server.
// No prices or values in it. All styles are written on the parts, because mail programs drop style sheets.
import {JW,gave,jWait,jobSum,sum,all,units,fed,outT,waiting,lanes,lane,dmg,irw} from './rules.js';
import {lateLines} from './behind.js';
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
// The four big numbers, and the work for other factories, which shows only on a day that has it.
const BIG=[['cut','Cut','#e4efff'],['out','Line output','#ece8fb'],['fin','Final checked','#e5f5ea'],['pk','Packed','#fff3d6']],JOBS=[['jin','cut pieces received'],['jbk','pieces sent back']];
const FLOOR=['cut','jin','pan','sent','rec','feed','out','chk','fin','irn','pk','jbk'];
// The report of one day, in the cards the owner chose: numbers, lines, attention, behind. Corrections and
// other office work are left out, the owner's wish. orders: all orders of the app. plan: what Jira says, or null.
export function report(orders,t,plan=null){const U=units(orders),day=k=>sum(U.map(o=>dayOn(o,k,t))),L=lineList(orders,t),quiet=!FLOOR.some(day),big=BIG.map(b=>[b[1],f(day(b[0])),b[2]]);
  const jobs=JOBS.filter(j=>day(j[0])).map(j=>`${f(day(j[0]))} ${j[1]}`).join(', '),none=quiet?'No floor work was entered on this day.':'',tna=plan&&plan.connected?'':'The TNA steps could not be read this time.';
  const al=holds(orders,L,'has no output entered for this day'),bh=lateLines(orders,plan).map(esc),line=x=>x.e?'':x.os.length?'Output not entered':'No feeding',cut=(A,n)=>[A.slice(0,n),A.length>n?`And ${A.length-n} more in the app.`:''];
  // Tables and not boxes, because Outlook leaves out the space and the width of a box.
  const T=(x,w='100%')=>`<table role="presentation" width="${w}" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0;width:${w};min-width:0">${x}</table>`,G='font-size:14px;color:#4a5568',P='padding:7px 0;border:0;font-size:16px;text-align:',mx=Math.max(1,...L.map(x=>x.n));
  const card=(h,x,c)=>T(`<tr><td bgcolor="${c}" style="background:${c};border:0;border-radius:12px;padding:16px;text-align:left;font-size:16px"><h2 style="margin:0 0 10px;font-size:18px;color:#1f4e6e">${h}</h2>${x}</td></tr>`)+'<div style="height:14px;line-height:14px">&nbsp;</div>';
  const list=(A,n)=>{const[a,more]=cut(A,n);return a.length?`<ul style="margin:0;padding-left:20px">${a.map(x=>`<li style="margin:6px 0">${x}</li>`).join('')}</ul>${more?`<p style="margin:6px 0 0;${G}">${more}</p>`:''}`:'<p style="margin:0">None.</p>'};
  const bars=T(L.map(x=>`<tr><td width="60" style="${P}left;white-space:nowrap">Line ${x.l}</td><td style="${P}left;padding:7px 10px">${x.n?T(`<tr><td height="16" bgcolor="#8fb4e0" style="background:#8fb4e0;border:0;border-radius:8px;height:16px;padding:0;font-size:1px;line-height:1px">&nbsp;</td></tr>`,Math.max(4,Math.round(x.n/mx*100))+'%'):`<span style="font-size:14px;color:#9a2b2b">${line(x)}</span>`}</td><td width="56" style="${P}right"><b>${f(x.n)}</b></td></tr>`).join(''));
  const html=`<div style="max-width:640px;margin:0 auto;background:#ffffff;color:#1a2433;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.45">`
    +T(`<tr><td bgcolor="#1f4e6e" style="background:#1f4e6e;border:0;color:#ffffff;padding:20px;text-align:left;font-size:14px">Sunsai Creations, floor report<h1 style="margin:0;font-size:32px;line-height:1.2;color:#ffffff">${dm(t)}</h1></td></tr>`)
    +`<div style="padding:14px 16px 20px">${none?`<p style="margin:0 0 14px">${none}</p>`:''}`
    +T(`<tr>${big.map(b=>`<td width="25%" valign="top" bgcolor="${b[2]}" style="background:${b[2]};border:2px solid #ffffff;padding:12px 2px;vertical-align:top;text-align:center"><b style="font-size:28px;line-height:1.1">${b[1]}</b><br><span style="${G}">${b[0]}</span></td>`).join('')}</tr>`)+(jobs?`<p style="margin:10px 0 0">For other factories: ${jobs}.</p>`:'')+'<div style="height:14px;line-height:14px">&nbsp;</div>'
    +card('Output of each line',bars,'#f4f7fc')+card('Needs your attention',list(al,6),'#fff6e5')
    +card('Orders that are behind',list(bh,5)+(tna?`<p style="margin:6px 0 0;${G}">${tna}</p>`:''),'#fdeeee')
    +`<p style="margin:10px 0 0;${G}">Sent by the Floor app of Sunsai Creations.</p></div></div>`;
  const un=x=>x.replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(n)),part=(h,A,n,end='')=>{const[a,more]=cut(A,n);return[h,...a.length?a.map(x=>'- '+un(x)):['None.'],more,end].filter(Boolean).join('\n')};
  const text=[`Floor report for ${dm(t)}`,none,big.map(b=>`${b[0]}: ${b[1]}`).join('\n'),jobs&&`For other factories: ${jobs}.`,'Output of each line\n'+L.map(x=>`Line ${x.l}: ${line(x)||f(x.n)}`).join('\n'),part('Needs your attention',al,6),part('Orders that are behind',bh,5,tna),'Sent by the Floor app of Sunsai Creations.'].filter(Boolean).join('\n\n');
  return{subject:`Floor report ${dm(t)}: ${quiet?'no floor work entered':`${f(day('out'))} output, ${f(day('pk'))} packed`}`,html,text}}
