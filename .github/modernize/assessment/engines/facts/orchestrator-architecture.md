# Durable Functions 오케스트레이터 아키텍처

갱신일: 2026-10-28

**04:30 시행:** 뉴욕 실행일2026-10-28부터 일일 gate와 새 정보 cutoff를 함께
04:30 ET로 적용한다. UTC 매시30분 timer·멱등성 ID는 유지하며05:30에는 재시작하지 않는다.
첫 tick은10월28일08:30Z·KST17:30(가격일10월27일), 겨울에는09:30Z·KST18:30이다.
이전05:30·고정 context/cutoff·재시도·Durable history·기존 결과는 보존한다.
월요일 gate와 Backend 응답 검증도 같은 시행일 규칙을 사용하며 직전 실제 거래일
가격·월요일 cutoff·일요일 표시일을 분리한다. 기존10월26일05:30은 그대로다.
주간 학습 일정·범위는 변경하지 않는다. Backend `data_complete`는 시간 gate이며
공급자 준비·전체 완료 보장이 아니다. 아래 날짜가 붙은 배포 기록은 당시 상태다.

이 문서는 Candidate Engine의 일일 실행과 외부 분석 시스템 전달을 조정하는
`orchestrator/`의 기준 설계다. 오케스트레이터는 수집·전처리·모델 점수·후보 선정
알고리즘을 소유하지 않는다. Candidate API를 통해 해당 파이프라인을 시작하고 검증된
selection run을 외부 Portal에 전달하는 control plane이다.

Linux FC1과 private Storage Durable backend는 기존 일일 배포 기준선이다. 주간 API
client, New York 주말 gate, deterministic weekly parent/model, Container Apps Job
start/status와 독립 model 결과는 구현됐다. 2026-10-17 주간 전용 이메일을 포함한
오케스트레이터를 배포했으며 주간 메일만 활성화했다. 실제 새 학습·승격을 실행하거나
주간 Job·promotion·KQL 전체 E2E를 완료했다는 뜻은 아니다.
10월18일에는 Backend·학습 image·Function에 신규 MEDIUM-only 주간 정책과 정규
일일 Fusion gate를 배포했다. 10월22일 cutoff/cache fence와 23일 설명 패치는 Backend의
최소 변경이며 이 문서 갱신으로 추가 운영 설정을 변경하지 않는다.

## 책임과 경계

| 영역 | 오케스트레이터 책임 | 비책임 |
|---|---|---|
| 일정 | 04:30 ET gate, 날짜별 MEDIUM_20D 단일 실행; 이전05:30 보존 | 거래 세션 원장 생성 |
| 주간 일정 | New York 주말 hourly gate, ISO week parent와 모델별 child | XNYS 원장·manifest 생성 |
| 주간 학습 조정 | weekly API 접수·상태, Container Apps Job start/status, activation smoke | 학습·promotion·active pointer 계산 |
| guardian | 15분마다 readiness와 승인된 제한 복구 | pipeline 시작·terminal 재실행 |
| 사전 점검 | Candidate·Portal ARM/runtime readiness, TradingAgents readiness | SKU·firewall·secret 변경 |
| Candidate 실행 | 멱등 DAILY 접수, 상태 polling, 후보 계약 검증 | 수집·특징·모델·선정 계산 |
| Portal 전달 | selection run 참조 일괄 제출, 집계 polling | 후보 row 복제, 분석 실행·저장 |
| 상태·알림 | Durable state, terminal summary, ACS Email, Azure Monitor | Candidate/Portal 업무 데이터 저장 |

Candidate 결과의 단일 원본은 PostgreSQL이고, 외부 분석 job·결과의 단일 원본은 Portal
MySQL이다. 오케스트레이터 Storage에는 Durable 실행 이력과 task state만 저장한다.

## 논리 컴포넌트

