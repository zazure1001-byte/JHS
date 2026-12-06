import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../site/app.js',import.meta.url));
const after=await import('data:text/javascript;base64,'+source.toString('base64'));
function render(app,finance,hash){
 const data={finance,spend:[],confirmed:[],school:[],qs:null}, els={};
 const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:()=>null,querySelectorAll:()=>[],toggleAttribute(){}});
 globalThis.document={addEventListener(){},querySelector:(k)=>k==='#month'||k==='#research'?null:(els[k]??=node())};
 globalThis.window={addEventListener(){},scrollTo(){}};
 globalThis.localStorage={getItem:()=>JSON.stringify(data)};
 globalThis.location={hash};
 app.mountDashboard({spending:()=>({total:null,groups:new Map(),selected:[]}),subscriptions:()=>[]},{status:'ok',items:[]});
 return els['#view'].innerHTML;
}
const a={name:'현금',date:'2026-11-01',balance:1000,invest:0};
const b={name:'합성계좌',date:'2026-12-06',balance:2000,invest:1000};
assert.match(render(after,[a,b],'#home'),/2개 계좌 · 계좌별 기준일 다름/);
assert.match(render(after,[a,b],'#home'),/3,000원/);
assert.match(render(after,[a,b],'#finance'),/2026-11-01 ~ 2026-12-06/);
assert.match(render(after,[{...a,date:b.date},b],'#home'),/잔액 기준 2026-12-06/);
assert.match(render(after,[],'#home'),/잔액 미입력/);
assert.match(render(after,[b],'#pickle/finance'),/다른 기기나 피클의 별도 브라우저에는 동기화되지 않습니다/);
assert.match(render(after,[b],'#finance'),/50.0%/);
console.log('7 checks passed: date range, totals, same day, empty, input and investment ratio.');
{
const RealDate=Date;
let clock='2026-12-31T14:59:55Z';
globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]));}};
const els={},ev={},calls=[];
const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:()=>null,querySelectorAll:()=>[],toggleAttribute(){}});
globalThis.document={visibilityState:'visible',addEventListener:(k,f)=>ev[k]=f,querySelector:(k)=>k==='#research'?null:(els[k]??=node())};
globalThis.window={addEventListener:(k,f)=>ev[k]=f,scrollTo(){}};
globalThis.localStorage={getItem:()=>null};
globalThis.location={hash:'#spend'};
after.mountDashboard({spending:(_r,m)=>{calls.push(m);return {total:null,groups:new Map(),selected:[]}},subscriptions:()=>[]},{status:'ok',items:[]});
assert.equal(calls.at(-1),'2026-12');
clock='2026-12-31T15:00:05Z'; ev.focus();
assert.equal(calls.at(-1),'2027-01');
assert.match(els['#today'].textContent,/2027.01.01/);
els['#month'].value='2026-12';els['#month'].onchange();
clock='2027-01-31T15:00:05Z';ev.visibilitychange();
assert.equal(calls.at(-1),'2026-12');
location.hash='#pickle/finance';ev.hashchange();
els['#view'].innerHTML='unsaved synthetic text';
clock='2027-02-28T15:00:05Z';ev.focus();
assert.equal(els['#view'].innerHTML,'unsaved synthetic text');
assert.match(els['#today'].textContent,/2027.03.01/);
console.log('6 checks passed: Korea month/year boundary, selected past month, and unsaved input retained.');
}
