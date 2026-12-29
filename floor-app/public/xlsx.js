// Reads and writes simple Excel files (.xlsx) in the browser, without any other library.
const dec=new TextDecoder(),enc=new TextEncoder();
async function unzip(buf){const b=new Uint8Array(buf),v=new DataView(buf),F=new Map();let e=b.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('not a zip');
  let p=v.getUint32(e+16,true);for(let n=v.getUint16(e+10,true);n>0;n--){const nl=v.getUint16(p+28,true),at=v.getUint32(p+42,true),size=v.getUint32(p+20,true),how=v.getUint16(p+10,true);
    const s=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true);F.set(dec.decode(b.subarray(p+46,p+46+nl)),{d:b.subarray(s,s+size),how});p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true)}
  return async name=>{const f=F.get(name);if(!f)return null;if(!f.how)return dec.decode(f.d);return new Response(new Blob([f.d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()}}
const xml=s=>new DOMParser().parseFromString(s,'text/xml'),tags=(d,t)=>[...d.getElementsByTagNameNS('*',t)];
const colNo=r=>{let n=0;for(const c of r.replace(/\d/g,''))n=n*26+c.charCodeAt(0)-64;return n-1};
// Gives a function that reads one sheet by its name as rows of cells, and the sheet names.
export async function readXlsx(buf){
  const get=await unzip(buf),wb=await get('xl/workbook.xml');if(!wb)throw new Error('not Excel');
  const rel=new Map(tags(xml(await get('xl/_rels/workbook.xml.rels')),'Relationship').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')])),ss=await get('xl/sharedStrings.xml');
  const txt=e=>tags(e,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join(''),S=ss?tags(xml(ss),'si').map(txt):[];
  const L=tags(xml(wb),'sheet').map(s=>({name:s.getAttribute('name'),path:rel.get([...s.attributes].find(a=>a.localName==='id'&&a.prefix)?.value)}));
  return{names:L.map(s=>s.name),async sheet(name){const s=L.find(s=>s.name===name);if(!s||!s.path)return[];const t=await get(s.path[0]==='/'?s.path.slice(1):'xl/'+s.path);if(!t)return[];const R=[];
    for(const c of tags(xml(t),'c')){const ref=c.getAttribute('r');if(!ref)continue;const y=+ref.replace(/\D/g,'')-1,k=c.getAttribute('t'),v=tags(c,'v')[0]?.textContent;
      (R[y]=R[y]||[])[colNo(ref)]=k==='inlineStr'?txt(c):v==null||k==='e'?'':k==='s'?S[+v]??'':k==='str'?v:k==='b'?v==='1':v===''?'':+v}
    return Array.from(R,r=>r?Array.from(r,x=>x??''):[])}}}
const CRC=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^n>>>1:n>>>1;return n>>>0}),crc=b=>{let c=~0;for(const x of b)c=CRC[(c^x)&255]^c>>>8;return~c>>>0};
const X=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt()+';');
const colName=n=>{let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s};
// sheets: [{name, rows: [[cell]], wide: [column widths]}]. A cell is a text, a number, or {b: value} for bold.
export function writeXlsx(sheets){
  const head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',M='http://schemas.openxmlformats.org/spreadsheetml/2006/main',O='http://schemas.openxmlformats.org/officeDocument/2006/relationships',P='http://schemas.openxmlformats.org/package/2006/';
  const F=[['[Content_Types].xml',`<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels',`<Relationships xmlns="${P}relationships"><Relationship Id="r1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml',`<workbook xmlns="${M}" xmlns:r="${O}"><sheets>${sheets.map((s,i)=>`<sheet name="${X(s.name).slice(0,31)}" sheetId="${i+1}" r:id="r${i+1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels',`<Relationships xmlns="${P}relationships">${sheets.map((_,i)=>`<Relationship Id="r${i+1}" Type="${O}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="s" Type="${O}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml',`<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf fontId="1" applyFont="1" xfId="0"/></cellXfs></styleSheet>`],
    ...sheets.map((s,i)=>[`xl/worksheets/sheet${i+1}.xml`,`<worksheet xmlns="${M}">${s.wide?`<cols>${s.wide.map((w,k)=>`<col min="${k+1}" max="${k+1}" width="${w}" customWidth="1"/>`).join('')}</cols>`:''}<sheetData>${s.rows.map((r,y)=>`<row r="${y+1}">${r.map((c,x)=>{const b=c&&typeof c==='object',v=b?c.b:c,at=`r="${colName(x)}${y+1}"${b?' s="1"':''}`;return v===''||v==null?'':typeof v==='number'?`<c ${at}><v>${v}</v></c>`:`<c ${at} t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`}).join('')}</row>`).join('')}</sheetData></worksheet>`])];
  const out=[],dir=[];let at=0;
  for(const[n,t]of F){const nb=enc.encode(n),d=enc.encode(head+t),h=new DataView(new ArrayBuffer(26)),m=new DataView(new ArrayBuffer(14));
    // The same 26 bytes stand before the file and in the list at the end: version, method (stored), date, check sum, sizes.
    h.setUint16(0,20,true);h.setUint16(8,0x21,true);h.setUint32(10,crc(d),true);h.setUint32(14,d.length,true);h.setUint32(18,d.length,true);h.setUint16(22,nb.length,true);m.setUint32(10,at,true);
    const same=new Uint8Array(h.buffer),own=[Uint8Array.of(80,75,3,4),same,nb,d];out.push(...own);dir.push(Uint8Array.of(80,75,1,2,20,0),same,new Uint8Array(m.buffer),nb);at+=own.reduce((a,x)=>a+x.length,0)}
  const dl=dir.reduce((a,x)=>a+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,F.length,true);e.setUint16(10,F.length,true);e.setUint32(12,dl,true);e.setUint32(16,at,true);
  return new Blob([...out,...dir,new Uint8Array(e.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