```mermaid
flowchart TB
    subgraph Trigger["Trigger and Durable Control"]
        Timer["Hourly timer<br/>UTC minute 30"]
        Guardian["15 minute resource guardian"]
        Gate["04:30 America New York gate<br/>dated transition · previous calendar date"]
        Medium["MEDIUM_20D daily<br/>candidate-daily-date-medium_20d"]
        Workflow["Replay-safe model orchestrator"]
        DurableState[("Storage<br/>history queues tables")]
    end

    subgraph Activities["I/O Activities"]
        Session["Check XNYS session"]
        Ready["ARM and runtime readiness"]
        SubmitCandidate["Submit Candidate DAILY"]
        PollCandidate["Poll Candidate run"]
        Verify["Fetch and verify candidates"]
        SubmitPortal["Submit selection run reference"]
        PollPortal["Poll Portal aggregate"]
        Notify["Daily ACS Email gate<br/>operating OFF"]
    end

    subgraph Services["Owned and External Services"]
        Candidate["Candidate API"]
        CandidateDb[("PostgreSQL<br/>candidate source of truth")]
        Portal["Portal automation API"]
        PortalDb[("MySQL<br/>analysis source of truth")]
        Trading["TradingAgents Container App"]
        Email["ACS Email"]
    end

    Timer --> Gate --> Medium
    Guardian --> Ready
    Medium --> Workflow
    DurableState <--> Workflow
    Workflow --> Session --> Candidate
    Workflow --> Ready
    Ready --> Candidate
    Ready --> Portal
    Ready --> Trading
    Workflow --> SubmitCandidate --> Candidate
    Workflow --> PollCandidate --> Candidate
    Candidate --> CandidateDb
    Workflow --> Verify --> Candidate
    Workflow --> SubmitPortal --> Portal
    Workflow --> PollPortal --> Portal
    Portal --> PortalDb
    Portal --> Trading
    Workflow --> Notify --> Email
```

`dual_model_parent`와 `daily_orchestrator`에는 네트워크 호출, 현재 시스템 시각 조회,
random ID 생성과 직접
로깅을 두지 않는다. 외부 I/O는 activity에 격리하고 대기에는 durable timer를 사용해
history replay가 외부 요청을 반복하지 않도록 한다.

## 주간 재학습 제어 흐름

```mermaid
sequenceDiagram
    participant T as Hourly Timer
    participant W as Weekly Parent
    participant M as Weekly Model Child
    participant C as Candidate Weekly API
    participant J as Container Apps Job
    participant A as Weekly ACS Email

    T->>T: Convert UTC to America/New_York
    alt Not Saturday or Sunday
        T-->>T: No weekly start
    else Weekend and no active parent
        T->>W: Start candidate-weekly-YYYY-Www
        W->>C: GET weekly eligibility
        alt Not eligible or ALREADY_ACCEPTED
            W-->>T: SKIPPED, no email
        else Eligible
        opt New notification input and weekly email enabled
            W->>A: STARTED summary
        end
        W->>M: MEDIUM_20D child (new weekly input)
        M->>C: POST weekly run with Idempotency-Key
        M->>J: Start with WEEKLY_RUN_ID and MODEL_PURPOSE
        loop Until Job terminal or timeout
            M->>J: GET execution status
            M-->>M: Durable timer
        end
        loop Until weekly run terminal or timeout
            M->>C: GET weekly run status
            M-->>M: Durable timer
        end
        opt PROMOTED
            M->>C: POST activation-smoke
        end
        M-->>W: MEDIUM independent result
        opt New notification input and weekly email enabled
            W->>A: MEDIUM result and model IDs
            W->>A: Final aggregate summary
        end
        end
    end
```

