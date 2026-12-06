"""Verify correct and incorrect entry, deep links, and re-entry in a mobile viewport."""
import secrets
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

from lock_pages import ROOT, build, make_access

with TemporaryDirectory(dir=ROOT) as tmp:
    pin = secrets.token_hex(8)
    output = Path(tmp) / 'locked'
    build(make_access(pin), output)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width': 360, 'height': 800}, is_mobile=True)
        page.goto(f'http://127.0.0.1:8185/{output.relative_to(ROOT)}/#pickle/school')
        expect(page.locator('nav')).to_have_count(0)
        page.get_by_label('입장 비밀번호').fill('incorrect')
        page.get_by_role('button').click()
        expect(page.get_by_role('status')).to_have_text('비밀번호를 확인해 주세요.')
        page.get_by_label('입장 비밀번호').fill(pin)
        page.get_by_role('button').click()
        expect(page.get_by_role('heading', level=1)).to_have_text('피클 입력')
        expect(page.get_by_label('공지 제목')).to_be_visible()
        page.reload()
        expect(page.get_by_label('입장 비밀번호')).to_be_visible()
        expect(page.locator('nav')).to_have_count(0)
        browser.close()
