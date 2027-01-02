// The Floor agent: answers questions from the entries in this app, on the screen and aloud.
// It works by itself, without an outside AI service: it knows the questions below and nothing else, and it changes nothing.
import {costWaits,gave,gone,jobSum,all,av,cutT,chd,fed,full,irw,lane,lanes,oq,outT,stage,sum,today,units,ago} from './rules.js';
import {dayOn,holds,lineList} from './report.js';
import {and,date,days,f,gap,lastWork,lateLines,MEANS,missing,name,open,what} from './behind.js';
export {behind} from './behind.js';
const un=s=>s.replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(n));
const some=(L,n)=>L.length>n?[...L.slice(0,n),`And ${L.length-n} more.`]:L;

const ends=(o,k)=>o.job&&o.job.end===k;
// What is still to do in each department, from the pieces that have reached it.
export const TEAMS=[
  ['cut','Cutting',/\bcut/,'cut','Cutting entry',o=>o.tq||gave(o)?0:all(o,(o,i)=>Math.max(0,o.q[i]-cutT(o,i)))],
  ['panel','Panel check',/panel/,'check panel by panel','Panel check',o=>Math.max(0,all(o,cutT)-sum(o.pOk)-sum(o.pN)-sum(o.pD))],
  ['print','Printing and embroidery',/print|embroid/,'get back from printing or embroidery','Printing or embroidery',o=>Math.max(...lanes(o).map(k=>sum(lane(o,k).sent)-sum(lane(o,k).rec)))],
  ['feed','Feeding',/feed/,'feed to the lines','Feed to line',o=>all(o,(o,i)=>Math.max(0,av(o,i)-fed(o,i)))],
  ['line','Lines',/\blines?\b|sewing|stitch/,'finish on the lines','Line output',o=>all(o,(o,i)=>fed(o,i)-outT(o,i))],
  ['chk','Checking',/check|quality/,'check','Checking',o=>ends(o,'out')?0:all(o,(o,i)=>outT(o,i)-chd(o.chk,i))],
  ['fin','Final checking',/final/,'check in final checking','Final checking',o=>ends(o,'chk')?0:all(o,(o,i)=>o.chk[0][i]-chd(o.fin,i))],
  ['iron','Ironing',/iron/,'iron','Ironing',o=>all(o,(o,i)=>o.fin[0][i]-o.irn[i]-irw(o,i))],
  ['pack','Packing',/pack/,'pack','Packing',null],
  ['back','Sending back',/send(ing)? back|sent back/,'send back to the factory','Send back to factory',o=>o.job?Math.max(0,jobSum(o).ready):0]];
const todo=(t,o)=>t[5]?sum(units([o]).map(t[5])):o.parts?all(o,full):all(o,(o,i)=>o.irn[i]-o.pk[i]);
export const pending=(t,L)=>L.filter(open).map(o=>({o,n:todo(t,o)})).filter(x=>x.n>0).sort((a,b)=>(a.o.ship||'9')<(b.o.ship||'9')?-1:1);
const teamOf=q=>/final/.test(q)?TEAMS[6]:/panel/.test(q)?TEAMS[1]:TEAMS.find(t=>t[2].test(q));


const DONE=[['cut','cut'],['jin','received cut from a factory'],['sent','sent to printing or embroidery'],['rec','received back'],['feed','fed to the lines'],['out','came off the lines'],['chk','passed checking'],['fin','passed final checking'],['irn','ironed'],['jbk','sent back to a factory']];
function dayWork(L,t,word){const U=units(L),n=k=>sum(U.map(o=>dayOn(o,k,t))),P=L.filter(o=>!o.parts),S=L.filter(o=>o.parts),pk=sum(P.map(o=>dayOn(o,'pk',t))),ps=sum(S.map(o=>dayOn(o,'pk',t)));
  const d=DONE.map(([k,w])=>[n(k),w]).filter(x=>x[0]).map(([v,w])=>`${f(v)} pieces ${w}.`);if(pk)d.push(`${f(pk)} pieces packed.`);if(ps)d.push(`${f(ps)} full sets packed.`);
  return d.length?[`${word}:`,...d]:[`${word}: no cutting, line or packing quantities are entered.`]}