신규 ID는 `candidate-weekly-{YYYY-Www}`와
`candidate-weekly-{YYYY-Www}-MEDIUM_20D`로 결정적이다. 주말의 첫 hourly
tick이 parent를 만들며 활성 parent가 없으면 terminal instance도 다시 시작할 수 있다.
업무 중복은 Candidate weekly eligibility·acceptance unique key로 차단한다.
10월18일 배포부터 신규 입력은 MEDIUM만 고정하고 SHORT를 예약하지 않는다.
과거 두 목적 Durable history는 종전 순서·SHORT 실패와 독립적인 MEDIUM 실행을 replay한다.
정책 `weekly-v2-20d-performance-suspended`는 성능 지표를 저장하되 threshold만
비강제하며 coverage≥0.80·test blocks≥3·finite·PIT/artifact·CAS·smoke·rollback은 유지한다.
이 정책 배포는 실제 새 모델의 학습·승격 완료 증거가 아니다.

Job/promotion 제한 시간에는 child가 `TIMED_OUT`으로 끝나며 orchestrator가 assignment를
변경하지 않는다. active assignment는 Candidate PostgreSQL이 소유하므로 기존 incumbent가
유지된다. Job override의 업무 입력은 `weekly_run_id`, `model_purpose`에 대응하는 두 env
값뿐이며 secret·DB 설정은 기존 runtime environment 계약에서 가져온다.

### 주간 메일과 공통 메일의 분리

| 대상 | gate | 수신처 | 운영 |
|---|---|---|---|
| 주간 모델 업데이트 | `ORCHESTRATOR_WEEKLY_EMAIL_ENABLED` | `ORCHESTRATOR_WEEKLY_EMAIL_RECIPIENTS` | ON |
| 일일 파이프라인·resource guardian | `ORCHESTRATOR_EMAIL_ENABLED` | 기존 공통 수신처 | OFF |

주간 발송은 별도의 비어 있지 않은 수신처가 필수이며 공통 수신처를 합치거나 fallback하지 않는다.
실제 주소는 운영 App Settings에만 둔다. 신규 parent 입력의
`weekly_email_notifications=true`일 때만 알림 activity를 추가해 기존 Durable history를 보존한다.
신규 적격 실행에서 시작·MEDIUM 결과·최종 요약을 보내며 polling마다 보내지 않는다.
과거 두 목적 history의 시작·SHORT·MEDIUM·최종 최대4회 계약은 보존한다.
업데이트 승격·기존 모델 유지·실패·timeout을 구분하고 확인된 실행·모델 ID만 포함한다.
발송 실패는 `email_status=FAILED`와 telemetry에 남기되 다른 모델 실행이나 업무 결과를
메일 성공으로 바꾸지 않는다. 메일 활성화는 새 학습·승격이나 메일 수신 완료의 증거가 아니다.

## 일일 제어 흐름

```mermaid
sequenceDiagram
    participant T as Timer
    participant M as MEDIUM_20D Daily
    participant C as Candidate API
    participant P as Portal API
    participant A as ACS Email

    T->>T: Convert UTC to America/New_York
    alt Local time is not the dated daily gate
        T-->>T: Exit
    else Local time is the dated daily gate
        T->>M: Start candidate-daily-date-medium_20d
        M->>C: Query XNYS exchange session
        alt Not an exchange session
            M-->>T: SUCCEEDED and skipped
        else Exchange session
            M->>C: ARM state and health ready
            M->>P: ARM state and readyz
            M->>C: GET existing selection
            alt Existing valid Quant selection and Fusion OFF
                M-->>T: SKIPPED_EXISTING
            else Missing results or Fusion ON
                M->>C: Resolve pinned existing results or POST DAILY with Idempotency-Key
                loop Until accepted Candidate run terminal or timeout
                    M->>C: GET pipeline run
                    M-->>M: Durable timer
                end
                alt Fusion OFF
                    M->>C: GET Quant candidates and verify exactly 20 rows
                    M->>M: Stop at parallel_preselection with zero submissions
                else Fusion ON
                    M->>C: Resolve exact Fusion from pinned Quant20 and LLM20
                    M->>M: Verify successful final20, policy and source identities
                    opt Handoff flag and receiver contract enabled
                        M->>P: POST complete fusion-top20-v1 envelope with Idempotency-Key
                        P-->>M: Exact identity and hash ACK
                    end
                end
            end
            opt Common email enabled, currently OFF
                M->>A: Model notifications through activity
            end
        end
        M-->>T: MEDIUM_20D terminal result
    end
```

