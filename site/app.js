export function mountDashboard({spending, subscriptions}, notice) {
  const labels={home:'홈',finance:'금융',spend:'소비 현황',qs:'QS 연구소',school:'행정·학사'};
  const view=document.querySelector('#view'), nav=document.querySelector('nav');
  const dateInSeoul=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
  let today=dateInSeoul(),current=today.slice(0,7);
  const storageKey='JHS:dashboard:v1';
  let month=current, manualMonth=false, timer, editing='';
  let schoolScope='전체', schoolSearch='';
  const drafts=new Map(), editorSelection=new Map();
  let activeDraft=null;
  // Verified exception for this exact round, not a heuristic for other notices.
  const scholarshipSources=[
    'https://physics.jnu.ac.kr/bbs/physics/2148/1061460/artclView.do',
    'https://physics.jnu.ac.kr/bbs/physics/2140/1061383/artclView.do'
  ];
  const scholarshipOfficial='https://www.kosaf.go.kr/ko/notice.do?mode=view&naviParam=DN%2C08%2C01%2C00&seqNo=21508';
  const scholarshipDeadline='2027-01-07T18:00:00+09:00', documentsDeadline='2027-01-14T18:00:00+09:00';
  const deadlineState=()=>[scholarshipDeadline,documentsDeadline].map(s=>Number(new Date())>=Date.parse(s)).join(':');
  let shownDeadlineState=deadlineState();
  const initialState=()=>({finance:[],spend:[],confirmed:[],school:[],qs:null});
  let state=initialState();
  function readState(){
    try{
      const loaded=JSON.parse(localStorage.getItem(storageKey));
      if(loaded!==null&&(typeof loaded!=='object'||Array.isArray(loaded)))throw Error();
      const latest=Object.assign(initialState(),loaded);
      if(!['finance','spend','confirmed','school'].every(k=>Array.isArray(latest[k])))throw Error();
      return latest;
    }
    catch{throw Error('이 기기의 저장 자료를 읽을 수 없어 저장하지 않았습니다. 입력은 화면에 남아 있습니다.')}
  }
  try{state=readState()}catch{message('이 기기의 저장 자료를 읽을 수 없습니다.')}
  const sameRecord=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function checkUnchanged(before,latest){
    if(!sameRecord(before,latest))throw Error('다른 탭에서 이 항목이 바뀌어 저장하지 않았습니다. 입력을 복사한 뒤 항목을 다시 열어 최신 내용과 비교하세요.');
  }
  const feedback='<p id="form-feedback" role="alert" hidden></p>';
  const draftHint='<p class="muted" data-draft-hint hidden>작성 중인 내용은 이 탭에서만 유지됩니다. 새로고침하면 사라집니다.</p>'+
    '<button type="button" data-discard-draft hidden>초안 지우고 최신 기록 보기</button>';
  function fieldValues(form){
    return Object.fromEntries([...form.elements].filter(el=>el.name&&!el.disabled).map(el=>[el.name,el.value]));
  }
  function retainDraft(){
    if(!activeDraft)return;
    const {form,key,initial,before}=activeDraft, values=fieldValues(form);
    if(sameRecord(initial,values))drafts.delete(key);
    else drafts.set(key,{values,initial,before});
    activeDraft=null;
  }
  function clearDraft(){
    if(activeDraft)drafts.delete(activeDraft.key);
    activeDraft=null;
  }
  function prepareDraft(form,type,selection,before){
    if(!form.elements)return before;
    const key=JSON.stringify([type,selection]), old=drafts.get(key);
    const initial=old?.initial??fieldValues(form);
    if(old)for(const input of form.elements){
      if(Object.hasOwn(old.values,input.name))input.value=old.values[input.name];
    }
    activeDraft={form,key,initial,before:old?old.before:before};
    const hint=form.querySelector('[data-draft-hint]'), discard=form.querySelector('[data-discard-draft]');
    const update=()=>{const clean=sameRecord(initial,fieldValues(form));hint.hidden=clean;discard.hidden=clean;};
    form.addEventListener('input',update);
    form.addEventListener('change',update);
    update();
    discard.onclick=()=>{
      try{state=readState();clearDraft();render();message('최신 기록을 불러왔습니다.')}
      catch(error){formFeedback(error)}
    };
    return activeDraft.before;
  }
  function formFeedback(error){
    const el=view.querySelector('#form-feedback');
    el.hidden=!error;
    el.textContent=error?.message||'';
  }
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
  function balanceBasis(accounts){
    const dates=[...new Set(accounts.map(r=>r.date).filter(Boolean))].sort();
    if(!dates.length)return '기준일 미확인';
    return dates.length===1&&accounts.every(r=>r.date===dates[0])?'잔액 기준 '+dates[0]:'계좌별 기준일 다름';
  }
  function home(){
    const accounts=state.finance, {total:cost,groups,selected}=spending(state.spend,current);
    const notices=schoolNotices();
    const due=notices.map(r=>({r,stage:nextDeadline(r)})).filter(x=>x.stage).sort((a,b)=>a.stage.sortKey.localeCompare(b.stage.sortKey));
    const nearest=due[0];
    const stamp=notice.checked?' · '+time(notice.checked):'';
    const cards=card('finance','총자산',accounts.length?money(accounts.reduce((n,r)=>n+r.balance,0)):'잔액 미입력',accounts.length?accounts.length+'개 계좌 · '+balanceBasis(accounts):'첫 계좌 등록하기')+
      card('spend','이번 달 지출',cost===null?'구매·환불 미입력':money(cost),cost===null?(selected.length?'이체·카드대금·수입은 제외':'거래 내역 입력하기'):current+' 기준')+
      card('qs','최근 QS 검증',state.qs?.status||'연구 자료 연결 전',state.qs?.date||'검증 기록 확인하기')+
      card('school','가장 가까운 마감',nearest?deadlineLabel(nearest.stage):'확인된 마감 없음',nearest?nearest.stage.action+' · '+nearest.r.title:'학사 공지 확인하기');
    return '<div class="grid">'+cards+'</div><div class="overview-panels"><section class="agenda"><div class="section-head"><h2>다가오는 학사 마감</h2><a href="#school">공지 전체 →</a></div>'+
      (due.length?due.slice(0,3).map(({r,stage})=>'<a class="agenda-item" href="'+esc(r.official||r.url)+'" target="_blank" rel="noreferrer"><time datetime="'+esc(stage.at||stage.date)+'">'+esc(deadlineLabel(stage))+'</time><span>'+dateBadge(stage.date)+' '+esc(stage.action+' · '+r.title)+'</span><i aria-hidden="true">↗</i></a>').join(''):'<p>확인된 예정 마감이 없습니다.</p>')+
      (notices.some(r=>r.applicationReview)?'<p><a href="#school">국가장학금 신청 마감 원문 확인 필요 →</a></p>':'')+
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
  function schoolNotices() {
    const records=notices();
    const candidates=records.filter(r=>scholarshipSources.includes(r.url));
    if(!candidates.length)return records;
    const canonical=scholarshipSources.map(url=>candidates.find(r=>r.url===url)).find(Boolean);
    const amendments=candidates.filter(r=>{
      const edit=state.school.find(e=>e.url===r.url);
      const source=notice.items.find(n=>n.url===r.url);
      return edit&&['deadline','evidence'].some(key=>Object.hasOwn(edit,key)&&edit[key]!==source?.[key]);
    });
    const dates=new Set((amendments.length?amendments:candidates).map(r=>r.deadline??null));
    const date=dates.size===1?[...dates][0]:null;
    const verified=!amendments.length&&date===scholarshipDeadline.slice(0,10);
    const application=verified?{action:'신청',at:scholarshipDeadline}:
      date&&/^\d{4}-\d{2}-\d{2}$/.test(date)?{action:'신청',date}:null;
    return records.flatMap(r=>r===canonical?[{...r,kind:'장학',title:'2027학년도 1학기 국가장학금 1차 신청',
      official:scholarshipOfficial, sourceUrls:candidates.map(c=>c.url),
      applicationReview:!application, applicationEdited:amendments.length>0,
      evidence:amendments.length?[...new Set(amendments.map(c=>c.evidence).filter(Boolean))].join(' · '):r.evidence,
      stages:[
        ...(application?[application]:[]),
        {action:'신청한 경우 · 서류·가구원 동의',at:documentsDeadline}
      ]}]:candidates.includes(r)?[]:[r]);
  }
  function dateStages(r){
    return r.stages?.map(s=>{
      const date=s.at?.slice(0,10)||s.date;
      return {...s,date,sortKey:s.at||date+'T23:59:59+09:00'};
    }).sort((a,b)=>a.sortKey.localeCompare(b.sortKey))||
      (r.deadline?[{action:r.deadline_action==='선택 참여'?'선택 참여':'신청',date:r.deadline,sortKey:r.deadline+'T23:59:59+09:00'}]:[]);
  }
  function past(stage){
    return stage.at?Number(new Date())>=Date.parse(stage.at):stage.date<today;
  }
  function nextDeadline(r){return dateStages(r).find(s=>!past(s))}
  function deadlineLabel(s){
    return shortDate(s.date)+(s.at?' '+s.at.slice(11,16)+' (한국시간)':' · 시간 미확인');
  }
  function noticeDeadlines(r){
    const stages=dateStages(r);
    const unresolved=r.applicationReview||!stages.length?row('신청 마감','원문 확인 필요'):'';
    const local=r.applicationEdited?'<p class="muted">신청 마감 · 이 브라우저에서 수정. 공식 원문과 대조하세요.</p>':'';
    return unresolved+stages.map(s=>row(s.action+(past(s)?' 마감됨':' 마감'),deadlineLabel(s))).join('')+local;
  }
  function noticeSources(r){
    if(!r.official)return '';
    return '<p><a href="'+esc(r.official)+'" target="_blank" rel="noreferrer">한국장학재단 원문 ↗</a>'+r.sourceUrls.map((url,i)=>
      ' · <a href="'+esc(url)+'" target="_blank" rel="noreferrer">학과 공지 '+(i+1)+' ↗</a>').join('')+'</p>';
  }
  function spendIdentity(r){
    const text=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('ko-KR');
    return [r.date,r.type,text(r.account),text(r.merchant),r.amount];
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
    return '<section><h2 id="entry-heading" tabindex="-1">'+title+' 입력·수정</h2>'+
      '<label>편집할 항목<select id="edit-record"><option value="">새로 입력</option>'+options+'</select></label>'+
      '<form id="entry-form">'+fields+feedback+'<button type="submit">'+title+' 저장</button>'+
      (type==='spend'?'<button type="submit" id="confirm-duplicate" aria-describedby="form-feedback" hidden>별개 거래로 저장</button>':'')+draftHint+'</form></section>';
  }
  function bindEditor(type) {
    const form=view.querySelector('#entry-form');
    if(!form)return;
    view.querySelector('#edit-record').onchange=e=>{editing=e.target.value;editorSelection.set(type,editing);render()};
    const selected=editing, before=prepareDraft(form,type,selected,state[type]);
    const getKey=r=>type==='school'?r.url:r.key;
    const duplicate=type==='spend'?view.querySelector('#confirm-duplicate'):null;
    let pendingDuplicate=null;
    if(duplicate)form.oninput=()=>{
      if(pendingDuplicate===null)return;
      pendingDuplicate=null;duplicate.hidden=true;formFeedback();
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const requestedDuplicate=duplicate&&e.submitter===duplicate;
      const approved=requestedDuplicate?pendingDuplicate:null;
      pendingDuplicate=null;
      if(duplicate)duplicate.hidden=true;
      formFeedback();
      const data=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
      try {
        for(const input of form.querySelectorAll('[required]'))
          if(!data[input.name])throw Error('필수 항목을 입력하세요.');
        const latest=readState(), items=latest[type].slice();
        const entryKey=type==='school'?data.url:selected;
        if(entryKey){
          checkUnchanged(before.find(r=>getKey(r)===entryKey),items.find(r=>getKey(r)===entryKey));
        }
        let index=items.findIndex(r=>getKey(r)===selected);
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
          if(index<0){
            checkUnchanged(before.find(r=>r.name===data.name),items[same]);
            index=same;
          }
          else if(same>=0&&same!==index)throw Error('같은 이름의 계좌가 있습니다.');
          if(index>=0&&data.date<items[index].date)throw Error('이미 저장된 잔액보다 이전 기준일입니다.');
          record={...data,key:items[index]?.key||crypto.randomUUID()};
        } else {
          data.amount=Number(data.amount);
          if(!Number.isSafeInteger(data.amount))throw Error('정수 금액을 확인하세요.');
          if(index<0){
            const identity=spendIdentity(data);
            const matches=items.filter(r=>sameRecord(spendIdentity(r),identity));
            const fingerprint=JSON.stringify([data,matches.map(r=>r.key).sort()]);
            if(matches.length&&approved!==fingerprint){
              pendingDuplicate=fingerprint;duplicate.hidden=false;
              formFeedback(Error('거래일·계좌·유형·거래처·금액이 같은 기록이 '+matches.length+'건 있습니다. 실제로 다른 거래라면 “별개 거래로 저장”을 누르세요.'));
              return;
            }
            if(requestedDuplicate&&!matches.length)throw Error('같은 거래가 더 이상 없습니다. 내용을 확인하고 거래 저장을 눌러 주세요.');
          }
          record={...data,key:items[index]?.key||crypto.randomUUID()};
        }
        if(index<0)items.push(record);else items[index]=record;
        save({...latest,[type]:items,[type+'Time']:new Date().toISOString()});
        if(type==='spend'){month=data.date.slice(0,7);manualMonth=month!==current;}
        editing=type==='school'?record.url:record.key;
        editorSelection.set(type,editing);clearDraft();
        render();message('저장했습니다.');
      }catch(error){formFeedback(error)}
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
    const basis=balanceBasis(rows);
     const range=rows.map(r=>r.date).filter(Boolean).sort();
     const dateNote=basis==='계좌별 기준일 다름'?'계좌마다 다른 날짜의 잔액을 더한 값입니다.'+(range.length?' '+range[0]+' ~ '+range.at(-1):''):basis;
     return '<div class="columns"><section><h2>자산 구성</h2>'+row('총자산',money(total))+'<p class="muted">'+esc(dateNote)+'</p>'+
      row('투자평가액',money(invest))+row('투자 비중',total?(100*invest/total).toFixed(1)+'%':'산출 전')+
      (total?'<meter aria-label="투자 자산 비중" min="0" max="'+total+'" value="'+invest+'"></meter>':'')+
      '</section><section><h2>계좌별 잔액</h2>'+rows.map(r=>row(r.name+' · '+r.date,money(r.balance))).join('')+'</section></div>';
  }
  function recurringDate(s){
    if(s.next<today)return row('지난 결제 추정일',s.next)+
      row('최근 결제 기록',s.last.date)+'<p class="muted">이후 결제 여부는 확인되지 않았습니다.</p>';
    return row(s.next===today?'오늘 결제일 · 추정':'다음 결제일 · 추정',s.next);
  }
  function recurring(manage=false) {
    const subs=subscriptions(state.spend,state.confirmed);
    if(manage&&!subs.length)return '';
    return '<section><h2>정기 구독</h2>'+(subs.length?subs.map(s=>'<article><h3>'+esc(s.last.merchant)+'</h3>'+
      row(s.confirmed?'확인한 구독':'반복 결제 추정',money(s.last.amount))+recurringDate(s)+
      (manage?'<button type="button" data-sub="'+esc(s.key)+'">'+(s.confirmed?'확인 해제':'내 구독으로 확인')+'</button>':'')+'</article>').join(''):
      '<p class="muted">같은 계좌에서 매달 반복되는 결제가 확인되면 표시됩니다.</p>')+'</section>';
  }
  function bindSubscriptions(){
    const visible=new Map(subscriptions(state.spend,state.confirmed).map(s=>[s.key,s]));
    view.querySelectorAll('[data-sub]').forEach(btn=>btn.onclick=()=>{
      const key=btn.dataset.sub;
      try{
        const latest=readState();
        const current=subscriptions(latest.spend,latest.confirmed).find(s=>s.key===key);
        const previous=visible.get(key);
        if(!previous||!current||!sameRecord(previous,current)){
          state=latest;
          refreshSubscriptions(btn,key);
          message('정기 구독 목록이 바뀌었습니다. 최신 내용을 확인해 주세요.');
          return;
        }
        const confirmed=current.confirmed?latest.confirmed.filter(k=>k!==key):[...latest.confirmed,key];
        save({...latest,confirmed});
        refreshSubscriptions(btn,key);
        message(current.confirmed?'구독 확인을 해제했습니다.':'내 구독으로 확인했습니다.');
      }catch(error){message(error.message||'저장 공간을 확인하세요.')}
    });
  }
  function refreshSubscriptions(button,key){
    const manager=view.querySelector('#subscription-manager');
    if(!manager)return;
    const hadFocus=button&&document.activeElement===button;
    manager.innerHTML=recurring(true);
    bindSubscriptions();
    if(hadFocus){
      const next=[...manager.querySelectorAll('[data-sub]')].find(btn=>btn.dataset.sub===key);
      if(next)next.focus();
    }
  }
  function spend(){
    const {total,groups,selected}=spending(state.spend,month);
    return '<div class="columns"><section><div class="section-head"><h2>월별 지출</h2><input aria-label="조회 월" type="month" id="month" value="'+month+'"></div>'+
      (total===null?empty('spend',selected.length?'이 달의 구매·환불 기록이 없습니다. 이체·카드대금·수입은 순지출에 포함하지 않습니다.':'이 달의 거래 자료가 없습니다.','거래 입력'):
        row('순지출',money(total))+'<p class="muted">구매 금액에서 환불을 뺀 값입니다. 이체·카드대금·수입은 제외합니다.</p>'+categoryBars(groups))+
      (selected.length?'<details><summary>거래 내역 '+selected.length+'건</summary>'+selected.map(r=>row(r.date+' · '+r.merchant,r.type+' '+money(r.amount))).join('')+'</details>':'')+
      '</section>'+recurring()+'</div>';
  }
  const archive='https://chatgpt.com/library?file_id=libfile_fde3_f-f8a05a436cd88191be174ae732f94016_06d7b38a84108191a50c151f7542ee1f&account_id=personal';
  function qs(){
   const q=state.qs;
   return '<section><h2>'+esc(q?.status||'연구 자료 연결 전')+'</h2>'+(q?row('확정 전략',q.strategy)+row('검증일',q.date)+row('검증 기간',q.start+' ~ '+q.end)+row('후보 비교',q.result):'<p>확정 전략과 검증 기록을 연결하면 홈에 최근 상태가 표시됩니다.</p>')+
   '<a target="_blank" rel="noreferrer" href="'+archive+'">기존 비공개 구현 점검 보고서 ↗</a></section>';
  }
  function researchEditor(){
   const q=state.qs;
   return '<section><h2 id="entry-heading" tabindex="-1">검증 기록 입력·수정</h2><form id="research">'+
   [['strategy','확정 전략','text'],['date','검증일','date'],['start','검증 시작일','date'],['end','검증 종료일','date'],['result','개선 후보와의 비교 결과','text']].map(([k,label,t])=>'<label>'+label+' <input required name="'+k+'" type="'+t+'" value="'+esc(q?.[k])+'"></label>').join('')+
   '<label>검증 상태 <select name="status">'+['검증 완료','추가 검증 필요'].map(s=>'<option'+(q?.status===s?' selected':'')+'>'+s+'</option>').join('')+'</select></label>'+feedback+'<button>검증 기록 저장</button>'+draftHint+'</form></section>';
  }
  const scopes=['전체','학사','장학','마감 예정'];
  function filteredNotices(){
    const query=schoolSearch.trim().toLocaleLowerCase();
    const records=schoolNotices().filter(r=>(schoolScope==='전체'||schoolScope===r.kind||
      (schoolScope==='마감 예정'&&nextDeadline(r)))&&[r.title,r.target,r.documents].some(value=>String(value||'').toLocaleLowerCase().includes(query)));
    const number=r=>Number(r.url.split('/').at(-2))||0;
    records.sort((a,b)=>schoolScope==='마감 예정'?nextDeadline(a).sortKey.localeCompare(nextDeadline(b).sortKey):number(b)-number(a));
    return records;
  }
  function showNotices(){
    const rows=filteredNotices();
    view.querySelector('#notice-count').textContent=rows.length+'건';
    view.querySelector('#notice-list').innerHTML=rows.length?rows.map(r=>'<article><small>'+esc(r.kind)+'</small><h3><a target="_blank" rel="noreferrer" href="'+esc(r.official||r.url)+'">'+esc(r.title)+' ↗</a></h3>'+noticeDeadlines(r)+noticeSources(r)+'<details><summary>대상·서류 확인</summary><dl>'+
   [['신청 대상',r.target],['필요 서류',r.documents],['휴학생',r.leave],['군 복무자',r.military],['마감 근거',r.evidence],...(r.summary?[['AI 요약',r.summary]]:[])].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl></details></article>').join(''):'<p class="empty">조건에 맞는 공지가 없습니다.</p>';
    view.querySelectorAll('[data-scope]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.scope===schoolScope)));
  }
  function school(){
    return '<section><div class="section-head"><h2>학사·장학 공지</h2><small id="notice-count" aria-live="polite"></small></div>'+
      '<input id="notice-search" type="search" aria-label="공지 검색" placeholder="제목 · 신청 대상 · 서류 검색" value="'+esc(schoolSearch)+'">'+
      '<div class="filters" role="group" aria-label="공지 분류">'+scopes.map(scope=>'<button data-scope="'+scope+'">'+scope+'</button>').join('')+'</div><div id="notice-list"></div></section>'+
      '<section><h2>'+esc(status())+'</h2><p>최근 조회 '+esc(time(notice.checked))+'<br>전체 게시판 최근 성공 '+esc(time(notice.success))+'</p><a href="https://physics.jnu.ac.kr/physics/13131/subview.do">학과 공지 ↗</a> · <a href="https://physics.jnu.ac.kr/physics/13135/subview.do">장학안내 ↗</a></section>';
  }
  const areas=['finance','spend','qs','school'];
  function route(){
    const [page,area]=location.hash.slice(1).split('/');
    if(page==='pickle')return {input:true,id:areas.includes(area)?area:'finance'};
    return {input:false,id:Object.hasOwn(labels,page)?page:'home'};
  }
  function inputView(id){
    const tabs=areas.map(k=>'<a href="#pickle/'+k+'"'+(id===k?' aria-current="page"':'')+'>'+labels[k]+'</a>').join('');
    return '<div class="input-head"><p>이 브라우저에만 저장됩니다. 다른 기기나 피클의 별도 브라우저에는 동기화되지 않습니다.</p><a class="text-link" href="#'+id+'">조회 화면 →</a></div>'+
      '<div class="input-tabs" role="group" aria-label="입력 영역">'+tabs+'</div>'+
      (id==='qs'?researchEditor():editor(id))+(id==='spend'?'<div id="subscription-manager">'+recurring(true)+'</div>':'');
  }
  function render(){
   retainDraft();
   shownDeadlineState=deadlineState();
   const {id,input}=route();
   const title=input?'피클 입력':id==='home'?'오늘의 현황':labels[id];
   document.title=title+' · JHS';
   nav.innerHTML=Object.entries(labels).map(([k,v])=>'<a href="#'+k+'"'+(!input&&id===k?' aria-current="page"':'')+'>'+v+'</a>').join('');
   const trigger=document.querySelector('#pickle-trigger');
   trigger.href='#pickle/'+(id==='home'?'finance':id);
   trigger.toggleAttribute('data-active',input);
   view.classList.toggle('editing',input);
   view.innerHTML='<div class="page-title"><h1 id="page-heading" tabindex="-1">'+title+'</h1>'+(id==='home'&&!input?'<time datetime="'+today+'">'+esc(new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'long'}).format(new Date()))+'</time>':'')+'</div>'+(input?inputView(id):({home,finance,spend,qs,school}[id])());
   if(!input&&id==='school'){
     showNotices();
     view.querySelector('#notice-search').oninput=e=>{schoolSearch=e.target.value;showNotices()};
     view.querySelectorAll('[data-scope]').forEach(btn=>btn.onclick=()=>{schoolScope=btn.dataset.scope;showNotices()});
   }
   if(input)bindEditor(id);
   const picker=document.querySelector('#month');
   if(picker)picker.onchange=()=>{month=picker.value||current;manualMonth=month!==current;render()};
   if(input&&id==='spend')bindSubscriptions();
   const form=document.querySelector('#research');
   const beforeQS=form?prepareDraft(form,'qs','',state.qs):state.qs;
   if(form)form.onsubmit=e=>{e.preventDefault();formFeedback();const q=Object.fromEntries(new FormData(form));
   if(q.start>q.end||q.end>q.date||q.date>today){formFeedback(Error('검증 기간과 검증일 순서를 확인하세요.'));return}
   try{const latest=readState();checkUnchanged(beforeQS,latest.qs);save({...latest,qs:q});clearDraft();render();message('검증 기록을 연결했습니다.')}catch(error){formFeedback(error)}};
  }
  function syncCalendar(){
    const next=dateInSeoul();
    if(next===today)return false;
    today=next;current=today.slice(0,7);
    if(!manualMonth)month=current;
    document.querySelector('#today').textContent=today.replaceAll('-','.');
    return true;
  }
  function onReturn(){
    const dateChanged=syncCalendar(), clock=deadlineState(), cutoffChanged=clock!==shownDeadlineState;
    const {id,input}=route();
    if(input){
      if(dateChanged&&id==='spend'){
        const active=document.activeElement;
        const manager=view.querySelector('#subscription-manager');
        if(manager?.contains?.(active)&&active?.dataset?.sub)refreshSubscriptions(active,active.dataset.sub);
        else refreshSubscriptions();
      }
      return;
    }
    if(dateChanged||(cutoffChanged&&id==='home'))render();
    else if(cutoffChanged&&id==='school')showNotices();
    shownDeadlineState=clock;
  }
  window.addEventListener('focus',onReturn);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')onReturn()});
  document.querySelector('#today').textContent=today.replaceAll('-','.');
  window.addEventListener('storage',event=>{
    if(event.key!==storageKey&&event.key!==null)return;
    try{state=readState()}catch(error){message(error.message);return}
    if(!route().input)render();
  });
  window.addEventListener('hashchange',()=>{
    const next=route();
    editing=next.input?(editorSelection.get(next.id)||''):'';
    syncCalendar();render();
    const heading=view.querySelector(route().input?'#entry-heading':'#page-heading');
    heading?.focus?.({preventScroll:true});
    window.scrollTo(0,0);
  });
  render();
}
