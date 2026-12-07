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

{
 const RealDate=Date;
 let clock='2027-01-07T08:59:00Z';
 globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]));}};
 const els={},ev={},inner={};
 const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:k=>(inner[k]??=node()),querySelectorAll:()=>[],toggleAttribute(){}});
 globalThis.document={visibilityState:'visible',addEventListener:(k,f)=>ev[k]=f,querySelector:k=>['#month','#research'].includes(k)?null:(els[k]??=node())};
 globalThis.window={addEventListener:(k,f)=>ev[k]=f,scrollTo(){}};
 globalThis.localStorage={getItem:()=>null};
 globalThis.location={hash:'#home'};
 const items=[{"url":"https://physics.jnu.ac.kr/bbs/physics/2148/1061460/artclView.do","deadline":"2027-01-07","kind":"장학","title":"2027학년도 1학기 국가장학금 1차신청안내"},{"url":"https://physics.jnu.ac.kr/bbs/physics/2140/1061383/artclView.do","deadline":"2027-01-07","kind":"학사","title":"2027학년도 1학기 국가장학금 1차 신청 안내 (지방 국립대학 신입생 등록금 전액 지원"}];
 items.push({url:'https://example.com/notice/123/view',deadline:'2027-01-14',kind:'학사',title:'시간 없는 테스트 기한'});
 after.mountDashboard({spending:()=>({total:null,groups:new Map(),selected:[]}),subscriptions:()=>[]},{status:'ok',items});
 const home=()=>els['#view'].innerHTML;
 assert.equal((home().match(/class="agenda-item"/g)||[]).length,2);
 assert.match(home(),/1월 7일 18:00 \(한국시간\)/);
 assert.doesNotMatch(home(),/신청한 경우/);
 clock='2027-01-07T09:00:00Z';ev.focus();
 assert.doesNotMatch(home(),/1월 7일 18:00/);
 assert.match(home(),/1월 14일 18:00 \(한국시간\)/);
 assert.match(home(),/신청한 경우 · 서류·가구원 동의/);
 assert.match(home(),/시간 미확인/);
 location.hash='#school';ev.hashchange();
 const records=()=>inner['#notice-list'].innerHTML;
 assert.equal(inner['#notice-count'].textContent,'2건');
 assert.match(records(),/한국장학재단 원문/);
 for(const r of items.slice(0,2))assert.ok(records().includes(r.url));
 assert.match(records(),/신청 마감됨/);
 assert.doesNotMatch(records(),/동의 마감됨/);
 inner['#notice-search'].value='국가장학금';
 inner['#notice-search'].oninput({target:inner['#notice-search']});
 assert.equal(inner['#notice-count'].textContent,'1건');
 clock='2027-01-14T08:59:00Z';ev.focus();
 assert.match(records(),/동의 마감</);
 clock='2027-01-14T09:01:00Z';ev.visibilitychange();
 assert.match(records(),/동의 마감됨/);
 assert.equal(inner['#notice-search'].value,'국가장학금');
 location.hash='#home';ev.hashchange();
 assert.doesNotMatch(home(),/신청한 경우/);
 assert.match(home(),/시간 없는 테스트 기한/);
 clock='2027-01-14T15:01:00Z';ev.focus();
 assert.doesNotMatch(home(),/시간 없는 테스트 기한/);
 globalThis.Date=RealDate;
 console.log('20 checks passed: one program, exact KST cutoffs, conditional documents, date-only notice and retained search.');
}