타이머는 UTC 기준 매시 30분 실행되지만 `America/New_York` 변환 결과가 정확히
04:30일 때만 진행한다(2026-10-28 전05:30). 대상일은 현지 직전 달력 날짜이며, Candidate의 XNYS session
조회 결과가 비거래일이면 외부 분석을 시작하지 않는다. 이 구조는 DST 전환과 주말·휴장
판정을 서로 분리한다.

별도 `resource_guardian_timer`는 15분마다 readiness와 승인된 start/replica/private
Storage 복구를 수행한다. guardian은 부모 orchestration을 시작하지 않는다.

## 상태 모델

```mermaid
stateDiagram-v2
    [*] --> MediumDaily
    MediumDaily --> Terminal: success skip failure or timeout
    Terminal --> [*]
```

Candidate의 `PARTIAL_SUCCESS`는 terminal 상태지만 성공으로 간주하지 않는다. Candidate
단계는 `SUCCEEDED`만 다음 단계로 진행한다. Portal의 `completed` job도 `has_result=true`
여야 성공으로 집계한다. 비거래일은 `SUCCEEDED`, `skipped=true`,
`reason=not_exchange_session`으로 구분한다.

각 model child 내부 상태는 session check, preflight, Candidate polling, 후보 검증
순서다. Fusion 비활성 MEDIUM은 `parallel_preselection`에서 종료하며 Portal 분석 poll은
레거시 SHORT 명시 실행에만 적용한다. 기본 비활성인 신규 Fusion 경로는 성공 원천 run과
동일 정책/hash를 검증한 최종 20개 전량을 별도 `fusion-top20-v1` envelope·ACK로 전달한다.
외부 분석 완료를 기다리지 않으며 수신 실패로 성공 Fusion 결과를 덮어쓰지 않는다.
기능 플래그·재시도·ACK 필드는 [오케스트레이터 가이드](../../../../../orchestrator/README.md)를 따른다.
운영은 승인된 Fusion·전량 전달 ON이며 코드 기본 OFF와 구분한다.
다른 환경의 수신처 검증·migration·활성화는 별도 승인 작업이다.
terminal 상태는 `SUCCEEDED`, `SKIPPED_EXISTING`,
`PARTIAL_FAILED`, `TIMED_OUT`, `FAILED`다.

정기 일일 실행은 `MEDIUM_20D` 단독이며 SHORT 결과에 의존하지 않는다. 호환용으로 유지한
기존 dual 부모는 `SHORT_5D`의 core·Candidate·preflight `FAILED` 또는 `TIMED_OUT`에서
`MEDIUM_20D`를 `NOT_STARTED`로 보존하고 중단한다. SHORT의 Portal 단계 실패·timeout,
`PARTIAL_FAILED`, `SKIPPED_EXISTING`에서는 MEDIUM을 계속한다. 부모 최종 상태는 두
child 결과 중 `FAILED`, `TIMED_OUT`, `PARTIAL_FAILED` 우선순위로 집계한다.

## 멱등성과 재실행

세 계층이 중복 실행을 막는다.

1. Timer starter는 `candidate-daily-YYYY-MM-DD-medium_20d`가 활성 상태이면 재사용한다.
   전환 전 `candidate-dual-YYYY-MM-DD` 부모가 활성 상태여도 새 실행을 시작하지 않는다.
   terminal 일일 instance는 정기 시각에 재시작할 수 있으며 기존 selection 검사를 다시 한다.
2. 수동·legacy child ID도 기존 `candidate-daily-YYYY-MM-DD-{model_purpose}`를 유지한다.
3. Candidate 제출 전에 날짜·모델이 정확히 일치하는 완전한 terminal selection을
   검사한다. 존재하면 `SKIPPED_EXISTING`이며 Candidate POST와 Portal batch를 생략한다.
   MEDIUM은 정량 20개를 요구하고 LLM 결과에 의존하지 않는다. 기존 10개는 완료가 아니다.
