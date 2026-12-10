"""Python v2 Azure Durable Functions 진입점."""

from __future__ import annotations

import json
import logging
import os
from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import azure.durable_functions as df
import azure.functions as func
from azure.durable_functions.models.DurableOrchestrationStatus import DurableOrchestrationStatus
from clients import (
    activation_smoke as activation_smoke_client,
)
from clients import (
    candidate_run_status as candidate_run_status_client,
)
from clients import (
    check_exchange_session as check_exchange_session_client,
)
from clients import check_monday_session as check_monday_session_client
from clients import (
    fetch_and_verify_candidates as fetch_and_verify_candidates_client,
)
from clients import fetch_fusion_handoff as fetch_fusion_handoff_client
from clients import (
    portal_candidate_analysis_status as portal_candidate_analysis_status_client,
)
from clients import (
    readiness_preflight as readiness_preflight_client,
)
from clients import (
    send_email as send_email_client,
)
from clients import (
    start_weekly_training_job as start_weekly_training_job_client,
)
from clients import (
    submit_candidate_daily as submit_candidate_daily_client,
)
from clients import submit_fusion_handoff as submit_fusion_handoff_client
from clients import (
    submit_portal_candidate_analysis as submit_portal_candidate_analysis_client,
)
from clients import submit_weekly_training as submit_weekly_training_client
from clients import weekly_eligibility as weekly_eligibility_client
from clients import weekly_training_job_status as weekly_training_job_status_client
from clients import weekly_training_status as weekly_training_status_client
from guardian import run_guardian
from scheduler import (
    NEW_YORK,
    monday_orchestration_instance_id,
    orchestration_instance_id,
    parent_orchestration_instance_id,
    scheduled_analysis_date,
    scheduled_information_cutoff,
    scheduled_monday_analysis_date,
    scheduled_weekly_iso_week,
    validate_model_purpose,
    validate_target_date,
    weekly_model_instance_id,
    weekly_parent_instance_id,
)
from settings import ConfigurationError, boolean_flag, fusion_policy_identity
from telemetry import emit_pipeline_telemetry as emit_pipeline_telemetry_client
from workflow import daily_orchestrator as daily_orchestrator_generator
from workflow import dual_model_parent as dual_model_parent_generator
from workflow import weekly_model_orchestrator as weekly_model_orchestrator_generator
from workflow import weekly_parent_orchestrator as weekly_parent_orchestrator_generator

app = df.DFApp(http_auth_level=func.AuthLevel.FUNCTION)


def _positive_int(name: str, default: int) -> int:
    value = int(os.environ.get(name, str(default)))
    if value <= 0:
        raise ValueError(f"{name} must be positive")
    return value


def _orchestration_input(analysis_date, model_purpose: str) -> dict[str, object]:
    payload = {
        "analysis_date": analysis_date.isoformat(),
        "model_purpose": model_purpose,
        "candidate_timeout_minutes": _positive_int("ORCHESTRATOR_CANDIDATE_TIMEOUT_MINUTES", 120),
        "portal_timeout_minutes": _positive_int("ORCHESTRATOR_PORTAL_TIMEOUT_MINUTES", 360),
        "poll_seconds": _positive_int("ORCHESTRATOR_POLL_SECONDS", 60),
    }
    if model_purpose == "MEDIUM_20D":
        payload.update(_fusion_input())
    return payload


def _fusion_input() -> dict[str, object]:
    enabled = boolean_flag("FUSION_ENABLED", False)
    delivery = boolean_flag("FUSION_EXTERNAL_DELIVERY_ENABLED", False)
    if delivery and not enabled:
        raise ValueError("Fusion delivery requires Fusion")
    if not enabled:
        return {}
    version, config_hash = fusion_policy_identity()
    return {
        "fusion_enabled": True, "fusion_external_delivery_enabled": delivery,
        "fusion_policy_version": version, "fusion_config_hash": config_hash,
    }