{
 const routeNow='#pickle/spend', key='JHS:dashboard:v1';
 const rec={key:'existing',account:'테스트 카드',date:'2026-12-06',type:'구매',merchant:'기존 거래',category:'기타',amount:1000};
 const els={}, inner={}, events={}, storage={spend:[rec],finance:[],confirmed:[],school:[],qs:null};
 let saved=JSON.stringify(storage);
 const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:k=>(inner[k]??=node()),querySelectorAll:()=>[],toggleAttribute(){}});
 globalThis.document={addEventListener(){},querySelector:k=>(k==='#month'||(k==='#research'&&location.hash!=='#pickle/qs'))?null:(els[k]??=node())};
 globalThis.window={addEventListener:(k,f)=>events[k]=f,scrollTo(){}};
 globalThis.localStorage={getItem:()=>saved,setItem:(_k,v)=>{saved=v}};
 globalThis.location={hash:routeNow};
 const PreviousFormData=globalThis.FormData;
 globalThis.FormData=class {constructor(form){this.fields=form.fields||{};} [Symbol.iterator](){return Object.entries(this.fields)[Symbol.iterator]();}};
 after.mountDashboard({spending:()=>({total:null,groups:new Map(),selected:[]}),subscriptions:()=>[]},{status:'ok',items:[]});
 inner['#edit-record'].onchange({target:{value:rec.key}});
 const form=inner['#entry-form'];
 const draft={account:rec.account,date:rec.date,type:rec.type,merchant:rec.merchant,category:rec.category,amount:'1200'};
 form.fields=draft;
 const saveCurrent=()=>form.onsubmit({preventDefault(){}});
 const setOther=(changes,fire=false)=>{saved=JSON.stringify({...JSON.parse(saved),...changes});if(fire)events.storage({key,newValue:saved})};
 const other={...rec,amount:1100};
 setOther({spend:[other]},true);
 saveCurrent();
 assert.equal(JSON.parse(saved).spend[0].amount,1100,'keeps newer amount from another tab');
 assert.equal(form.fields.amount,'1200','keeps draft for review');
 assert.match(inner['#form-feedback'].textContent,/다른 탭/);
 inner['#edit-record'].onchange({target:{value:rec.key}});
 setOther({finance:[{key:'test-account',name:'별도 계좌',date:rec.date,balance:3000,invest:0}]});
 saveCurrent();
 assert.equal(JSON.parse(saved).spend[0].amount,1200,'allows same record when only another section changed');
 assert.equal(JSON.parse(saved).finance[0].balance,3000,'keeps latest storage when event has not arrived');
 setOther({spend:[]},true);
 saveCurrent();
 assert.equal(JSON.parse(saved).spend.length,0,'does not restore a deleted record');
 location.hash='#pickle/finance'; events.hashchange();
 const financeDraft={name:'별도 계좌',date:rec.date,balance:'3500',invest:'0'};
 form.fields=financeDraft;
 setOther({finance:[{key:'test-account',name:'별도 계좌',date:rec.date,balance:3200,invest:0}]},true);
 saveCurrent();
 assert.equal(JSON.parse(saved).finance[0].balance,3200,'same-name finance entry from another tab is not replaced');
 assert.match(inner['#form-feedback'].textContent,/다른 탭/);
 location.hash='#pickle/qs'; events.hashchange();
 const qs=els['#research'];
 qs.fields={strategy:'테스트 전략',date:rec.date,start:'2026-01-01',end:'2026-12-05',result:'초안',status:'검증 완료'};
 setOther({qs:{...qs.fields,result:'다른 탭 최신 기록'}});
 qs.onsubmit({preventDefault(){}});
 assert.equal(JSON.parse(saved).qs.result,'다른 탭 최신 기록','prevents research overwrite before storage event');
 assert.match(inner['#form-feedback'].textContent,/다른 탭/);
 saved='{"finance":null}';
 qs.onsubmit({preventDefault(){}});
 assert.equal(saved,'{"finance":null}','does not overwrite invalid stored records');
 assert.match(inner['#form-feedback'].textContent,/읽을 수 없어/);
 globalThis.FormData=PreviousFormData;
 console.log('12 checks passed: cross-tab conflicts, preserved draft, independent writes, deleted and unreadable records.');
}

