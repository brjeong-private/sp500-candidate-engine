import asyncio
from datetime import UTC, date, datetime, timedelta
from unittest.mock import AsyncMock

import pytest

from orchestrator import scheduler
from sp500_candidate_engine.backfill import (
    backfill_cutoff,
    monday_analysis_window,
    scheduled_information_cutoff,
)
from sp500_candidate_engine.collectors.massive import MassiveCollector
from sp500_candidate_engine.llm_preselection.asof import llm_cutoff, publication_bound
from sp500_candidate_engine.llm_preselection.external_enrichment import (
    PERIOD_SEARCH_INSTRUCTIONS,
    SEARCH_INSTRUCTIONS,
    _search_instructions,
)


@pytest.mark.parametrize(("execution", "utc_hour"), [
    (date(2026, 10, 27), 9),
    (date(2026, 10, 28), 8),
    (date(2026, 10, 29), 8),
    (date(2026, 11, 2), 9),
    (date(2027, 3, 15), 8),
])
def test_backend_and_function_share_dated_cutoff_with_dst(execution, utc_hour):
    expected = datetime(
        execution.year, execution.month, execution.day, utc_hour, 30, tzinfo=UTC,
    )
    assert scheduled_information_cutoff(execution) == expected
    assert scheduler.scheduled_information_cutoff(execution) == expected
    assert backfill_cutoff(execution - timedelta(days=1)) == expected
    assert scheduler.scheduled_analysis_date(expected) == execution - timedelta(days=1)
    if execution >= date(2026, 10, 28):
        assert scheduler.scheduled_analysis_date(expected + timedelta(hours=1)) is None
    else:
        assert scheduler.scheduled_analysis_date(expected - timedelta(hours=1)) is None


def test_monday_keeps_friday_prices_and_sunday_label_after_transition():
    price, cutoff = monday_analysis_window(date(2026, 11, 2))
    assert price == date(2026, 10, 30)
    assert cutoff == datetime(2026, 11, 2, 9, 30, tzinfo=UTC)
    assert scheduler.scheduled_monday_analysis_date(cutoff) == date(2026, 11, 2)


def test_existing_monday_context_cutoff_is_unchanged():
    price, cutoff = monday_analysis_window(date(2026, 10, 26))
    assert price == date(2026, 10, 23)
    assert cutoff == datetime(2026, 10, 26, 9, 30, tzinfo=UTC)
    assert llm_cutoff(cutoff) == cutoff
    assert publication_bound("2026-10-26T05:29:59-04:00", cutoff).precision == "TIMESTAMP"


def test_new_context_rejects_0430_and_later_without_changing_legacy_contexts():
    cutoff = backfill_cutoff(date(2026, 10, 27))
    assert llm_cutoff(cutoff) == cutoff
    assert publication_bound("2026-10-28T04:29:59-04:00", cutoff).precision == "TIMESTAMP"
    for value in ("2026-10-28", "2026-10-28T04:30:00-04:00", "2026-10-28T05:00:00-04:00"):
        with pytest.raises(ValueError):
            publication_bound(value, cutoff)
    old = backfill_cutoff(date(2026, 10, 26))
    assert publication_bound("2026-10-27T05:29:59-04:00", old).precision == "TIMESTAMP"


@pytest.mark.parametrize(("provider", "legacy"), [
    ("AZURE_BING_GROUNDING_PERIOD", PERIOD_SEARCH_INSTRUCTIONS),
    ("AZURE_OPENAI_NATIVE", SEARCH_INSTRUCTIONS),
])
def test_search_prompts_follow_context_but_preserve_old_cache_identity(provider, legacy):
    assert _search_instructions(provider, backfill_cutoff(date(2026, 10, 26))) == legacy
    updated = _search_instructions(provider, backfill_cutoff(date(2026, 10, 27)))
    assert "04:30" in updated and "05:30" not in updated


@pytest.mark.parametrize(("target", "expected"), [
    (date(2026, 10, 26), "2026-10-27T09:30:00+00:00"),
    (date(2026, 10, 27), "2026-10-28T08:30:00+00:00"),
])
def test_range_news_upper_bound_uses_versioned_cutoff(monkeypatch, target, expected):
    collector = MassiveCollector(
        base_url="https://example.invalid", api_key="test", timeout_seconds=1,
        max_attempts=1, user_agent="test", requests_per_minute=5,
    )
    pages = AsyncMock(return_value=[])
    monkeypatch.setattr(collector, "_collect_pages", pages)
    asyncio.run(collector.collect_backfill_range(
        start_date=target, end_date=target, members=(),
    ))
    news = [call for call in pages.call_args_list if call.args[0] == "/v2/reference/news"]
    assert news[-1].kwargs["params"]["published_utc.lt"] == expected
