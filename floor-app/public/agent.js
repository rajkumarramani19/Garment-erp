// The Floor agent: answers questions from the entries in this app, on the screen and aloud.
// It works by itself, without an outside AI service: it knows the questions below and nothing else, and it changes nothing.
import {all,av,cutT,chd,fed,full,irw,lane,lanes,oq,outT,stage,sum,today,units,ago} from './rules.js';
import {dayOn,holds,lineList} from './report.js';
import {late as lateDays} from './plan.js';
const f=n=>(+n||0).toLocaleString('en-IN'),MO=['January','February','March','April','May','June','July','August','September','October','November','December'];
const date=s=>+s.slice(8)+' '+MO[+s.slice(5,7)-1],days=n=>n+(n===1?' day':' days'),gap=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
const and=L=>L.length>1?L.slice(0,-1).join(', ')+' and '+L.at(-1):L[0]||'',un=s=>s.replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(n));
const name=o=>o.style?`${o.style} (OCN ${o.ocn})`:'OCN '+o.ocn,what=o=>o.parts?'sets':'pieces',open=o=>stage(o)[2]!=='Packed';
const some=(L,n)=>L.length>n?[...L.slice(0,n),`And ${L.length-n} more.`]:L;
// The last day with floor work on an order, or '' before cutting has started.
export const lastWork=o=>units([o]).concat(o).flatMap(u=>[...u.cut||[],...u.feed||[],...u.out||[]].map(x=>x.d).concat(Object.keys(u.log||{}))).sort().at(-1)||'';
const missing=o=>[!o.po&&'the PO',o.tq&&'the sizes',!o.ship&&'the delivery date'].filter(Boolean);

// What is still to do in each department, from the pieces that have reached it.
export const TEAMS=[
  ['cut','Cutting',/\bcut/,'cut','Cutting entry',o=>o.tq?0:all(o,(o,i)=>Math.max(0,o.q[i]-cutT(o,i)))],
  ['panel','Panel check',/panel/,'check panel by panel','Panel check',o=>Math.max(0,all(o,cutT)-sum(o.pOk)-sum(o.pN)-sum(o.pD))],
  ['print','Printing and embroidery',/print|embroid/,'get back from printing or embroidery','Printing or embroidery',o=>Math.max(...lanes(o).map(k=>sum(lane(o,k).sent)-sum(lane(o,k).rec)))],
  ['feed','Feeding',/feed/,'feed to the lines','Feed to line',o=>all(o,(o,i)=>Math.max(0,av(o,i)-fed(o,i)))],
  ['line','Lines',/\blines?\b|sewing|stitch/,'finish on the lines','Line output',o=>all(o,(o,i)=>fed(o,i)-outT(o,i))],
  ['chk','Checking',/check|quality/,'check','Checking',o=>all(o,(o,i)=>outT(o,i)-chd(o.chk,i))],
  ['fin','Final checking',/final/,'check in final checking','Final checking',o=>all(o,(o,i)=>o.chk[0][i]-chd(o.fin,i))],
  ['iron','Ironing',/iron/,'iron','Ironing',o=>all(o,(o,i)=>o.fin[0][i]-o.irn[i]-irw(o,i))],
  ['pack','Packing',/pack/,'pack','Packing',null]];
const todo=(t,o)=>t[5]?sum(units([o]).map(t[5])):o.parts?all(o,full):all(o,(o,i)=>o.irn[i]-o.pk[i]);
export const pending=(t,L)=>L.filter(open).map(o=>({o,n:todo(t,o)})).filter(x=>x.n>0).sort((a,b)=>(a.o.ship||'9')<(b.o.ship||'9')?-1:1);
const teamOf=q=>/final/.test(q)?TEAMS[6]:/panel/.test(q)?TEAMS[1]:TEAMS.find(t=>t[2].test(q));