function asks(L){return L.flatMap(o=>[['fab','fabric'],['rope','rope']].filter(([k])=>o[k]&&o[k].ask).map(([,w])=>`${name(o)}: a ${w} program change is waiting for approval.`).concat(costWaits(o).map(s=>`${name(o)}: the ${{f:'fabric',p:'production',t:'trims'}[s]} rates of the pre-costing are waiting for approval.`)))}
const attention=L=>[...asks(L),...holds(L,lineList(L,today()),"has not entered today's output").map(x=>un(x)+'.')];
function one(o){const w=lastWork(o),left=Math.max(0,oq(o)-gone(o)),j=o.job&&jobSum(o),t=today(),U=units([o]),u=what(o);
  return[`${name(o)}: ${f(oq(o))} ${u} ordered. Now in: ${stage(o)[0]}.`,
    ...U.map(p=>{const d=[[all(p,cutT),gave(p)?'received from the factory':'cut'],[all(p,(p,i)=>outT(p,i)),'came off the lines'],[sum(p.fin[0]),'passed final checking'],[sum(p.irn),'ironed']].filter(x=>x[0]).map(x=>f(x[0])+' '+x[1]);return(o.parts?p.name+': ':'')+(d.length?and(d)+'.':gave(p)?'no cut pieces have come yet.':'cutting has not started.')}),
    ...(j?[`This is production only work for ${o.job.f}. ${f(j.back)} pieces sent back, ${f(j.rej)} rejected pieces returned, ${f(j.left)} still with us.`,...(j.short?[`${f(j.short)} pieces came short or damaged from the factory.`]:[]),...(j.kg?[`${f(j.kg)} kg of fabric received.`]:[]),`${f(left)} of the order still to send back.`]:[`${f(sum(o.pk))} ${u} packed, ${f(left)} still to pack.`]),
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
  if(has(/outside|production only|job ?work|factory|factories/)){const J=live.filter(o=>o.job);return{lines:J.length?[`${J.length} production only ${J.length===1?'order is':'orders are'} open:`,...some(J.map(o=>{const s=jobSum(o);return`${name(o)}, for ${o.job.f}: ${f(s.back)} of ${f(oq(o))} sent back, ${f(s.left)} still with us. Now in: ${stage(o)[0]}.`}),8)]:['There are no open production only orders.']}}
  if(has(/delay|late\b|behind|stuck|urgent|slow|problem/)){const l=lateLines(L,plan);return{lines:l.length?[`${l.length} ${l.length===1?'order is':'orders are'} behind. The most urgent is first.`,...some(l,8)]:['No order is behind.'],note:MEANS}}
  if(has(/attention|held|hold|approv|decide|pending for me/)){const a=attention(L);return{lines:a.length?some(a,8):['Nothing needs your attention now.']}}
  if(has(/rework|reject|quality|damage|\boil\b/)){const U=units(L),s=(k,i)=>sum(U.map(o=>sum(o[k][i])));return{lines:['In all orders so far:',`${f(s('chk',1)+s('fin',1)+sum(U.map(o=>sum(o.iRw||[]))))} pieces are in rework.`,`${f(s('chk',2)+s('fin',2))} pieces have oil.`,`${f(s('chk',3)+s('fin',3))} pieces are rejected.`]}}
  if(has(/deliver|ship|dispatch/)){const s=live.filter(o=>o.ship).sort((a,b)=>a.ship<b.ship?-1:1),n=live.length-s.length;return{lines:[...some(s.map(o=>`${date(o.ship)}: ${name(o)}, ${f(oq(o)-gone(o))} ${what(o)} still to ${o.job?'send back':'pack'}. Now in: ${stage(o)[0]}.`),6),...(n?[`${n} open ${n===1?'order has':'orders have'} no delivery date.`]:[])]}}
  if(has(/waiting|missing|\bpo\b|sizes?\b/)){const m=live.filter(o=>missing(o).length);return{lines:m.length?some(m.map(o=>`${name(o)} is waiting for ${and(missing(o))}.`),8):['Every open order has its PO, sizes and delivery date.']}}
  if(has(/\blines?\b/)){const n=/\blines? ?(?:number |no )?([1-4]|one|two|three|four)\b/.exec(q),k=n&&({one:1,two:2,three:3,four:4}[n[1]]||+n[1]),R=lineList(L,today());return{lines:R.filter(x=>!k||x.l===k).map(oneLine)}}
  if(has(/yesterday/))return{lines:dayWork(L,ago(1),'Yesterday')};
  if(has(/today|output|done|produc/))return{lines:dayWork(L,today(),'Today so far')};
  const t=teamOf(q);if(t){const P=pending(t,L);return{lines:P.length?[`${t[1]} has ${P.length} ${P.length===1?'order':'orders'} pending:`,...some(P.map(x=>`${name(x.o)}: ${f(x.n)} ${t[0]==='pack'?what(x.o):'pieces'}.`),8)]:[`${t[1]} has nothing pending now.`]}}
  if(has(/orders?\b|how many|list/))return{lines:[`${live.length} ${live.length===1?'order is':'orders are'} open:`,...some(live.map(o=>`${name(o)}: ${stage(o)[0]}.`),10)]};
  return{lines:['I did not understand that. Ask me about an order by its OCN or style, a line, a team, delays, deliveries, or say daily briefing.'],lost:true}}
// Numbers of orders are read digit by digit.
export const spoken=s=>s.replace(/\(?OCN ([\w-]+)\)?/g,(_,n)=>', O C N '+(/^\d+$/.test(n)?[...n].join(' '):n)+',').replace(/TNA/g,'T N A').replace(/PO\b/g,'P O').replace(/(\d),(?=\d)/g,'$1');

// The star and its panel. They sit outside the page, so a page change does not touch them.
// h: small helpers of app.js, get(): {S, plan, me}
export function agentPages(h,get){
  const{esc,bt,toast,load}=h,Rec=window.SpeechRecognition||window.webkitSpeechRecognition,voice=window.speechSynthesis,$=q=>box.querySelector(q);
  const saved=k=>{try{return localStorage.getItem(k)!=='0'}catch(e){return true}},keep=(k,v)=>{try{localStorage.setItem(k,v?'1':'0')}catch(e){}};
  let log=[],typed='',who=null,rec=null,aloud=saved('floor-speak'),roam=saved('floor-star'),open=false,on=false;
  const box=document.createElement('div');box.id='zua';box.hidden=true;document.body.append(box);
  const STAR='<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="zg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffe89a"/><stop offset="1" stop-color="#f7b21b"/></linearGradient></defs><path d="M32 6 39.6 22.6 57.7 24.7 44.3 37 47.9 54.9 32 45.9 16.1 54.9 19.7 37 6.3 24.7 24.4 22.6Z" fill="url(#zg)" stroke="#d98e04" stroke-width="3" stroke-linejoin="round"/><g class="ze" fill="#4a3200"><circle cx="26.5" cy="31" r="2.6"/><circle cx="37.5" cy="31" r="2.6"/></g><path d="M27.5 37q4.5 4 9 0" fill="none" stroke="#4a3200" stroke-width="2.2" stroke-linecap="round"/></svg>';
  box.innerHTML=`<button type="button" class="zs" data-a="zopen" aria-label="Ask Zua" aria-haspopup="dialog"><i>${STAR}</i><span>Zua</span></button><section class="zp" role="dialog" aria-label="Zua" hidden></section>`;
  const star=$('.zs'),pane=$('.zp');
  const hush=()=>{if(rec){const r=rec;rec=null;r.abort()}if(voice&&voice.speaking)voice.cancel()};
  // Short sentences one after another: some browsers stop in the middle of a long text.
  const say=L=>{if(!voice)return;voice.cancel();const v=voice.getVoices(),own=v.find(x=>/en[-_]IN/i.test(x.lang));L.forEach(s=>{const u=new SpeechSynthesisUtterance(spoken(s));u.lang='en-IN';if(own)u.voice=own;voice.speak(u)})};
  const first=()=>get().me.name.trim().split(/\s+/)[0];
  const turn=(x,i)=>`<div class="agt"><p class="agq"><span class="sr">You: </span>${esc(x.q)}</p><div class="aga">${x.lines.map(l=>`<p>${esc(l)}</p>`).join('')}${x.msg?`<pre>${esc(x.msg)}</pre>`:''}${x.teams?`<div class="fx">${x.teams.map(t=>bt('agq',esc(t),'',`data-v="Write a message to ${esc(t)}"`)).join('')||'<p>No team has pending work.</p>'}</div>`:''}${x.note?`<p class="note">${esc(x.note)}</p>`:''}<div class="fx">${x.msg?bt('agcopy','Copy the message','p',`data-v="${i}"`):''}${voice?bt('agsay','Read it to me','',`data-v="${i}"`):''}</div></div></div>`;
  function draw(){const{S}=get();pane.innerHTML=`<header><i>${STAR}</i><h2>Zua</h2>${bt('zclose','Close','','type="button"')}</header>
<div class="agl" aria-live="polite"><div class="aga"><p><b>Hello ${esc(first())}, I am Zua.</b></p><p>Ask me about the floor. I answer from the entries in this app. I change nothing and send nothing.</p><div class="fx">${QUICK.map(x=>bt('agq',x[1],'',`data-v="${x[2]}"`)).join('')}</div>${matchMedia('(prefers-reduced-motion:reduce)').matches?'':`<div class="fx">${bt('zroam',roam?'Star: moves around':'Star: stays still','',`aria-pressed="${roam}"`)}</div>`}</div>${log.map(turn).join('')}</div>
<form id="ag"><label for="agi" class="sr">Your question</label><input id="agi" data-ag="1" maxlength="300" autocomplete="off" enterkeyhint="send" placeholder="Where is ${esc(S.orders[0]?S.orders[0].ocn:'2101')}?" value="${esc(typed)}"><div class="fx">${bt('agask','Ask','p','type="button"')}${Rec?bt('agmic',rec?'Listening, tap to stop':'Speak','','type="button" aria-pressed="'+!!rec+'"'):''}${voice?bt('agvoice',aloud?'Voice is on':'Voice is off','',`type="button" aria-pressed="${aloud}"`):''}</div></form>`;
    if(log.length){const l=$('.agl'),e=l.lastElementChild;l.scrollTop=e.offsetTop-l.offsetTop-8}}
  const ask=t=>{t=t.trim().slice(0,300);if(!t)return toast('Type or say a question first.');const{S,plan}=get(),a=answer(t,S.orders,plan);log=[...log,{q:t,...a}].slice(-12);typed='';draw();if(aloud)say([a.lost?`Sorry, ${first()}.`:`Okay, ${first()}.`,...a.lines])};
  const close=()=>{if(!open)return;open=false;hush();pane.hidden=true;star.hidden=false;place(0);star.focus({preventScroll:true})};
  // ----- the star goes here and there. It looks for a free place and keeps off buttons and boxes.
  const still=()=>!roam||matchMedia('(prefers-reduced-motion:reduce)').matches,W=64,H=80;let pos=null,near=false,step=0;
  const cost=(x,y)=>{let n=0;for(const[a,b]of[[8,8],[56,8],[32,36],[8,72],[56,72]]){const e=document.elementsFromPoint(x+a,y+b).find(e=>!box.contains(e));if(!e)continue;if(e.closest('button,a,input,select,textarea,label,.dock,#upd,.sav,.drop'))n+=9;else if([...e.childNodes].some(c=>c.nodeType===3&&c.data.trim()))n+=2}return n};
  function spot(){const w=document.documentElement.clientWidth,h=innerHeight,x1=w-W-10,y0=90,y1=h-H-104;let best=null;
    if(still())return{x:x1,y:Math.max(y0,y1)};
    for(let i=0;i<30;i++){const x=10+Math.random()*(x1-10),y=y0+Math.random()*Math.max(1,y1-y0),far=pos?Math.hypot(x-pos.x,y-pos.y):999,c=cost(x,y)+(far<150?4:0);if(!best||c<best.c)best={x,y,c};if(!c)break}return best}
  const place=ms=>{pos=spot();star.style.transition=ms?`translate ${ms}ms ease-in-out,opacity .5s,scale .5s`:'opacity .5s,scale .5s';star.style.translate=`${pos.x}px ${pos.y}px`};
  const away=v=>star.classList.toggle('away',v),typing=()=>{const e=document.activeElement;return e&&!box.contains(e)&&e.matches('input:not([type=file]),textarea,select')};
  const idle=()=>!on||open||document.hidden||near||star.matches(':focus-visible')||document.documentElement.classList.contains('loading');
  // One time it glides, the next time it goes away and comes back somewhere else.
  setInterval(()=>{if(idle()||still()||typing())return;if(step++%2)place(3200);else{away(true);setTimeout(()=>{place(0);setTimeout(()=>{if(!typing())away(false)},250)},700)}},7000);
  // It waits when the mouse comes near, hides while someone types, and moves off a button after scrolling.
  addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||!on||open)return;const r=star.getBoundingClientRect(),n=Math.hypot(e.clientX-r.x-W/2,e.clientY-r.y-H/2)<110;if(n&&!near){star.style.transition='opacity .5s,scale .5s';star.style.translate=`${r.x}px ${r.y}px`;pos={x:r.x,y:r.y}}near=n},{passive:true});
  document.addEventListener('focusin',()=>away(typing()));document.addEventListener('focusout',()=>setTimeout(()=>away(typing()),50));
  let sc;const settle=()=>{clearTimeout(sc);sc=setTimeout(()=>{if(!idle()&&pos&&(still()||cost(pos.x,pos.y)>8||pos.x>document.documentElement.clientWidth-W||pos.y>innerHeight-H))place(900)},350)};addEventListener('scroll',settle,{passive:true});addEventListener('resize',settle);
  addEventListener('keydown',e=>{if(e.key==='Escape'&&open)close()});addEventListener('popstate',close);
  return{ask:()=>ask(typed),type(v){typed=v},
  // Called at each drawing of a page: v is true only for the Owner 1 login.
  show(v){const id=v?get().me.id:null;if(id!==who){who=id;log=[];typed='';open=false;pane.hidden=true;pane.innerHTML='';star.hidden=false;hush()}if(v===on)return;on=v;box.hidden=!v;if(v){away(false);setTimeout(()=>place(0),0)}},
  act:{zopen(){load();open=true;star.hidden=true;pane.hidden=false;near=false;draw();if(matchMedia('(pointer:fine)').matches)$('#agi').focus({preventScroll:true})},zclose:close,
    zroam(){roam=!roam;keep('floor-star',roam);draw()},
    agask(){ask(typed)},agq(v){ask(v)},
    agsay(v){const x=log[+v];if(!x)return;if(voice.speaking)return hush();say(x.msg?[...x.lines,...x.msg.split('\n')]:x.lines)},
    agvoice(){aloud=!aloud;if(!aloud)hush();keep('floor-speak',aloud);draw()},
    async agcopy(v){const ok='The message is copied. Paste it in WhatsApp or an email.';try{await navigator.clipboard.writeText(log[+v].msg);toast(ok)}catch(e){getSelection().selectAllChildren(box.querySelectorAll('.agt')[+v].querySelector('pre'));toast(document.execCommand('copy')?ok:'Hold the message with your finger and choose Copy.')}},
    agmic(){if(rec){hush();return draw()}if(voice){voice.cancel();if(aloud)voice.speak(new SpeechSynthesisUtterance(' '))}
      const r=rec=new Rec();r.lang='en-IN';r.onresult=e=>{if(rec!==r)return;rec=null;ask(e.results[0][0].transcript)};
      r.onerror=e=>{if(rec!==r)return;rec=null;draw();toast(e.error==='no-speech'?'I did not hear anything. Tap Speak and try again.':e.error==='not-allowed'||e.error==='service-not-allowed'?'The microphone is not allowed here. Allow it in the browser, or type the question.':'The microphone did not work. Type the question.')};
      r.onend=()=>{if(rec===r){rec=null;draw()}};try{r.start();draw()}catch(e){rec=null;draw();toast('The microphone did not work. Type the question.')}}}}}
