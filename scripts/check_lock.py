"""Check the encrypted entry flow with independent and restarted Chrome profiles."""
import secrets
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

from lock_pages import ROOT, build, make_access, seal_school_status


def login(page, pin):
    page.get_by_label('입장 비밀번호').fill(pin)
    page.get_by_role('button', name='입장하기').click()


def start(chromium, profile):
    return chromium.launch_persistent_context(profile, channel='chrome',
                                              viewport={'width': 360, 'height': 800}, is_mobile=True)


with TemporaryDirectory(dir=ROOT) as tmp, TemporaryDirectory() as device, TemporaryDirectory() as other:
    pin = secrets.token_hex(8)
    access = make_access(pin)
    output = Path(tmp) / 'locked'
    status = seal_school_status(access['public'], {'status': '테스트 학적', 'year': '2학년', 'major': '테스트 학과', 'asOf': '2026-12-07'})
    private_name = 'Private QS fixture XYZ'
    snapshot = {
        'strategy': private_name, 'decisionDate': '2026-10-31', 'auditDate': '2026-11-03',
        'base': {'start': '2020-01-01', 'end': '2026-11-02', 'sessions': 10,
                 'initial': 1000, 'equity': 1200, 'total': 20, 'cagr': 10, 'mdd': -5},
        'allocation': [{'name': '현금', 'pct': 30}, {'name': 'ETF', 'pct': 70}],
        'hedge': '확인용', 'strategies': [['S1', '테스트']], 'scenarios': [],
        'audit': [], 'sources': [],
    }
    closes = {'session':'2026-11-04','closes':{'SOXL':34.56,'TQQQ':75.43},
              'currency':'USD','source':'Yahoo Finance','fetchedAt':'2026-11-04T22:17:00+00:00'}
    build(access, output, status, seal_school_status(access['public'], snapshot), closes)
    assert all(private_name.encode() not in path.read_bytes() for path in output.iterdir() if path.is_file())
    url = f'http://127.0.0.1:8185/{output.relative_to(ROOT)}/#pickle/school'
    with sync_playwright() as pw:
        context = start(pw.chromium, device)
        page = context.new_page()
        page.goto(url)
        expect(page.locator('nav')).to_have_count(0)
        login(page, 'incorrect')
        expect(page.get_by_role('status')).to_have_text('비밀번호를 확인해 주세요.')
        login(page, pin)
        expect(page.get_by_label('공지 제목')).to_be_visible()
        page.get_by_role('navigation').get_by_role('link', name='QS 연구소', exact=True).click()
        expect(page.get_by_role('heading', name=private_name)).to_be_visible()
        expect(page.locator('.qs-kpis dd')).to_have_text(['$1,200.00', '+20.00%', '10.00%', '-5.00%'])
        expect(page.locator('.qs-closing time')).to_have_text('2026-11-04')
        expect(page.locator('.qs-close-rows b')).to_have_text(['$34.56', '$75.43'])
        expect(page.locator('.qs-hero')).to_contain_text('2026-11-02')
        expect(page.locator('.qs-pie circle')).to_have_count(2)
        expect(page.locator('.qs-pie-wrap dd')).to_have_text(['30%', '70%'])
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.goto(url)
        page.reload()
        expect(page.get_by_label('공지 제목')).to_be_visible()
        context.close()

        # Each scheduled deployment wraps the new payload with a new content key.
        renewed = Path(tmp) / 'new'
        build(access, renewed, status)
        (renewed / 'dashboard.json').replace(output / 'dashboard.json')
        context = start(pw.chromium, device)
        page = context.new_page()
        page.goto(url)
        expect(page.get_by_label('공지 제목')).to_be_visible()
        second_tab = context.new_page()
        second_tab.goto(url)
        expect(second_tab.get_by_label('공지 제목')).to_be_visible()

        other_context = start(pw.chromium, other)
        other_page = other_context.new_page()
        other_page.goto(url)
        expect(other_page.get_by_label('입장 비밀번호')).to_be_visible()
        expect(other_page.locator('nav')).to_have_count(0)
        other_context.close()

        expect(page.locator('footer')).to_be_hidden()  # input screen
        for tab in (page, second_tab):
            expect(tab.get_by_role('button', name='이 기기 로그아웃')).to_be_hidden()
        page.get_by_role('navigation').get_by_role('link', name='홈', exact=True).click()
        expect(page.locator('footer')).to_be_visible()
        expect(page.locator('footer')).to_contain_text('한국 시간')
        expect(page.get_by_role('button', name='이 기기 로그아웃')).to_be_visible()
        for name in ('금융', '소비 현황', 'QS 연구소', '행정·학사'):
            page.get_by_role('navigation').get_by_role('link', name=name, exact=True).click()
            expect(page.locator('footer')).to_be_hidden()
            expect(page.get_by_role('button', name='이 기기 로그아웃')).to_be_hidden()
        expect(page.get_by_text('테스트 학적', exact=True)).to_be_visible()
        expect(page.get_by_text('2학년 · 테스트 학과', exact=True)).to_be_visible()
        page.get_by_role('navigation').get_by_role('link', name='홈', exact=True).click()
        expect(page.locator('footer')).to_be_visible()
        page.get_by_role('button', name='이 기기 로그아웃').click()
        for tab in (page, second_tab):
            expect(tab.get_by_label('입장 비밀번호')).to_be_visible()
            expect(tab.locator('nav')).to_have_count(0)
        context.close()