// Orders that are behind, each with the reasons, the most urgent first.
export function behind(L,plan){const t=today();
  return L.filter(open).map(o=>{const why=[],w=lastWork(o),left=o.ship?gap(t,o.ship):null,jira=plan&&plan.connected&&plan.orders.find(x=>x.no&&x.no.toUpperCase()===o.ocn.trim().toUpperCase());let hot=0;
    if(left!==null&&left<0){why.push(`the delivery date was ${date(o.ship)}, ${days(-left)} ago`);hot=1000-left}
    else if(left!==null&&left<=7){why.push(`delivery is ${left?'in '+days(left):'today'} and ${f(oq(o)-sum(o.pk))} ${what(o)} are not packed`);hot=500-left}
    if(w&&gap(w,t)>=2){why.push(`no floor entry for ${days(gap(w,t))}`);hot+=gap(w,t)}
    if(!w&&missing(o).length&&o.date&&gap(o.date,t)>14){why.push(`still waiting for ${and(missing(o))} after ${days(gap(o.date,t))}`);hot+=50}
    const s=jira?jira.steps.filter(lateDays).sort((a,b)=>lateDays(b)-lateDays(a)):[];if(s.length){why.push(`${s.length} TNA ${s.length>1?'steps are':'step is'} late, the longest is ${s[0].name} by ${days(lateDays(s[0]))}`);hot+=100+lateDays(s[0])}
    return{o,why,hot}}).filter(x=>x.why.length).sort((a,b)=>b.hot-a.hot)}
const lateLines=(L,plan)=>behind(L,plan).map(x=>`${name(x.o)}: ${x.why.join(', and ')}.`);

const DONE=[['cut','cut'],['sent','sent to printing or embroidery'],['rec','received back'],['feed','fed to the lines'],['out','came off the lines'],['chk','passed checking'],['fin','passed final checking'],['irn','ironed']];
function dayWork(L,t,word){const U=units(L),n=k=>sum(U.map(o=>dayOn(o,k,t))),P=L.filter(o=>!o.parts),S=L.filter(o=>o.parts),pk=sum(P.map(o=>dayOn(o,'pk',t))),ps=sum(S.map(o=>dayOn(o,'pk',t)));
  const d=DONE.map(([k,w])=>[n(k),w]).filter(x=>x[0]).map(([v,w])=>`${f(v)} pieces ${w}.`);if(pk)d.push(`${f(pk)} pieces packed.`);if(ps)d.push(`${f(ps)} full sets packed.`);
  return d.length?[`${word}:`,...d]:[`${word}: no cutting, line or packing quantities are entered.`]}
function asks(L){return L.flatMap(o=>[['fab','fabric'],['rope','rope']].filter(([k])=>o[k]&&o[k].ask).map(([,w])=>`${name(o)}: a ${w} program change is waiting for approval.`))}
const attention=L=>[...asks(L),...holds(L,lineList(L,today()),"has not entered today's output").map(x=>un(x)+'.')];
function one(o){const w=lastWork(o),left=Math.max(0,oq(o)-sum(o.pk)),t=today(),U=units([o]),u=what(o);
  return[`${name(o)}: ${f(oq(o))} ${u} ordered. Now in: ${stage(o)[0]}.`,
    ...U.map(p=>{const d=[[all(p,cutT),'cut'],[all(p,(p,i)=>outT(p,i)),'came off the lines'],[sum(p.fin[0]),'passed final checking'],[sum(p.irn),'ironed']].filter(x=>x[0]).map(x=>f(x[0])+' '+x[1]);return(o.parts?p.name+': ':'')+(d.length?and(d)+'.':'cutting has not started.')}),
    `${f(sum(o.pk))} ${u} packed, ${f(left)} still to pack.`,
    o.ship?`Delivery is ${date(o.ship)}, ${gap(t,o.ship)<0?days(-gap(t,o.ship))+' ago':gap(t,o.ship)?'in '+days(gap(t,o.ship)):'today'}.`:'It has no delivery date yet.',
    ...(missing(o).filter(x=>!x.includes('delivery')).length?[`Still waiting for ${and(missing(o).filter(x=>!x.includes('delivery')))}.`]:[]),
    ...(w?[`The last floor entry was on ${date(w)}.`]:[])]}