{
 const source=await readFile(new URL('../site/data.js',import.meta.url));
 const model=await import('data:text/javascript;base64,'+source.toString('base64'));
 const els={}, inner={};
 let saved=JSON.stringify({spend:[]});
 const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:k=>(inner[k]??=node()),querySelectorAll:()=>[],toggleAttribute(){}});
 globalThis.document={addEventListener(){},querySelector:k=>['#month','#research'].includes(k)?null:(els[k]??=node())};
 globalThis.window={addEventListener(){},scrollTo(){}};
 globalThis.localStorage={getItem:()=>saved,setItem:(_k,v)=>{saved=v}};
 globalThis.location={hash:'#pickle/spend'};
 const PreviousFormData=globalThis.FormData;
 globalThis.FormData=class {constructor(form){this.fields=form.fields||{};} [Symbol.iterator](){return Object.entries(this.fields)[Symbol.iterator]();}};
 after.mountDashboard(model,{status:'ok',items:[]});
 const form=inner['#entry-form'];
 const draft={account:'Test Card',date:'2026-12-06',type:'구매',merchant:'테스트 매장',category:'도서',amount:'17000'};
 const list=()=>JSON.parse(saved).spend;
 const total=()=>model.spending(list(),'2026-12').total;
 const save=(submitter)=>form.onsubmit({preventDefault(){},submitter});
 const edit=value=>inner['#edit-record'].onchange({target:{value}});
 form.fields={...draft};
 save();
 assert.equal(total(),17000);
 edit('');
 form.fields={...draft,account:'test   card',category:'기타'};
 save();
 assert.equal(list().length,1,'exact economic duplicate is not silently saved');
 assert.equal(total(),17000);
 const warning=inner['#form-feedback'],confirm=inner['#confirm-duplicate'];
 assert.match(warning.textContent,/같은 기록이 1건/);
 assert.equal(confirm.hidden,false);
 assert.equal(form.fields.amount,'17000');
 save();
 assert.equal(list().length,1,'ordinary save remains blocked even after warning');
 form.fields.category='도서';form.oninput();
 assert.equal(confirm.hidden,true);
 save();
 save(confirm);
 assert.equal(list().length,2,'explicit confirmation allows separate purchases');
 assert.equal(total(),34000);
 edit(list()[1].key);
 form.fields={...draft};
 save();
 assert.equal(list().length,2,'editing an existing matching purchase is allowed');
 edit('');
 form.fields={...draft,type:'환불'};
 save();
 assert.equal(list().length,3,'same amount refund is not a purchase duplicate');
 assert.equal(total(),17000);
 edit('');
 form.fields={...draft};
 save();
 const next={...list()[0],key:'other-tab'};
 saved=JSON.stringify({...JSON.parse(saved),spend:[...list(),next]});
 save(confirm);
 assert.equal(list().length,4,'new match after warning requires fresh confirmation');
 assert.match(warning.textContent,/같은 기록이 3건/);
 globalThis.FormData=PreviousFormData;
 console.log('15 checks passed: duplicate warning, persistent draft, explicit separate purchase, refund distinction and fresh confirmation.');
 const months=['2026-11-06','2026-12-06'];
 const two=months.map((date,i)=>({...draft,key:'monthly-'+i,amount:12000,date}));
 const sameDay={...two[1],key:'monthly-separate-purchase'};
 const cases=[...two,sameDay];
 assert.equal(model.subscriptions(two,[])[0]?.next,'2027-01-06','baseline monthly estimate');
 assert.equal(model.subscriptions(cases,[])[0]?.next,'2027-01-06','same-day separate purchase does not displace prior month');
 assert.equal(model.subscriptions(cases,[])[0]?.confirmed,false);
 assert.equal(model.spending(cases,'2026-12').selected.length,2,'both December ledger rows remain');
 assert.equal(model.spending(cases,'2026-12').total,24000,'both December purchases still count');
 assert.equal(model.subscriptions([two[1],sameDay],[]).length,0,'two same-day purchases alone are not recurring');
 assert.equal(model.subscriptions([two[0],{...two[1],date:'2026-12-20'}],[]).length,0,'unrelated interval is not recurring');
 assert.equal(model.subscriptions([two[0],{...two[1],account:'Other Card'}],[]).length,0,'separate accounts do not create a candidate');
 const free=two.map(x=>({...x,key:x.key+'-free',merchant:'테스트 무료 주문',amount:0}));
 assert.equal(model.subscriptions(free,[]).length,0,'free orders do not create paid recurring candidates');
 assert.equal(model.spending(free,'2026-12').selected.length,1,'retain free orders in the ledger');
 const legacy=JSON.stringify([free[0].account,free[0].merchant,0]);
 assert.equal(model.subscriptions(free,[legacy])[0]?.confirmed,true,'explicitly confirmed records stay visible');
 saved=JSON.stringify({spend:[...cases,...free],confirmed:[]});
 globalThis.location.hash='#spend';
 after.mountDashboard(model,{status:'ok',items:[]});
 assert.match(els['#view'].innerHTML,/반복 결제 추정/);
 assert.match(els['#view'].innerHTML,/2027-01-06/);
 const recurringCard=els['#view'].innerHTML.split('<h2>정기 구독</h2>')[1]?.split('</section>')[0];
 assert.ok(recurringCard);
 assert.doesNotMatch(recurringCard,/테스트 무료 주문/);
 console.log('15 checks passed: separate same-day purchases retain a tentative monthly estimate, free purchases excluded, ledger and confirmed records preserved.');

}