4. Candidate 제출은 모델 목적을 포함한 날짜 기반 `Idempotency-Key`를 사용한다.
   MEDIUM은 `top20-v1` suffix로 기존 10개 접수와 구분한다.
   같은 key와 canonical payload는 기존 `process_run_id`를 반환하고 다른 payload는
   `409`로 거부한다.
5. Portal에는 후보별 요청을 반복하지 않고 하나의 `selection_run_id`를 한 번 제출한다.
   이후에는 반환된 `daily_analysis_id`의 집계만 조회한다.

운영자가 같은 날짜를 다시 처리해야 한다면 기존 Durable instance와 Candidate
idempotency record를 함께 고려한 명시적 재실행 절차가 필요하다. 모델 목적을 바꿔 같은
key를 재사용하는 방식은 payload 충돌이므로 허용하지 않는다.

주간 flow는 별도로 Durable weekly parent/model deterministic ID와 Candidate
`weekly_training_run` row를 사용한다. 같은 week/purpose/policy/manifest 접수는 DB
unique key가 소유하며 Durable state 자체를 업무 acceptance 원장으로 사용하지 않는다.

## 외부 계약과 검증

| 대상 | 인증 | 요청·검증 |
|---|---|---|
| Candidate API | `X-API-Key` | session 조회, readiness, DAILY 접수, run polling, candidate 조회 |
| Candidate weekly API | `X-API-Key`, POST `Idempotency-Key` | eligibility, weekly 접수·상태, activation smoke |
| Candidate training Job | 관리 ID·`DefaultAzureCredential` | manual Job start와 execution status |
| Azure Resource Manager | 관리 ID·`DefaultAzureCredential` | Candidate·Portal App Service가 `RUNNING`인지 확인 |
| Portal API | `Authorization: Bearer` | selection run 일괄 접수와 `daily_analysis_id` 집계 조회 |
| TradingAgents | 서비스 readiness endpoint | `/readyz`의 `status=ready` 확인 |
| ACS Email | 관리 ID·Email Sender RBAC | 별도 주간 gate·수신처, 공통 파이프라인/guardian gate |

모든 외부 URL은 credential·query·fragment가 없는 HTTPS base URL이어야 한다. HTTP
redirect를 따르지 않고 JSON object만 허용하며 응답은 최대 2 MiB로 제한한다. Candidate
후보는 다음을 모두 만족해야 한다. 코드 기본 OFF의 수동/호환 MEDIUM은 저장 경계에서 멈추며,
Fusion 전달은 별도 플래그·수신처 전량 identity/hash ACK·멱등성 확인을 요구한다.

- `price_session_date`가 대상일과 일치
- 설정된 `model_purpose`와 일치
- 일일 MEDIUM·성공 Fusion은 정확히 20개이며 requested·selected·실제 개수가 일치
- SHORT 명시 실행만 기존 5~10개 레거시 검증 유지
- position이 1부터 연속이고 ticker·instrument가 중복되지 않음
- 모든 row가 하나의 `selection_run_id`에 속함
- MEDIUM·최종 전달은 `SUCCEEDED`만 허용하며 20개 미만 shortfall을 성공 전달하지 않음
- 기존 SHORT의 명시적 `SHORTFALL` 처리는 레거시 계약으로 분리

Candidate API의 기본 조회 모델과 정기 일일 실행 모델은 `MEDIUM_20D`다.
인증된 단일 모델 endpoint와 Candidate API의 명시적 모델 선택은 `SHORT_5D`와
`MEDIUM_20D` 모두 유지한다. 새 주간은 MEDIUM만이며 과거 두 목적 history와
명시적 레거시 기능은 보존한다. 모델 간 자동 fallback은 없다.

## Azure 배포 토폴로지

`infra/orchestrator.bicep`이 소유하는 리소스는 다음과 같다.

