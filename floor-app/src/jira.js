// Reads the order plan from Jira. It only ever reads: there is no code here that
// can change anything in Jira. The key stays on the server.
// Settings: JIRA_URL (https://<site>.atlassian.net, or https://api.atlassian.com/ex/jira/<cloud id>
// for a key with limited rights), JIRA_USER, JIRA_TOKEN, JIRA_PROJECT.
export const START='customfield_10015'; // "Start date" on this Jira site
const FIELDS=['summary','status','issuetype','duedate','parent','description',START];
const KEEP=60e3,PAGES=20;

// Jira sends long text as a tree. Only the words and line breaks are needed.
const words=n=>!n?'':typeof n==='string'?n:n.type==='text'?n.text||'':n.type==='hardBreak'?'\n':(n.content||[]).map(words).join('')+(['paragraph','heading','listItem'].includes(n.type)?'\n':'');
const fact=(t,k)=>(t.match(new RegExp('^\\s*'+k+'\\s*:\\s*(.+)$','im'))||[])[1]?.trim()||'';
const CAT={new:0,indeterminate:1,done:2};

// Jira's flat list turned into orders with their steps.
export function shape(issues){
  const st=i=>{const s=i.fields.status||{};return{status:s.name||'',cat:s.statusCategory?.key||'new'}};
  const base=i=>({key:i.key,name:(i.fields.summary||'').trim(),...st(i),start:i.fields[START]||'',due:i.fields.duedate||''});
  const orders=issues.filter(i=>i.fields.issuetype?.hierarchyLevel===1).map(i=>{const t=words(i.fields.description),b=base(i);
    return{...b,no:b.name.split(' / ')[0].trim(),buyer:fact(t,'Buyer')||b.name.split(' / ')[1]?.trim()||'',fabric:fact(t,'Fabric'),qty:fact(t,'Order qty'),steps:[]}});
  const byKey=new Map(orders.map(o=>[o.key,o])),steps=new Map(),loose=[];
  issues.filter(i=>i.fields.issuetype?.hierarchyLevel===0).forEach(i=>{
    const s={...base(i),subs:[]},n=s.name.toLowerCase();
    // A step nobody linked to its order still belongs to it when it ends with the order's name.
    const o=byKey.get(i.fields.parent?.key)||orders.find(o=>o.name&&n.endsWith(o.name.toLowerCase()));
    if(o&&n.endsWith(o.name.toLowerCase()))s.name=s.name.slice(0,-o.name.length).replace(/[\s\-–:]+$/,'')||s.name;
    steps.set(s.key,s);(o?o.steps:loose).push(s)});
  issues.filter(i=>i.fields.issuetype?.hierarchyLevel===-1).forEach(i=>{const{key,name,status,cat}=base(i);steps.get(i.fields.parent?.key)?.subs.push({key,name,status,cat})});
  const far=s=>s.due||'9999';
  for(const l of [loose,...orders.map(o=>o.steps)])l.sort((a,b)=>far(a)<far(b)?-1:far(a)>far(b)?1:a.start<b.start?-1:a.start>b.start?1:0);
  orders.sort((a,b)=>far(a)<far(b)?-1:far(a)>far(b)?1:a.name<b.name?-1:1);
  // The statuses in use, in the order work moves through them.
  const cols=new Map();issues.filter(i=>i.fields.issuetype?.hierarchyLevel===0).forEach(i=>{const s=i.fields.status;if(s)cols.set(s.name,[CAT[s.statusCategory?.key]??0,+s.id||0])});
  return{orders,loose,cols:[...cols].sort((a,b)=>a[1][0]-b[1][0]||a[1][1]-b[1][1]).map(c=>c[0])}}

export class JiraError extends Error{}
async function read(env){
  const issues=[],keys=['Basic '+btoa(env.JIRA_USER+':'+env.JIRA_TOKEN),'Bearer '+env.JIRA_TOKEN];let next='';
  for(let i=0;i<PAGES;i++){
    const q=new URLSearchParams({jql:`project = "${env.JIRA_PROJECT.replace(/[^\w-]/g,'')}" ORDER BY key ASC`,fields:FIELDS.join(','),maxResults:'100',...(next?{nextPageToken:next}:{})});
    // Some kinds of key are sent with the login, others alone. The first that works is used.
    let r;const ask=key=>fetch(`${env.JIRA_URL.replace(/\/+$/,'')}/rest/api/3/search/jql?${q}`,{headers:{Authorization:key,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(10000)});
    try{r=await ask(keys[0]);if(r.status===401&&keys[1]){keys.shift();r=await ask(keys[0])}}
    catch{throw new JiraError('Jira is not answering now. Try again in a few minutes.')}
    if(r.status===401||r.status===403)throw new JiraError('Jira did not accept the key. It may have run out and need renewing.');
    if(!r.ok)throw new JiraError('Jira is not answering now. Try again in a few minutes.');
    const d=await r.json().catch(()=>null);if(!Array.isArray(d?.issues))throw new JiraError('Jira sent an answer the app could not read.');
    issues.push(...d.issues);next=d.nextPageToken;if(!next)return shape(issues)}
  throw new JiraError('There are too many steps in Jira to show here.')}

// Kept for a minute, so many phones looking at once do not each ask Jira.
let kept=null;
export async function plan(env){
  if(!env.JIRA_URL||!env.JIRA_USER||!env.JIRA_TOKEN||!env.JIRA_PROJECT)return{connected:false};
  if(kept&&Date.now()-kept.at<KEEP)return kept;
  try{return kept={connected:true,at:Date.now(),...await read(env)}}
  catch(e){if(!(e instanceof JiraError))throw e;
    // Better the last good copy, marked as old, than nothing.
    if(kept)return{...kept,old:e.message};throw e}}