{
 const source=await readFile(new URL('../site/data.js',import.meta.url));
 const model=await import('data:text/javascript;base64,'+source.toString('base64'));
 const purchase={date:'2026-12-02',merchant:'테스트 매장',category:'생활',amount:17000,type:'구매'};
 const refund={...purchase,date:'2026-12-04',type:'환불'};
 const payment={...purchase,merchant:'테스트 카드사',type:'카드대금'};
 const transfer={...purchase,type:'이체'};
 const salary={...purchase,type:'수입'};
 const excluded=[payment,transfer,salary];
 assert.equal(model.spending(excluded,'2026-12').total,null,'non-spending-only month is not a verified zero');
 assert.equal(model.spending(excluded,'2026-12').selected.length,3);
 assert.equal(model.spending([],'2026-12').total,null);
 assert.equal(model.spending([purchase,...excluded],'2026-12').total,17000);
 assert.equal(model.spending([purchase,refund,...excluded],'2026-12').total,0);
 assert.equal(model.spending([refund],'2026-12').total,-17000);
 assert.equal(model.spending([{...purchase,date:'2026-11-30'},...excluded],'2026-12').total,null);
 const wrap=route=>rows=>{
   const els={},node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:()=>null,querySelectorAll:()=>[],toggleAttribute(){}});
   globalThis.document={addEventListener(){},querySelector:k=>k==='#research'?null:(els[k]??=node())};
   globalThis.window={addEventListener(){},scrollTo(){}};
   globalThis.localStorage={getItem:()=>JSON.stringify({spend:rows})};
   globalThis.location={hash:route};
   const RealDate=Date;
   globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-12-06T19:15:00Z']));}};
   try{after.mountDashboard(model,{status:'ok',items:[]});return els['#view'].innerHTML}
   finally{globalThis.Date=RealDate}
 };
 const show=wrap('#spend'),home=wrap('#home');
 const noSpend=show(excluded);
 assert.match(noSpend,/구매·환불 기록이 없습니다/);
 assert.match(noSpend,/거래 내역 3건/);
 assert.match(noSpend,/카드대금 17,000원/);
 assert.doesNotMatch(noSpend,/순지출<\/span><b>0원/);
 assert.match(home(excluded),/구매·환불 미입력/);
 assert.match(show([purchase,refund]),/순지출<\/span><b>0원/);
 assert.match(show([refund]),/순지출<\/span><b>-17,000원/);
 assert.match(show([]),/이 달의 거래 자료가 없습니다/);
 assert.doesNotMatch(show([]),/거래 내역 0건/);
 console.log('16 checks passed: no purchases vs true zero, refunds, settlements, transfers, income and visible history.');
}

{
 const els={}, inner={}, ev={}, focus=[], scroll=[];
 const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:k=>(inner[k]??=node()),querySelectorAll:()=>[],toggleAttribute(){}});
 globalThis.document={visibilityState:'visible',addEventListener:(k,f)=>ev[k]=f,querySelector:k=>['#month','#research'].includes(k)?null:(els[k]??=node())};
 globalThis.window={addEventListener:(k,f)=>ev[k]=f,scrollTo:(...args)=>scroll.push(args)};
 globalThis.localStorage={getItem:()=>null};
 globalThis.location={hash:'#home'};
 for(const key of ['#page-heading','#entry-heading'])inner[key]={focus:options=>focus.push([key,options])};
 after.mountDashboard({spending:()=>({total:null,groups:new Map(),selected:[]}),subscriptions:()=>[]},{status:'ok',items:[]});
 assert.equal(focus.length,0,'initial load does not steal focus');
 const navigating=hash=>{location.hash=hash;ev.hashchange()};
 navigating('#spend');
 assert.deepEqual(focus.at(-1),['#page-heading',{preventScroll:true}]);
 assert.match(els['#view'].innerHTML,/id="page-heading" tabindex="-1">소비 현황/);
 assert.deepEqual(scroll.at(-1),[0,0]);
 navigating('#pickle/spend');
 assert.deepEqual(focus.at(-1),['#entry-heading',{preventScroll:true}]);
 assert.match(els['#view'].innerHTML,/id="entry-heading" tabindex="-1">거래 입력·수정/);
 navigating('#pickle/qs');
 assert.match(els['#view'].innerHTML,/id="entry-heading" tabindex="-1">검증 기록 입력·수정/);
 assert.deepEqual(focus.at(-1),['#entry-heading',{preventScroll:true}]);
 const inputFocus=focus.length;
 ev.focus();ev.visibilitychange();ev.storage({key:'JHS:dashboard:v1'});
 assert.equal(focus.length,inputFocus,'background refresh does not focus a heading while editing');
 navigating('#spend');
 assert.deepEqual(focus.at(-1),['#page-heading',{preventScroll:true}],'back from edit focuses the destination');
 const readFocus=focus.length;
 ev.storage({key:'JHS:dashboard:v1'});
 assert.equal(focus.length,readFocus,'background refresh never explicitly takes focus');
 console.log('11 checks passed: heading focus for navigation and Back, no focus change on mount or background refresh.');
}

