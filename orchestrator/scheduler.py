"""DST를 고려한 실행 게이트와 인스턴스 식별자를 계산한다."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

NEW_YORK = ZoneInfo("America/New_York")
MODEL_PURPOSES = frozenset({"SHORT_5D", "MEDIUM_20D"})
EARLY_DAILY_CUTOFF_FROM = date(2026, 10, 28)


def scheduled_information_cutoff(execution_date: date) -> datetime:
    if execution_date == date(2026, 12, 10):
        return datetime(2026, 12, 10, 7, tzinfo=UTC)
    hour = 4 if execution_date >= EARLY_DAILY_CUTOFF_FROM else 5
    return datetime(
        execution_date.year, execution_date.month, execution_date.day, hour, 30,
        tzinfo=NEW_YORK,
    ).astimezone(UTC)


def scheduled_analysis_date(now_utc: datetime) -> date | None:
    """시행일별 뉴욕 실행 시각에만 직전 달력 날짜를 반환한다."""
    if now_utc.tzinfo is None:
        now_utc = now_utc.replace(tzinfo=UTC)
    local = now_utc.astimezone(NEW_YORK)
    gate = scheduled_information_cutoff(local.date()).astimezone(NEW_YORK)
    if (local.hour, local.minute) != (gate.hour, gate.minute):
        return None
    return local.date() - timedelta(days=1)


def scheduled_monday_analysis_date(now_utc: datetime) -> date | None:
    if now_utc.tzinfo is None:
        now_utc = now_utc.replace(tzinfo=UTC)
    local = now_utc.astimezone(NEW_YORK)
    gate = scheduled_information_cutoff(local.date()).astimezone(NEW_YORK)
    if local.weekday() == 0 and (local.hour, local.minute) == (gate.hour, gate.minute):
        return local.date()
    return None


def validate_target_date(value: object, *, today: date | None = None) -> date:
    """완료된 과거 날짜의 엄격한 ISO 문자열만 허용한다."""
    if not isinstance(value, str):
        raise ValueError("target_date must be a YYYY-MM-DD string")
    try:
        target_date = date.fromisoformat(value)
    except ValueError as error:
        raise ValueError("target_date must be a valid YYYY-MM-DD date") from error
    if target_date.isoformat() != value:
        raise ValueError("target_date must use YYYY-MM-DD format")
    if target_date >= (today or datetime.now(UTC).date()):
        raise ValueError("target_date must be a completed historical date")
    return target_date


def validate_model_purpose(value: object) -> str:
    if not isinstance(value, str) or value not in MODEL_PURPOSES:
        raise ValueError("model_purpose must be SHORT_5D or MEDIUM_20D")
    return value


def orchestration_instance_id(analysis_date: date, model_purpose: str) -> str:
    """날짜와 모델 목적 조합별 결정적 Durable 인스턴스 ID를 반환한다."""
    validated_purpose = validate_model_purpose(model_purpose)
    return f"candidate-daily-{analysis_date.isoformat()}-{validated_purpose.lower()}"


def monday_orchestration_instance_id(analysis_date: date) -> str:
    if analysis_date.weekday() != 0:
        raise ValueError("Monday reanalysis requires a Monday")
    return f"candidate-monday-refresh-{analysis_date.isoformat()}-medium_20d"


def parent_orchestration_instance_id(analysis_date: date) -> str:
    """날짜별 듀얼 모델 부모 Durable 인스턴스 ID를 반환한다."""
    return f"candidate-dual-{analysis_date.isoformat()}"


def scheduled_weekly_iso_week(now_utc: datetime) -> str | None:
    """Return the completed New York week during weekend hourly ticks."""
    if now_utc.tzinfo is None:
        now_utc = now_utc.replace(tzinfo=UTC)
    local = now_utc.astimezone(NEW_YORK)
    if local.weekday() not in {5, 6}:
        return None
    iso = local.date().isocalendar()
    return f"{iso.year:04d}-W{iso.week:02d}"


def weekly_parent_instance_id(iso_week: str) -> str:
    if not _valid_iso_week(iso_week):
        raise ValueError("iso_week must use YYYY-Www format")
    return f"candidate-weekly-{iso_week}"


def weekly_model_instance_id(iso_week: str, model_purpose: str) -> str:
    validate_model_purpose(model_purpose)
    if not _valid_iso_week(iso_week):
        raise ValueError("iso_week must use YYYY-Www format")
    return f"candidate-weekly-{iso_week}-{model_purpose}"


def _valid_iso_week(value: object) -> bool:
    if not isinstance(value, str) or len(value) != 8 or value[4:6] != "-W":
        return False
    try:
        year = int(value[:4])
        week = int(value[6:])
        date.fromisocalendar(year, week, 1)
    except ValueError:
        return False
    return f"{year:04d}-W{week:02d}" == value