function oneLine(x){return!x.os.length?`Line ${x.l} has no feeding.`:`Line ${x.l}: ${and(x.os.map(o=>o.style||o.ocn))}. ${x.e?f(x.n)+' pieces came out today':"Today's output is not entered"}, ${f(x.a-x.b)} pieces still in the line.`}

// The orders named in a question: by OCN, PO or style. People say numbers in parts ("21 01"), so neighbours are joined.
function named(L,q){const T=q.replace(/\blines? ?[1-4]\b/g,' ').split(/[^a-z0-9]+/).filter(Boolean),R=new Set(),key=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  for(let i=0;i<T.length;i++)for(let j=i,s='';j<Math.min(T.length,i+8);j++)R.add(s+=T[j]);
  const A=L.filter(o=>[o.ocn,o.po,o.style].some(v=>key(v).length>1&&R.has(key(v))));if(A.length)return A;
  const B=L.filter(o=>String(o.style||'').toLowerCase().split(/[^a-z0-9]+/).some(w=>w.length>3&&T.includes(w)));return B.length<=5?B:[]}
export function teamMessage(t,L){const P=pending(t,L);if(!P.length)return null;
  return`Hello ${t[1]} team,\nPlease ${t[3]}:\n${P.slice(0,8).map(x=>`- ${name(x.o)}: ${f(x.n)} ${t[0]==='pack'?what(x.o):'pieces'}${x.o.ship?', delivery '+date(x.o.ship):''}`).join('\n')}${P.length>8?`\n- and ${P.length-8} more orders`:''}\nPlease enter the quantities in the Floor app, on ${t[4]}. Thank you.`}