{
 const src=await readFile(new URL('../site/data.js',import.meta.url));
 const model=await import('data:text/javascript;base64,'+src.toString('base64'));
 const pair=name=>['2026-11-15','2026-12-15'].map((date,i)=>({key:name+i,date,account:'합성 카드',merchant:name,category:'기타',type:'구매',amount:10000}));
 const fixtures=[...pair('A'),...pair('B')], more=[...fixtures,...pair('C')];
 const keyA=model.subscriptions(fixtures,[])[0].key;
 const keyB=model.subscriptions(fixtures,[])[1].key;
 const run=change=>{
   const events={}, els={}, inner={}, buttons=[];
   const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:k=>(inner[k]??=node()),querySelectorAll:()=>[],toggleAttribute(){}});
   const view=node(), manager=node();
   inner['#subscription-manager']=manager;
   view.querySelectorAll=sel=>sel==='[data-sub]'?buttons:[];
   globalThis.document={addEventListener(){},querySelector:k=>k==='#month'||k==='#research'?null:(k==='#view'?view:(els[k]??=node()))};
   globalThis.window={addEventListener:(k,f)=>events[k]=f,scrollTo(){}};
   let saved=JSON.stringify({spend:fixtures,confirmed:[]}),writes=0;
   globalThis.localStorage={getItem:()=>saved,setItem:(_k,v)=>{saved=v;writes++}};
   globalThis.location={hash:'#pickle/spend'};
   function mounted(){
     buttons.length=0;
     for(const [,value] of view.innerHTML.matchAll(/data-sub="([^"]+)"/g))buttons.push({dataset:{sub:value.replaceAll('&quot;','"').replaceAll('&amp;','&')}});
   }
   after.mountDashboard(model,{status:'ok',items:[]});
   mounted();
   events.hashchange();
   inner['#entry-form'].draft='계속 작성 중';
   const snapshot=view.innerHTML;
   const result=change({set:data=>{saved=JSON.stringify(data)},event:()=>events.storage({key:'JHS:dashboard:v1',newValue:saved}),click:()=>buttons[0].onclick(),get:()=>JSON.parse(saved)});
   return {result,writes,view,manager,form:inner['#entry-form'],snapshot,notice:els['#message']?.textContent};
 };
 let runResult=run(({set,click,get})=>{set({spend:more,confirmed:[keyB]});click();return get()});
 assert.equal(runResult.result.spend.length,6,'new ledger writes preserved even before the storage event');
 assert.deepEqual(runResult.result.confirmed,[keyB,keyA]);
 assert.equal(runResult.view.innerHTML,runResult.snapshot,'transaction form not redrawn');
 assert.match(runResult.manager.innerHTML,/확인 해제/);
 assert.equal(runResult.form.draft,'계속 작성 중');
 runResult=run(({set,event,click,get})=>{set({spend:pair('B'),confirmed:[]});event();click();return get()});
 assert.deepEqual(runResult.result.confirmed,[],'disappeared A cannot confirm B');
 assert.equal(runResult.result.spend.length,2);
 assert.equal(runResult.writes,0);
 assert.match(runResult.notice,/목록이 바뀌었습니다/);
 assert.equal(runResult.view.innerHTML,runResult.snapshot);
 runResult=run(({set,click,get})=>{set({spend:fixtures,confirmed:[keyA]});click();return get()});
 assert.deepEqual(runResult.result.confirmed,[keyA],'old approval action cannot undo another tab approval');
 assert.equal(runResult.writes,0);
 console.log('12 checks passed: stable subscription identity, no stale ledger overwrite, concurrent confirmation and retained transaction draft.');
}

