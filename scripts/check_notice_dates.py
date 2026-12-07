"""Offline synthetic regression tests for the public notice collector."""
import unittest
from unittest.mock import patch

from lxml import html
import collect


class SurveyDates(unittest.TestCase):
    def test_pilot_range_before_the_main_survey(self):
        lines = ["가. 조사 기간: 2026. 12. 1.(화) ~ 12. 9.(수) ※ 본조사: 2026. 12. 28.(월) ~ 2027. 1. 15.(금) 예정",
                 "나. 조사 대상: 재학 중인 학부생"]
        end, evidence = collect.survey_deadline(lines)
        self.assertEqual(end, "2026-12-09")
        self.assertNotIn("1. 15.", evidence)

    def test_same_month_abbreviation(self):
        self.assertEqual(collect.survey_deadline(["진단 기간: 2026. 12. 2. ~ 11."])[0], "2026-12-11")

    def test_inherit_year_across_months(self):
        self.assertEqual(collect.survey_deadline(["가. 진단 기간: 2026. 11. 23.(월) ~ 12. 11.(금)"])[0], "2026-12-11")

    def test_explicit_year_rollover(self):
        self.assertEqual(collect.survey_deadline(["조사 기간: 2026. 12. 28. ~ 2027. 1. 15."])[0], "2027-01-15")

    def test_invalid_or_ambiguous_dates_are_not_published(self):
        for line in [
            "1. 조사 기간: 2026. 11. 23. ~ 11. 31.",
            "가. 조사 기간: 2026. 12. 28. ~ 1. 15.",
            "진단 기간: 12. 2. ~ 12. 9.",
            "나. 진단 기간: 2026. 12. 2.",
            "다. 예정 본조사 기간: 2026. 12. 28. ~ 2027. 1. 15.",
            "라. 결과 발표: 2026. 12. 28. ~ 2027. 1. 15.",
        ]:
            with self.subTest(line=line):
                self.assertEqual(collect.survey_deadline([line]), (None, collect.UNKNOWN))

    def test_regular_application_unchanged(self):
        self.assertEqual(collect.deadline(["신청기간: '26. 11. 24. 09:00 ~ '27. 1. 7. 18:00"])[0], "2027-01-07")

    def test_extract_dates_and_targets_from_synthetic_articles(self):
        root = 'https://physics.jnu.ac.kr'
        board = root + '/physics/13131/subview.do'
        one, two = (root + f'/bbs/physics/2140/{n}/artclView.do' for n in (1, 2))
        pages = {
            board: f'<a href="{one}">예비</a><a href="{two}">진단</a>',
            one: '<div class="view-con"><p>가. 조사 기간: 2026. 12. 1. ~ 9.</p><p>나. 조사 대상: 재학 중인 학부생</p></div>',
            two: '<div class="view-con"><p>가. 진단 기간: 2026. 11. 23. ~ 12. 11.</p><p>나. 진단 대상: 재학 중인 학생</p></div>',
        }
        with patch.object(collect, "read", side_effect=lambda url: html.fromstring(pages[url])), patch.object(collect, "summary", return_value=""):
            results = collect.collect_board("학사", "13131")
        self.assertEqual(results[one]["deadline"], "2026-12-09")
        self.assertEqual(results[one]["target"], "재학 중인 학부생")
        self.assertEqual(results[one]["deadline_action"], "선택 참여")
        self.assertEqual(results[two]["deadline"], "2026-12-11")
        self.assertEqual(results[two]["target"], "재학 중인 학생")


if __name__ == "__main__":
    unittest.main()
