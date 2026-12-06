from datetime import datetime, timezone
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':360,'height':800},is_mobile=True)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.clock.set_fixed_time(datetime(2026,12,6,tzinfo=timezone.utc));p.goto('http://127.0.0.1:8185/site/');p.wait_for_selector('a.card')
 assert '0원' not in p.locator('main').inner_text()
 for name in ['금융','소비 현황','QS 연구소','행정·학사','홈']:
  p.get_by_role('navigation').get_by_text(name,exact=True).click()
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
 def goto(s):
  p.get_by_role('navigation').get_by_text(s,exact=True).click()
  p.get_by_role('heading',name='오늘의 현황' if s=='홈' else s,exact=True,level=1).wait_for()
 def upload(s):
  p.evaluate("document.querySelector('#message').textContent=''")
  p.locator('#csv').set_input_files({'name':'test.csv','mimeType':'text/csv','buffer':s.encode()})
  p.wait_for_function("document.querySelector('#message').textContent.length>0")
  assert p.locator('#message').inner_text()=='명세서를 반영했습니다.', p.locator('#message').inner_text()
 goto('금융');csv='계좌ID,계좌명,기준일,잔액,투자평가액\nA,모의계좌,2026-12-01,10000,5000';upload(csv);upload(csv);assert '50.0%' in p.locator('main').inner_text()
 goto('소비 현황');upload('계좌ID,거래ID,거래일,유형,거래처,항목,금액\nA,1,2026-11-01,구매,월간,문화,2000\nA,2,2026-12-01,구매,월간,문화,2000\nA,3,2026-12-02,이체,은행,제외,5000\nA,4,2026-12-02,카드대금,카드,제외,2000');p.get_by_text('내 구독으로 확인').click();p.wait_for_selector('text=확인한 구독')
 goto('홈');assert '2,000원' in p.locator('main').inner_text() and '10,000원' in p.locator('main').inner_text()
 goto('QS 연구소');p.locator('summary').click()
 for k,v in dict(strategy='테스트',date='2026-12-04',start='2026-11-01',end='2026-11-30',result='비교 진행').items():p.locator('[name='+k+']').fill(v)
 p.get_by_text('검증 기록 저장').click();goto('홈');p.reload();p.wait_for_selector('text=검증 완료');assert not errors,errors
 print('PASS 360px navigation, CSV idempotence, net spending, subscription, QS persistence')