{
 const items=[
  {url:'https://example.test/2140/1/view',kind:'학사',title:'선택 조사 A',deadline:'2026-12-09',deadline_action:'선택 참여',target:'재학 중인 학부생'},
  {url:'https://example.test/2140/2/view',kind:'학사',title:'선택 진단 B',deadline:'2026-12-11',deadline_action:'선택 참여',target:'재학 중인 학부생'},
  {url:'https://example.test/2140/3/view',kind:'장학',title:'기존 장학 공지',deadline:'2027-01-07'}
 ];
 const els={},inner={},ev={};
 const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:k=>(inner[k]??=node()),querySelectorAll:()=>[],toggleAttribute(){}});
 globalThis.document={addEventListener(){},querySelector:k=>['#month','#research'].includes(k)?null:(els[k]??=node())};
 globalThis.window={addEventListener:(k,f)=>ev[k]=f,scrollTo(){}};
 globalThis.localStorage={getItem:()=>null};
 globalThis.location={hash:'#home'};
 const RealDate=Date;globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-12-07T00:00:00Z']));}};
 try{
  after.mountDashboard({spending:()=>({total:null,groups:new Map(),selected:[]}),subscriptions:()=>[]},{status:'ok',items});
  assert.match(els['#view'].innerHTML,/12월 9일 · 시간 미확인/);
  assert.match(els['#view'].innerHTML,/선택 참여 · 선택 조사 A/);
  assert.match(els['#view'].innerHTML,/12월 11일 · 시간 미확인/);
  assert.match(els['#view'].innerHTML,/신청 · 기존 장학 공지/);
  location.hash='#school';ev.hashchange();
  assert.match(inner['#notice-list'].innerHTML,/선택 참여 마감/);
  assert.match(inner['#notice-list'].innerHTML,/재학 중인 학부생/);
 }finally{globalThis.Date=RealDate}
 console.log('6 checks passed: optional surveys, unknown clock time and scholarship shown together.');
}

{
 const events={}, els={}, nodes={}, formEvents={};
 const r={key:'a',date:'2026-12-06',account:'테스트 카드',type:'구매',merchant:'테스트',category:'기타',amount:1000};
 const other={...r,key:'b',amount:2000};
 let saved=JSON.stringify({spend:[r,other]}),writes=0;
 const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:k=>(nodes[k]??=node()),querySelectorAll:()=>[],toggleAttribute(){}});
 const view=node();
 const setup=(markup)=>{
   for(const key of Object.keys(nodes))delete nodes[key];
   if(!markup.includes('id="entry-form"'))return;
   const form=node(), draftElements=[...markup.matchAll(/<input name="([^"]+)"[^>]+value="([^"]*)"/g)].map(([,name,value])=>({name,value}));
   if(markup.includes('name="type"')){
    const match=markup.match(/<option selected>([^<]+)/);
    draftElements.push({name:'type',value:match?.[1]||'구매'});
   }
   form.elements=draftElements;form.addEventListener=(k,f)=>formEvents[k]=f;
   nodes['#entry-form']=form;
 };
 Object.defineProperty(view,'innerHTML',{set(s){this.markup=s;setup(s)},get(){return this.markup}});
 globalThis.document={addEventListener(){},querySelector:k=>['#month','#research'].includes(k)?null:(k==='#view'?view:(els[k]??=node()))};
 globalThis.window={addEventListener:(k,f)=>events[k]=f,scrollTo(){}};
 globalThis.localStorage={getItem:()=>saved,setItem:(_k,v)=>{saved=v;writes++}};
 globalThis.location={hash:'#pickle/spend'};
 const PreviousFormData=globalThis.FormData;
 globalThis.FormData=class {constructor(form){this.form=form} [Symbol.iterator](){return this.form.elements.map(e=>[e.name,e.value])[Symbol.iterator]();}};
 after.mountDashboard({spending:()=>({total:null,groups:new Map(),selected:[]}),subscriptions:()=>[]},{status:'ok',items:[]});
 const go=hash=>{location.hash=hash;events.hashchange()};
 const select=value=>nodes['#edit-record'].onchange({target:{value}});
 const field=name=>nodes['#entry-form'].elements.find(e=>e.name===name);
 const edit=(name,value)=>{field(name).value=value;formEvents.input?.()};
 const submit=()=>nodes['#entry-form'].onsubmit({preventDefault(){}});
 select('a');
 edit('amount','1200');
 go('#finance');go('#pickle/spend');
 assert.equal(field('amount').value,'1200','route roundtrip restores edited transaction draft');
 assert.equal(writes,0,'draft stays in memory');
 assert.equal(nodes['[data-draft-hint]'].hidden,false);
 select('b');edit('amount','2200');
 select('a');assert.equal(field('amount').value,'1200');
 select('b');assert.equal(field('amount').value,'2200','each record keeps its own draft');
 go('#home');
 saved=JSON.stringify({spend:[{...r,amount:1300},other]});
 events.storage({key:'JHS:dashboard:v1',newValue:saved});
 go('#pickle/spend'); select('a');
 submit();
 assert.match(nodes['#form-feedback'].textContent,/다른 탭/);
 assert.equal(JSON.parse(saved).spend[0].amount,1300,'returning to draft does not reset its original conflict baseline');
 assert.equal(field('amount').value,'1200');
 nodes['[data-discard-draft]'].onclick();
 assert.equal(field('amount').value,'1300');
 assert.equal(nodes['[data-draft-hint]'].hidden,true);
 edit('amount','1400');submit();
 assert.equal(JSON.parse(saved).spend[0].amount,1400);
 go('#finance');go('#pickle/spend');
 assert.equal(field('amount').value,'1400');
 assert.equal(nodes['[data-draft-hint]'].hidden,true,'saved draft is cleared');
 select('');edit('merchant','새 매장 초안');
 go('#pickle/finance');edit('name','새 계좌 초안');
 go('#pickle/spend');assert.equal(field('merchant').value,'새 매장 초안');
 go('#pickle/finance');assert.equal(field('name').value,'새 계좌 초안');
 globalThis.FormData=PreviousFormData;
 console.log('15 checks passed: draft retention by route and record, unchanged storage, explicit discard, concurrent save and successful save cleanup.');
}

