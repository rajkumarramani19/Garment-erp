// Sends the morning email through Resend. MAIL_KEY and MAIL_TO are secrets on Cloudflare; without
// them nothing is sent. From is Resend's own address, so no domain or DNS is touched. With that
// address Resend delivers only to the mail address of the Resend account itself.
import {ago} from '../public/rules.js';
import {report,DESKS} from '../public/report.js';
import {plan} from './jira.js';
const FROM='Floor app <onboarding@resend.dev>';
export const ready=env=>!!(env.MAIL_KEY&&env.MAIL_TO);
const note=(env,by,x)=>env.DB.prepare('INSERT INTO user_log(at,by_user,what) VALUES(?,?,?)').bind(Date.now(),by,JSON.stringify({mail:x})).run();
export async function last(env){const r=await env.DB.prepare(`SELECT at,what FROM user_log WHERE what LIKE '{"mail":%' ORDER BY id DESC LIMIT 1`).first();return r?{at:r.at,...JSON.parse(r.what).mail}:null}
// The day's work that is not a floor quantity, without entries that were undone. The day is the day in India.
export async function desk(env,day){const a=Date.parse(day+'T00:00:00+05:30');
  const {results}=await env.DB.prepare(`SELECT type,COUNT(*) n,GROUP_CONCAT(DISTINCT SUBSTR(doc,3)) d FROM entries e WHERE at>=? AND at<? AND doc LIKE 'o:%' AND type IN(${DESKS.map(()=>'?').join()}) AND NOT(type='ocn' AND UPPER(json_extract(payload,'$.v'))<>SUBSTR(doc,3)) AND NOT EXISTS(SELECT 1 FROM entries u WHERE u.doc=e.doc AND u.type='undo' AND json_extract(u.payload,'$.seq')=e.seq) GROUP BY type`).bind(a,a+864e5,...DESKS).all();
  // The entry left under an old OCN number is the same change as the one under the new number.
  return results.map(r=>[r.type,r.n,r.d.split(',')])}
// day: the finished day, yesterday in India. by: 0 for the clock, or the person who asked for a test.
export async function send(env,by=0,day=ago(1)){
  const {results}=await env.DB.prepare("SELECT data FROM docs WHERE deleted=0 AND key LIKE 'o:%'").all(),orders=results.map(r=>JSON.parse(r.data)).sort((a,b)=>b.n-a.n),m=report(orders,day,await desk(env,day),await plan(env).catch(()=>null));let error='';
  // The key per day stops a second copy when the clock runs twice. Three tries on a weak connection.
  for(let i=0;i<3;i++){error='';let again=true;
    try{const r=await fetch((env.MAIL_URL||'https://api.resend.com')+'/emails',{method:'POST',headers:{Authorization:'Bearer '+env.MAIL_KEY,'Content-Type':'application/json','User-Agent':'floor-app',...(by?{}:{'Idempotency-Key':'floor-'+day})},body:JSON.stringify({from:FROM,to:env.MAIL_TO.split(',').map(s=>s.trim()).filter(Boolean),...m}),signal:AbortSignal.timeout(15000)});
      if(r.ok)break;const d=await r.json().catch(()=>({}));again=r.status>=500;error=r.status===401?'The Resend key is not right.':r.status===403?'Resend refused this address. It sends only to the mail address of the Resend account.':'Resend answered '+r.status+(d.name?' ('+d.name+')':'')+'.'}
    catch{error='Resend did not answer.'}
    if(!again)break;if(i<2)await new Promise(r=>setTimeout(r,1500))}
  await note(env,by,{day,ok:!error,...(error?{error}:{})});return{day,ok:!error,error}}