def _parent_orchestration_input(analysis_date) -> dict[str, object]:
    return {
        **_fusion_input(),
        "analysis_date": analysis_date.isoformat(),
        "candidate_timeout_minutes": _positive_int("ORCHESTRATOR_CANDIDATE_TIMEOUT_MINUTES", 120),
        "portal_timeout_minutes": _positive_int("ORCHESTRATOR_PORTAL_TIMEOUT_MINUTES", 360),
        "poll_seconds": _positive_int("ORCHESTRATOR_POLL_SECONDS", 60),
        "child_instance_ids": {
            model_purpose: orchestration_instance_id(analysis_date, model_purpose)
            for model_purpose in ("SHORT_5D", "MEDIUM_20D")
        },
    }


def _weekly_parent_input(iso_week: str) -> dict[str, object]:
    return {
        "iso_week": iso_week,
        "model_purposes": ["MEDIUM_20D"],
        "weekly_email_notifications": True,
        "timeout_minutes": _positive_int("ORCHESTRATOR_WEEKLY_TIMEOUT_MINUTES", 720),
        "poll_seconds": _positive_int("ORCHESTRATOR_WEEKLY_POLL_SECONDS", 60),
        "child_instance_ids": {
            model_purpose: weekly_model_instance_id(iso_week, model_purpose)
            for model_purpose in ("MEDIUM_20D",)
        },
    }


def _error_response(message: str) -> func.HttpResponse:
    return func.HttpResponse(
        json.dumps({"error": message}),
        status_code=400,
        mimetype="application/json",
    )


def _without_code_query(value: str) -> str:
    parsed = urlsplit(value)
    if not parsed.scheme or not parsed.netloc:
        return value
    query = urlencode(
        [(key, item) for key, item in parse_qsl(parsed.query) if key.casefold() != "code"]
    )
    return urlunsplit((parsed.scheme, parsed.netloc, parsed.path, query, parsed.fragment))


def _safe_management_response(response: func.HttpResponse) -> func.HttpResponse:
    payload = json.loads(response.get_body())
    if not isinstance(payload, dict):
        raise ValueError("Durable management response must be a JSON object")
    safe_payload = {
        key: _without_code_query(value) if isinstance(value, str) else value
        for key, value in payload.items()
    }
    headers = {
        key: _without_code_query(value)
        for key, value in response.headers.items()
        if key.casefold() not in {"content-length", "content-type"}
    }
    return func.HttpResponse(
        json.dumps(safe_payload),
        status_code=response.status_code,
        headers=headers,
        mimetype="application/json",
    )


def _is_active_instance(status: object) -> bool:
    if status is None:
        return False
    if isinstance(status, dict):
        runtime_status = status.get("runtime_status", status.get("runtimeStatus"))
    else:
        runtime_status = getattr(status, "runtime_status", None)
    runtime_value = getattr(runtime_status, "value", runtime_status)
    return str(runtime_value).casefold() in {
        "running",
        "pending",
        "continuedasnew",
        "suspended",
    }


def _should_start_weekly_instance(status: object) -> bool:
    # The SDK represents a missing instance as a falsy status object.
    if status is None or (isinstance(status, DurableOrchestrationStatus) and not status):
        return True
    if isinstance(status, dict):
        runtime_status = status.get("runtime_status", status.get("runtimeStatus"))
        output = status.get("output")
    else:
        runtime_status = getattr(status, "runtime_status", None)
        output = getattr(status, "output", None)
    runtime_value = getattr(runtime_status, "value", runtime_status)
    return (
        str(runtime_value).casefold() == "completed"
        and isinstance(output, dict)
        and output.get("state") == "SKIPPED"
        and output.get("reason") == "NO_COMPLETE_MANIFEST"
    )


@app.function_name(name="manual_orchestration_start")
@app.route(
    route="orchestrations/manual",
    methods=["POST"],
    auth_level=func.AuthLevel.FUNCTION,
)
@app.durable_client_input(client_name="client")
async def manual_orchestration_start(
    req: func.HttpRequest,
    client: df.DurableOrchestrationClient,
) -> func.HttpResponse:
    return await _manual_orchestration_start(req, client)


