"""拓竹报错：错误代码按 Bambu Studio 的写法，原文用官方中文表。"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from platerelay_daemon.adapters.bambu.errors import (
    ErrorTracker,
    describe,
    help_url,
    hms_code,
    print_error_code,
)

T0 = datetime(2026, 12, 15, 12, 0, tzinfo=UTC)


def test_codes_are_written_the_way_studio_shows_them():
    assert print_error_code(0x03004006) == "0300_4006"
    assert print_error_code(0x0300400C) == "0300_400C"
    assert hms_code(50331904, 65543) == "0300_0100_0001_0007"


def test_messages_come_from_the_official_chinese_table():
    assert describe("device_error", "0300_4006", "X1C") == "喷嘴堵头。"
    assert describe("device_error", "0300400C", None) == "任务已取消。"
    assert describe("device_hms", "0300_0100_0001_0001", "X1C") == "热床温控异常，加热器可能短路。"
    assert describe("device_error", "FFFF_FFFF", "X1C") is None


def test_model_specific_wording_wins_over_the_general_one():
    general = describe("device_error", "07FF_8011", None)
    assert general == "外挂料盘耗材用尽，请装入新的耗材。"
    assert describe("device_error", "07FF_8011", "H2D") == "右侧挤出机外挂料盘耗材用尽，请装入新的耗材。"


def test_help_link_points_at_the_bambu_wiki_page_when_there_is_one():
    assert help_url("0300_0100_0001_0007", "X1C").startswith("https://wiki.bambulab.com/")
    assert help_url("0300_4006", "X1C") is None


def test_print_error_blocks_the_job_and_keeps_its_first_seen_time():
    tracker = ErrorTracker()
    (first,) = tracker.errors({"print_error": 0x03004006, "hms": []}, "X1C", now=T0)
    assert first.vendor_code == "0300_4006" and first.channel == "print_error"
    assert first.message == "喷嘴堵头。" and first.blocks_job is True and first.runout is False
    assert [action.action for action in first.actions] == ["RESUME_PROBLEM_SOLVED", "STOP"]

    (again,) = tracker.errors({"print_error": 0x03004006}, "X1C", now=T0 + timedelta(seconds=30))
    assert again.raised_at == T0

    assert tracker.errors({"print_error": 0}, "X1C", now=T0) == ()
    (later,) = tracker.errors({"print_error": 0x03004006}, "X1C", now=T0 + timedelta(minutes=5))
    assert later.raised_at == T0 + timedelta(minutes=5)


def test_ams_runout_is_marked_as_runout():
    (error,) = ErrorTracker().errors({"print_error": 0x07008011}, "X1C", now=T0)
    assert error.runout is True and error.module == "ams"
    assert error.message == "AMS耗材用尽。请把耗材放入同一个AMS槽位后继续。"


def test_hms_alerts_carry_severity_and_do_not_block_the_job_by_themselves():
    (alert,) = ErrorTracker().errors({"hms": [{"attr": 0x03000100, "code": 0x00010001}]}, "X1C", now=T0)
    assert alert.vendor_code == "0300_0100_0001_0001" and alert.channel == "hms"
    assert alert.severity == "FATAL" and alert.blocks_job is False
    assert alert.message == "热床温控异常，加热器可能短路。"