export const QUICK=[['brief','Daily briefing','Give me the daily briefing'],['late','What is delayed','Which orders are delayed?'],['att','Needs my attention','What needs my attention?'],['lines','Lines','How are the lines?'],['ship','Next deliveries','What are the next deliveries?'],['msg','Message to a team','Write a message to the team']];
// One question in, one answer out: {lines, note, msg, teams}. L: the orders, plan: what Jira says, or null.
export function answer(text,L,plan){const q=' '+text.toLowerCase().replace(/[’']/g,'')+' ',has=r=>r.test(q),O=named(L,q),live=L.filter(open);
  if(!L.length)return{lines:['There are no orders in the app yet.']};
  if(has(/\b(message|write|tell|remind|inform)\b/)){const t=teamOf(q);if(!t)return{lines:['Which team is it for?'],teams:TEAMS.map(t=>[t[1],pending(t,O.length?O:L).length]).filter(x=>x[1]).map(x=>x[0])};
    const m=teamMessage(t,O.length?O:L);return m?{lines:[`Here is a message for ${t[1]}. I have not sent it. Copy it and send it yourself.`],msg:m}:{lines:[`${t[1]} has nothing pending now.`]}}
  if(O.length)return{lines:O.slice(0,3).flatMap(one).concat(O.length>3?[`${O.length-3} more orders have this name. Say the OCN number.`]:[])};
  if(has(/brief|summary|report|good morning|status of (the )?(floor|factory)/)){const y=dayWork(L,ago(1),'Yesterday'),t=dayWork(L,today(),'Today so far'),l=lateLines(L,plan),a=attention(L);
    return{lines:[`${live.length} ${live.length===1?'order is':'orders are'} open.`,...y,...t,l.length?`${l.length} ${l.length===1?'order is':'orders are'} behind:`:'No order is behind.',...l.slice(0,3),...(l.length>3?[`Ask "What is delayed" for the other ${l.length-3}.`]:[]),...(a.length?['Needs your attention:',...a.slice(0,3),...(a.length>3?[`Ask "What needs my attention" for the other ${a.length-3}.`]:[])]:[])]}}
  if(has(/delay|late\b|behind|stuck|urgent|slow|problem/)){const l=lateLines(L,plan);return{lines:l.length?[`${l.length} ${l.length===1?'order is':'orders are'} behind. The most urgent is first.`,...some(l,8)]:['No order is behind.'],note:'Behind means: the delivery date is past or within 7 days, no floor entry for 2 days or more, the PO or sizes are missing after 14 days, or a TNA step is late.'}}
  if(has(/attention|held|hold|approv|decide|pending for me/)){const a=attention(L);return{lines:a.length?some(a,8):['Nothing needs your attention now.']}}
  if(has(/rework|reject|quality|damage|\boil\b/)){const U=units(L),s=(k,i)=>sum(U.map(o=>sum(o[k][i])));return{lines:['In all orders so far:',`${f(s('chk',1)+s('fin',1)+sum(U.map(o=>sum(o.iRw||[]))))} pieces are in rework.`,`${f(s('chk',2)+s('fin',2))} pieces have oil.`,`${f(s('chk',3)+s('fin',3))} pieces are rejected.`]}}
  if(has(/deliver|ship|dispatch/)){const s=live.filter(o=>o.ship).sort((a,b)=>a.ship<b.ship?-1:1),n=live.length-s.length;return{lines:[...some(s.map(o=>`${date(o.ship)}: ${name(o)}, ${f(oq(o)-sum(o.pk))} ${what(o)} still to pack. Now in: ${stage(o)[0]}.`),6),...(n?[`${n} open ${n===1?'order has':'orders have'} no delivery date.`]:[])]}}
  if(has(/waiting|missing|\bpo\b|sizes?\b/)){const m=live.filter(o=>missing(o).length);return{lines:m.length?some(m.map(o=>`${name(o)} is waiting for ${and(missing(o))}.`),8):['Every open order has its PO, sizes and delivery date.']}}
  if(has(/\blines?\b/)){const n=/\blines? ?(?:number |no )?([1-4]|one|two|three|four)\b/.exec(q),k=n&&({one:1,two:2,three:3,four:4}[n[1]]||+n[1]),R=lineList(L,today());return{lines:R.filter(x=>!k||x.l===k).map(oneLine)}}
  if(has(/yesterday/))return{lines:dayWork(L,ago(1),'Yesterday')};
  if(has(/today|output|done|produc/))return{lines:dayWork(L,today(),'Today so far')};
  const t=teamOf(q);if(t){const P=pending(t,L);return{lines:P.length?[`${t[1]} has ${P.length} ${P.length===1?'order':'orders'} pending:`,...some(P.map(x=>`${name(x.o)}: ${f(x.n)} ${t[0]==='pack'?what(x.o):'pieces'}.`),8)]:[`${t[1]} has nothing pending now.`]}}
  if(has(/orders?\b|how many|list/))return{lines:[`${live.length} ${live.length===1?'order is':'orders are'} open:`,...some(live.map(o=>`${name(o)}: ${stage(o)[0]}.`),10)]};
  return{lines:['I did not understand that. Ask me about an order by its OCN or style, a line, a team, delays, deliveries, or say daily briefing.'],lost:true}}
// Numbers of orders are read digit by digit.
export const spoken=s=>s.replace(/\(?OCN ([\w-]+)\)?/g,(_,n)=>', O C N '+(/^\d+$/.test(n)?[...n].join(' '):n)+',').replace(/TNA/g,'T N A').replace(/PO\b/g,'P O').replace(/(\d),(?=\d)/g,'$1');

// h: small helpers of app.js, get(): {S, plan, me, on}
export function agentPages(h,get){
  const{esc,bt,toast,render}=h,Rec=window.SpeechRecognition||window.webkitSpeechRecognition,voice=window.speechSynthesis;let log=[],typed='',who=null,rec=null,aloud=true;try{aloud=localStorage.getItem('floor-speak')!=='0'}catch(e){}
  const hush=()=>{if(rec){const r=rec;rec=null;r.abort()}if(voice&&voice.speaking)voice.cancel()};
  // Short sentences one after another: some browsers stop in the middle of a long text.
  const say=L=>{if(!voice)return;voice.cancel();const v=voice.getVoices(),own=v.find(x=>/en[-_]IN/i.test(x.lang));L.forEach(s=>{const u=new SpeechSynthesisUtterance(spoken(s));u.lang='en-IN';if(own)u.voice=own;voice.speak(u)})};
  const first=()=>get().me.name.trim().split(/\s+/)[0];
  const ask=t=>{t=t.trim().slice(0,300);if(!t)return toast('Type or say a question first.');const{S,plan}=get(),a=answer(t,S.orders,plan);log=[...log,{q:t,...a}].slice(-12);typed='';render();if(aloud)say([a.lost?`Sorry, ${first()}.`:`Okay, ${first()}.`,...a.lines]);const e=document.querySelector('.agl>:last-child');if(e)e.scrollIntoView({block:'start'})};
  return{hush,ask:()=>ask(typed),
  page(){const{me,S}=get();if(who!==me.id){who=me.id;log=[];typed=''}
    const turn=(x,i)=>`<div class="agt"><p class="agq"><span class="sr">You: </span>${esc(x.q)}</p><div class="aga">${x.lines.map(l=>`<p>${esc(l)}</p>`).join('')}${x.msg?`<pre>${esc(x.msg)}</pre>`:''}${x.teams?`<div class="fx">${x.teams.map(t=>bt('agq',esc(t),'',`data-v="Write a message to ${esc(t)}"`)).join('')||'<p>No team has pending work.</p>'}</div>`:''}${x.note?`<p class="note">${esc(x.note)}</p>`:''}<div class="fx">${x.msg?bt('agcopy','Copy the message','p',`data-v="${i}"`):''}${voice?bt('agsay','Read it to me','',`data-v="${i}"`):''}</div></div></div>`;
    return`<div class="ag"><div class="box"><h2>Hello ${esc(first())}, I am Zua</h2><p>Ask me about the floor. I answer from the entries in this app. I change nothing and send nothing.</p><div class="fx">${QUICK.map(x=>bt('agq',x[1],'',`data-v="${x[2]}"`)).join('')}</div></div>
<div class="agl" aria-live="polite">${log.map(turn).join('')}</div>
<form id="ag" class="box agf"><label for="agi">Your question</label><div class="fx"><input id="agi" data-ag="1" maxlength="300" autocomplete="off" enterkeyhint="send" placeholder="Where is ${esc(S.orders[0]?S.orders[0].ocn:'2101')}?" value="${esc(typed)}">${bt('agask','Ask','p','type="button"')}${Rec?bt('agmic',rec?'Listening, tap to stop':'Speak','','type="button" aria-pressed="'+!!rec+'"'):''}${voice?bt('agvoice',aloud?'Voice is on':'Voice is off','',`type="button" aria-pressed="${aloud}"`):''}</div></form></div>`},
  type(v){typed=v},
  act:{agask(){ask(typed)},agq(v){ask(v)},
    agsay(v){const x=log[+v];if(!x)return;if(voice.speaking)return hush();say(x.msg?[...x.lines,...x.msg.split('\n')]:x.lines)},
    agvoice(){aloud=!aloud;if(!aloud)hush();try{localStorage.setItem('floor-speak',aloud?'1':'0')}catch(e){}render()},
    async agcopy(v){const m=log[+v].msg;try{await navigator.clipboard.writeText(m);toast('The message is copied. Paste it in WhatsApp or an email.')}catch(e){const p=document.querySelectorAll('.agl>*')[+v].querySelector('pre');getSelection().selectAllChildren(p);toast(document.execCommand('copy')?'The message is copied. Paste it in WhatsApp or an email.':'Hold the message with your finger and choose Copy.')}},
    agmic(){if(rec){hush();return render()}if(voice){voice.cancel();if(aloud)voice.speak(new SpeechSynthesisUtterance(' '))}
      const r=rec=new Rec();r.lang='en-IN';r.onresult=e=>{if(rec!==r)return;rec=null;ask(e.results[0][0].transcript)};
      r.onerror=e=>{if(rec!==r)return;rec=null;render();toast(e.error==='no-speech'?'I did not hear anything. Tap Speak and try again.':e.error==='not-allowed'||e.error==='service-not-allowed'?'The microphone is not allowed here. Allow it in the browser, or type the question.':'The microphone did not work. Type the question.')};
      r.onend=()=>{if(rec===r){rec=null;render()}};try{r.start();render()}catch(e){rec=null;render();toast('The microphone did not work. Type the question.')}}}}}