{
 const src=await readFile(new URL('../site/data.js',import.meta.url));
 const model=await import('data:text/javascript;base64,'+src.toString('base64'));
 const make=(merchant,dates)=>dates.map((date,i)=>({key:merchant+i,date,account:'합성 카드',merchant,category:'구독',type:'구매',amount:12000}));
 const old=make('오래된 합성 구독',['2026-03-30','2026-04-30']);
 const recent=make('이달 결제 예정',['2026-11-07','2026-12-07']);
 const future=make('다음 결제 예정',['2026-11-08','2026-12-08']);
 const oldKey=model.subscriptions(old,[])[0].key;
 const data={spend:[...old,...recent,...future],confirmed:[oldKey]};
 const before='2027-01-06T14:59:59Z',today='2027-01-06T15:00:00Z',afterToday='2027-01-07T15:00:00Z';
 let clock=before;
 const RealDate=Date;
 globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]));}};
 try{
  const events={},els={},inner={};
  const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:k=>(inner[k]??=node()),querySelectorAll:()=>[],toggleAttribute(){}});
  globalThis.document={addEventListener:(k,f)=>events[k]=f,visibilityState:'visible',querySelector:k=>['#month','#research'].includes(k)?null:(els[k]??=node())};
  globalThis.window={addEventListener:(k,f)=>events[k]=f,scrollTo(){}};
  globalThis.localStorage={getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('review does not change records')};
  globalThis.location={hash:'#spend'};
  const card=(html,name)=>html.split('<h3>'+name+'</h3>')[1]?.split('</article>')[0]||'';
  after.mountDashboard(model,{status:'ok',items:[]});
  const view=els['#view'],html=()=>view.innerHTML;
  const oldCard=card(html(),'오래된 합성 구독');
  assert.match(oldCard,/지난 결제 추정일<\/span><b>2026-05-30/);
  assert.doesNotMatch(oldCard,/다음 결제일/);
  assert.match(oldCard,/최근 결제 기록<\/span><b>2026-04-30/);
  assert.match(oldCard,/이후 결제 여부는 확인되지 않았습니다/);
  assert.match(oldCard,/확인한 구독/);
  assert.match(card(html(),'이달 결제 예정'),/다음 결제일 · 추정<\/span><b>2027-01-07/);
  clock=today;events.focus();
  assert.match(card(html(),'이달 결제 예정'),/오늘 결제일 · 추정<\/span><b>2027-01-07/);
  assert.match(card(html(),'이달 결제 예정'),/반복 결제 추정/);
  assert.match(card(html(),'다음 결제 예정'),/다음 결제일 · 추정<\/span><b>2027-01-08/);
  location.hash='#pickle/spend';events.hashchange();
  assert.match(html(),/오늘 결제일 · 추정/);
  const form=inner['#entry-form'];form.draft='유지할 입력';
  clock=afterToday;events.visibilitychange();
  const manager=inner['#subscription-manager'].innerHTML;
  assert.match(card(manager,'이달 결제 예정'),/지난 결제 추정일<\/span><b>2027-01-07/);
  assert.match(card(manager,'다음 결제 예정'),/오늘 결제일 · 추정/);
  assert.equal(form.draft,'유지할 입력');
 }finally{globalThis.Date=RealDate}
 console.log('13 checks passed: past, today and future estimates at Seoul midnight, recent evidence and retained input.');
}

