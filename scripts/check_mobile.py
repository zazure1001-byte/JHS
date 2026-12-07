"""Exercise the public dashboard in mobile Chrome with disposable synthetic records."""
from datetime import datetime, timezone

from playwright.sync_api import expect, sync_playwright


def navigate(page, label):
    page.get_by_role("navigation").get_by_text(label, exact=True).click()
    title = "오늘의 현황" if label == "홈" else label
    expect(page.get_by_role("heading", level=1, name=title, exact=True)).to_be_visible()


def open_input(page, section):
    navigate(page, section)
    expect(page.locator("main form")).to_have_count(0)
    page.get_by_role("link", name="피클 입력").click()
    expect(page.get_by_role("heading", level=1, name="피클 입력")).to_be_visible()


def enter(page, values, new=True):
    if new:
        page.locator("#edit-record").select_option("")
    form = page.locator("#entry-form")
    for name, value in values.items():
        control = form.locator(f'[name="{name}"]')
        if name == "type":
            control.select_option(value)
        else:
            control.fill(value)
    form.locator('button[type="submit"]:not(#confirm-duplicate)').click()
    expect(page.get_by_role("status")).to_have_text("저장했습니다.")


def check(page):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.clock.set_fixed_time(datetime(2026, 12, 6, tzinfo=timezone.utc))
    page.goto("http://127.0.0.1:8185/site/")
    expect(page.locator("a.card")).to_have_count(4)
    expect(page.locator("main")).not_to_contain_text("0원")
    for label in ["금융", "소비 현황", "QS 연구소", "행정·학사", "홈"]:
        navigate(page, label)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    open_input(page, "금융")
    balances = {"name": "테스트 계좌", "date": "2026-12-01", "balance": "10000", "invest": "5000"}
    enter(page, balances)
    enter(page, balances)
    navigate(page, "금융")
    expect(page.locator("main")).to_contain_text("50.0%")

    open_input(page, "소비 현황")
    base = {"account": "내 카드", "merchant": "월간", "category": "문화", "amount": "2000"}
    for date, kind in [("2026-11-01", "구매"), ("2026-12-01", "구매"),
                       ("2026-12-02", "이체"), ("2026-12-02", "카드대금")]:
        enter(page, dict(base, date=date, type=kind))
    enter(page, {"amount": "3000"}, new=False)
    # Refreshes target the manager wrapper; the visible card still needs a gap from the form.
    for width in (320, 360, 430, 1024):
        page.set_viewport_size({"width": width, "height": 800})
        editor = page.locator("main section").filter(has=page.locator("#entry-form")).bounding_box()
        recurring = page.locator("#subscription-manager > section").bounding_box()
        assert editor and recurring and recurring["y"] - (editor["y"] + editor["height"]) >= 17, width
    page.set_viewport_size({"width": 360, "height": 800})
    page.get_by_role("button", name="내 구독으로 확인").click()
    expect(page.locator("main")).to_contain_text("확인한 구독")
    navigate(page, "홈")
    expect(page.locator("main")).to_contain_text("2,000원")
    expect(page.locator("main")).to_contain_text("10,000원")

    open_input(page, "QS 연구소")
    fields = {"strategy": "테스트", "date": "2026-12-04", "start": "2026-11-01",
              "end": "2026-11-30", "result": "비교 진행"}
    for name, value in fields.items():
        page.locator(f'[name="{name}"]').fill(value)
    page.get_by_role("button", name="검증 기록 저장").click()
    navigate(page, "홈")
    page.reload()
    expect(page.locator("main")).to_contain_text("검증 완료")
    open_input(page, "행정·학사")
    enter(page, {"title": "테스트 공지", "url": "https://physics.jnu.ac.kr/example",
                 "deadline": "2026-12-06", "evidence": "모의 신청 기한"})
    enter(page, {"title": "수정한 테스트 공지"}, new=False)
    page.reload()
    navigate(page, "행정·학사")
    expect(page.get_by_role("link", name="수정한 테스트 공지 ↗")).to_have_count(1)
    search = page.get_by_role("searchbox", name="공지 검색")
    search.fill("수정한 테스트 공지")
    expect(page.locator("#notice-count")).to_have_text("1건")
    page.get_by_role("button", name="장학", exact=True).click()
    expect(page.locator("#notice-count")).to_have_text("0건")
    page.get_by_role("button", name="마감 예정").click()
    expect(page.locator("#notice-count")).to_have_text("1건")
    search.fill("")
    navigate(page, "홈")
    expect(page.locator("main")).to_contain_text("수정한 테스트 공지")
    for width in (320, 360, 430, 768, 1024, 1440):
        page.set_viewport_size({"width": width, "height": 850})
        navigate(page, "홈")
        cards = [card.bounding_box() for card in page.locator(".card").all()]
        assert len({round(card["x"]) for card in cards}) == (4 if width >= 1024 else 2)
        assert max(card["height"] for card in cards) - min(card["height"] for card in cards) <= 1
        for area in ("금융", "소비 현황", "QS 연구소", "행정·학사"):
            navigate(page, area)
            expect(page.locator("main form")).to_have_count(0)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width,area)
            page.get_by_role("link", name="피클 입력").click()
            expect(page.get_by_role("heading", level=1, name="피클 입력")).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width,area,"input")
    navigate(page, "홈")
    expect(page.locator(".stat-line meter").first).to_have_attribute("value","2000")
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", args=["--no-sandbox"])
        check(browser.new_page(viewport={"width": 360, "height": 800}, is_mobile=True))
        browser.close()
    print("Mobile dashboard checks passed.")
