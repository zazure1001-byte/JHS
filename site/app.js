import {formats,examples,merge,spending,subscriptions} from './data.js';
const labels={home:'홈',finance:'금융',spend:'소비 현황',qs:'QS 연구소',school:'행정·학사'};
const view=document.querySelector('#view'), nav=document.querySelector('nav');
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const current=today.slice(0,7), storageKey='JHS:dashboard:v1';
let month=current, notice={items:[],status:'loading'}, timer;
let state={finance:[],spend:[],confirmed:[],qs:null};
try{Object.assign(state,JSON.parse(localStorage.getItem(storageKey)))}catch{message('이 기기의 저장 자료를 읽을 수 없습니다.')}
function save(next){localStorage.setItem(storageKey,JSON.stringify(next));state=next}
function message(s){const el=document.querySelector('#message');el.textContent=s;clearTimeout(timer);timer=setTimeout(()=>el.textContent='',5500)}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function money(n){return n.toLocaleString('ko-KR')+'원'}
function time(s){return s?new Date(s).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'기록 없음'}
function row(k,v){return '<div class="row"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>'}
function card(id,k,v,detail){return '<a class="card" href="#'+id+'">'+esc(k)+'<strong>'+esc(v)+'</strong><small>'+esc(detail)+'</small></a>'}
function status(){
 if(notice.status==='ok')return notice.new?'확인 완료 · 새 공지 '+notice.new+'건':'확인 완료 · 새 공지 없음';
 if(notice.status==='seed')return '초기 원문 확인 · 자동 수집 전';
 if(notice.status==='loading')return '공지 불러오는 중';
 return '조회 실패'+(notice.failed?.length?' · '+notice.failed.join(', '):'');
}
function home(){
 const accounts=state.finance,cost=spending(state.spend,current).total;
 const due=notice.items.filter(r=>r.deadline>=today).sort((a,b)=>a.deadline.localeCompare(b.deadline))[0];
 return '<div class="grid">'+card('finance','총자산',accounts.length?money(accounts.reduce((n,r)=>n+r.balance,0)):'잔액 CSV 불러오기',accounts.length?'계좌별 최신 잔액 · 최근 기준일 '+accounts.map(r=>r.date).sort().at(-1):'이 기기에 연결된 계좌가 없습니다')+
 card('spend','이번 달 지출',cost===null?'명세서 불러오기':money(cost),current+' · '+(cost===null?'거래 자료 없음':'가져온 시각 '+time(state.spendTime)))+
 card('qs','최근 QS 검증',state.qs?.status||'연구 자료 연결 전',state.qs?.date||'검증 자료 연결하기')+
 card('school','가장 가까운 학사 마감',due?.deadline||'마감 공지 확인',due?due.title+' · '+status():status())+'</div>';
}
function importer(type){
 return '<section><h2>명세서 불러오기</h2><p>UTF-8 CSV를 선택하세요. 금액은 원 단위이며 이 브라우저에만 저장됩니다.</p><label>CSV 파일 <input id="csv" type="file" accept=".csv,text/csv"></label><details><summary>지원 열과 파일 예시</summary><pre>'+esc(formats[type].join(',')+'\n'+examples[type])+'</pre><p>'+(type==='finance'?'계좌ID는 매번 같은 값을 사용하세요. 잔액은 투자평가액을 포함한 계좌 전체 금액입니다. 같은 계좌는 가장 최근 기준일의 잔액을 사용합니다.':'거래ID는 같은 계좌에서 고유해야 합니다. 유형은 구매·환불·이체·카드대금·수입입니다. 이체와 카드 청구액은 각각 이체와 카드대금으로 표시하세요. 구매에서 환불을 차감합니다.')+'</p></details></section>';
}
function finance(){
 const rows=state.finance,total=rows.reduce((n,r)=>n+r.balance,0),invest=rows.reduce((n,r)=>n+r.invest,0);
 return '<section><h2>계좌 잔액</h2>'+(rows.length?row('총자산',money(total))+row('투자 자산',money(invest)+' · '+(total?(100*invest/total).toFixed(1)+'%':'비중 산출 불가'))+rows.map(r=>row(r.name+' · '+r.date,money(r.balance))).join(''):'<p>등록한 계좌가 없습니다.</p>')+'</section>'+importer('finance');
}
function spend(){
 const {total,groups,selected}=spending(state.spend,month);
 const subs=subscriptions(state.spend,state.confirmed);
 return '<section><h2>월별 지출</h2><label>조회 월 <input type="month" id="month" value="'+month+'"></label>'+
 (total===null?'<p>이 달의 거래 자료가 없습니다.</p>':row('순지출',money(total))+[...groups].sort((a,b)=>b[1]-a[1]).map(([k,n])=>row(k,money(n))).join('')+
 '<details><summary>거래 내역 '+selected.length+'건</summary>'+selected.map(r=>row(r.date+' · '+r.merchant,r.type+' '+money(r.amount))).join('')+'</details>')+
 '</section><section><h2>정기 구독</h2>'+(subs.length?subs.map((s,i)=>'<article><h3>'+esc(s.last.merchant)+'</h3>'+row(s.confirmed?'확인한 구독':'반복 결제 추정',money(s.last.amount))+row('다음 결제일 · 추정',s.next)+'<button data-sub="'+i+'">'+(s.confirmed?'확인 해제':'내 구독으로 확인')+'</button></article>').join(''):'<p>반복 결제 후보가 없습니다. 같은 계좌·거래처·금액의 월간 결제를 비교합니다.</p>')+'</section>'+importer('spend');
}
const archive='https://chatgpt.com/library?file_id=libfile_fde3_f-f8a05a436cd88191be174ae732f94016_06d7b38a84108191a50c151f7542ee1f&account_id=personal';
function qs(){
 const q=state.qs;
 return '<section><h2>'+esc(q?.status||'연구 자료 연결 전')+'</h2>'+(q?row('확정 전략',q.strategy)+row('검증일',q.date)+row('검증 기간',q.start+' ~ '+q.end)+row('후보 비교',q.result):'<p>확정 전략과 검증 기록을 연결하면 홈에 최근 상태가 표시됩니다.</p>')+
 '<a target="_blank" rel="noreferrer" href="'+archive+'">기존 비공개 구현 점검 보고서 ↗</a></section><details><summary>이 기기에 검증 기록 연결</summary><form id="research">'+
 [['strategy','확정 전략','text'],['date','검증일','date'],['start','검증 시작일','date'],['end','검증 종료일','date'],['result','개선 후보와의 비교 결과','text']].map(([k,label,t])=>'<label>'+label+' <input required name="'+k+'" type="'+t+'" value="'+esc(q?.[k])+'"></label>').join('')+
 '<label>검증 상태 <select name="status">'+['검증 완료','추가 검증 필요'].map(s=>'<option'+(q?.status===s?' selected':'')+'>'+s+'</option>').join('')+'</select></label><button>검증 기록 저장</button></form></details>';
}
function school(){
 return '<section><h2>'+esc(status())+'</h2><p>최근 조회 '+esc(time(notice.checked))+'<br>전체 게시판 최근 성공 '+esc(time(notice.success))+'</p><a href="https://physics.jnu.ac.kr/physics/13131/subview.do">학과 공지 ↗</a> · <a href="https://physics.jnu.ac.kr/physics/13135/subview.do">장학안내 ↗</a></section><section><h2>전남대학교 물리학과 공지</h2>'+
 notice.items.slice().sort((a,b)=>Number(b.url.split('/').at(-2))-Number(a.url.split('/').at(-2))).map(r=>'<article><small>'+esc(r.kind)+'</small><h3><a target="_blank" rel="noreferrer" href="'+esc(r.url)+'">'+esc(r.title)+' ↗</a></h3>'+row('신청 마감',r.deadline||'원문 확인 필요')+'<details><summary>대상·서류 확인</summary><dl>'+
 [['신청 대상',r.target],['필요 서류',r.documents],['휴학생',r.leave],['군 복무자',r.military],['마감 근거',r.evidence],...(r.summary?[['AI 요약',r.summary]]:[])].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl></details></article>').join('')+'</section>';
}
function render(){
 const id=Object.hasOwn(labels,location.hash.slice(1))?location.hash.slice(1):'home';
 document.title=labels[id]+' · JHS';
 nav.innerHTML=Object.entries(labels).map(([k,v])=>'<a href="#'+k+'"'+(id===k?' aria-current="page"':'')+'>'+v+'</a>').join('');
 view.innerHTML='<h1>'+(id==='home'?'오늘의 현황':labels[id])+'</h1>'+({home,finance,spend,qs,school}[id])();
 const file=document.querySelector('#csv');
 if(file)file.onchange=async()=>{try{
  const records=merge(state[id],await file.files[0].text(),id);
  save({...state,[id]:records,[id+'Time']:new Date().toISOString()});render();message('명세서를 반영했습니다.');
 }catch(e){message(e.message);file.value=''}};
 const picker=document.querySelector('#month');
 if(picker)picker.onchange=()=>{month=picker.value||current;render()};
 view.querySelectorAll('[data-sub]').forEach(btn=>btn.onclick=()=>{const s=subscriptions(state.spend,state.confirmed)[Number(btn.dataset.sub)];
 try{save({...state,confirmed:s.confirmed?state.confirmed.filter(k=>k!==s.key):[...state.confirmed,s.key]});render()}catch{message('저장 공간을 확인하세요.')}});
 const form=document.querySelector('#research');
 if(form)form.onsubmit=e=>{e.preventDefault();const q=Object.fromEntries(new FormData(form));
 if(q.start>q.end||q.end>q.date||q.date>today){message('검증 기간과 검증일 순서를 확인하세요.');return}
 try{save({...state,qs:q});render();message('검증 기록을 연결했습니다.')}catch{message('저장 공간을 확인하세요.')}};
}
document.querySelector('#today').textContent=today.replaceAll('-','.');
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0)});
render();
fetch('./notices.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>notice=data).catch(()=>notice={items:[],status:'failed'}).finally(()=>{if(['','#home','#school'].includes(location.hash))render()});
