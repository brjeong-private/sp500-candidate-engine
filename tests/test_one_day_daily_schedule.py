"""12월 10일 당일 실행·정보 경계와 다음 날 복귀를 검증한다."""

from datetime import UTC, date, datetime, timedelta

import pytest

from orchestrator import scheduler
from sp500_candidate_engine.backfill import backfill_cutoff, scheduled_information_cutoff
from sp500_candidate_engine.llm_preselection.asof import publication_bound


@pytest.mark.parametrize(("day", "hour", "minute"), [
    (date(2026, 12, 9), 9, 30),
    (date(2026, 12, 10), 7, 0),
    (date(2026, 12, 11), 9, 30),
    (date(2027, 12, 10), 9, 30),
])
def test_one_day_cutoff_matches_backend_and_timer(day, hour, minute):
    due = datetime(day.year, day.month, day.day, hour, minute, tzinfo=UTC)
    target = day - timedelta(days=1)
    assert scheduled_information_cutoff(day) == due
    assert scheduler.scheduled_information_cutoff(day) == due
    assert backfill_cutoff(target) == due
    assert scheduler.scheduled_analysis_date(due) == target
    assert scheduler.scheduled_analysis_date(due - timedelta(minutes=1)) is None


def test_original_tick_is_not_a_second_daily_execution():
    assert scheduler.scheduled_analysis_date(datetime(2026, 12, 10, 8, tzinfo=UTC)) is None
    assert scheduler.scheduled_analysis_date(datetime(2026, 12, 10, 9, 30, tzinfo=UTC)) is None
    assert scheduler.scheduled_analysis_date(datetime(2026, 12, 11, 7, tzinfo=UTC)) is None
    assert scheduler.scheduled_analysis_date(datetime(2026, 12, 11, 8, tzinfo=UTC)) is None


def test_early_cutoff_rejects_later_information():
    cutoff = backfill_cutoff(date(2026, 12, 9))
    assert publication_bound("2026-12-10T01:59:59-05:00", cutoff).precision == "TIMESTAMP"
    for value in ("2026-12-10T02:00:00-05:00", "2026-12-10T03:00:00-05:00"):
        with pytest.raises(ValueError):
            publication_bound(value, cutoff)
