"""Exercise the public dashboard in mobile Chrome with disposable synthetic records."""
from datetime import datetime, timezone

from playwright.sync_api import expect, sync_playwright


def navigate(page, label):
    page.get_by_role("navigation").get_by_text(label, exact=True).click()
    title = "오늘의 현황" if label == "홈" else label
    expect(page.get_by_role("heading", level=1, name=title, exact=True)).to_be_visible()


def import_csv(page, data):
    # Clear the previous status so repeated imports must produce a fresh success.
    page.evaluate("document.querySelector('#message').textContent = ''")
    page.locator("#csv").set_input_files({
        "name": "fixture.csv", "mimeType": "text/csv", "buffer": data.encode()
    })
    expect(page.get_by_role("status")).to_have_text("명세서를 반영했습니다.")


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

    navigate(page, "금융")
    balances = "계좌ID,계좌명,기준일,잔액,투자평가액\nA,모의계좌,2026-12-01,10000,5000"
    import_csv(page, balances)
    import_csv(page, balances)
    expect(page.locator("main")).to_contain_text("50.0%")

    navigate(page, "소비 현황")
    import_csv(page, "\n".join([
        "계좌ID,거래ID,거래일,유형,거래처,항목,금액",
        "A,1,2026-11-01,구매,월간,문화,2000",
        "A,2,2026-12-01,구매,월간,문화,2000",
        "A,3,2026-12-02,이체,은행,제외,5000",
        "A,4,2026-12-02,카드대금,카드,제외,2000",
    ]))
    page.get_by_role("button", name="내 구독으로 확인").click()
    expect(page.locator("main")).to_contain_text("확인한 구독")
    navigate(page, "홈")
    expect(page.locator("main")).to_contain_text("2,000원")
    expect(page.locator("main")).to_contain_text("10,000원")

    navigate(page, "QS 연구소")
    page.locator("summary").click()
    fields = {"strategy": "테스트", "date": "2026-12-04", "start": "2026-11-01",
              "end": "2026-11-30", "result": "비교 진행"}
    for name, value in fields.items():
        page.locator(f'[name="{name}"]').fill(value)
    page.get_by_role("button", name="검증 기록 저장").click()
    navigate(page, "홈")
    page.reload()
    expect(page.locator("main")).to_contain_text("검증 완료")
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", args=["--no-sandbox"])
        check(browser.new_page(viewport={"width": 360, "height": 800}, is_mobile=True))
        browser.close()
    print("Mobile dashboard checks passed.")
