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
    form.get_by_role("button").click()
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
    manual = page.locator("#manual-subscription-form")
    manual.get_by_label("구독 이름").fill("직접 등록 구독")
    manual.get_by_label("결제 금액 (원)").fill("8500")
    manual.get_by_label("결제 주기").select_option("매년")
    manual.get_by_label("다음 결제일").fill("2026-12-21")
    manual.get_by_role("button", name="구독 저장").click()
    expect(page.get_by_role("status")).to_have_text("구독을 저장했습니다.")
    navigate(page, "소비 현황")
    page.reload()
    direct = page.locator("article").filter(has=page.get_by_role("heading", name="직접 등록 구독"))
    expect(direct).to_contain_text("8,500원")
    expect(direct).to_contain_text("매년")
    expect(direct).to_contain_text("2026-12-21")
    expect(page.locator("main")).to_contain_text("이 달의 거래 자료가 없습니다.")
    open_input(page, "소비 현황")
    direct.get_by_role("button", name="수정").click()
    expect(manual.get_by_label("구독 이름")).to_have_value("직접 등록 구독")
    manual.get_by_label("결제 금액 (원)").fill("9000")
    manual.get_by_role("button", name="구독 저장").click()
    expect(direct).to_contain_text("9,000원")
    page.once("dialog", lambda dialog: dialog.accept())
    direct.get_by_role("button", name="삭제").click()
    expect(page.get_by_role("status")).to_have_text("구독을 삭제했습니다.")
    expect(direct).to_have_count(0)
    base = {"account": "내 카드", "merchant": "월간", "category": "문화", "amount": "2000"}
    for date, kind in [("2026-11-01", "구매"), ("2026-12-01", "구매"),
                       ("2026-12-02", "이체"), ("2026-12-02", "카드대금")]:
        enter(page, dict(base, date=date, type=kind))
    enter(page, {"amount": "3000"}, new=False)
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
    enter(page, {"title": "테스트 수업 공지", "url": "https://physics.jnu.ac.kr/example-class",
                 "kind": "수업", "deadline": "2026-12-14", "evidence": "모의 수업 공지 원문"})
    page.reload()
    navigate(page, "행정·학사")
    academic = page.locator('#notice-list a[href="https://physics.jnu.ac.kr/example"]')
    lesson = page.get_by_role("link", name="테스트 수업 공지", exact=True)
    expect(academic).to_have_text("수정한 테스트 공지")
    expect(lesson).to_be_visible()
    expect(academic).to_have_css("background-color", "rgb(255, 255, 255)")
    expect(lesson).to_have_css("background-color", "rgb(255, 255, 255)")
    page.context.route("https://physics.jnu.ac.kr/example", lambda route: route.fulfill(status=200, body="Synthetic notice"))
    with page.expect_popup() as opened:
        academic.click()
    expect(opened.value).to_have_url("https://physics.jnu.ac.kr/example")
    opened.value.close()
    expect(academic).to_have_css("background-color", "rgb(243, 245, 242)")
    expect(academic).to_have_accessible_name("수정한 테스트 공지 (읽음)")
    expect(lesson).to_have_css("background-color", "rgb(255, 255, 255)")
    page.reload()
    expect(academic).to_have_css("background-color", "rgb(243, 245, 242)")
    expect(lesson).to_have_css("background-color", "rgb(255, 255, 255)")
    expect(page.get_by_text("대상·서류 확인", exact=True)).to_have_count(0)
    page.get_by_role("button", name="수업", exact=True).click()
    expect(lesson).to_be_visible()
    expect(academic).to_have_count(0)
    page.get_by_role("button", name="학사", exact=True).click()
    expect(academic).to_be_visible()
    expect(academic).to_have_css("background-color", "rgb(243, 245, 242)")
    expect(lesson).to_have_count(0)
    page.get_by_role("button", name="장학", exact=True).click()
    expect(academic).to_have_count(0)
    expect(lesson).to_have_count(0)
    labels = ["성적", "졸업소요학점", "자기계발활동기록부", "증명", "e클래스"]
    shortcuts = page.get_by_role("group", name="학사 메뉴 바로가기")
    assert shortcuts.get_by_role("link").all_inner_texts() == labels
    expect(page.locator(".school-services h2")).to_have_text(["성적(이력) +", "졸업 +", *labels[2:]])
    shortcuts.get_by_role("link", name="졸업소요학점", exact=True).click()
    expect(page.get_by_role("heading", name="졸업 상세", level=1)).to_be_visible()
    expect(page.get_by_text("아직 취득학점으로 집계된 과목이 없습니다.", exact=True)).to_be_visible()
    page.get_by_role("link", name="졸업 카드로").click()
    grad = page.locator("#academic-credits")
    expect(grad).to_be_focused()
    expect(grad.locator(".graduation-year")).to_contain_text("2024년")
    expect(grad.locator("[data-credit]")).to_have_text(["130", "0", "130"])
    expect(grad.get_by_role("img")).to_have_accessible_name("입력한 과목 기준 졸업학점 진행률 0%")
    expect(grad.locator(".graduation-ring-fill")).to_have_count(0)
    expect(grad).not_to_contain_text("학과 평균")
    expect(grad).not_to_contain_text("상위 10%")
    shortcuts.get_by_role("link", name="e클래스", exact=True).click()
    expect(page.locator("#academic-eclass")).to_be_focused()
    expect(page.get_by_role("link", name="e클래스 열기")).to_have_attribute("href", "https://sel.jnu.ac.kr/")
    page.get_by_role("button", name="마감예정", exact=True).click()
    expect(academic).to_be_visible()
    expect(lesson).to_have_count(0)
    navigate(page, "홈")
    expect(page.locator("main")).to_contain_text("수정한 테스트 공지")
    navigate(page, "행정·학사")
    graph = page.locator(".gpa-chart")
    expect(graph).to_contain_text("아직 입력한 성적이 없습니다")
    expect(graph.locator(".gpa-point")).to_have_count(0)
    page.get_by_role("link", name="성적(이력)", exact=True).click()
    expect(page.get_by_role("heading", name="상세 성적", level=1)).to_be_visible()
    page.get_by_role("link", name="성적 입력", exact=True).click()
    expect(page.locator("#grade-editor")).to_be_focused()
    grade = page.locator("#grade-form")
    category = grade.get_by_role("combobox", name="교과구분", exact=True)
    assert category.locator("option").all_text_contents() == [
        "선택", "교양", "전공필수", "전공선택", "전공기초", "일반선택", "교직", "기타",
    ]
    expect(category).to_have_value("")
    assert category.evaluate("(field) => field.required && !field.validity.valid")
    for name, score, credits in [("테스트 전공 A", "A+", "3"), ("테스트 교양", "B0", "1"),
                                 ("테스트 미취득", "F", "2"), ("테스트 통과", "S", "3")]:
        grade.get_by_label("년도").fill("2022")
        grade.get_by_label("학기", exact=True).select_option("2")
        category.select_option("교양" if name == "테스트 교양" else "전공선택")
        grade.get_by_label("교과목명").fill(name)
        grade.get_by_label("성적", exact=True).select_option(score)
        grade.get_by_label("학점", exact=True).fill(credits)
        if name == "테스트 교양":
            grade.get_by_label("교양 영역 (해당 시)").fill("테스트 영역")
        grade.get_by_role("button", name="과목 저장", exact=True).click()
        expect(page.get_by_role("status")).to_have_text("과목을 저장했습니다.")
    expect(page.get_by_text("2022년 2학기 · 교양 · 테스트 영역", exact=True)).to_be_visible()
    navigate(page, "행정·학사")
    page.reload()
    expect(graph.locator(".gpa-score")).to_have_text("2.75")
    expect(grad.locator("[data-credit]")).to_have_text(["130", "7", "123"])
    expect(grad.get_by_role("img")).to_have_accessible_name("입력한 과목 기준 졸업학점 진행률 5%")
    expect(grad.locator(".graduation-ring-fill")).to_have_attribute("stroke-dasharray", "5.3846 100")
    grad.click(position={"x": 30, "y": 90})
    expect(page.get_by_role("heading", name="졸업 상세", level=1)).to_be_visible()
    detail = page.locator("#graduation-detail")
    expect(detail.locator("[data-credit]")).to_have_text(["130", "7", "123"])
    expect(detail.locator(".graduation-category h2")).to_have_text(["교양", "전공선택"])
    expect(detail.locator(".graduation-category .grade-term-head strong")).to_have_text(["1학점", "6학점"])
    expect(detail).to_contain_text("테스트 통과")
    expect(detail).not_to_contain_text("테스트 미취득")
    expect(detail.get_by_role("link", name="성적 입력")).to_have_attribute("href", "#pickle/school/grades")
    expect(detail.get_by_role("link", name="포털에서 공식 이수 학점 확인")).to_have_attribute("href", "https://portal.jnu.ac.kr/")
    page.reload()
    expect(detail.locator("[data-credit]")).to_have_text(["130", "7", "123"])
    page.get_by_role("link", name="졸업 카드로").click()
    expect(grad).to_be_focused()
    page.get_by_role("link", name="성적(이력)", exact=True).click()
    expect(page.get_by_role("heading", name="상세 성적", level=1)).to_be_visible()
    page.get_by_role("link", name="성적 입력", exact=True).click()
    page.get_by_role("button", name="테스트 교양 수정").click()
    expect(category).to_have_value("교양")
    expect(grade.get_by_label("교양 영역 (해당 시)")).to_have_value("테스트 영역")
    grade.get_by_label("성적", exact=True).select_option("A0")
    grade.get_by_role("button", name="과목 수정 저장").click()
    navigate(page, "행정·학사")
    expect(graph.locator(".gpa-score")).to_have_text("2.92")
    page.get_by_role("link", name="성적(이력)", exact=True).click()
    expect(page.get_by_role("heading", name="상세 성적", level=1)).to_be_visible()
    page.get_by_role("link", name="성적 입력", exact=True).click()
    page.once("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="테스트 미취득 삭제").click()
    navigate(page, "행정·학사")
    expect(graph.locator(".gpa-score")).to_have_text("4.38")
    expect(grad.locator("[data-credit]")).to_have_text(["130", "7", "123"])
    expect(graph.locator(".rose .gpa-bar")).to_have_css("fill", "rgb(255, 220, 230)")
    expect(graph.locator(".gpa-term-label")).to_have_css("font-size", "11px")
    expect(graph.locator(".gpa-score")).to_have_css("font-weight", "400")
    mobile_width = graph.bounding_box()["width"]
    page.set_viewport_size({"width": 1024, "height": 850})
    assert 13 <= graph.locator(".gpa-term-label").evaluate("(el) => parseFloat(getComputedStyle(el).fontSize)") <= 16
    expect(graph).not_to_have_attribute("width", str(round(mobile_width)))
    assert graph.bounding_box()["width"] > mobile_width
    page.set_viewport_size({"width": 360, "height": 800})
    expect(graph.locator(".gpa-term-label")).to_have_css("font-size", "11px")
    card = page.locator("#academic-grades")
    expect(card.locator("p, small, .school-service-link, form")).to_have_count(0)
    card.click(position={"x": 25, "y": 95})
    expect(page.get_by_role("heading", name="상세 성적", level=1)).to_be_visible()
    expect(page.locator(".grade-term")).to_contain_text("2022년 2학기")
    expect(page.locator(".grade-term-gpa strong")).to_have_text("4.38 / 4.5")
    expect(page.locator(".grade-course").filter(has_text="테스트 교양")).to_contain_text("테스트 영역")
    expect(page.locator(".grade-course").filter(has_text="테스트 교양")).to_contain_text("A0")
    expect(page.locator(".grade-course").filter(has_text="테스트 교양")).to_contain_text("1학점")
    expect(page.locator(".grade-course")).to_have_count(3)
    page.reload()
    expect(page.locator(".grade-course")).to_have_count(3)
    page.get_by_role("link", name="성적 그래프로").click()
    expect(card).to_be_focused()
    page.get_by_role("group", name="학사 메뉴 바로가기").get_by_role("link", name="성적", exact=True).click()
    expect(page.get_by_role("heading", name="상세 성적", level=1)).to_be_visible()
    page.set_viewport_size({"width": 320, "height": 850})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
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
