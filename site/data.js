export const formats={
  finance:['계좌ID','계좌명','기준일','잔액','투자평가액'],
  spend:['계좌ID','거래ID','거래일','유형','거래처','항목','금액']
};
export const examples={
 finance:'A01,생활계좌,2026-12-01,1200000,0\nA02,증권계좌,2026-12-01,3000000,2400000',
 spend:'A01,001,2026-12-01,구매,서점,도서,17000\nA01,002,2026-12-02,카드대금,카드사,정산,17000'
};
export function csv(source){
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 source=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 for(let i=0;i<source.length;i++){
  const c=source[i];
  if(quoted){
   if(c==='"' && source[i+1]==='"'){cell+='"';i++}
   else if(c==='"'){quoted=false;closed=true}
   else cell+=c;
  }else if(c===','||c==='\n'){
   row.push(cell.trim());cell='';closed=false;
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else if(c==='"' && !cell && !closed){quoted=true}
  else if(closed || c==='"'){throw Error('따옴표 형식을 확인하세요.')}
  else cell+=c;
 }
 if(quoted)throw Error('닫히지 않은 따옴표가 있습니다.');
 row.push(cell.trim());if(row.some(Boolean))rows.push(row);return rows;
}
export function dateOK(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s}
function amount(s){
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s)||!Number.isSafeInteger(Number(s.replaceAll(',',''))))throw Error('금액은 0 이상의 정수 원 단위입니다.');
 return Number(s.replaceAll(',',''));
}
export function merge(old,source,type){
 const [header,...rows]=csv(source),cols=formats[type];
 if(!header||!rows.length||new Set(header).size!==header.length||!cols.every(c=>header.includes(c)))throw Error('지원 열과 데이터 행을 확인하세요.');
 const records=new Map(old.map(v=>[v.key,v]));
 for(const [i,row] of rows.entries()){
  try{
   if(row.length!==header.length)throw Error('열 개수가 다릅니다.');
   const [account,second,date,a,b,c,d]=cols.map(col=>row[header.indexOf(col)]);
   if(!account||!second||!dateOK(date))throw Error('ID, 이름 또는 날짜를 확인하세요.');
   if(type==='finance'){
    const balance=amount(a),invest=amount(b);
    if(invest>balance)throw Error('투자평가액이 잔액을 초과합니다.');
    const prev=records.get(account);
    if(!prev||date>=prev.date)records.set(account,{key:account,name:second,date,balance,invest});
   }else{
    if(!['구매','환불','이체','카드대금','수입'].includes(a)||!b||!c)throw Error('유형, 거래처, 항목을 확인하세요.');
    const key=JSON.stringify([account,second]);
    records.set(key,{key,account,date,type:a,merchant:b,category:c,amount:amount(d)});
   }
  }catch(e){throw Error((i+2)+'행 · '+e.message)}
 }
 return [...records.values()];
}
export function spending(rows,month){
 const selected=rows.filter(r=>r.date.startsWith(month)),groups=new Map();
 let total=0, included=0;
 for(const r of selected){
  if(!['구매','환불'].includes(r.type))continue;
  included++;
  const value=r.type==='구매'?r.amount:-r.amount;
  total+=value;groups.set(r.category,(groups.get(r.category)||0)+value);
 }
 return {total:included?total:null,groups,selected};
}
export function subscriptions(rows,confirmed){
 const groups=new Map(),out=[],confirmedKeys=new Set(confirmed);
 for(const r of rows.filter(r=>r.type==='구매')){
  const key=JSON.stringify([r.account,r.merchant,r.amount]);
  if(!(r.amount>0)&&!confirmedKeys.has(key))continue;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r);
 }
 for(const [key,list] of groups){
  list.sort((a,b)=>b.date.localeCompare(a.date));
  const [last]=list;
  // Separate purchases on the same day are one date of recurrence evidence, not one ledger row.
  const previous=list.find(r=>r.date!==last.date);
  const gap=previous?(Date.parse(last.date)-Date.parse(previous.date))/86400000:0;
  const isConfirmed=confirmedKeys.has(key);
  if(!isConfirmed&&(gap<26||gap>35||last.date.slice(0,7)===previous?.date.slice(0,7)))continue;
  const next=new Date(last.date);const day=next.getUTCDate();
  next.setUTCDate(1);next.setUTCMonth(next.getUTCMonth()+2);next.setUTCDate(0);
  next.setUTCDate(Math.min(day,next.getUTCDate()));
  out.push({key,last,next:next.toISOString().slice(0,10),confirmed:isConfirmed});
 }
 return out;
}
