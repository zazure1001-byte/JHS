export function mountDashboard({spending, subscriptions}, notice) {
  const labels={home:'홈',finance:'금융',spend:'소비 현황',qs:'QS 연구소',school:'행정·학사'};
  const view=document.querySelector('#view'), nav=document.querySelector('nav');
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
  const current=today.slice(0,7), storageKey='JHS:dashboard:v1';
  let month=current, timer, editing='';
  let state={finance:[],spend:[],confirmed:[],school:[],qs:null};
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
   const due=notices().filter(r=>r.deadline>=today).sort((a,b)=>a.deadline.localeCompare(b.deadline))[0];
   return '<div class="grid">'+card('finance','총자산',accounts.length?money(accounts.reduce((n,r)=>n+r.balance,0)):'계좌 잔액 입력',accounts.length?'계좌별 최신 잔액 · 최근 기준일 '+accounts.map(r=>r.date).sort().at(-1):'이 기기에 연결된 계좌가 없습니다')+
   card('spend','이번 달 지출',cost===null?'거래 입력':money(cost),current+' · '+(cost===null?'거래 자료 없음':'저장 시각 '+time(state.spendTime)))+
   card('qs','최근 QS 검증',state.qs?.status||'연구 자료 연결 전',state.qs?.date||'검증 자료 연결하기')+
   card('school','가장 가까운 학사 마감',due?.deadline||'마감 공지 확인',due?due.title+' · '+status():status())+'</div>';
  }
  function field(name,label,value='',type='text',required=true) {
    const numeric=type==='number'?' min="0" step="1" inputmode="numeric"':'';
    return '<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'"'+numeric+(required?' required':'')+'></label>';
  }
  function notices() {
    const records=new Map(notice.items.map(r=>[r.url,r]));
    for(const edit of state.school) records.set(edit.url,{...records.get(edit.url),...edit});
    return [...records.values()];
  }
  function editor(type) {
    const records=type==='school'?notices():state[type];
    const key=r=>type==='school'?r.url:r.key;
    const record=records.find(r=>key(r)===editing);
    const r=record||{};
    const title={finance:'계좌 잔액',spend:'거래',school:'학사 공지'}[type];
    const options=records.map(item=>{
      const label=type==='finance'?item.name:type==='school'?item.title:
        item.date+' · '+item.merchant+' · '+money(item.amount)+' · '+item.type;
      return '<option value="'+esc(key(item))+'"'+(record===item?' selected':'')+'>'+esc(label)+'</option>';
    }).join('');
    let fields;
    if(type==='finance') {
      fields=field('name','계좌 이름',r.name)+field('date','잔액 기준일',r.date||today,'date')+
        field('balance','계좌 전체 잔액 (원)',r.balance,'number')+
        field('invest','잔액에 포함된 투자평가액 (원)',r.invest??0,'number');
    } else if(type==='spend') {
      fields=field('account','계좌 또는 카드 이름',r.account)+field('date','거래일',r.date||today,'date')+
        '<label>거래 유형<select name="type">'+['구매','환불','이체','카드대금','수입'].map(t=>'<option'+(r.type===t?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'+
        field('merchant','거래처',r.merchant)+field('category','소비 항목',r.category)+field('amount','거래 금액 (원)',r.amount,'number');
    } else {
      fields=field('title','공지 제목',r.title)+field('url','공식 원문 주소',r.url,'url')+
        field('kind','공지 구분',r.kind||'학사')+field('deadline','신청 마감일 (미확인 시 비워두기)',r.deadline,'date',false)+
        field('evidence','마감 근거',r.evidence,'text',false)+field('target','신청 대상',r.target,'text',false)+
        field('documents','필요 서류',r.documents,'text',false)+field('leave','휴학생 관련 원문 근거',r.leave,'text',false)+
        field('military','군 복무자 관련 원문 근거',r.military,'text',false);
    }
    return '<section><h2>'+title+' 입력·수정</h2><p>여기에 입력한 내용은 현재 브라우저에 저장됩니다.</p>'+
      '<label>편집할 항목<select id="edit-record"><option value="">새로 입력</option>'+options+'</select></label>'+
      '<form id="entry-form">'+fields+'<button>'+title+' 저장</button></form></section>';
  }
  function bindEditor(type) {
    const form=view.querySelector('#entry-form');
    if(!form)return;
    view.querySelector('#edit-record').onchange=e=>{editing=e.target.value;render()};
    form.onsubmit=e=>{
      e.preventDefault();
      const data=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
      try {
        for(const input of form.querySelectorAll('[required]'))
          if(!data[input.name])throw Error('필수 항목을 입력하세요.');
        const items=state[type].slice();
        let index=items.findIndex(r=>(type==='school'?r.url:r.key)===editing);
        let record;
        if(type==='school') {
          const url=new URL(data.url);
          if(url.protocol!=='https:'||url.username||url.password)throw Error('HTTPS 공식 원문 주소를 입력하세요.');
          if(editing && data.url!==editing)throw Error('수정할 때는 기존 원문 주소를 유지하세요.');
          if(data.deadline && (!data.evidence||data.evidence==='원문 확인 필요'))throw Error('신청 마감일의 원문 근거를 입력하세요.');
          const original=notice.items.find(r=>r.url===data.url);
          record={url:data.url};
          for(const [k,v] of Object.entries(data)) {
            const value=v||(k==='deadline'?null:'원문 확인 필요');
            if(!original||original[k]!==value)record[k]=value;
          }
          index=items.findIndex(r=>r.url===data.url);
        } else if(type==='finance') {
          for(const k of ['balance','invest'])data[k]=Number(data[k]);
          if(![data.balance,data.invest].every(Number.isSafeInteger)||data.invest>data.balance)throw Error('잔액과 투자평가액을 확인하세요.');
          const same=items.findIndex(r=>r.name===data.name);
          if(index<0)index=same;
          else if(same>=0&&same!==index)throw Error('같은 이름의 계좌가 있습니다.');
          if(index>=0&&data.date<items[index].date)throw Error('이미 저장된 잔액보다 이전 기준일입니다.');
          record={...data,key:items[index]?.key||crypto.randomUUID()};
        } else {
          data.amount=Number(data.amount);
          if(!Number.isSafeInteger(data.amount))throw Error('정수 금액을 확인하세요.');
          record={...data,key:items[index]?.key||crypto.randomUUID()};
        }
        if(index<0)items.push(record);else items[index]=record;
        save({...state,[type]:items,[type+'Time']:new Date().toISOString()});
        if(type==='spend')month=data.date.slice(0,7);
        editing=type==='school'?record.url:record.key;
        render();message('저장했습니다.');
      }catch(error){message(error.message)}
    };
  }
  function finance(){
   const rows=state.finance,total=rows.reduce((n,r)=>n+r.balance,0),invest=rows.reduce((n,r)=>n+r.invest,0);
   return '<section><h2>계좌 잔액</h2>'+(rows.length?row('총자산',money(total))+row('투자 자산',money(invest)+' · '+(total?(100*invest/total).toFixed(1)+'%':'비중 산출 불가'))+rows.map(r=>row(r.name+' · '+r.date,money(r.balance))).join(''):'<p>등록한 계좌가 없습니다.</p>')+'</section>'+editor('finance');
  }
  function spend(){
   const {total,groups,selected}=spending(state.spend,month);
   const subs=subscriptions(state.spend,state.confirmed);
   return '<section><h2>월별 지출</h2><label>조회 월 <input type="month" id="month" value="'+month+'"></label>'+
   (total===null?'<p>이 달의 거래 자료가 없습니다.</p>':row('순지출',money(total))+[...groups].sort((a,b)=>b[1]-a[1]).map(([k,n])=>row(k,money(n))).join('')+
   '<details><summary>거래 내역 '+selected.length+'건</summary>'+selected.map(r=>row(r.date+' · '+r.merchant,r.type+' '+money(r.amount))).join('')+'</details>')+
   '</section><section><h2>정기 구독</h2>'+(subs.length?subs.map((s,i)=>'<article><h3>'+esc(s.last.merchant)+'</h3>'+row(s.confirmed?'확인한 구독':'반복 결제 추정',money(s.last.amount))+row('다음 결제일 · 추정',s.next)+'<button data-sub="'+i+'">'+(s.confirmed?'확인 해제':'내 구독으로 확인')+'</button></article>').join(''):'<p>반복 결제 후보가 없습니다. 같은 계좌·거래처·금액의 월간 결제를 비교합니다.</p>')+'</section>'+editor('spend');
  }
  const archive='https://chatgpt.com/library?file_id=libfile_fde3_f-f8a05a436cd88191be174ae732f94016_06d7b38a84108191a50c151f7542ee1f&account_id=personal';
  function qs(){
   const q=state.qs;
   return '<section><h2>'+esc(q?.status||'연구 자료 연결 전')+'</h2>'+(q?row('확정 전략',q.strategy)+row('검증일',q.date)+row('검증 기간',q.start+' ~ '+q.end)+row('후보 비교',q.result):'<p>확정 전략과 검증 기록을 연결하면 홈에 최근 상태가 표시됩니다.</p>')+
   '<a target="_blank" rel="noreferrer" href="'+archive+'">기존 비공개 구현 점검 보고서 ↗</a></section><details><summary>검증 기록 입력·수정 (이 브라우저에 저장)</summary><form id="research">'+
   [['strategy','확정 전략','text'],['date','검증일','date'],['start','검증 시작일','date'],['end','검증 종료일','date'],['result','개선 후보와의 비교 결과','text']].map(([k,label,t])=>'<label>'+label+' <input required name="'+k+'" type="'+t+'" value="'+esc(q?.[k])+'"></label>').join('')+
   '<label>검증 상태 <select name="status">'+['검증 완료','추가 검증 필요'].map(s=>'<option'+(q?.status===s?' selected':'')+'>'+s+'</option>').join('')+'</select></label><button>검증 기록 저장</button></form></details>';
  }
  function school(){
   return '<section><h2>'+esc(status())+'</h2><p>최근 조회 '+esc(time(notice.checked))+'<br>전체 게시판 최근 성공 '+esc(time(notice.success))+'</p><a href="https://physics.jnu.ac.kr/physics/13131/subview.do">학과 공지 ↗</a> · <a href="https://physics.jnu.ac.kr/physics/13135/subview.do">장학안내 ↗</a></section>'+editor('school')+'<section><h2>학사·장학 공지</h2>'+
   notices().sort((a,b)=>Number(b.url.split('/').at(-2))-Number(a.url.split('/').at(-2))).map(r=>'<article><small>'+esc(r.kind)+'</small><h3><a target="_blank" rel="noreferrer" href="'+esc(r.url)+'">'+esc(r.title)+' ↗</a></h3>'+row('신청 마감',r.deadline||'원문 확인 필요')+'<details><summary>대상·서류 확인</summary><dl>'+
   [['신청 대상',r.target],['필요 서류',r.documents],['휴학생',r.leave],['군 복무자',r.military],['마감 근거',r.evidence],...(r.summary?[['AI 요약',r.summary]]:[])].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl></details></article>').join('')+'</section>';
  }
  function render(){
   const id=Object.hasOwn(labels,location.hash.slice(1))?location.hash.slice(1):'home';
   document.title=labels[id]+' · JHS';
   nav.innerHTML=Object.entries(labels).map(([k,v])=>'<a href="#'+k+'"'+(id===k?' aria-current="page"':'')+'>'+v+'</a>').join('');
   view.innerHTML='<h1>'+(id==='home'?'오늘의 현황':labels[id])+'</h1>'+({home,finance,spend,qs,school}[id])();
   bindEditor(id);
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
  window.addEventListener('hashchange',()=>{editing='';render();window.scrollTo(0,0)});
  render();
}
