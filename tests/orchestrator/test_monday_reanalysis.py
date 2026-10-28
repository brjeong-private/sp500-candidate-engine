import asyncio
import sys
from datetime import UTC, date, datetime
from pathlib import Path
from unittest.mock import AsyncMock

import pytest

sys.path.insert(0, str(Path(__file__).parents[2] / "orchestrator"))

import clients  # noqa: E402
import function_app  # noqa: E402
import scheduler  # noqa: E402
import workflow  # noqa: E402


@pytest.mark.parametrize(
    ("stamp", "expected"),
    [
        (datetime(2026, 10, 26, 9, 30, tzinfo=UTC), date(2026, 10, 26)),
        (datetime(2026, 11, 2, 9, 30, tzinfo=UTC), date(2026, 11, 2)),
        (datetime(2026, 11, 2, 10, 30, tzinfo=UTC), None),
        (datetime(2026, 10, 27, 9, 30, tzinfo=UTC), None),
        (datetime(2026, 10, 26, 10, 30, tzinfo=UTC), None),
    ],
)
def test_monday_gate_has_separate_analysis_date(stamp, expected):
    assert scheduler.scheduled_monday_analysis_date(stamp) == expected


@pytest.mark.parametrize(("hour", "starts"), [(8, True), (9, False)])
def test_new_daily_timer_starts_at_0430_only(monkeypatch, hour, starts):
    class Clock:
        @classmethod
        def now(cls, _tz):
            return datetime(2026, 10, 28, hour, 30, tzinfo=UTC)

    monkeypatch.setattr(function_app, "datetime", Clock)
    monkeypatch.setenv("FUSION_ENABLED", "true")
    client = AsyncMock()
    client.get_status.return_value = None
    asyncio.run(function_app._hourly_timer(client))
    if starts:
        assert client.start_new.call_args.args[1] == "candidate-daily-2026-10-27-medium_20d"
    else:
        client.start_new.assert_not_called()


@pytest.mark.parametrize(("hour", "valid"), [(9, True), (10, False)])
def test_monday_client_requires_the_new_cutoff_after_transition(monkeypatch, hour, valid):
    from types import SimpleNamespace

    monkeypatch.setattr(
        clients.Settings, "from_env",
        lambda: SimpleNamespace(
            candidate_base_url="https://candidate.invalid", candidate_api_key="test",
            exchange_mic="XNYS",
        ),
    )
    monkeypatch.setattr(clients, "request_json", lambda *args, **kwargs: {
        "date": "2026-11-02", "exchange_mic": "XNYS", "is_session": True,
        "data_complete": False, "price_session_date": "2026-10-30",
        "cutoff_at": f"2026-11-02T{hour:02d}:30:00+00:00",
    })
    if valid:
        assert clients.check_monday_session("2026-11-02")["decision_cutoff"] == (
            "2026-11-02T09:30:00+00:00"
        )
    else:
        with pytest.raises(clients.ExternalServiceError, match="eligibility"):
            clients.check_monday_session("2026-11-02")


def test_timer_freezes_monday_mode_without_reusing_friday_id(monkeypatch):
    class Clock:
        @classmethod
        def now(cls, _tz):
            return datetime(2026, 10, 26, 9, 30, tzinfo=UTC)

    monkeypatch.setattr(function_app, "datetime", Clock)
    monkeypatch.setenv("MONDAY_REANALYSIS_ENABLED", "true")
    monkeypatch.setenv("FUSION_ENABLED", "true")
    client = AsyncMock()
    client.get_status.return_value = None
    asyncio.run(function_app._hourly_timer(client))
    name, identifier, payload = client.start_new.call_args.args
    assert name == "daily_orchestrator"
    assert identifier == "candidate-monday-refresh-2026-10-26-medium_20d"
    assert identifier != scheduler.orchestration_instance_id(date(2026, 10, 26), "MEDIUM_20D")
    assert payload["analysis_date"] == "2026-10-26"
    assert payload["monday_refresh"] is True


def test_monday_workflow_passes_price_and_cutoff_without_legacy_skip():
    class Context:
        current_utc_datetime = datetime(2026, 10, 26, 9, 30, tzinfo=UTC)

        def get_input(self):
            return {
                "analysis_date": "2026-10-26", "model_purpose": "MEDIUM_20D",
                "candidate_timeout_minutes": 120, "portal_timeout_minutes": 360,
                "poll_seconds": 60, "monday_refresh": True, "fusion_enabled": True,
                "fusion_external_delivery_enabled": False,
            }

        def call_activity(self, name, payload):
            return name, payload

    flow = workflow.daily_orchestrator(Context())
    event = next(flow)
    while event[0] != "check_monday_session":
        event = flow.send({"emitted": True})
    assert event[1] == "2026-10-26"
    event = flow.send({
        "is_session": True, "data_complete": True,
        "price_session_date": "2026-10-23", "decision_cutoff": "2026-10-26T09:30:00+00:00",
    })
    assert event[0] == "readiness_preflight"
    event = flow.send({"status": "ready"})
    assert event[0] == "submit_candidate_daily"
    assert event[1]["analysis_date"] == "2026-10-26"
    assert event[1]["price_session_date"] == "2026-10-23"
    assert event[1]["decision_cutoff"] == "2026-10-26T09:30:00+00:00"


def test_monday_submission_cannot_reuse_friday_candidates(monkeypatch):
    from types import SimpleNamespace

    configured = SimpleNamespace(
        fusion_enabled=True, fusion_policy_version="v1", fusion_config_hash="hash",
        candidate_base_url="https://candidate.invalid", candidate_api_key="test",
    )
    monkeypatch.setattr(clients.Settings, "from_env", lambda: configured)
    monkeypatch.setattr(
        clients, "fetch_and_verify_candidates",
        lambda *_: pytest.fail("Monday must not reuse a Friday selection"),
    )
    monkeypatch.setattr(
        clients, "candidate_run_status", lambda _: {"terminal": False, "status": "PENDING"},
    )
    calls = []

    def send(method, url, **kwargs):
        calls.append((method, kwargs))
        return {"process_run_id": "run", "status": "PENDING"}

    monkeypatch.setattr(clients, "request_json", send)
    clients.submit_candidate_daily({
        "analysis_date": "2026-10-26", "price_session_date": "2026-10-23",
        "model_purpose": "MEDIUM_20D", "monday_refresh": True, "fusion_enabled": True,
    })
    payload = calls[0][1]["json_body"]
    assert payload["date"] == "2026-10-23"
    assert payload["analysis_date"] == "2026-10-26"
    assert calls[0][1]["headers"]["Idempotency-Key"].startswith(
        "orchestrator-monday-2026-10-26-"
    )
