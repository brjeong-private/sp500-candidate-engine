import asyncio
from datetime import UTC, date, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from pydantic import ValidationError

from backend.app.schemas.execution import PipelineRunRequest
from sp500_candidate_engine.backfill import backfill_cutoff, monday_analysis_window
from sp500_candidate_engine.collectors.massive import MassiveCollector
from sp500_candidate_engine.models import KnowledgeMode, RunSpec
from sp500_candidate_engine.production_repository import ProductionRepository


@pytest.mark.parametrize(
    ("analysis", "price", "hour"),
    [
        (date(2026, 10, 26), date(2026, 10, 23), 9),
        (date(2026, 11, 2), date(2026, 10, 30), 9),
        (date(2026, 4, 6), date(2026, 4, 2), 9),
        (date(2026, 9, 7), date(2026, 9, 4), 9),
    ],
)
def test_monday_window_uses_previous_exchange_session_and_dst(analysis, price, hour):
    session, cutoff = monday_analysis_window(analysis)
    assert session == price
    assert cutoff == datetime(analysis.year, analysis.month, analysis.day, hour, 30, tzinfo=UTC)
    assert cutoff > backfill_cutoff(price)


def test_non_monday_window_is_rejected():
    with pytest.raises(ValueError, match="Monday"):
        monday_analysis_window(date(2026, 10, 27))


def test_monday_request_has_distinct_immutable_identity():
    regular = PipelineRunRequest(
        mode="DAILY", date=date(2026, 10, 23), with_candidates=True,
        model_purpose="MEDIUM_20D",
    )
    refresh = regular.model_copy(update={"analysis_date": date(2026, 10, 26)})
    assert regular.model_dump_json() != refresh.model_dump_json()
    validated = PipelineRunRequest.model_validate(refresh.model_dump())
    assert validated.analysis_date == date(2026, 10, 26)


@pytest.mark.parametrize(
    "changes",
    [
        {"date": "2026-10-22"},
        {"model_purpose": "SHORT_5D"},
        {"analysis_date": "2026-10-27"},
        {"mode": "RANGE", "date": None, "start_date": "2026-10-23", "end_date": "2026-10-23",
         "with_candidates": False},
    ],
)
def test_monday_request_cannot_change_price_session_or_legacy_modes(changes):
    payload = {
        "mode": "DAILY", "date": "2026-10-23", "with_candidates": True,
        "model_purpose": "MEDIUM_20D", "analysis_date": "2026-10-26",
        **changes,
    }
    with pytest.raises(ValidationError):
        PipelineRunRequest.model_validate(payload)


def test_monday_news_request_includes_weekend_but_not_after_cutoff(monkeypatch):
    price, cutoff = monday_analysis_window(date(2026, 10, 26))
    spec = RunSpec(price, cutoff, KnowledgeMode.HISTORICAL_RECONSTRUCTION)
    collector = MassiveCollector(
        base_url="https://example.invalid", api_key="test", timeout_seconds=1,
        max_attempts=1, user_agent="test", requests_per_minute=5,
    )
    monkeypatch.setattr(
        collector, "collect_grouped_daily",
        AsyncMock(return_value=SimpleNamespace(
            bars=(), benchmark_bars=(), sanitized_payload={"results": []},
        )),
    )
    pages = AsyncMock(return_value=[])
    monkeypatch.setattr(collector, "_collect_pages", pages)
    asyncio.run(collector.collect(spec, (), news_end_at=cutoff))
    news = [call for call in pages.call_args_list if call.args[0] == "/v2/reference/news"]
    assert len(news) == 1
    assert news[0].kwargs["params"]["published_utc.gte"] == "2026-10-23T04:00:00+00:00"
    assert news[0].kwargs["params"]["published_utc.lt"] == "2026-10-26T09:30:00+00:00"
    with pytest.raises(ValueError, match="within cutoff"):
        asyncio.run(collector.collect(spec, (), news_end_at=cutoff + timedelta(seconds=1)))


