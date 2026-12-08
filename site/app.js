const gradePoints=Object.freeze({'A+':4.5,A0:4,'B+':3.5,B0:3,'C+':2.5,C0:2,'D+':1.5,D0:1,F:0,S:null,U:null});
const termKey=r=>r.year+'-'+r.term;
const termOrder=(a,b)=>a.year-b.year||a.term-b.term;
export function courseTermGrades(courses,legacy=[]){
  const terms=new Map();
  for(const r of courses){
    const k=termKey(r);
    if(!terms.has(k))terms.set(k,{year:r.year,term:r.term,credits:0,points:0});
    const point=gradePoints[r.grade];
    if(typeof point==='number'&&Number.isFinite(r.credits)&&r.credits>0){
      const units=Math.round(r.credits*100), group=terms.get(k);
      group.credits+=units; group.points+=point*2*units;
    }
  }
  const computed=[...terms.values()].filter(r=>r.credits>0).map(r=>({
    year:r.year,term:r.term,score:Math.round(50*r.points/r.credits)/100
  }));
  const older=legacy.filter(r=>!(terms.get(termKey(r))?.credits>0)).map(r=>({...r,legacy:true}));
  return [...computed,...older].sort(termOrder);
}
function courseEarnedUnits({grade,credits}){
  return (grade==='S'||(Object.hasOwn(gradePoints,grade)&&gradePoints[grade]>0))&&Number.isFinite(credits)&&credits>0
    ? Math.round(credits*100) : 0;
}
export function graduationProgress(courses){
  const required=130, curriculumYear=2024;
  const earnedUnits=courses.reduce((units,course)=>units+courseEarnedUnits(course),0);
  const percent=Math.min(100,earnedUnits/required);
  return {curriculumYear,required,earned:earnedUnits/100,
    remaining:Math.max(0,required*100-earnedUnits)/100,percent};
}
export function mountDashboard({spending, subscriptions, dateOK}, notice, academicStatus=null, qsSnapshot=null) {
  const labels={home:'홈',finance:'금융',spend:'소비 현황',qs:'QS 연구소',school:'행정·학사'};
  const view=document.querySelector('#view'), nav=document.querySelector('nav');
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
  const current=today.slice(0,7), storageKey='JHS:dashboard:v1';
  let month=current, timer, editing='', subscriptionEditing='';
  let schoolScope='전체', programScope='education', courseEditing='';
  let state={finance:[],spend:[],confirmed:[],school:[],qs:null,manualSubscriptions:[],grades:[],courses:[]};
  try{Object.assign(state,JSON.parse(localStorage.getItem(storageKey)))}catch{message('이 기기의 저장 자료를 읽을 수 없습니다.')}
  function save(next){localStorage.setItem(storageKey,JSON.stringify(next));state=next}
  function message(s){const el=document.querySelector('#message');el.textContent=s;clearTimeout(timer);timer=setTimeout(()=>el.textContent='',5500)}
  function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  function money(n){return n.toLocaleString('ko-KR')+'원'}
  function time(s){return s?new Date(s).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'기록 없음'}
  function row(k,v){return '<div class="row"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>'}
  function card(id,k,v,detail){return '<a class="card card-'+id+'" href="#'+id+'"><span class="card-title">'+esc(k)+'<i aria-hidden="true">↗</i></span><strong>'+esc(v)+'</strong><small>'+esc(detail)+'</small></a>'}
  function status(){
   if(notice.status==='ok')return notice.new?'확인 완료 · 새 공지 '+notice.new+'건':'확인 완료 · 새 공지 없음';
   if(notice.status==='seed')return '초기 원문 확인 · 자동 수집 전';
   if(notice.status==='loading')return '공지 불러오는 중';
   return '조회 실패'+(notice.failed?.length?' · '+notice.failed.join(', '):'');
  }
  function categoryBars(groups, limit=Infinity){
    const categories=[...groups].sort((a,b)=>b[1]-a[1]);
    const max=Math.max(1,...categories.map(([,amount])=>Math.abs(amount)));
    return categories.slice(0,limit).map(([category,amount])=>
      '<div class="stat-line"><div>'+esc(category)+'<b>'+money(amount)+'</b></div>'+
      '<meter aria-label="'+esc(category)+' 금액 크기" min="0" max="'+max+'" value="'+Math.abs(amount)+'"></meter></div>').join('');
  }
  function dateBadge(iso){
    const days=Math.round((Date.parse(iso)-Date.parse(today))/86400000);
    return '<span class="due-tag'+(days<=7?' soon':'')+'">'+(days===0?'오늘 마감':'D−'+days)+'</span>';
  }
  function home(){
    const accounts=state.finance, {total:cost,groups}=spending(state.spend,current);
    const due=notices().filter(r=>r.deadline>=today).sort((a,b)=>a.deadline.localeCompare(b.deadline));
    const nearest=due[0];
    const stamp=notice.checked?' · '+time(notice.checked):'';
    const cards=card('finance','총자산',accounts.length?money(accounts.reduce((n,r)=>n+r.balance,0)):'잔액 미입력',accounts.length?accounts.length+'개 계좌 · '+accounts.map(r=>r.date).sort().at(-1):'첫 계좌 등록하기')+
      card('spend','이번 달 지출',cost===null?'내역 미입력':money(cost),cost===null?'거래 내역 입력하기':current+' 기준')+
      card('qs','최근 QS 검증',state.qs?.status||(qsSnapshot?.strategy?qsSnapshot.strategy+' 백테스트':'연구 자료 연결 전'),state.qs?.date||qsSnapshot?.base?.end||'검증 기록 확인하기')+
      card('school','가장 가까운 마감',nearest?shortDate(nearest.deadline):'확인된 마감 없음',nearest?nearest.title:'학사 공지 확인하기');
    return '<div class="grid">'+cards+'</div><div class="overview-panels"><section class="agenda"><div class="section-head"><h2>다가오는 학사 마감</h2><a href="#school">공지 전체 →</a></div>'+
      (due.length?due.slice(0,3).map(r=>'<a class="agenda-item" href="'+esc(r.url)+'" target="_blank" rel="noreferrer"><time datetime="'+esc(r.deadline)+'">'+esc(shortDate(r.deadline))+'</time><span>'+dateBadge(r.deadline)+' '+esc(r.title)+'</span><i aria-hidden="true">↗</i></a>').join(''):'<p>신청 기한이 확인된 예정 공지가 없습니다.</p>')+
      '<small>'+esc(status())+esc(stamp)+'</small></section><section><div class="section-head"><h2>이번 달 소비 상위 항목</h2><a href="#spend">전체 →</a></div>'+
      (groups.size?categoryBars(groups,3):empty('spend','이번 달에 기록한 구매·환불이 없습니다.','거래 입력'))+'</section></div>';
  }
  function shortDate(iso){return Number(iso.slice(5,7))+'월 '+Number(iso.slice(8,10))+'일'}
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
    return '<section><h2>'+title+' 입력·수정</h2>'+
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
  function empty(section,text,action) {
    return '<div class="empty"><p>'+text+'</p><a class="text-link" href="#pickle/'+section+'">'+action+' →</a></div>';
  }
  function finance(){
    const rows=state.finance;
    if(!rows.length)return '<section><h2>계좌 잔액</h2>'+empty('finance','등록된 계좌가 없습니다.','첫 계좌 입력')+'</section>';
    const total=rows.reduce((sum,r)=>sum+r.balance,0);
    const invest=rows.reduce((sum,r)=>sum+r.invest,0);
    return '<div class="columns"><section><h2>자산 구성</h2>'+row('총자산',money(total))+
      row('투자평가액',money(invest))+row('투자 비중',total?(100*invest/total).toFixed(1)+'%':'산출 전')+
      (total?'<meter aria-label="투자 자산 비중" min="0" max="'+total+'" value="'+invest+'"></meter>':'')+
      '</section><section><h2>계좌별 잔액</h2>'+rows.map(r=>row(r.name+' · '+r.date,money(r.balance))).join('')+'</section></div>';
  }
  const subscriptionCycles=['매월','매년','기타'];
  function manualSubscriptionRows(manage){
    const records=state.manualSubscriptions.slice().sort((a,b)=>a.next.localeCompare(b.next));
    return records.map(record=>'<article><h3>'+esc(record.name)+'</h3>'+
      row('결제 금액 · '+record.cycle,money(record.amount))+
      row(record.next<today?'결제일 지남 · 확인 필요':'다음 결제일',record.next)+
      (manage?'<button type="button" data-edit-subscription="'+esc(record.key)+'">수정</button> '+
        '<button type="button" data-delete-subscription="'+esc(record.key)+'">삭제</button>':'')+'</article>').join('');
  }
  function subscriptionEditor(){
    const record=state.manualSubscriptions.find(r=>r.key===subscriptionEditing);
    return '<section id="subscription-editor"><h2>'+ (record?'구독 수정':'구독 직접 입력')+'</h2>'+
      '<form id="manual-subscription-form">'+field('name','구독 이름',record?.name)+
      field('amount','결제 금액 (원)',record?.amount,'number')+
      '<label>결제 주기<select name="cycle">'+subscriptionCycles.map(c=>'<option'+(record?.cycle===c?' selected':'')+'>'+c+'</option>').join('')+'</select></label>'+
      field('next','다음 결제일',record?.next,'date')+'<button>구독 저장</button>'+
      (record?'<button type="button" id="cancel-subscription-edit">취소</button>':'')+
      '</form>'+manualSubscriptionRows(true)+'</section>';
  }
  function updateManualSubscriptions(key, update, before){
    const latest={...state,...JSON.parse(localStorage.getItem(storageKey)||'{}')};
    const current=latest.manualSubscriptions.find(record=>record.key===key);
    if(key&&(!before||JSON.stringify(before)!==JSON.stringify(current)))throw Error('다른 탭에서 구독이 변경됐습니다. 화면을 새로고침한 뒤 다시 시도하세요.');
    const next=latest.manualSubscriptions.filter(record=>record.key!==key);
    if(update)next.push({...update,key:key||crypto.randomUUID()});
    save({...latest,manualSubscriptions:next});
  }
  function bindSubscriptionEditor(){
    const form=view.querySelector('#manual-subscription-form');
    if(!form)return;
    const shownRecords=new Map(state.manualSubscriptions.map(record=>[record.key,record]));
    form.onsubmit=event=>{
      event.preventDefault();
      const fields=new FormData(form),name=String(fields.get('name')??'').trim();
      const rawAmount=String(fields.get('amount')??''),amount=Number(rawAmount),next=String(fields.get('next')??''),cycle=fields.get('cycle');
      if(!name||!rawAmount||!Number.isSafeInteger(amount)||amount<0||!dateOK(next)||!subscriptionCycles.includes(cycle)){
        message('구독 이름, 결제 금액, 주기, 날짜를 확인하세요.');return;
      }
      try{updateManualSubscriptions(subscriptionEditing,{name,amount,next,cycle},shownRecords.get(subscriptionEditing));subscriptionEditing='';render();message('구독을 저장했습니다.');}
      catch(error){message(error.message);}
    };
    view.querySelectorAll('[data-edit-subscription]').forEach(btn=>btn.onclick=()=>{
      subscriptionEditing=btn.dataset.editSubscription;render();view.querySelector('#manual-subscription-form input').focus();
    });
    const cancel=view.querySelector('#cancel-subscription-edit');
    if(cancel)cancel.onclick=()=>{subscriptionEditing='';render();};
    view.querySelectorAll('[data-delete-subscription]').forEach(btn=>btn.onclick=()=>{
      const key=btn.dataset.deleteSubscription,record=shownRecords.get(key);
      if(!record||!window.confirm(record.name+' 구독을 삭제할까요?'))return;
      try{updateManualSubscriptions(key,null,record);if(key===subscriptionEditing)subscriptionEditing='';render();message('구독을 삭제했습니다.');}
      catch(error){message(error.message);}
    });
  }
  function recurring(manage=false) {
    const subs=subscriptions(state.spend,state.confirmed);
    const manual=manage?'':manualSubscriptionRows(false);
    if(manage&&!subs.length)return '';
    const heading=manage?'추정 구독 확인':'정기 구독';
    return '<section><h2>'+heading+'</h2>'+(manual?'<h3>직접 등록</h3>'+manual:'')+
      (subs.length?((manual?'<h3>거래 내역에서 감지</h3>':'')+subs.map((s,i)=>'<article><h3>'+esc(s.last.merchant)+'</h3>'+
      row(s.confirmed?'확인한 구독':'반복 결제 추정',money(s.last.amount))+row('다음 결제일 · 추정',s.next)+
      (manage?'<button data-sub="'+i+'">'+(s.confirmed?'확인 해제':'내 구독으로 확인')+'</button>':'')+'</article>').join('')):
      (manual?'':'<p class="muted">피클 입력에서 구독을 직접 등록할 수 있습니다. 반복 결제도 여기 표시됩니다.</p>'))+'</section>';
  }
  function spend(){
    const {total,groups,selected}=spending(state.spend,month);
    return '<div class="columns"><section><div class="section-head"><h2>월별 지출</h2><input aria-label="조회 월" type="month" id="month" value="'+month+'"></div>'+
      (total===null?empty('spend','이 달의 거래 자료가 없습니다.','거래 입력'):row('순지출',money(total))+
      categoryBars(groups)+
      '<details><summary>거래 내역 '+selected.length+'건</summary>'+selected.map(r=>row(r.date+' · '+r.merchant,r.type+' '+money(r.amount))).join('')+'</details>')+
      '</section>'+recurring()+'</div>';
  }
  const archive='https://chatgpt.com/library?file_id=libfile_fde3_f-f8a05a436cd88191be174ae732f94016_06d7b38a84108191a50c151f7542ee1f&account_id=personal';

  const qsMoney=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const qsNumber=new Intl.NumberFormat('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const qsPct=(n,signed=false,unit='%')=>(signed&&n>0?'+':'')+qsNumber.format(n)+unit;
  const qsRanges=[['all','전체'],['year','1년'],['month','1개월'],['week','1주']];
  let qsRange='all';
  function qsCurveSeries(s,range){
    const match=s.windows.find(w=>w.key===range);
    const values=match?s.curve.filter(([d])=>d>=match.date):s.curve;
    if(values.length<2)return null;
    const start=Date.parse(values[0][0]),end=Date.parse(values.at(-1)[0]);
    const nums=values.map(p=>p[1]);
    const low=Math.min(...nums),high=Math.max(...nums),diff=high-low||Math.max(1,high*.01);
    const x=d=>4+592*(Date.parse(d)-start)/(end-start);
    const y=n=>9+145*(1-(n-low)/diff);
    return {values,low,high,x,y,delta:match?.delta??s.base.total};
  }
  function qsGrowth(s,range){
    const series=qsCurveSeries(s,range);
    if(!series)return '<p>이 기간에는 비교할 수 있는 평가지표가 없습니다.</p>';
    const {values,low,high,x,y,delta}=series;
    const last=values.at(-1);
    const pts=values.map(([d,n])=>x(d).toFixed(1)+','+y(n).toFixed(1)).join(' ');
    const grid=[9,57,105,154].map(v=>'<line x1="4" x2="596" y1="'+v+'" y2="'+v+'"/>').join('');
    return '<div class="qs-curve-meta"><span>'+esc(values[0][0])+' ~ '+esc(values.at(-1)[0])+'</span><strong>'+qsPct(delta,true)+'</strong></div>'+
      '<div class="qs-curve-grid"><div class="qs-ylabels" aria-hidden="true"><span>'+qsMoney.format(high)+'</span><span>'+qsMoney.format(low)+'</span></div>'+
      '<div class="qs-plot" role="slider" tabindex="0" aria-label="날짜별 모의 순자산" aria-describedby="qs-curve-help" aria-valuemin="1" aria-valuemax="'+values.length+'" aria-valuenow="'+values.length+'" aria-valuetext="'+esc(last[0]+' · '+qsMoney.format(last[1]))+'">'+
      '<svg class="qs-curve" viewBox="0 0 600 163" preserveAspectRatio="none" aria-hidden="true">'+grid+
      '<polyline points="'+pts+'"/><circle cx="596" cy="'+y(last[1]).toFixed(1)+'" r="4"/></svg>'+
      '<div class="qs-curve-guide" aria-hidden="true" hidden><i></i></div>'+
      '<div class="qs-curve-tip" aria-hidden="true" hidden><time></time><strong></strong></div></div></div>'+
      '<p class="qs-note" id="qs-curve-help">마우스를 올리거나 길게 눌러 날짜별 순자산 확인 · USD'+(range==='all'?' · 긴 구간은 저장된 주요 지점만 표시':'')+'</p>';
  }
  function bindQsInspection(slot){
    const plot=slot.querySelector('.qs-plot');
    if(!plot)return;
    const {values,x,y}=qsCurveSeries(qsSnapshot,qsRange);
    const xs=values.map(([d])=>x(d));
    const guide=plot.querySelector('.qs-curve-guide'),tip=plot.querySelector('.qs-curve-tip');
    const date=tip.querySelector('time'), amount=tip.querySelector('strong');
    let index=values.length-1, press=null;
    function show(i){
      index=i;
      const [d,n]=values[i];
      const formatted=qsMoney.format(n);
      const offset=xs[i]/6+'%';
      guide.style.left=offset;
      guide.style.setProperty('--qs-dot-y',y(n)/163*100+'%');
      tip.style.setProperty('--qs-tip-x',offset);
      date.dateTime=d;
      date.textContent=d;
      amount.textContent=formatted;
      guide.hidden=tip.hidden=false;
      plot.setAttribute('aria-valuenow',i+1);
      plot.setAttribute('aria-valuetext',d+' · '+formatted);
    }
    function hide(){guide.hidden=tip.hidden=true;}
    function showAt(clientX){
      const box=plot.getBoundingClientRect();
      if(!box.width)return;
      const at=(clientX-box.left)*600/box.width;
      let lo=0,hi=xs.length-1;
      while(lo<hi){
        const mid=(lo+hi)>>1;
        if(at>xs[mid])lo=mid+1;else hi=mid;
      }
      show(lo>0&&Math.abs(at-xs[lo-1])<=Math.abs(at-xs[lo])?lo-1:lo);
    }
    function stopPress(){
      if(press)clearTimeout(press.timer);
      press=null;
    }
    plot.addEventListener('pointermove',e=>{
      if(e.pointerType==='mouse'){showAt(e.clientX);return;}
      if(press?.id!==e.pointerId)return;
      if(press.held)showAt(e.clientX);
      else if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)stopPress();
    });
    plot.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hide();});
    plot.addEventListener('pointerdown',e=>{
      if(e.pointerType==='mouse'||!e.isPrimary)return;
      stopPress();
      if(plot.setPointerCapture)plot.setPointerCapture(e.pointerId);
      const entry={id:e.pointerId,x:e.clientX,y:e.clientY,held:false};
      press=entry;
      entry.timer=setTimeout(()=>{
        if(press!==entry||!plot.isConnected)return;
        entry.held=true;
        showAt(entry.x);
      },350);
    });
    plot.addEventListener('pointerup',e=>{
      if(press?.id!==e.pointerId)return;
      if(!press.held)showAt(e.clientX);
      stopPress();
    });
    plot.addEventListener('pointercancel',e=>{
      if(press?.id===e.pointerId){stopPress();hide();}
    });
    plot.addEventListener('lostpointercapture',e=>{if(press?.id===e.pointerId)stopPress();});
    plot.addEventListener('contextmenu',e=>{if(e.pointerType!=='mouse'&&e.pointerType)e.preventDefault();});
    plot.addEventListener('focus',()=>{if(plot.matches(':focus-visible'))show(index);});
    plot.addEventListener('blur',hide);
    plot.addEventListener('keydown',e=>{
      let next=index;
      if(e.key==='ArrowLeft'||e.key==='ArrowDown')next--;
      else if(e.key==='ArrowRight'||e.key==='ArrowUp')next++;
      else if(e.key==='Home')next=0;
      else if(e.key==='End')next=values.length-1;
      else if(e.key==='Escape'){hide();return;}
      else return;
      e.preventDefault();
      show(Math.min(values.length-1,Math.max(0,next)));
    });
  }
  function bindQsGrowth(){
    const slot=view.querySelector('#qs-curve-slot');
    if(!slot)return;
    bindQsInspection(slot);
    const buttons=[...view.querySelectorAll('[data-qs-range]')];
    for(const button of buttons)button.onclick=()=>{
      qsRange=button.dataset.qsRange;
      for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
      slot.innerHTML=qsGrowth(qsSnapshot,qsRange);
      bindQsInspection(slot);
    };
  }
  function qsFundingStatus(){
    const f=state.qsFunding;

    if(!f||f.date!==today||!Number.isSafeInteger(f.required)||f.required<=0||!Number.isSafeInteger(f.available)||f.available<0)
      return '<div class="qs-order-note"><strong>다음 주문 현금 여력: 판단 보류</strong><p>확인된 다음 주문 금액과 주문가능금액이 없습니다. 표시된 현금은 모의 마감 잔액입니다.</p></div>';
    const delta=f.available-f.required;
    return '<div class="qs-order-note"><strong>다음 주문 현금 여력: '+(delta>=0?'충분':'부족')+'</strong>'+
      '<p>직접 입력한 주문가능금액 '+qsMoney.format(f.available/100)+' · 필요 '+qsMoney.format(f.required/100)+
      ' · '+(delta>=0?'잔여 ':'부족 ')+qsMoney.format(Math.abs(delta)/100)+'</p>'+
      '<p>직접 입력 기준이며 증권사와 연결되지 않았습니다.</p></div>';
  }
  function qsFundingEditor(){
    const f=state.qsFunding?.date===today?state.qsFunding:null;
    return '<section><h2>다음 주문 현금 여력 확인</h2><p>증권사에서 확인한 주문가능금액과 수수료를 포함한 총 필요 금액을 입력하세요. 주문은 전송하지 않습니다.</p>'+
      '<form id="qs-funding-form"><label>주문가능금액 (USD)<input required name="available" type="number" min="0" max="100000000" step="0.01" value="'+(f?f.available/100:'')+'"></label>'+
      '<label>다음 주문 필요 금액 (USD)<input required name="required" type="number" min="0.01" max="100000000" step="0.01" value="'+(f?f.required/100:'')+'"></label>'+
      '<button>현금 여력 비교</button></form>'+qsFundingStatus()+'</section>';
  }
  function bindQsFunding(){
    const funding=view.querySelector('#qs-funding-form');
    if(!funding)return;
    funding.onsubmit=e=>{
      e.preventDefault();
      const data=new FormData(funding);
      const values=['required','available'].map(k=>Number(data.get(k)));
      if(values.some(n=>!Number.isFinite(n)||n<0||n>1e8||Math.abs(n*100-Math.round(n*100))>1e-5)||values[0]<=0)return;
      const [required,available]=values.map(n=>Math.round(n*100));
      try{
        const latest={...state,...JSON.parse(localStorage.getItem(storageKey)||'{}')};
        save({...latest,qsFunding:{date:today,required,available}});
        render();
      }catch{message('저장 공간을 확인하세요.')}
    };
  }
  function qsSnapshotView(s){
    if(!s?.base||!Array.isArray(s.positions)||!Array.isArray(s.curve))return '';
    const b=s.base,c=s.cash,peak=s.peak;
    const colors=['#307d71','#7a56c4','#346eb5','#bf821e','#616fb0','#a86923','#b35d7c'];
    let offset=0;
    const mix=s.positions.map(([k,v],i)=>({k,v,color:colors[i],weight:100*v/s.gross}));
    const slices=mix.filter(x=>x.v>0).map(x=>{
      const start=offset;
      offset+=x.weight;
      return '<circle cx="56" cy="56" r="43" pathLength="100" fill="none" stroke="'+x.color+'" stroke-width="18" stroke-dasharray="'+x.weight.toFixed(5)+' 100" stroke-dashoffset="'+(-start).toFixed(5)+'" transform="rotate(-90 56 56)"/>';
    }).join('');
    const metrics=[['최종 순자산',qsMoney.format(b.equity)],['누적 수익률',qsPct(b.total,true)],['연복리수익률 (CAGR)',qsPct(b.cagr)],['최대낙폭 (MDD)',qsPct(b.mdd)]];
    return '<section class="qs-hero" aria-labelledby="qs-snapshot-title"><div class="section-head"><h2 id="qs-snapshot-title">'+esc(s.strategy)+'</h2><span class="qs-badge">성과 분석 · 저장된 백테스트</span></div>'+
      '<p class="qs-note">'+esc(b.start+' ~ '+b.end)+' · '+esc(b.sessions.toLocaleString('ko-KR'))+'거래일 · 모의 원금 '+qsMoney.format(b.initial)+'</p>'+
      '<dl class="qs-kpis">'+metrics.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>'+
      '<div class="qs-risk-line"><span>연환산 변동성 <b>'+qsPct(b.vol)+'</b></span><span>샤프지수 <b>'+qsNumber.format(b.sharpe)+'</b></span></div>'+
      '<small>저장된 모의 원장 기준이며, 실제 계좌 잔액이나 실거래 성과가 아닙니다.</small></section>'+
      '<div class="qs-panels"><section class="qs-allocation"><h2>공용 금고·전략 자산 현황</h2><p class="qs-note">'+esc(b.end)+' 모의 마감 · 총자산(부채 차감 전) 기준</p>'+
      '<figure class="qs-pie-wrap" aria-label="모의 마감 자산 구성">'+
      '<svg class="qs-pie" viewBox="0 0 112 112" aria-hidden="true">'+slices+'<text x="56" y="56" text-anchor="middle" dominant-baseline="central">100%</text></svg>'+
      '<figcaption><dl>'+mix.map(x=>'<div><dt><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><rect width="10" height="10" rx="2" fill="'+x.color+'"/></svg>'+esc(x.k)+'</dt><dd>'+qsPct(x.weight)+'</dd><dd class="qs-mix-money">'+qsMoney.format(x.v)+'</dd></div>').join('')+'</dl></figcaption></figure>'+
      '<p class="qs-note">총자산 '+qsMoney.format(s.gross)+' · 부채 '+qsMoney.format(s.liability)+' 차감 후 순자산 '+qsMoney.format(b.equity)+'</p></section>'+
      '<section><h2>현금 보유 비중</h2><p class="qs-cash-head">'+qsPct(c.share)+' <small>총자산 대비 · '+qsMoney.format(c.amount)+'</small></p>'+
      row('전 거래일 대비 비중',qsPct(c.shareDelta,true,'%p'))+row('전 거래일 대비 현금액',qsPct(c.amountDelta,true))+
      '<p class="qs-note">비교 거래일: '+esc(c.previous)+'</p>'+
      '<div class="qs-peak"><h3>고점 대비 현재 순자산</h3><p><strong>'+qsPct(peak.position)+'</strong> <span>고점 = 100% · 고점 대비 <b>'+qsPct(peak.drawdown,true)+'</b></span></p>'+
      '<meter min="0" max="100" value="'+peak.position+'" aria-label="고점 대비 현재 순자산 비율"></meter>'+
      '<p class="qs-note">최고 순자산 '+qsMoney.format(peak.value)+' ('+esc(peak.date)+') · 현재 '+qsMoney.format(b.equity)+' ('+esc(b.end)+')</p></div></section></div>'+
      '<section aria-labelledby="qs-growth-title"><h2 id="qs-growth-title">자산 성장 곡선</h2>'+
      '<div class="qs-ranges" role="group" aria-label="성장 곡선 기간">'+qsRanges.map(([key,label])=>'<button type="button" data-qs-range="'+key+'" aria-pressed="'+(qsRange===key)+'">'+label+'</button>').join('')+'</div>'+
      '<div id="qs-curve-slot">'+qsGrowth(s,qsRange)+'</div>'+
      '<div class="qs-compare" aria-label="기간별 순자산 비교">'+s.windows.map(w=>'<article><h3>'+esc(w.label)+'</h3><time datetime="'+esc(w.date)+'">'+esc(w.date)+'</time><span>'+qsMoney.format(w.equity)+'</span><strong class="'+(w.delta<0?'negative':'')+'">'+qsPct(w.delta,true)+'</strong></article>').join('')+'</div>'+
      '<p class="qs-note">기준일이 휴장일이면 그 이전의 마지막 종가 순자산과 비교합니다.</p></section>'+
      '<section><details><summary>전략 구성과 자료 원본</summary>'+s.strategyInfo.map(([k,v])=>row(k,v)).join('')+
      '<ul class="qs-checklist">'+s.audit.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul>'+
      '<div class="qs-sources">'+s.sources.map(([name,url])=>'<a class="school-service-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+' ↗</a>').join('')+'</div></details></section>';
  }
  function qs(){
   const q=state.qs, report=qsSnapshotView(qsSnapshot);
   return report+'<section><div class="section-head"><h2>내 검증 기록</h2><a href="#pickle/qs">피클 입력 →</a></div>'+
   (q?row('상태',q.status)+row('확정 전략',q.strategy)+row('검증일',q.date)+row('검증 기간',q.start+' ~ '+q.end)+row('후보 비교',q.result):'<p>별도로 입력한 검증 기록은 여기에 표시됩니다.</p>')+
   (!report?'<a target="_blank" rel="noreferrer" href="'+archive+'">기존 비공개 구현 점검 보고서 ↗</a>':'')+'</section>';
  }
  function researchEditor(){
   const q=state.qs;
   return '<section><h2>검증 기록 입력·수정</h2><form id="research">'+
   [['strategy','확정 전략','text'],['date','검증일','date'],['start','검증 시작일','date'],['end','검증 종료일','date'],['result','개선 후보와의 비교 결과','text']].map(([k,label,t])=>'<label>'+label+' <input required name="'+k+'" type="'+t+'" value="'+esc(q?.[k])+'"></label>').join('')+
   '<label>검증 상태 <select name="status">'+['검증 완료','추가 검증 필요'].map(s=>'<option'+(q?.status===s?' selected':'')+'>'+s+'</option>').join('')+'</select></label><button>검증 기록 저장</button></form></section>';
  }
  const scopes=['전체','수업','학사','장학','마감예정'];
  const noticeReadKey='JHS:notices:read:v1';
  function storedNoticeReads(){
    try{
      const rows=JSON.parse(localStorage.getItem(noticeReadKey)||'[]');
      return new Set(Array.isArray(rows)?rows.filter(url=>typeof url==='string'):[]);
    }catch{return new Set();}
  }
  let readNotices=storedNoticeReads();
  function setNoticeReadStyle(link,isRead){
    link.classList.toggle('notice-read',isRead);
    if(isRead)link.setAttribute('aria-label',link.textContent+' (읽음)');
    else link.removeAttribute('aria-label');
  }
  function bindNoticeReads(){
    const list=view.querySelector('#notice-list');
    const mark=event=>{
      if(event.defaultPrevented||(event.type==='auxclick'&&event.button!==1))return;
      const link=event.target.closest('a[href]');
      if(!link||!list.contains(link))return;
      const url=link.getAttribute('href');
      readNotices=new Set([...readNotices,...storedNoticeReads(),url]);
      setNoticeReadStyle(link,true);
      try{localStorage.setItem(noticeReadKey,JSON.stringify([...readNotices]));}catch{}
    };
    list.addEventListener('click',mark);
    list.addEventListener('auxclick',mark);
  }
  function noticeKind(r, manualKinds){
    if(manualKinds.has(r.url))return manualKinds.get(r.url);
    const title=r.title||'';
    if(r.kind==='수업')return '수업';
    if(/장학|등록금\s*(지원|감면)/u.test(title))return '장학';
    if(/수강\s*(신청|정정|취소|변경|철회)|수업|휴강|보강|강의|기말\s*시험|중간\s*시험|과제|분반|시간표/u.test(title))return '수업';
    return '학사';
  }
  function filteredNotices(){
    const deadlineLimit=new Date(Date.parse(today)+7*86400000).toISOString().slice(0,10);
    const manualKinds=new Map(state.school.filter(r=>scopes.slice(1,4).includes(r.kind)).map(r=>[r.url,r.kind]));
    const records=notices().filter(r=>schoolScope==='전체'||(schoolScope==='마감예정'
      ? typeof r.deadline==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.deadline)&&r.deadline>=today&&r.deadline<=deadlineLimit
      : noticeKind(r,manualKinds)===schoolScope));
    const number=r=>Number(r.url.split('/').at(-2))||0;
    return records.sort((a,b)=>schoolScope==='마감예정'?a.deadline.localeCompare(b.deadline):number(b)-number(a));
  }
  function showNotices(){
    const rows=filteredNotices();
    view.querySelector('#notice-count').textContent=rows.length+'건';
    const list=view.querySelector('#notice-list');
    list.innerHTML=rows.map(r=>'<li><a target="_blank" rel="noopener noreferrer" href="'+esc(r.url)+'">'+esc(r.title)+'</a></li>').join('');
    list.querySelectorAll('a').forEach(link=>setNoticeReadStyle(link,readNotices.has(link.getAttribute('href'))));
    view.querySelector('#notice-empty').hidden=rows.length>0;
    view.querySelectorAll('[data-scope]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.scope===schoolScope)));
  }
  const schoolServices=[
    {id:'grades',title:'성적',path:'내 학사행정 · 성적 · 이수성적',url:'https://portal.jnu.ac.kr/',action:'포털에서 성적 확인',icon:'<path d="M5 5h14v14H5zM8 15v-2m4 2V9m4 6v-4"/>'},
    {id:'credits',title:'졸업소요학점',path:'내 학사행정 · 졸업 · 졸업소요학점',url:'https://portal.jnu.ac.kr/',action:'포털에서 이수 학점 확인',icon:'<path d="m2 10 10-5 10 5-10 5-10-5zm4 2v5c3 2 9 2 12 0v-5m4-2v6"/>'},
    {id:'activities',title:'자기계발활동기록부',path:'취업·진로 포털 · 자기계발활동기록부 · 신청 및 조회',url:'https://capd.jnu.ac.kr/',action:'취업·진로 포털 열기',icon:'<path d="M4 4h13v13H4zM8 21h13V8M7 8h7m-7 4h7"/>'},
    {id:'programs',title:'비교과 프로그램',url:'https://grow.jnu.ac.kr/',icon:'<path d="m4 3 4 7m12-7-4 7"/><circle cx="12" cy="15" r="6"/><path d="m12 12 .9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z"/>'},
    {id:'certificates',title:'증명',path:'포털 · 서비스데스크 · 인터넷증명 · 인터넷증명발급',url:'https://portal.jnu.ac.kr/',action:'포털에서 증명 발급',icon:'<path d="M9 5H5v16h14V5h-4M9 3h6v4H9zM8 11h8m-8 4h8"/>'},
    {id:'eclass',title:'e클래스',path:'수강 과목 · 강의 자료 · 과제',url:'https://sel.jnu.ac.kr/',action:'e클래스 열기',icon:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4m8-4v4m-8 7h1m3 0h1m3 0h1m-9 3h1m3 0h1"/>'}
  ];
  const gradeMax=4.5;
  function gradeRecords(){return courseTermGrades(state.courses,state.grades);}
  function semester(r){return r.year+'년 '+r.term+'학기';}
  let gradeChartObserver;
  function plotGrades(grades,available){
    const width=Math.max(240,available,45+grades.length*69);
    const left=34,right=width-11,top=16,bottom=top+Math.max(116,Math.round(width*.16));
    const y=value=>bottom-(bottom-top)*value/gradeMax;
    const slot=(right-left)/Math.max(1,grades.length);
    const barWidth=Math.min(slot*.48,Math.max(49,(right-left)*.16)),colors=['rose','blue','amber'];
    const grid=[4.5,3,1.5,0].map(v=>'<line x1="'+left+'" x2="'+right+'" y1="'+y(v)+'" y2="'+y(v)+'"/>'+
      '<text x="'+(left-7)+'" y="'+(y(v)+4)+'" text-anchor="end">'+v+'</text>').join('');
    const guides=grades.length?Array.from({length:grades.length+1},(_,i)=>{
      const x=left+slot*i;return '<line x1="'+x+'" x2="'+x+'" y1="'+top+'" y2="'+bottom+'"/>';
    }).join(''):'';
    const bars=grades.map((r,i)=>{
      const x=left+slot*(i+.5),height=bottom-y(r.score),score=r.score.toFixed(2);
      return '<g class="gpa-point '+colors[i%colors.length]+'">'+(height>0?
        '<rect class="gpa-bar" x="'+(x-barWidth/2)+'" y="'+y(r.score)+'" width="'+barWidth+'" height="'+height+'"/>':
        '<line class="gpa-zero" x1="'+(x-barWidth/2)+'" x2="'+(x+barWidth/2)+'" y1="'+bottom+'" y2="'+bottom+'"/>')+
        '<text class="gpa-score" x="'+x+'" y="'+(height>=28?y(r.score)+20:y(r.score)-6)+'" text-anchor="middle">'+score+'</text>'+
        '<text class="gpa-term-label" x="'+x+'" y="'+(bottom+23)+'" text-anchor="middle">'+esc(r.year+' '+r.term+'학기')+'</text></g>';
    }).join('');
    const label=grades.length?'학기별 평점, 4.5점 만점: '+grades.map(r=>semester(r)+' '+r.score.toFixed(2)+(r.legacy?' (기존 입력)':'')).join(', '):'학기별 평점. 입력된 성적 없음.';
    return '<svg class="gpa-chart" viewBox="0 0 '+width+' '+(bottom+32)+'" width="'+width+'" height="'+(bottom+32)+'" role="img" aria-label="'+esc(label)+'">'+
      grid+guides+'<line class="gpa-axis" x1="'+left+'" x2="'+right+'" y1="'+bottom+'" y2="'+bottom+'"/>'+
      '<line class="gpa-axis" x1="'+left+'" x2="'+left+'" y1="'+top+'" y2="'+bottom+'"/>'+bars+
      (grades.length?'':'<text class="gpa-empty" x="'+((left+right)/2)+'" y="'+((top+bottom)/2+4)+'" text-anchor="middle">'+
      (state.courses.length?'평점에 반영할 과목이 없습니다':'아직 입력한 성적이 없습니다')+'</text>')+'</svg>';
  }
  function gradeHistory(){
    return '<h2 class="gpa-card-heading"><a class="gpa-card-link" href="#school/grades/detail">성적(이력) <span aria-hidden="true">+</span></a></h2>'+
      '<span class="gpa-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0V4zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 1v5m-4 2h8m-7 0v-2h6v2"/></svg></span>'+
      '<div class="gpa-plot"></div>';
  }
  function bindGradeChart(){
    const plot=view.querySelector('.gpa-plot');
    if(!plot)return;
    const grades=gradeRecords();
    let previousWidth=0;
    const draw=()=>{
      const width=plot.clientWidth;
      if(!width||width===previousWidth)return;
      previousWidth=width;
      const scrolling=width<45+grades.length*69;
      plot.classList.toggle('gpa-plot-scroll',scrolling);
      if(scrolling){
        plot.tabIndex=0;plot.setAttribute('role','region');plot.setAttribute('aria-label','성적 그래프 가로 스크롤');
      }else{
        plot.removeAttribute('tabindex');plot.removeAttribute('role');plot.removeAttribute('aria-label');
      }
      plot.innerHTML=plotGrades(grades,width);
    };
    draw();
    gradeChartObserver=new ResizeObserver(draw);
    gradeChartObserver.observe(plot);
  }
  function gradeDetail(){
    const grades=new Map(gradeRecords().map(r=>[termKey(r),r]));
    const terms=new Map([...grades].map(([key,r])=>[key,{year:r.year,term:r.term,courses:[]}]));
    for(const course of state.courses){
      const key=termKey(course);
      if(!terms.has(key))terms.set(key,{year:course.year,term:course.term,courses:[]});
      terms.get(key).courses.push(course);
    }
    const blocks=[...terms.values()].sort((a,b)=>termOrder(b,a)).map(term=>{
      const grade=grades.get(termKey(term));
      const courses=term.courses.sort((a,b)=>a.name.localeCompare(b.name,'ko'));
      return '<section class="grade-term"><div class="grade-term-head"><h2>'+esc(semester(term))+'</h2><div class="grade-term-gpa">'+
        (grade?'<span>'+(grade.legacy?'기존 입력 평점':'입력 과목 기준 평점')+'</span><strong>'+grade.score.toFixed(2)+' <small>/ 4.5</small></strong>':'<span>평점에 반영할 과목 없음</span>')+
        '</div></div>'+
        (courses.length?'<ul class="grade-course-list">'+courses.map(r=>'<li class="grade-course"><div><h3>'+esc(r.name)+'</h3><small>'+
          esc([r.category,r.area].filter(Boolean).join(' · '))+'</small></div><div class="grade-course-result"><strong>'+esc(r.grade)+'</strong><small>'+esc(r.credits)+'학점</small></div></li>').join('')+'</ul>':
          '<p class="grade-detail-note">입력된 과목 내역이 없습니다.</p>')+'</section>';
    }).join('');
    return '<div id="grade-detail" tabindex="-1" aria-label="상세 성적"><div class="grade-detail-actions">'+
      '<a href="#school/grades">← 성적 그래프로</a><a href="#pickle/school/grades">성적 입력</a></div>'+
      (blocks||'<section><p>아직 입력한 성적이 없습니다. 피클 입력에서 과목을 추가하면 여기에서 확인할 수 있습니다.</p></section>')+
      '<a class="school-service-link" href="https://portal.jnu.ac.kr/" target="_blank" rel="noopener noreferrer">포털에서 공식 성적 확인 ↗</a></div>';
  }
  const categories=['교양','전공필수','전공선택','전공기초','일반선택','교직','기타'];
  function gradeEditor(){
    const r=state.courses.find(c=>c.id===courseEditing);
    const courses=state.courses.slice().sort((a,b)=>termOrder(a,b)||a.name.localeCompare(b.name,'ko'));
    return '<section id="grade-editor" tabindex="-1"><h2>과목별 성적 입력</h2><p>학기 평점은 과목 평점에 학점을 곱해 합산한 뒤, 평점에 반영되는 학점의 합으로 나눕니다. F는 0점으로 포함하고 S/U는 계산에서 제외합니다.</p>'+
      '<form id="grade-form"><label>년도<input required name="gradeYear" type="number" inputmode="numeric" min="1900" max="2100" step="1" value="'+esc(r?.year)+'"></label>'+
      '<label>학기<select required name="gradeTerm" aria-label="학기"><option value="1">1학기</option><option value="2"'+(r?.term===2?' selected':'')+'>2학기</option></select></label>'+
      '<label>교과구분<select required name="courseCategory"><option value="" disabled'+(!categories.includes(r?.category)?' selected':'')+'>선택</option>'+
      categories.map(x=>'<option value="'+esc(x)+'"'+(r?.category===x?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'+
      (r?.category&&!categories.includes(r.category)?'<small>기존 교과구분: '+esc(r.category)+'. 수정해 저장하려면 새 교과구분을 선택하세요.</small>':'')+
      '<label>교과목명<input required maxlength="120" name="courseName" value="'+esc(r?.name)+'"></label>'+
      '<label>성적<select required name="courseGrade" aria-label="성적"><option value="">선택</option>'+
      Object.keys(gradePoints).map(g=>'<option'+(r?.grade===g?' selected':'')+'>'+g+'</option>').join('')+'</select></label>'+
      '<label>학점<input required name="courseCredits" type="number" inputmode="decimal" min="0" max="99" step="0.01" value="'+esc(r?.credits)+'"></label>'+
      '<label>교양 영역 (해당 시)<input name="courseArea" maxlength="80" value="'+esc(r?.area)+'"></label>'+
      '<button>'+(r?'과목 수정 저장':'과목 저장')+'</button>'+(r?'<button type="button" id="cancel-course-edit">취소</button>':'')+'</form>'+
      courses.map(c=>'<article class="gpa-entry"><h3>'+esc(c.name)+'</h3>'+
        row(semester(c)+' · '+c.category+(c.area?' · '+c.area:''),c.grade+' · '+c.credits+'학점')+
        '<button type="button" data-edit-course="'+esc(c.id)+'" aria-label="'+esc(c.name+' 수정')+'">수정</button> '+
        '<button type="button" data-delete-course="'+esc(c.id)+'" aria-label="'+esc(c.name+' 삭제')+'">삭제</button></article>').join('')+'</section>';
  }
  function writeCourse(id,shown,update){
    const latest={...state,...JSON.parse(localStorage.getItem(storageKey)||'{}')};
    const before=latest.courses.find(c=>c.id===id);
    if(id&&(!before||JSON.stringify(before)!==JSON.stringify(shown)))throw Error('다른 탭에서 이 과목이 변경됐습니다. 새로고침 후 다시 시도하세요.');
    const next=latest.courses.filter(c=>c.id!==id);
    if(update){
      const norm=value=>value.trim().replace(/\s+/g,' ').toLocaleLowerCase('ko-KR');
      if(next.some(c=>termKey(c)===termKey(update)&&norm(c.name)===norm(update.name)))throw Error('같은 학기의 같은 과목이 있습니다. 목록에서 수정하세요.');
      next.push({...update,id:id||crypto.randomUUID()});
    }
    save({...latest,courses:next});
  }
  function bindGradeEditor(){
    const form=view.querySelector('#grade-form');
    if(!form)return;
    const shown=new Map(state.courses.map(c=>[c.id,c]));
    form.onsubmit=e=>{
      e.preventDefault();
      const data=new FormData(form),year=Number(data.get('gradeYear')),term=Number(data.get('gradeTerm'));
      const name=String(data.get('courseName')??'').trim(),category=String(data.get('courseCategory')??'').trim();
      const grade=String(data.get('courseGrade')??''),raw=String(data.get('courseCredits')??''),credits=Number(raw);
      const area=String(data.get('courseArea')??'').trim();
      if(!Number.isInteger(year)||year<1900||year>2100||![1,2].includes(term)||!name||!categories.includes(category)||
        !Object.hasOwn(gradePoints,grade)||!raw||!Number.isFinite(credits)||credits<0||credits>99||
        Math.abs(credits*100-Math.round(credits*100))>1e-8){
        message('년도, 학기, 교과구분, 과목명, 성적, 학점을 확인하세요.');return;
      }
      try{writeCourse(courseEditing,shown.get(courseEditing),{year,term,name,category,grade,credits,area});courseEditing='';render();const nextForm=view.querySelector('#grade-form');nextForm.elements.gradeYear.value=year;nextForm.elements.gradeTerm.value=term;message('과목을 저장했습니다.');}
      catch(error){message(error.message);}
    };
    view.querySelectorAll('[data-edit-course]').forEach(btn=>btn.onclick=()=>{
      courseEditing=btn.dataset.editCourse;render();view.querySelector('[name="courseName"]').focus();
    });
    const cancel=view.querySelector('#cancel-course-edit');
    if(cancel)cancel.onclick=()=>{courseEditing='';render();};
    view.querySelectorAll('[data-delete-course]').forEach(btn=>btn.onclick=()=>{
      const id=btn.dataset.deleteCourse,record=shown.get(id);
      if(!record||!window.confirm(record.name+' 과목을 삭제할까요?'))return;
      try{writeCourse(id,record,null);if(courseEditing===id)courseEditing='';render();message('과목을 삭제했습니다.');}
      catch(error){message(error.message);}
    });
  }
  function graduationCard(detail=false){
    const {curriculumYear,required,earned,remaining,percent}=graduationProgress(state.courses);
    const value=Math.round(percent)+'%';
    return '<section class="school-service gpa-card graduation-card"'+(detail?'':' id="academic-credits" tabindex="-1"')+'>'+
      '<h2 class="gpa-card-heading">'+(detail?'졸업학점 현황':'<a class="gpa-card-link" href="#school/credits/detail">졸업 <span aria-hidden="true">+</span></a>')+'</h2>'+
      '<span class="gpa-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M1 8.5 12 3l11 5.5L12 14 1 8.5Zm5 5 6 3 6-3V18c-3.5 3-8.5 3-12 0v-4.5Z"/><path d="M21 10v8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></span>'+
      '<div class="graduation-year"><span>교육과정 적용연도</span><strong>'+curriculumYear+'년</strong></div>'+
      '<div class="graduation-progress"><dl class="graduation-totals">'+
      '<div><dt>졸업학점</dt><dd data-credit="required">'+required+'</dd></div>'+
      '<div class="graduation-earned"><dt>취득학점</dt><dd data-credit="earned">'+earned+'</dd></div>'+
      '<div><dt>잔여학점</dt><dd data-credit="remaining">'+remaining+'</dd></div></dl>'+
      '<svg class="graduation-ring" viewBox="0 0 100 100" role="img" aria-label="입력한 과목 기준 졸업학점 진행률 '+value+'">'+
      '<circle class="graduation-ring-track" cx="50" cy="50" r="41"/>'+
      (percent>0?'<circle class="graduation-ring-fill" cx="50" cy="50" r="41" pathLength="100" stroke-dasharray="'+percent.toFixed(4)+' 100" transform="rotate(-90 50 50)"/>':'')+
      '<text x="50" y="50" text-anchor="middle" dominant-baseline="central">'+value+'</text></svg></div></section>';
  }
  function graduationDetail(){
    const groups=new Map();
    for(const course of state.courses){
      const units=courseEarnedUnits(course);
      if(!units)continue;
      const category=course.category||'기타';
      if(!groups.has(category))groups.set(category,{units:0,courses:[]});
      const group=groups.get(category);
      group.units+=units;group.courses.push(course);
    }
    const order=category=>categories.includes(category)?categories.indexOf(category):categories.length;
    const blocks=[...groups].sort(([a],[b])=>order(a)-order(b)||a.localeCompare(b,'ko')).map(([category,{units,courses}])=>
      '<section class="grade-term graduation-category"><div class="grade-term-head"><h2>'+esc(category)+'</h2><strong>'+units/100+'학점</strong></div>'+
      '<ul class="grade-course-list">'+courses.sort((a,b)=>termOrder(b,a)||a.name.localeCompare(b.name,'ko')).map(r=>
      '<li class="grade-course"><div><h3>'+esc(r.name)+'</h3><small>'+esc([semester(r),r.area].filter(Boolean).join(' · '))+'</small></div>'+
      '<div class="grade-course-result"><strong>'+courseEarnedUnits(r)/100+'학점</strong></div></li>').join('')+'</ul></section>').join('');
    const portal=schoolServices.find(s=>s.id==='credits').url;
    return '<div id="graduation-detail" tabindex="-1" aria-label="졸업 상세"><div class="grade-detail-actions">'+
      '<a href="#school/credits">← 졸업 카드로</a><a href="#pickle/school/grades">성적 입력</a></div>'+
      graduationCard(true)+'<h2 class="graduation-breakdown-heading">교과구분별 취득학점</h2>'+
      '<p class="grade-detail-note">저장한 과목 중 취득한 학점만 집계합니다. 공식 졸업 요건은 학교 포털에서 확인하세요.</p>'+
      (blocks||'<section><p>아직 취득학점으로 집계된 과목이 없습니다.</p></section>')+
      '<a class="school-service-link" href="'+esc(portal)+'" target="_blank" rel="noopener noreferrer">포털에서 공식 이수 학점 확인 ↗</a></div>';
  }

  const activityCategories=[
    ['credits','학점',150],['language','외국어',200],['career','취업프로그램',200],['volunteer','봉사',100],
    ['awards','수상',100],['internship','현장실습',100],['licenses','자격증',70],['counseling','진로상담',80]
  ];
  function activityValues(source){
    return Object.fromEntries(activityCategories.flatMap(([key,,max])=>{
      const value=source?.[key];
      return typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=max?[[key,value]]:[];
    }));
  }
  function activitiesCard(detail=false){
    const scores=activityValues(state.activityScores);
    const entries=Object.values(scores);
    const total=entries.length?Math.round(entries.reduce((sum,v)=>sum+v,0)*100)/100:'–';
    const upper=Math.max(...entries,0)>100?200:100;
    const rows=activityCategories.map(([key,label,cap])=>{
      const score=scores[key], position=(score??0)/upper*100;
      return '<div class="activity-chart-row"><div class="activity-chart-label">'+label+'<span>('+cap+')</span></div>'+
        '<div class="activity-track" aria-label="'+label+' '+(score===undefined?'미입력':score+'점')+'">'+
        (score===undefined?'':'<span class="activity-bar" style="width:'+position+'%"></span>'+
          '<span class="activity-bar-value'+(position>=80?' inside':'')+'" style="--score-position:'+position+'%">'+score+'</span>')+
        '</div></div>';
    }).join('');
    return '<section class="school-service gpa-card activities-card"'+(detail?'':' id="academic-activities" tabindex="-1"')+'>'+
      '<h2 class="gpa-card-heading">'+(detail?'활동점수 현황':'<a class="gpa-card-link" href="#school/activities/detail">자기계발활동기록부 <span aria-hidden="true">+</span></a>')+'</h2>'+
      '<span class="gpa-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h17M5 17v-2m4 2v-3m4 3v-5m4 5v-7M4 12c7-1 12-4 16-8m-4 0h4v4"/></svg></span>'+
      '<div class="activity-summary"><span>자기계발<br>활동점수</span><div><strong id="activity-total">'+total+'</strong> / 1,000점</div></div>'+
      '<figure class="activity-chart" aria-label="항목별 자기계발 활동점수"><figcaption><i aria-hidden="true"></i>내점수</figcaption>'+
      rows+'<div class="activity-axis" aria-hidden="true">'+Array.from({length:11},(_,i)=>'<span style="left:'+i*10+'%">'+(i*upper/10)+'</span>').join('')+'</div></figure>'+
      '</section>';
  }
  function activityDetail(){
    const scores=activityValues(state.activityScores);
    const portal=schoolServices.find(s=>s.id==='activities').url;
    return '<div id="activity-detail" tabindex="-1"><div class="grade-detail-actions">'+
      '<a href="#school/activities">← 자기계발활동기록부 카드로</a><a href="#pickle/school/activities">활동점수 입력</a></div>'+
      '<div class="school-services">'+activitiesCard(true)+'</div>'+
      '<section><h2>항목별 점수</h2><dl class="activity-score-list">'+
      activityCategories.map(([key,label,cap])=>'<div><dt>'+label+'</dt><dd>'+
        (Object.hasOwn(scores,key)?'<strong>'+scores[key]+'점</strong> / '+cap+'점':'미입력 · 최대 '+cap+'점')+'</dd></div>').join('')+
      '</dl></section><a class="school-service-link" href="'+esc(portal)+'" target="_blank" rel="noopener noreferrer">취업·진로 포털에서 공식 점수 확인 ↗</a></div>';
  }
  function activityEditor(){
    const scores=activityValues(state.activityScores);
    return '<section id="activity-editor" tabindex="-1"><div class="section-head"><h2>자기계발활동 점수 입력</h2><a class="text-link" href="#school/activities/detail">그래프 보기 →</a></div>'+
      '<p>학교 포털의 항목별 활동점수를 입력하세요. 아직 모르는 점수는 빈칸으로 두면 됩니다.</p>'+
      '<form id="activity-scores-form">'+activityCategories.map(([key,label,max])=>
        '<label>'+label+' (최대 '+max+'점)<input name="'+key+'" type="number" min="0" max="'+max+'" step="0.01" value="'+(scores[key]??'')+'"></label>').join('')+
      '<button>활동점수 저장</button></form></section>';
  }
  function bindActivityEditor(){
    const form=view.querySelector('#activity-scores-form');
    if(!form)return;
    form.onsubmit=e=>{
      e.preventDefault();
      const values=new FormData(form), activityScores={};
      for(const [key,label,max] of activityCategories){
        const raw=String(values.get(key)??'').trim();
        if(!raw)continue;
        const value=Number(raw), hundredths=Math.round(value*100);
        if(!Number.isFinite(value)||value<0||value>max||Math.abs(value*100-hundredths)>1e-8){
          message(label+' 점수는 0~'+max+'점 사이에서 소수 둘째 자리까지 입력하세요.');return;
        }
        activityScores[key]=hundredths/100;
      }
      try{
        const latest={...state,...JSON.parse(localStorage.getItem(storageKey)||'{}')};
        save({...latest,activityScores});
        message('활동점수를 저장했습니다.');
      }catch{message('저장 공간을 확인하세요.')}
    };
  }
  const programCategories=[
    {key:'education',label:'교육혁신',url:'https://grow.jnu.ac.kr/'},
    {key:'career',label:'취업프로그램',url:'https://capd.jnu.ac.kr/'},
    {key:'english',label:'영어학습센터',url:'https://elc.jnu.ac.kr/'}
  ];
  // Public notices verified at release. Date shown on the right is the public notice date or enrollment opening date.
  const programs={
    education:[
      ['2026학년도 동계 AI 교육 프로그램(4개 과정)','2026-11-24','2026-11-24','2026-12-31','https://sojoong.kr/notice/notice-board/?mod=document&pageid=2&uid=1058'],
      ['[8차 · 12/23] HAI-UP 학생 AI 역량 강화 프로그램','2026-11-25','2026-11-25','2026-12-18','https://events.jnu.ac.kr/EventView.aspx?eventId=2289'],
      ['[7차 · 12/22] HAI-UP 학생 AI 역량 강화 프로그램','2026-11-25','2026-11-25','2026-12-18','https://events.jnu.ac.kr/EventView.aspx?eventId=2289']
    ],
    career:[
      ['2026학년도 동계방학 취업아카데미','2026-11-23','2026-11-23','2026-12-11','https://eng.jnu.ac.kr/eng/7343/subview.do?enc=Zm5jdDF8QEB8JTJGYmJzJTJGZW5nJTJGOTkzJTJGMTA2MDU1NiUyRmFydGNsVmlldy5kbyUzRg%3D%3D'],
      ['2026 전남대학교 산업 전문가·현직자 온라인 특강','2026-11-26','2026-11-26','2026-12-31','https://events.jnu.ac.kr/EventView.aspx?eventId=2487']
    ],
    english:[
      ['4차 무료 1:1 영어 학습 코칭','2026-10-14','2026-10-14','2026-12-11','https://events.jnu.ac.kr/EventView.aspx?eventId=2341'],
      ['5차 1:1 영어 학습 코칭 일정','2026-10-14',null,null,'https://events.jnu.ac.kr/EventView.aspx?eventId=2341']
    ]
  };
  function programCard(service){
    return '<section class="school-service gpa-card program-card" id="academic-programs" tabindex="-1">'+
      '<h2 class="gpa-card-heading"><a class="program-source" href="'+esc(service.url)+'" target="_blank" rel="noopener noreferrer" aria-label="성장마루 비교과 프로그램 전체보기">비교과프로그램 <span aria-hidden="true">+</span></a></h2>'+
      '<span class="gpa-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+service.icon+'</svg></span>'+
      '<div class="program-filters" role="group" aria-label="비교과 프로그램 분류">'+programCategories.map(c=>
        '<button type="button" data-program-scope="'+c.key+'" aria-controls="program-results" aria-pressed="'+(programScope===c.key)+'">'+c.label+'</button>').join('')+'</div>'+
      '<div id="program-results" aria-live="polite"></div></section>';
  }
  function showPrograms(){
    const box=view.querySelector('#program-results');
    if(!box)return;
    const category=programCategories.find(c=>c.key===programScope);
    const list=programs[programScope];
    const currentDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
    box.innerHTML='<ul class="program-list" aria-label="'+category.label+' 프로그램">'+list.map(([title,date,start,end,url])=>{
      const status=!start||!end?['check','확인']:currentDay<start?['pending','예정']:currentDay>end?['closed','마감']:['open','접수'];
      return '<li><a class="program-row" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+
        '<span class="program-badge '+status[0]+'">'+status[1]+'</span>'+
        '<span class="program-title" title="'+esc(title)+'">'+esc(title)+'</span>'+
        '<time class="program-date" datetime="'+date+'">'+date.replaceAll('-','.')+'</time></a></li>';
    }).join('')+'</ul><p class="program-note">접수 표시는 공고 일정 기준이에요. 잔여 자리와 신청 자격은 원문에서 확인하세요.</p>'+
      '<a class="school-service-link" href="'+esc(category.url)+'" target="_blank" rel="noopener noreferrer">'+category.label+' 전체보기 ↗</a>';
    view.querySelectorAll('[data-program-scope]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.programScope===programScope)));
  }
  function schoolOverview(){
    const status=academicStatus;
    const summary=status?'<div class="school-state-line"><strong>'+esc(status.status)+'</strong><span>'+esc(status.year)+' · '+esc(status.major)+'</span></div>'+
      '<small>첨부 포털 화면 기준 · <time datetime="'+esc(status.asOf)+'">'+esc(status.asOf)+'</time></small>':
      '<p>학적 상태는 전남대 포털에서 확인할 수 있습니다.</p>';
    return '<section class="school-overview" aria-labelledby="school-status"><h2 id="school-status">현재 학적 상태</h2>'+summary+
      '<div class="school-shortcuts" role="group" aria-label="학사 메뉴 바로가기">'+schoolServices.map(s=>
        '<a '+(s.id==='programs'?'class="program-shortcut" ':'')+'href="#school/'+s.id+(['grades','credits','activities'].includes(s.id)?'/detail':'')+'"><span class="school-shortcut-icon"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+s.icon+'</svg></span><span>'+esc(s.title)+'</span></a>').join('')+'</div></section>'+
      '<div class="school-services">'+schoolServices.map(s=>s.id==='grades'?
        '<section class="school-service gpa-card" id="academic-grades" tabindex="-1">'+gradeHistory()+'</section>':s.id==='credits'?graduationCard():s.id==='activities'?activitiesCard():s.id==='programs'?programCard(s):
        '<section class="school-service" id="academic-'+s.id+'" tabindex="-1"><h2>'+esc(s.title)+'</h2><p>'+esc(s.path)+
        '</p><a class="school-service-link" href="'+s.url+'" target="_blank" rel="noopener noreferrer">'+esc(s.action)+'</a></section>').join('')+'</div>';
  }
  function scrollToSchoolService(){
    const [page,area,detail]=location.hash.slice(1).split('/');
    const id=page==='pickle'&&area==='school'&&detail==='grades'?'grade-editor':
      page==='pickle'&&area==='school'&&detail==='activities'?'activity-editor':
      page==='school'&&area==='grades'&&detail==='detail'?'grade-detail':
      page==='school'&&area==='credits'&&detail==='detail'?'graduation-detail':
      page==='school'&&area==='activities'&&detail==='detail'?'activity-detail':
      page==='school'&&schoolServices.some(s=>s.id===area)?'academic-'+area:'';
    if(!id)return false;
    const target=document.getElementById(id);
    if(!target)return false;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start'});
    return true;
  }
  function school(){
    return schoolOverview()+'<section><div class="section-head"><h2>공지 목록</h2><small id="notice-count" aria-live="polite"></small></div>'+
      '<div class="filters" role="group" aria-label="공지 분류">'+scopes.map(scope=>'<button type="button" data-scope="'+scope+'">'+scope+'</button>').join('')+'</div>'+
      '<ul id="notice-list"></ul><p id="notice-empty" class="empty" hidden>조건에 맞는 공지가 없습니다.</p></section>';
  }
  const areas=['finance','spend','qs','school'];
  function route(){
    const [page,area,detail]=location.hash.slice(1).split('/');
    if(page==='school'&&area==='grades'&&detail==='detail')return {input:false,id:'school',gradeDetails:true};
    if(page==='school'&&area==='credits'&&detail==='detail')return {input:false,id:'school',graduationDetails:true};
    if(page==='school'&&area==='activities'&&detail==='detail')return {input:false,id:'school',activityDetails:true};
    if(page==='pickle')return {input:true,id:areas.includes(area)?area:'finance'};
    return {input:false,id:Object.hasOwn(labels,page)?page:'home'};
  }
  function inputView(id){
    const tabs=areas.map(k=>'<a href="#pickle/'+k+'"'+(id===k?' aria-current="page"':'')+'>'+labels[k]+'</a>').join('');
    return '<div class="input-head"><p>이 브라우저에서 저장하면 대시보드에 반영됩니다.</p><a class="text-link" href="#'+id+'">조회 화면 →</a></div>'+
      '<div class="input-tabs" role="group" aria-label="입력 영역">'+tabs+'</div>'+
      (id==='qs'?researchEditor()+qsFundingEditor():editor(id))+(id==='spend'?subscriptionEditor()+recurring(true):id==='school'?gradeEditor()+activityEditor():'');
  }
  function render(){
   gradeChartObserver?.disconnect();
   const {id,input,gradeDetails,graduationDetails,activityDetails}=route();
   document.querySelector('footer').hidden=input||id!=='home';
   const title=gradeDetails?'상세 성적':graduationDetails?'졸업 상세':activityDetails?'자기계발활동기록부 상세':input?'피클 입력':id==='home'?'오늘의 현황':labels[id];
   document.title=title+' · JHS';
   nav.innerHTML=Object.entries(labels).map(([k,v])=>'<a href="#'+k+'"'+(!input&&id===k?' aria-current="page"':'')+'>'+v+'</a>').join('');
   const trigger=document.querySelector('#pickle-trigger');
   trigger.href=(gradeDetails||graduationDetails)?'#pickle/school/grades':(activityDetails||location.hash==='#school/activities')?'#pickle/school/activities':'#pickle/'+(id==='home'?'finance':id);
   trigger.toggleAttribute('data-active',input);
   view.classList.toggle('editing',input);
   view.innerHTML='<div class="page-title"><h1>'+title+'</h1>'+(id==='home'&&!input?'<time datetime="'+today+'">'+esc(new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'long'}).format(new Date()))+'</time>':'')+'</div>'+(gradeDetails?gradeDetail():graduationDetails?graduationDetail():activityDetails?activityDetail():input?inputView(id):({home,finance,spend,qs,school}[id])());
   if(!input&&id==='school'&&!gradeDetails&&!graduationDetails&&!activityDetails){
     bindGradeChart();
     showPrograms();
     view.querySelectorAll('[data-program-scope]').forEach(btn=>btn.onclick=()=>{programScope=btn.dataset.programScope;showPrograms()});
     showNotices();
     bindNoticeReads();
     view.querySelectorAll('[data-scope]').forEach(btn=>btn.onclick=()=>{schoolScope=btn.dataset.scope;showNotices()});
   }
   if(id==='qs'){if(input)bindQsFunding();else bindQsGrowth();}
   if(input){bindEditor(id);if(id==='spend')bindSubscriptionEditor();if(id==='school'){bindGradeEditor();bindActivityEditor();}}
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
  window.addEventListener('storage',event=>{
    if(event.key===noticeReadKey){
      readNotices=storedNoticeReads();
      view.querySelectorAll('#notice-list a').forEach(link=>setNoticeReadStyle(link,readNotices.has(link.getAttribute('href'))));
      return;
    }
    if(event.key!==storageKey||!event.newValue)return;
    Object.assign(state,JSON.parse(event.newValue));
    if(!route().input)render();
  });
  window.addEventListener('hashchange',()=>{editing='';subscriptionEditing='';courseEditing='';render();if(!scrollToSchoolService())window.scrollTo(0,0)});
  render();
  scrollToSchoolService();
}
