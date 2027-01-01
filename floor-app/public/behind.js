// Which orders are behind, and why. Used by Zua and by the morning email, so both say the same.
import {JW,gone,jWait,oq,stage,sum,today,units} from './rules.js';
const lateDays=s=>s.cat!=='done'&&s.due&&s.due<today()?gap(s.due,today()):0;
export const f=n=>(+n||0).toLocaleString('en-IN'),MO=['January','February','March','April','May','June','July','August','September','October','November','December'];
export const date=s=>+s.slice(8)+' '+MO[+s.slice(5,7)-1],days=n=>n+(n===1?' day':' days'),gap=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
export const and=L=>L.length>1?L.slice(0,-1).join(', ')+' and '+L.at(-1):L[0]||'';
export const name=o=>o.style?`${o.style} (OCN ${o.ocn})`:'OCN '+o.ocn,what=o=>o.parts?'sets':'pieces',open=o=>stage(o)[2]!=='Packed';
// The last day with floor work on an order, or '' before cutting has started.
export const lastWork=o=>units([o]).concat(o).flatMap(u=>[...u.cut||[],...u.feed||[],...u.out||[]].map(x=>x.d).concat(Object.keys(u.log||{}))).sort().at(-1)||'';
export const missing=o=>[!o.po&&(o.job?'their order number':'the PO'),o.tq&&'the sizes',!o.ship&&'the delivery date',jWait(o)&&`the ${JW[o.job.by]} from ${o.job.f}`].filter(Boolean);
export const MEANS='Behind means: the delivery date is past or within 7 days, no floor entry for 2 days or more, the PO, sizes, delivery date, or the cut pieces or fabric from another factory are missing after 14 days, or a TNA step is late.';
// Orders that are behind, each with the reasons, the most urgent first.
export function behind(L,plan){const t=today();
  return L.filter(open).map(o=>{const why=[],w=lastWork(o),left=o.ship?gap(t,o.ship):null,jira=plan&&plan.connected&&plan.orders.find(x=>x.no&&x.no.toUpperCase()===o.ocn.trim().toUpperCase());let hot=0;
    if(left!==null&&left<0){why.push(`the delivery date was ${date(o.ship)}, ${days(-left)} ago`);hot=1000-left}
    else if(left!==null&&left<=7){why.push(`delivery is ${left?'in '+days(left):'today'} and ${f(oq(o)-gone(o))} ${what(o)} are not ${o.job?'sent back':'packed'}`);hot=500-left}
    if(w&&gap(w,t)>=2){why.push(`no floor entry for ${days(gap(w,t))}`);hot+=gap(w,t)}
    if(!w&&missing(o).length&&o.date&&gap(o.date,t)>14){why.push(`still waiting for ${and(missing(o))} after ${days(gap(o.date,t))}`);hot+=50}
    const s=jira?jira.steps.filter(lateDays).sort((a,b)=>lateDays(b)-lateDays(a)):[];if(s.length){why.push(`${s.length} TNA ${s.length>1?'steps are':'step is'} late, the longest is ${s[0].name} by ${days(lateDays(s[0]))}`);hot+=100+lateDays(s[0])}
    return{o,why,hot}}).filter(x=>x.why.length).sort((a,b)=>b.hot-a.hot)}
export const lateLines=(L,plan)=>behind(L,plan).map(x=>`${name(x.o)}: ${x.why.join(', and ')}.`);