@pytest.mark.parametrize("explicit_cutoff", [False, True])
def test_late_snapshot_persistence_preserves_acquisition_and_publication_times(
    monkeypatch, explicit_cutoff,
):
    price, cutoff = monday_analysis_window(date(2026, 10, 26))
    observed = cutoff + timedelta(hours=4)
    publication = cutoff - timedelta(minutes=10)
    spec = RunSpec(price, observed, KnowledgeMode.HISTORICAL_RECONSTRUCTION)
    snapshots = {}

    def persist_snapshot(**kwargs):
        assert kwargs["source_available_at"] <= spec.cutoff_at
        assert kwargs["fetched_at"] == observed
        assert kwargs["is_reconstruction"] is True
        snapshots[kwargs["dataset_code"]] = kwargs
        return kwargs["dataset_code"]

    monkeypatch.setattr(
        "sp500_candidate_engine.production_repository.Database._upsert_snapshot",
        persist_snapshot,
    )
    universe = SimpleNamespace(revision_at=cutoff - timedelta(days=1), observed_at=observed)
    massive = SimpleNamespace(
        source_available_at=backfill_cutoff(price) - timedelta(hours=1),
        observed_at=observed, news=(SimpleNamespace(published_at=publication),),
    )
    datasets = (
        "sp500_universe", "massive_grouped_daily", "massive_dividends",
        "massive_splits", "massive_news", "sec_company_tickers", "alpha_earnings",
    )
    ProductionRepository(MagicMock())._persist_snapshots(
        MagicMock(), "run", spec, universe, massive,
        SimpleNamespace(observed_at=observed), SimpleNamespace(observed_at=observed),
        {"universe": 1, "massive": 2, "sec": 3, "alpha": 4},
        dict.fromkeys(datasets), decision_cutoff=cutoff if explicit_cutoff else None,
    )
    news = snapshots["massive_news"]
    assert news["source_available_at"] == (publication if explicit_cutoff else observed)
    assert news["availability_basis"] == (
        "PROVIDER_PUBLICATION_TIMESTAMP_RECONSTRUCTION" if explicit_cutoff else "OBSERVED_AT"
    )
    for code in ("massive_dividends", "massive_splits", "sec_company_tickers", "alpha_earnings"):
        assert snapshots[code]["source_available_at"] == observed
        assert snapshots[code]["source_available_at"] > cutoff


def test_reconstruction_snapshot_rejects_news_published_after_decision_cutoff():
    price, cutoff = monday_analysis_window(date(2026, 10, 26))
    observed = cutoff + timedelta(hours=4)
    spec = RunSpec(price, observed, KnowledgeMode.HISTORICAL_RECONSTRUCTION)
    with pytest.raises(ValueError, match="publication exceeds"):
        ProductionRepository(MagicMock())._persist_snapshots(
            MagicMock(), "run", spec, MagicMock(),
            SimpleNamespace(
                observed_at=observed,
                news=(SimpleNamespace(published_at=cutoff + timedelta(seconds=1)),),
            ),
            MagicMock(), MagicMock(), {}, {}, decision_cutoff=cutoff,
        )


def test_monday_collection_keeps_ingestion_cutoff_at_actual_acquisition(monkeypatch):
    from sp500_candidate_engine import production_pipeline as pipeline

    price, cutoff = monday_analysis_window(date(2020, 1, 6))
    observed = cutoff + timedelta(hours=4)
    universe = SimpleNamespace(observed_at=observed, members=(), sanitized_payload={})
    massive = SimpleNamespace(observed_at=observed, bars=(), actions=(), news=(), payloads={})
    sec = SimpleNamespace(observed_at=observed, companies=(), payload={})
    alpha = SimpleNamespace(observed_at=observed, events=(), payload={})

    def context(value):
        result = MagicMock()
        result.__aenter__ = AsyncMock(return_value=value)
        result.__aexit__ = AsyncMock(return_value=False)
        return result

    massive_collector = SimpleNamespace(collect=AsyncMock(return_value=massive))
    for name, value in (
        ("RetryingHttpClient", MagicMock()),
        ("SecCollector", SimpleNamespace(collect_reference=AsyncMock(return_value=sec))),
        ("AlphaVantageEarningsCollector", SimpleNamespace(collect=AsyncMock(return_value=alpha))),
        ("MassiveCollector", massive_collector),
    ):
        monkeypatch.setattr(pipeline, name, MagicMock(return_value=context(value)))
    monkeypatch.setattr(
        pipeline, "WikipediaUniverseCollector",
        MagicMock(return_value=SimpleNamespace(collect=AsyncMock(return_value=universe))),
    )
    monkeypatch.setattr(pipeline, "validate_candidate_collection_plan", MagicMock())
    monkeypatch.setattr(pipeline, "PipelineLogger", MagicMock())
    monkeypatch.setattr(pipeline, "RawSnapshotWriter", MagicMock())
    monkeypatch.setattr(pipeline, "Database", MagicMock())
    repository = MagicMock()
    monkeypatch.setattr(pipeline, "ProductionRepository", MagicMock(return_value=repository))
    monkeypatch.setattr(pipeline, "production_result_as_dict", lambda _: {})
    settings = SimpleNamespace(
        massive_api_key="test", alpha_vantage_api_key="test", log_dir=None,
        raw_data_dir=None, http_timeout_seconds=1, max_attempts=1, http_user_agent="test",
        massive_base_url="https://example.invalid", alpha_vantage_base_url="https://example.invalid",
        massive_requests_per_minute=5, source_policies=lambda: None,
        production_config_hash=lambda: "test",
    )
    asyncio.run(pipeline.collect_production_inputs(
        settings, target_date=price, migrate_database=False, decision_cutoff=cutoff,
    ))
    persisted = repository.persist.call_args.kwargs
    assert persisted["run_spec"].cutoff_at == observed
    assert persisted["run_spec"].knowledge_mode is KnowledgeMode.HISTORICAL_RECONSTRUCTION
    assert persisted["decision_cutoff"] == cutoff
    provisional = massive_collector.collect.call_args.args[0]
    assert provisional.cutoff_at == cutoff
    assert massive_collector.collect.call_args.kwargs["news_end_at"] == cutoff