async def _manual_orchestration_start(
    req: func.HttpRequest,
    client: df.DurableOrchestrationClient,
) -> func.HttpResponse:
    try:
        body = req.get_json()
        if not isinstance(body, dict):
            raise ValueError("request body must be a JSON object")
        if set(body) != {"target_date", "model_purpose"}:
            raise ValueError("request must contain only target_date and model_purpose")
        analysis_date = validate_target_date(body["target_date"])
        model_purpose = validate_model_purpose(body["model_purpose"])
    except ValueError as error:
        return _error_response(str(error))

    instance_id = orchestration_instance_id(analysis_date, model_purpose)
    if not _is_active_instance(await client.get_status(instance_id)):
        await client.start_new(
            "daily_orchestrator",
            instance_id,
            _orchestration_input(analysis_date, model_purpose),
        )
    return _safe_management_response(client.create_check_status_response(req, instance_id))


@app.function_name(name="hourly_timer")
@app.timer_trigger(
    schedule="0 0,30 * * * *",
    arg_name="timer",
    run_on_startup=False,
    use_monitor=True,
)
@app.durable_client_input(client_name="client")
async def hourly_timer(timer: func.TimerRequest, client: df.DurableOrchestrationClient) -> None:
    await _hourly_timer(client, scheduled_at=_timer_scheduled_at(timer))


def _timer_scheduled_at(timer: func.TimerRequest) -> datetime:
    # 호스트는 실행을 마친 뒤 Next를 갱신하므로 현재 호출의 원래 예약 시각이다.
    value = timer.schedule_status.get("Next")
    if not isinstance(value, str):
        raise ValueError("Timer ScheduleStatus.Next must be an ISO timestamp")
    scheduled_at = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if scheduled_at.tzinfo is None:
        raise ValueError("Timer ScheduleStatus.Next must include a timezone")
    return scheduled_at.astimezone(UTC)


async def _hourly_timer(
    client: df.DurableOrchestrationClient, *, scheduled_at: datetime | None = None,
) -> None:
    now = datetime.now(UTC)
    iso_week = scheduled_weekly_iso_week(now)
    if iso_week is not None:
        weekly_instance_id = weekly_parent_instance_id(iso_week)
        if _should_start_weekly_instance(await client.get_status(weekly_instance_id)):
            await client.start_new(
                "weekly_parent_orchestrator",
                weekly_instance_id,
                _weekly_parent_input(iso_week),
            )
    daily_time = scheduled_at if scheduled_at is not None else now
    if scheduled_at is not None:
        if scheduled_at > now + timedelta(seconds=1):
            raise ValueError("Timer scheduled time must not be in the future")
        daily_cutoff = scheduled_information_cutoff(now.astimezone(NEW_YORK).date())
        if scheduled_at <= daily_cutoff <= now:
            daily_time = daily_cutoff
    if daily_time.astimezone(NEW_YORK).date() != now.astimezone(NEW_YORK).date():
        logging.warning("Skipping overdue daily timer from a previous New York date")
        return
    monday_date = (
        scheduled_monday_analysis_date(daily_time)
        if boolean_flag("MONDAY_REANALYSIS_ENABLED", False) else None
    )
    analysis_date = monday_date or scheduled_analysis_date(daily_time)
    if analysis_date is None:
        return
    if _is_active_instance(
        await client.get_status(parent_orchestration_instance_id(analysis_date))
    ):
        return
    model_purpose = "MEDIUM_20D"
    instance_id = (
        monday_orchestration_instance_id(analysis_date) if monday_date is not None
        else orchestration_instance_id(analysis_date, model_purpose)
    )
    status = await client.get_status(instance_id)
    if not (
        status is None or (isinstance(status, DurableOrchestrationStatus) and not status)
    ):
        return
    daily_input = _orchestration_input(analysis_date, model_purpose)
    if monday_date is not None:
        daily_input["monday_refresh"] = True
    if daily_input.get("fusion_enabled") is not True:
        raise ConfigurationError("Scheduled daily pipeline requires FUSION_ENABLED=true")
    await client.start_new(
        "daily_orchestrator",
        instance_id,
        daily_input,
    )


@app.function_name(name="resource_guardian_timer")
@app.timer_trigger(
    schedule="0 */15 * * * *",
    arg_name="timer",
    run_on_startup=False,
    use_monitor=True,
)
def resource_guardian_timer(timer: func.TimerRequest) -> None:
    del timer
    run_guardian()


@app.function_name(name="daily_orchestrator")
@app.orchestration_trigger(context_name="context")
def daily_orchestrator(context: df.DurableOrchestrationContext):
    return daily_orchestrator_generator(context)