{
 const RealDate=Date;
 let clock='2027-01-07T08:00:00Z';
 globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]));}};
 const urls=['2148/1061460','2140/1061383'].map(f=>'https://physics.jnu.ac.kr/bbs/physics/'+f+'/artclView.do');
 const base=urls.map(url=>({url,kind:'장학',title:'국가장학금 1차 공지',deadline:'2027-01-07',evidence:'신청 1월 7일 18:00'}));
 const boot=(edits,items=base)=>{
  const els={},ev={},inner={};
  const node=()=>({innerHTML:'',textContent:'',classList:{toggle(){}},querySelector:k=>(inner[k]??=node()),querySelectorAll:()=>[],toggleAttribute(){}});
  globalThis.document={visibilityState:'visible',addEventListener:(k,f)=>ev[k]=f,querySelector:k=>['#month','#research'].includes(k)?null:(els[k]??=node())};
  globalThis.window={addEventListener:(k,f)=>ev[k]=f,scrollTo(){}};
  globalThis.localStorage={getItem:()=>JSON.stringify({school:edits})};
  globalThis.location={hash:'#home'};
  after.mountDashboard({spending:()=>({total:null,groups:new Map(),selected:[]}),subscriptions:()=>[]},{status:'ok',items});
  return {home:()=>els['#view'].innerHTML,focus:()=>ev.focus(),detail:()=>{location.hash='#school';ev.hashchange();return inner['#notice-list'].innerHTML;},count:()=>inner['#notice-count'].textContent};
 };
 try {
  let page=boot([{url:urls[1],deadline:'2027-01-08',evidence:'합성 정정: 1월 8일'}]);
  assert.equal((page.home().match(/class="agenda-item"/g)||[]).length,1);
  assert.match(page.home(),/1월 8일 · 시간 미확인/);
  assert.doesNotMatch(page.home(),/1월 7일 18:00/);
  let detail=page.detail();
  assert.equal(page.count(),'1건');
  assert.match(detail,/1월 8일 · 시간 미확인/);
  assert.match(detail,/1월 14일 18:00 \(한국시간\)/);
  assert.match(detail,/신청 마감 · 이 브라우저에서 수정/);
  assert.match(detail,/합성 정정: 1월 8일/);
  assert.ok(detail.includes(urls[0])&&detail.includes(urls[1])&&detail.includes('seqNo=21508'));
  clock='2027-01-08T15:00:00Z';page.focus();
  detail=page.detail();
  assert.match(detail,/신청 마감됨/);
  assert.doesNotMatch(detail,/동의 마감됨/);

  clock='2027-01-07T09:01:00Z';
  page=boot([{url:urls[0],evidence:'합성 정정: 1월 7일 19:00'}]);
  assert.match(page.home(),/1월 7일 · 시간 미확인/);
  assert.doesNotMatch(page.home(),/1월 7일 18:00/);
  detail=page.detail();
  assert.match(detail,/합성 정정: 1월 7일 19:00/);
  assert.match(detail,/1월 14일 18:00 \(한국시간\)/);

  page=boot([{url:urls[0],deadline:'2027-01-08'},{url:urls[1],deadline:'2027-01-09'}]);
  assert.match(page.home(),/국가장학금 신청 마감 원문 확인 필요/);
  detail=page.detail();
  assert.equal(page.count(),'1건');
  assert.match(detail,/신청 마감<\/span><b>원문 확인 필요/);
  assert.match(detail,/1월 14일 18:00 \(한국시간\)/);

  page=boot([], [base[0],{...base[1],deadline:'2027-01-09'}]);
  assert.match(page.home(),/국가장학금 신청 마감 원문 확인 필요/);
  assert.match(page.detail(),/동의 마감/);
  page=boot([{url:urls[0],target:'대상만 바꾼 경우'}]);
  assert.doesNotMatch(page.home(),/원문 확인 필요/);
  assert.match(page.detail(),/1월 7일 18:00 \(한국시간\)/);
 } finally {globalThis.Date=RealDate}
 console.log('23 checks passed: one program through edits, evidence-only time changes, preserved official follow-up, and conflicting dates.');
}
