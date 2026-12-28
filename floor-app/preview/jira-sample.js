// Made-up orders in the shape Jira sends, for the preview and the tests. No real buyers.
import {ago} from '../public/rules.js';
import {START} from '../src/jira.js';
const ST={idea:['Idea','10005','new'],todo:['To Do','10006','indeterminate'],doing:['In Progress','10007','indeterminate'],done:['Done','10009','done']};
const STEPS=[['YARN PO',0,4],['LAB DIP SENT',3,4],['LAB DIP APPROVED',3,10],['FABRIC - KNITTING',6,12],['FABRIC - DYEING',14,20],['FABRIC INHOUSE',0,25],['PP SAMPLE SENT',0,22],['PP SAMPLE APPROVED',22,30],['SIZE SET',30,34],['CUTTING',34,36],['PRINTING OR EMBROIDERY',36,41],['PRODUCTION START',45,50],['PRODUCTION END OR CHECKING',50,60],['IRONING AND PACKING',60,65],['FINAL INSPECTION',65,67],['GOODS SHIP',67,68]];
export function jiraSample(){let n=0;const out=[];
  const add=(level,summary,s,start,due,parent,text)=>{const k='DEMO-'+ ++n,[name,id,key]=ST[s];out.push({id:String(n),key:k,fields:{summary,status:{name,id,statusCategory:{key}},issuetype:{hierarchyLevel:level},duedate:due,[START]:start,...(parent?{parent:{key:parent}}:{}),...(text?{description:{type:'doc',content:text.map(t=>({type:'paragraph',content:[{type:'text',text:t}]}))}}:{})}});return k};
  [['2105','Sample Buyer A','5,000',28,5],['SC-DEMO-02','Sample Buyer B','1,200',20,4],['SC-DEMO-03','Sample Buyer A','3,400',8,2]].forEach(([no,buyer,qty,gone,done])=>{
    const name=no+' / '+buyer.toUpperCase(),d=x=>ago(gone-x),e=add(1,name,'doing',d(0),d(70),null,['Buyer: '+buyer,'Fabric: 100% cotton single jersey','Order qty: '+qty,'Delivery date: see the due date']);
    STEPS.forEach(([s,a,b],i)=>{const k=add(0,s+' - '+name,i<done?'done':i===done?'doing':i===done+1?'todo':'idea',d(a),d(b),e);if(s==='SIZE SET')add(-1,'Meeting with the buyer','todo',null,null,k)});
    add(0,'PPM - '+name,'todo',null,null,null)});
  return out}
