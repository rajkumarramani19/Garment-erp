// Packs the app into one file for looking at without a server: npm run preview
import {build} from 'esbuild';
import {readFileSync as rd,writeFileSync} from 'node:fs';
const root=new URL('..',import.meta.url).pathname,r=p=>rd(root+'public/'+p,'utf8');
const js=(await build({stdin:{contents:"import './preview/stub.js';import './public/app.js';",resolveDir:root},bundle:true,format:'iife',write:false,charset:'utf8',minifyWhitespace:true})).outputFiles[0].text
  .replace('location.reload()','window.previewUpdate()')
  .replace('Entries are shared by everyone who logs in to this test.','Entries stay in this window and clear when you close it.');
const photos=JSON.stringify(Object.fromEntries(['shirts','sewing','thread','loom'].map(n=>[n,'data:image/jpeg;base64,'+rd(root+`public/login/${n}.jpg`,'base64')])));
const css=r('style.css').replace('vendor/urbanist-latin-wght-normal.woff2','data:font/woff2;base64,'+rd(root+'public/vendor/urbanist-latin-wght-normal.woff2','base64'));
const about='<meta name="claude:search" content="A preview of a garment floor tracking app with sample data. People switch between team logins, enter orders, cutting, printing, line feeding, checking, ironing and packing, and watch a dashboard with a floor map, flow chart and rings. Soft raised look in light or dark. A production tracker or ERP style tool.">';
const html=r('index.html').replace('</title>',()=>'</title>\n'+about).replace('<link rel="stylesheet" href="style.css">',()=>`<style>${css}</style>`).replace('<script src="vendor/qrcode.js"></script>',()=>`<script>${r('vendor/qrcode.js')}</script>`).replace('<script type="module" src="app.js"></script>',()=>`<script>${js.replace('login/${n}.jpg',()=>'${'+photos+'[n]}')}</script>`);
if(/src="|href="(?!data:)/.test(html.split('<script>')[0]))throw new Error('Something was not packed in.');
writeFileSync(root+'preview/floor-app-test.html',html);