- Linux Flex Consumption FC1 Function App과 system-assigned managed identity
- Durable state와 배포 package용 Storage Account·Blob container
- Key Vault와 secret reference, Application Insights·Log Analytics
- Azure Communication Services, Email Service와 Azure Managed Domain
- exception·failed request metric alert와 기존 Action Group 연결
- Storage Blob/Queue/Table, Key Vault secrets, App Insights publisher, Email Sender RBAC

Candidate·Portal App Service, TradingAgents Container App, PostgreSQL, Portal MySQL과 기존
Action Group은 템플릿의 소유 범위 밖이다. Function 관리 ID에는 Candidate·Portal
App Service 범위의 `Reader`를 별도로 부여한다. secret 값은 Bicep에 넣지 않고 배포 후
Key Vault에 주입한다.

배포된 Durable/FC1 Storage는 `publicNetworkAccess=Disabled`,
`defaultAction=Deny`, 공유 키·익명 Blob 차단을 유지한다. Function은 West US 3
FC1 위임 subnet에 통합되고 Blob·Queue·Table private endpoint와 private DNS link를
통해 관리 ID로 Storage data plane에 접근한다. preflight는 public access를 열지 않고
private 연결 실패 시 fail closed한다. Durable Task Scheduler는 사용하지 않는다.

## 관측성과 실패 처리

- Application Insights와 Log Analytics가 Function request·exception telemetry를 받는다.
- exception count와 failed request count가 5분 창에서 0보다 크면 기존 Action Group으로
  alert를 보낸다.
- Candidate 기본 timeout은 120분, Portal 기본 timeout은 360분, poll 간격은 60초다.
- Email 실패는 업무 terminal state를 덮어쓰지 않으며 `sent=false`와 오류 타입만
  반환한다.
- 예외 메시지, secret, API 원문 payload를 terminal summary에 포함하지 않는다.
- allowlist JSON trace는 `emit_pipeline_telemetry` activity에서 기록한다.
  `pipeline.parent.*`, `pipeline.model.*`, `pipeline.model.skipped_existing`,
  `pipeline.guardian.*`, `pipeline.email.terminal`을 날짜·부모·child·업무 ID로
  correlation한다. 운영 query는 [telemetry KQL runbook](orchestrator-telemetry-runbook.md)을
  따른다.
- telemetry allowlist는 `iso_week`, `weekly_run_id`, `job_execution_name`을 허용하되
  secret, resource ID, raw payload와 예외 메시지를 계속 제외한다. weekly lifecycle에서
  emitter activity를 예약하는 연결과 Azure 수집 검증은 아직 완료되지 않았으므로
  weekly KQL의 빈 결과를 정상 실행 증거로 간주하지 않는다.

## 구현 매핑

| 구현 | 역할 |
|---|---|
| `orchestrator/function_app.py` | hourly daily/weekly gate, 15분 guardian, parent/child와 activity 등록 |
| `orchestrator/scheduler.py` | DST-aware 실행일별04:30/이전05:30·변경 없는 NY 주간 gate와 deterministic ID |
| `orchestrator/workflow.py` | 일일 MEDIUM 단독·신규 주간 MEDIUM 전용·과거 두 목적 history·legacy dual·replay-safe child |
| `orchestrator/clients.py` | Candidate·weekly·Portal·Job ARM·ACS 외부 계약과 검증 |
| `orchestrator/guardian.py` | 15분 readiness·제한 복구와 실패 알림 |
| `orchestrator/telemetry.py` | allowlist 구조화 trace |
| `orchestrator/settings.py` | 환경 설정과 HTTPS/resource ID fail-closed 검증 |
| `infra/orchestrator.bicep` | FC1, state, identity, secrets, telemetry, email, alerts |
| `tests/orchestrator/` | 일일·주간 순서, gate, guardian, 중복 skip, Email·telemetry 계약 검증 |

상위 시스템 경계는 [프로젝트 전체 아키텍처](architecture-diagram.md), 실제 실행·배포
방법은 [오케스트레이터 README](../../../../../orchestrator/README.md)를 따른다.