@app.function_name(name="dual_model_parent")
@app.orchestration_trigger(context_name="context")
def dual_model_parent(context: df.DurableOrchestrationContext):
    return dual_model_parent_generator(context)


@app.function_name(name="weekly_parent_orchestrator")
@app.orchestration_trigger(context_name="context")
def weekly_parent_orchestrator(context: df.DurableOrchestrationContext):
    return weekly_parent_orchestrator_generator(context)


@app.function_name(name="weekly_model_orchestrator")
@app.orchestration_trigger(context_name="context")
def weekly_model_orchestrator(context: df.DurableOrchestrationContext):
    return weekly_model_orchestrator_generator(context)


@app.function_name(name="check_exchange_session")
@app.activity_trigger(input_name="analysis_date")
def check_exchange_session(analysis_date: str):
    return check_exchange_session_client(analysis_date)


@app.function_name(name="check_monday_session")
@app.activity_trigger(input_name="analysis_date")
def check_monday_session(analysis_date: str):
    return check_monday_session_client(analysis_date)


@app.function_name(name="readiness_preflight")
@app.activity_trigger(input_name="_unused")
def readiness_preflight(_unused):
    del _unused
    return readiness_preflight_client()


@app.function_name(name="submit_candidate_daily")
@app.activity_trigger(input_name="request")
def submit_candidate_daily(request: dict):
    return submit_candidate_daily_client(request)


@app.function_name(name="candidate_run_status")
@app.activity_trigger(input_name="process_run_id")
def candidate_run_status(process_run_id: str):
    return candidate_run_status_client(process_run_id)


@app.function_name(name="fetch_and_verify_candidates")
@app.activity_trigger(input_name="request")
def fetch_and_verify_candidates(request: dict):
    return fetch_and_verify_candidates_client(request)


@app.function_name(name="fetch_fusion_handoff")
@app.activity_trigger(input_name="request")
def fetch_fusion_handoff(request: dict):
    return fetch_fusion_handoff_client(request)


@app.function_name(name="submit_fusion_handoff")
@app.activity_trigger(input_name="payload")
def submit_fusion_handoff(payload: dict):
    return submit_fusion_handoff_client(payload)


@app.function_name(name="submit_portal_candidate_analysis")
@app.activity_trigger(input_name="payload")
def submit_portal_candidate_analysis(payload: dict):
    return submit_portal_candidate_analysis_client(payload)


@app.function_name(name="portal_candidate_analysis_status")
@app.activity_trigger(input_name="analysis")
def portal_candidate_analysis_status(analysis: dict):
    return portal_candidate_analysis_status_client(analysis)


@app.function_name(name="send_email")
@app.activity_trigger(input_name="payload")
def send_email(payload: dict):
    return send_email_client(payload)


@app.function_name(name="emit_pipeline_telemetry")
@app.activity_trigger(input_name="payload")
def emit_pipeline_telemetry(payload: dict):
    return emit_pipeline_telemetry_client(payload)


@app.function_name(name="weekly_eligibility")
@app.activity_trigger(input_name="_unused")
def weekly_eligibility(_unused):
    del _unused
    return weekly_eligibility_client()


@app.function_name(name="submit_weekly_training")
@app.activity_trigger(input_name="request")
def submit_weekly_training(request: dict):
    return submit_weekly_training_client(request)


@app.function_name(name="start_weekly_training_job")
@app.activity_trigger(input_name="request")
def start_weekly_training_job(request: dict):
    return start_weekly_training_job_client(request)


@app.function_name(name="weekly_training_job_status")
@app.activity_trigger(input_name="execution_name")
def weekly_training_job_status(execution_name: str):
    return weekly_training_job_status_client(execution_name)


@app.function_name(name="weekly_training_status")
@app.activity_trigger(input_name="weekly_run_id")
def weekly_training_status(weekly_run_id: str):
    return weekly_training_status_client(weekly_run_id)


@app.function_name(name="weekly_activation_smoke")
@app.activity_trigger(input_name="weekly_run_id")
def weekly_activation_smoke(weekly_run_id: str):
    return activation_smoke_client(weekly_run_id)
