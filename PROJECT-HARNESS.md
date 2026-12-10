# S&P 500 Candidate Engine 공통 하네스

**적용 범위**: 저장소의 코드, SQL, 설정, 배치, 모델, 테스트, 운영 문서 전체
**목적**: 수집부터 후보 선정까지 동일한 범위·시점·무결성·재현성 규칙을 강제한다.

이 문서는 프로젝트 공통 불변식의 기준 문서다. 기능별 계획이나 설계 문서가 이 문서와 충돌하면 이 문서를 우선하며, 예외가 필요하면 변경 이유·영향·검증 방법을 먼저 문서화해야 한다.

**문서 갱신 범위:** 사용자가 “전체 문서” 갱신을 요청하면 기능별 가이드뿐 아니라
루트 `README.md`와 `.github/modernize/assessment/engines/facts/`의 관련 아키텍처
파일·다이어그램을 반드시 포함한다. 현행 계약·운영 확인·과거 증적·미구현 계획을 구분하고
같은 변경의 일정·cutoff·재시도·데이터 경계를 일관되게 반영한다. 과거 증적은 소급 수정하지 않는다.

## 2026-10-28 시행: 일일 실행·정보 cutoff 04:30 ET

- 사용자 승인 당일 예외로 2026-12-10 실행·새 정보 cutoff만 07:00Z(KST16:00·NY02:00)이며 가격일은12월9일이다. 당일08:00Z·09:30Z에는 다시 실행하지 않고12월11일부터04:30 ET로 복귀한다. 기존 context·요청·history는 변경하지 않는다.
- 일일 타이머는 호출 당시 `ScheduleStatus.Next`의 원래 예약 시각으로 판정한다. 여러 tick을 놓쳤으면 원래 예약 시각과 실제 호출 사이에 있는 당일 뉴욕 일일 cutoff만 복구하고 과거 실행일은 소급 실행하지 않는다. 이미 존재하는 일일 실행은 terminal 상태여도 자동 재시작하지 않고, 주간 학습 gate는 실제 호출 시각 기준을 유지한다.
- 뉴욕 실행일 **2026-10-28부터** 정규 타이머와 새 일일 정보 cutoff를 함께
  **04:30 America/New_York**로 앞당긴다. 10월27일까지의 실행은 05:30이다.
  실행일은 대상 세션 D의 다음 **달력일**이며 주말 재분석은 월요일 실행일을 사용한다.
- 첫 적용은 가격일 `2026-10-27`, 실행·cutoff `2026-10-28T08:30:00Z`
  (NY04:30, KST17:30)이다. 겨울 EST에는 09:30Z·KST18:30이다.
  UTC 매시 30분 timer는 그대로이며 전환 후 05:30에는 일일 실행을 다시 시작하지 않는다.
- 다음 주말 재분석은 월요일 11월2일 NY04:30(`09:30Z`), 가격일 10월30일,
  표시 분석일 일요일 11월1일이다. 기존 10월26일 월요일 context·cutoff09:30Z와
  일요일 10월25일 표시일·금요일 가격·v1 handoff/hash는 그대로다.
- 기존 데이터·snapshot·manifest·context·cutoff·요청 hash·Durable history를 변경하거나
  재전송하지 않는다. 재시도는 저장된 원래 context/cutoff를 사용한다.
  과거일 cutoff 계산·backfill도 실행일별 규칙을 사용해 이전 05:30을 보존한다.
  주간 학습 일정·학습 범위·정책·가격 기준일 규칙은 변경하지 않는다.
- 04:30은 운영 시작·정보 **허용 상한**이지 공급자 준비 SLA나 개장 전 완료 보장이 아니다.
  `data_complete`는 XNYS 거래일·시각 gate이며 실제 가격 준비·coverage는 수집 품질 검사로 검증한다.
  현행 DAILY SEC 취득은 ticker/exchange 참조 JSON이며 nightly bulk ZIP 갱신 대기가 아니다.
- 일반 DAILY 뉴스 요청 상한은 기존 `RunSpec`의 D+1 NY00:00을 유지한다.
  월요일 명시적 뉴스와 range backfill은 해당 실행일 cutoff까지 요청한다.
  04:30으로 바꾸는 것은 모든 공급자·공시·뉴스가 그 시각까지 갱신된다는 뜻이 아니다.
  이후 절의 날짜가 붙은 05:30 설명·복구 증적은 당시 계약이며 이 시행 규칙을 소급 적용하지 않는다.

## 1. 프로젝트 범위

프로젝트의 끝은 다음 네 단계다.

```text
수집 -> 전처리 -> 모델 점수 -> 후보 선정
```

### 포함

- 시장·기업행위·종목·유니버스·공시·재무·이벤트 데이터 수집
- 원본 snapshot, 정규화, 품질 검사, point-in-time manifest 생성
- Qlib 데이터 export, 조정가격, 특징, 라벨, processor, 모델 학습·평가
- 일일 모델 점수, 전체·그룹 순위, 레거시 5~10개 정량 후보와 일일 MEDIUM_20D
  정량 분석 후보 20개 및 선정 사유 저장
- manifest로 제한된 기업·이벤트 evidence의 LLM 점수와 독립적인 20개 분석 후보군 저장
- 별도 v4 정책에서 LLM native 검색 도구·과거 원문 버전 admission gate·격리 평가를
  이용한 정보 보강·점수 반영
- MEDIUM_20D 정량 Top 20과 별도 versioned 이벤트 LLM Top 20의 RRF Fusion,
  최종 20개·SHORTFALL 저장과 versioned 외부 후보 전달 계약
- 후보 결과를 외부 소비자가 읽을 수 있는 안정적인 조회·파일 계약

### 제외

- TradingAgents 또는 다른 agent의 실행·상태·prompt·memory·report·비용 관리
- 검증되지 않은 외부 자료·모델 기억·임의 웹 검색을 이용하는 후보 LLM 분석,
  매수·매도 판단, 주문 생성과 자동 매매
- 외부 분석 시스템의 재평가·cooldown·중복 실행 정책
- 외부 소비자의 최신 뉴스·웹 검색에 대한 시점 통제

후보 결과는 **후속 분석 대상 목록**이며 매수 추천이나 포트폴리오 주문이 아니다. 외부 시스템 연동은 이 저장소 밖에서 별도로 구현한다. 이 저장소는 특정 외부 소비자에 종속된 스키마나 실행 상태를 만들지 않는다.

`LLM_PRESELECTION`은 이 저장소가 수집하고 point-in-time manifest로 고정한 evidence만
평가하는 후보 선정 단계다. 출처 없는 모델 지식·임의 웹 검색·투자 의견을 사용하지 않으며, 정량 후보와
독립적인 20개 후속 분석 후보군을 제공한다. 독립 결과는 Fusion과 구분해 보존한다.
기존 v1/v2는 DB manifest만 사용한다. 승인된 v4 검색 보강 예외는 4.3.2절과
[LLM 전용 하네스](src/sp500_candidate_engine/llm_preselection/LLM-HARNESS.md)를 따른다.

LLM 구현·실행 진입점은 `src/sp500_candidate_engine/llm_preselection/`, 설정은
`config/llm_preselection/`, 테스트는 `tests/llm_preselection/`으로 분리한다.
정량 추론 함수가 LLM을 실행하지 않는다. 공통 일일 control plane은 수집 후 고정한
context를 두 독립 파이프라인에 전달하고 각각의 결과·실패를 보존한다.
Fusion은 두 성공 run 이후의 별도 후보 선정 단계이며 앞으로도 `MEDIUM_20D` 전용이다.
기존 SHORT_5D 정량·외부 전달 경로는 유지하며 SHORT Fusion은 지원하지 않는다.

2026-10-17 사용자 승인 이후 **데일리 정규 실행은 MEDIUM_20D Fusion 경로만 사용**한다.
공통 수집·전처리와 고정 context의 독립 Quant Top 20·LLM Top 20은 Fusion의 필수 원천으로
유지하며, 최종 결과는 Fusion Top 20이다. 정량 단독 완료를 정규 실행 성공으로 대체하지 않는다.
신규 정규 타이머는 Fusion 비활성·설정 누락 시 명시적으로 실패하고 다른 경로로 진행하지 않는다.
안전한 기본 비활성 설정·기존 Durable history·명시적 독립/수동 실행은 유지한다.
신규 주말 재학습은 아래 2026-10-18 승인에 따라 MEDIUM_20D만 실행한다.
직전 달력 날짜·비거래일 skip 규칙은 유지하며 실행 시각은 위 시행일별 규칙을 따른다.
외부 전달은 계속 별도 승인 플래그와 전량 ACK 계약을 요구한다.

2026-10-26 사용자 승인으로 **월요일 NY 05:30에는 주말 정보 재분석**을 별도로 허용한다.
`MONDAY_REANALYSIS_ENABLED=true`인 정규 월요일 실행은 분석일을 월요일로,
가격 기준일을 그 이전의 마지막 XNYS 거래일로, 정보 cutoff를 월요일 NY 05:30으로 고정한다.
금요일 휴장 시 달력의 마지막 실제 거래일을 사용하며 다른 요일의 기존 일정은 유지한다.
주말 뉴스·공시·이벤트는 새 cutoff까지 검증된 원천만 사용한다. 가격 bar·Alpha158의
끝은 가격 기준일로 유지하고 월요일 이후 가격을 섞거나 비거래일 bar를 만들지 않는다.
새 context·분석일 기반 실행/멱등성 key로 Quant·LLM·Fusion을 다시 계산하고 기존 금요일
결과·고정 cutoff·실패/skip 이력은 덮어쓰지 않는다. 결과의 `price_session_date`는 금요일이며
월요일 분석 여부는 별도 `analysis_date`·cutoff로 구분한다. 월요일 cutoff 이후 수집한 자료는
HISTORICAL_RECONSTRUCTION으로만 표현하며 공개 시점·revision 경계는 완화하지 않는다.
정량 모델도 월요일 cutoff 전에 생성·활성화된 것만 사용한다. 이 별도 분석에서는 학습
export 끝이 가격 기준일과 같을 수 있으나 이후여서는 안 되며, 기존 금요일 추론의
`training_export_end < target_date` 제한은 그대로다. 월요일 결과를 금요일 당시의
out-of-sample 예측이나 금요일 운영 재현으로 표현하지 않는다.
월요일 기능은 기본 비활성이며 운영 배포·활성화·실제 재분석 완료를 각각 확인한다.
수집 ingestion의 cutoff는 실제 취득 완료 시각으로 기록하고 분석 cutoff와 혼동하지 않는다.
관측 시각만 존재하는 새 SEC 참조·실적 일정·행동 snapshot은 과거로 소급하지 않는다.
분석 manifest의 가격 기반 context와 모든 snapshot은 분석 cutoff 이전 가용성 검증을
통과해야 하며, 뉴스는 원공개 시각 기반 재구성으로만 추가하고 이후 수정본은 배제한다.

2026-10-27 사용자 승인으로 **월요일 주말 재분석의 표시 분석일은 직전 일요일**로 구분한다.
Fusion 읽기 API의 `analysis_date`와 `date_basis=ANALYSIS` 및 외부 포털의 일 분석 날짜에
이 규칙을 적용해 다음 화요일 정규 결과의 월요일 가격일과 겹치지 않게 한다.
실행 요청·Durable ID·원래 lineage의 월요일 날짜, 직전 실제 거래일 가격, 월요일 NY05:30
정보 cutoff·고정 context·기존 v1 handoff와 hash는 바꾸지 않는다. 표시일을 일요일로
옮기는 것은 정보 cutoff를 일요일로 당기거나 일요일 당시 예측으로 소급하는 것이 아니다.
기존 주말 결과의 포털 날짜만 정리하며 작업·리포트·원천·실패 이력은 보존한다.
주말 모델 재학습의 일정·학습 범위는 이 변경에 포함하지 않는다.

2026-10-18 사용자 승인 이후 **신규 정규 주말 모델 업데이트는 MEDIUM_20D 전용**이다.
새 Durable 입력에 목적 목록을 고정하고 SHORT_5D 학습을 자동 예약하지 않는다.
과거 두 목적의 입력 history·run·모델 계약과 명시적 레거시 수동 기능은 보존한다.
신규 주간 정책 `weekly-v2-20d-performance-suspended`는 다음 별도 지시까지
Rank IC·구간 Rank IC·Top-10 순수익률·최대낙폭의 절대/상대 성능 기준을 강제하지 않는다.
수치는 계속 계산·저장하고 실제 통과 여부와 `enforced=false`를 구분한다.
coverage·test block 수·finite 지표·시점/입력/목적/artifact 무결성·CAS·smoke·rollback은
유지한다. 과거 `weekly-v1` 판정이나 이미 종료한 이번 주 run을 수정·재실행·강제 승격하지 않는다.
2026-10-25 사용자 승인으로 신규 주간 기본 정책은 `weekly-v3-20d-ridge`를 사용한다.
MEDIUM_20D challenger는 Ridge로 고정하며 LightGBM과 momentum의 비교 지표는 보존한다.
v1/v2와 과거 결과는 변경하지 않고, 기존 성능 임계값 유예와 데이터·finite·artifact·CAS·
smoke·rollback 보호를 유지한다. Ridge는 학습된 imputer·scaler·계수를 보존한 schema-v3
수치 JSON과 실제 특징의 예측 동등성 확인을 요구하며 serving에서 pickle을 로드하거나
processor를 다시 fit하지 않는다. 정책 구현·배포·실제 학습·승격 완료를 구분한다.
2026-10-18 코드 revision `7f12171`의 Backend·학습 Job 이미지·오케스트레이터 운영
배포를 완료했다. 실제 재학습·승격은 실행하지 않았으며 종료된 이번 주 run을 재시작하지 않는다.
이번 주 미달 내역·복구 절차·배포 증적은
[`WEEKLY-MODEL-FOLLOW-UP-2026-W42.md`](WEEKLY-MODEL-FOLLOW-UP-2026-W42.md)에 남긴다.

독립 후보 실행은 기존 execution context에서 QUANTITATIVE·LLM_PRESELECTION·FUSION
중 한 단계만 실행한다. 수집·학습·다른 후보 분기·외부 분석을 암묵 실행하지 않는다.
독립 stage run과 immutable 사업 결과 run ID를 구분하고, 수락 당시 context·artifact·
정책·deployment 계약과 retry 원본 ID를 보존한다. 같은 key의 다른 입력은 충돌로
실패하며 성공 결과나 terminal stage를 덮어쓰지 않는다. 기존 일일 자동 DAG는 유지한다.

기존 LLM policy와 별도로 신규 이벤트 policy는 비가격 evidence, 최근 7일 이벤트,
운영 최대 90개 이벤트 issuer와 최대 10개 무이벤트 대조 issuer를 평가한다.
실적 일정은 cutoff 전후 7일 중 cutoff까지 알려진 정보만 인정한다.
유형별 이벤트 점수는 각 1점이며 대조 표본은 context·policy·issuer 기반으로 결정적이다.
평가 5개 항목 중 근거가 있는 최소 3개 항목의 가중치를 재정규화하며 근거 없는 항목은
null·결측 사유를 보존한다. OHLCV·Quant 점수·검증되지 않은 외부 지식으로 결측을 채우지 않는다.
정확한 rubric·선별·동점·evidence 계약은 versioned 설정으로 고정한다.

성공한 최종 Fusion 20개 전체는 기존 오케스트레이터를 통해 외부 소비자에게 전달할 수 있다.
계약 version·run·payload hash·20개 identity와 수신 멱등성을 검증하기 전에는
자동 전달을 활성화하지 않는다. 5~10개로 재축소하거나 중간 목록·실패·SHORTFALL을 전달하지 않는다.
이는 후보 목록 전달이며 외부 분석 실행·리포트·비용·재평가 기능의 구현 승인이 아니다.
문서의 구현 목표 승인과 실제 기능 구현·migration·운영 활성화 승인을 구분한다.

외부 Portal·TradingAgents에 전달할 최종 후보 계약은 **20개**다(2026-10-16:
기존 5~10개에서 변경). 최종 Top 20을 다시 5~10개로 축소하거나 두 중간 목록을
40개로 전달하지 않는다. 이 계약은 SHORT_5D 레거시 정책을 변경하지 않는다.
Fusion·전달 어댑터는 기본 비활성으로 구현한다. `FUSION_ENABLED=false`인 MEDIUM 호환 실행은
`parallel_preselection`에서 제출 없이 종료하며 신규 정규 타이머는 시작을 차단한다.
운영 migration·배포·소비자 전량 수용과
멱등성 검증 및 명시적 승인 전에는 자동 전달을 활성화하지 않는다.

오케스트레이터는 Candidate 실행과 외부 소비자 연계를 조정하는 control plane이며,
Candidate Engine의 사업 범위를 위 네 단계 밖으로 확장하지 않는다.

## 2. 규칙의 적용 우선순위

`.local/PROJECT-HARNESS.local.md`가 존재하면 개발 머신에만 필요한 추가 규칙으로
선택 적용한다. 로컬 하네스는 이 공통 하네스의 범위와 불변식을 완화하거나 대체할 수 없다.

1. 이 문서의 공통 불변식
2. 승인된 schema와 versioned 설정
3. 기능별 설계·구현 계획
4. 실험용 notebook·임시 분석

실험 코드도 원천 데이터를 변경하거나 미래 누수 방지 규칙을 우회할 수 없다. 실험 결과가 운영 결과로 승격되려면 동일한 manifest·설정·artifact 검증을 통과해야 한다.

## 3. 데이터 무결성

### 3.1 원본 불변성

- 원본 응답은 content hash와 함께 immutable snapshot으로 보존한다.
- 정정·재수집·재계산은 기존 원본이나 논리 revision을 덮어쓰지 않는다.
- 동일 자연키와 동일 payload hash는 기존 revision을 재사용한다.
- payload가 바뀐 경우에만 다음 revision을 생성한다.
- 급등락·결측이라는 이유로 원본 값을 임의 수정하거나 삭제하지 않는다.

### 3.2 식별자와 시점

- ticker 문자열을 영구 식별자로 사용하지 않고 `instrument_id`를 기준으로 한다.
- ticker, 거래소, 종목 상태, 유니버스 membership, 분류는 유효기간을 보존한다.
- `valid_from/to`, `source_available_at`, `observed_at`을 서로 다른 의미로 관리한다.
- 동일 issuer의 복수 share class는 명시된 정책 없이 하나로 합치지 않는다.

### 3.3 거래일과 결측

- 날짜 계산은 versioned 거래소 session을 기준으로 한다.
- 휴장, 상장 전, 상장폐지 후, 거래정지, provider 결측을 같은 `NaN`으로 취급하지 않는다.
- `$change`와 일일 수익률은 직전 **거래 session** 기준이다. 중간 session 값이 없으면 여러 날 수익률을 1일 수익률로 만들지 않고 결측·품질 상태를 기록한다.
- forward fill로 가격·거래량·라벨을 임의 보완하지 않는다.

### 3.4 기업행위

- raw OHLCV와 adjusted OHLCV를 분리한다.
- split·dividend factor는 사용한 action revision과 adjustment policy version을 참조한다.
- 가격과 거래량 조정 방향을 함께 검증하여 이중 조정을 막는다.
- ratio 충돌이나 action lineage 누락이 있으면 해당 종목의 특징·점수 생성을 차단한다.

## 4. 미래 데이터 누수 방지

### 4.1 의사결정 시각

- 모든 일일 실행은 `target_session`, `cutoff_at`, `generated_at`을 구분한다.
- session D 후보는 D 데이터가 확정된 뒤 정의된 cutoff에서 생성한다.
- 특징 입력은 해당 의사결정 cutoff까지 이용 가능했던 정보만 포함한다.
- 미래 가격은 라벨과 사후 평가에만 사용하고 입력 특징에 포함하지 않는다.

### 4.2 manifest 제한 조회

- 모든 분석·학습·추론 조회는 `execution_context_id`를 필수로 받는다.
- context의 `input_manifest_member`에 포함되지 않은 snapshot은 읽지 않는다.
- 단순히 `source_available_at <= cutoff_at`인 최신 row를 임의 선택하지 않는다.
- FULL/DELTA lineage가 끊기거나 precedence가 모호하면 fail closed한다.

### 4.3 재현 모드

- `OPERATIONAL_REPLAY`: 당시 시스템이 실제 관찰한 snapshot만 사용한다. `source_available_at`과 `observed_at`이 모두 cutoff 이하여야 한다.
- `HISTORICAL_RECONSTRUCTION`: 현재 확보한 원천으로 과거 cutoff를 재구성한다. 당시 운영 재현으로 표현하지 않는다.
- 과거 원천 revision, 유니버스, GICS 이력을 복원할 수 없으면 제한을 결과 metadata와 평가 보고서에 명시한다.
- 현재 분류를 과거에 적용한 실험은 point-in-time 분류 실험과 분리한다.

### 4.3.1 과거일 LLM 분석의 강제 경계

- 과거일의 정보 경계는 그 실행의 고정 `cutoff_at`이다. `price_session_date` 자정이나
  재실행한 현재 시각으로 바꾸지 않는다. D 세션을 D+1 cutoff에 처리하는 기존 규칙을 유지한다.
  승인된 월요일 주말 재분석만 새 분석일·월요일 cutoff의 별도 context를 만들며,
  기존 금요일 context의 cutoff를 확장하거나 금요일 성공 결과를 재사용하지 않는다.
- LLM 입력 생성·screening lineage·캐시 입력 재사용·모델 호출 전·Fusion 근거 저장에
  동일한 `llm-cutoff-v2-ny-day` 검증을 적용한다. 위반 데이터를 제거하고 성공으로 계속하지 않는다.
- 모든 사용 자료의 `source_available_at <= cutoff_at`을 강제한다. 기사 공개·공시 접수
  시각과 보고 대상 기간도 검증하며, 실제 제공 packet과 원천 link가 양방향으로 연결돼야 한다.
  cutoff 후 공개된 뉴스·실적·공시 정정본은 과거일 입력이나 설명 근거로 사용할 수 없다.
- `HISTORICAL_RECONSTRUCTION`에서 늦게 수집한 과거 자료는 허용하지만 **늦게 공개된
  정보는 허용하지 않는다**. `OPERATIONAL_REPLAY`는 원천 관찰 시각도 cutoff 이하여야 한다.
- 이미 수집했던 이벤트의 변경 payload를 새 revision으로 저장할 때 원래 기사 발행 시각을
  수정본 공개 시각으로 재사용하지 않는다. 검증된 별도 수정 공개 시각이 없는 수정본은
  관찰 시각보다 과거로 소급하지 않으며, 과거의 소급 기록된 후속 revision도 조회에서 차단한다.
- cutoff 전에 알려진 미래 실적 **일정**은 기존 ±7일 정책에 따라 허용한다.
  미래 일정과 이후 공개된 실제 실적·결과를 혼동하지 않는다.
- packet/context/session/hash·시점·manifest·인용 연결 검증 실패는 명시적인 실행 실패다.
  신규 하네스·요약 계약은 입력 identity와 독립 stage 고정 계약에 포함한다.
  기존 immutable run을 수정하거나 과거 요약을 조회 시 새로 생성하지 않는다.
- LLM은 실제 제공 evidence만 평가하며 모델 기억·임의 웹 검색으로 근거를 채우지 않는다.
  인용 검증은 제공 자료와의 연결을 보장하며 모델 내부의 인과 기여를 증명하지 않는다.

### 4.3.2 LLM 검색 보강의 미래 정보 금지

- v4 검색 보강 자료의 점수 반영은 명시적으로 승인된 별도 정책이다.
  기존 v2의 입력·점수·과거 run을 소급 변경하지 않는다.
- **원천 공개 시각·원문 revision이 cutoff 이전임을 서버가 검증하지 못한 자료는
  LLM 입력·설명·점수에 사용하지 않는다.** LLM이 출력한 URL·날짜나 현재 페이지의 날짜만으로
  검증했다고 처리하지 않는다. 사전학습 기억도 과거 원천의 대체물이 아니다.
- 취득은 Azure OpenAI native `web_search`가 수행한다. 서버의 추가 원문 다운로드 경로는
  제거한다. 검색 도구에 전체 DB packet·내부 UUID·계약 payload를 전달하지 않는다.
- 초기 승인 원천은 고정 packet의 CIK/accession에 연결되는 SEC 원문 버전이다.
  공개 시점은 DB manifest에 고정한 metadata로 검증하며 모델이 출력한 날짜를 신뢰하지 않는다.
  일반 뉴스는 과거 원문 버전 증거가 없으면 점수에 넣지 않는다.
- 전체 consulted sources와 open/find URL을 검증한다. 미래·현재·미확인 버전이 하나라도
  섞인 검색 응답은 전체 폐기한다. 단순 날짜 필터나 인용만 검사한 사후 선별은 금지한다.
- 검색과 점수 모델은 대화를 분리한다. 격리된 검색 대화·추론·미승인 문단·response ID를
  평가에 전달하지 않는다. 모델 이름·버전은 재현성 기록이며 자료 승인/배제 기준이 아니다.
  자료의 공개 시점과 고정 원문 버전으로 판단한다.
- 늦은 취득은 `HISTORICAL_RECONSTRUCTION`에서만 허용하며 공개 시점 금지는 그대로다.
  `OPERATIONAL_REPLAY`는 취득·관찰도 cutoff 이하여야 한다. 과거 cutoff 이후의 신규
  다운로드로 당시 운영 재현을 가장하지 않는다.
- DB 사실·검색 모델 발췌·평가 해석을 분리한다. `DB_PACKET/LLM_SEARCH_VERIFIED`와
  검색 증거 hash를 연결하며 URL 인용만으로 사실성·원문 본문 확보를 보증했다고 주장하지 않는다.
- 외부 보강에도 없는 정보는 null·결측·`information_gaps`로 남긴다.
  미래 실적·주가·사건 결과나 현재 검색 결과로 빈칸을 채우지 않는다.
- DB 원천 수집 테이블은 확장하지 않는다. raw 검색 응답·거부 증적은 파일/객체에 격리하며
  승인된 bounded 발췌/proof만 기존 immutable LLM packet에 보존한다.
  DB 공시 metadata snapshot과 검색 tool artifact를 같은 물리적 원천으로 표현하지 않는다.
- 검증·원문 접근·artifact 재현 실패는 명시적 실패이며 구 정책/영문 cache/무보강 성공으로
  조용히 대체하지 않는다. 본문 미확보도 보강 성공이 아니며 승인 문단이 없으면 평가하지 않는다.
  운영 활성화에는 별도 정책 선택·artifact 보존·배포 검증이 필요하다.

### 4.3.3 LLM 전용 뉴욕 일자·고정 cutoff 규칙

- 이 예외는 **LLM 입력·검색 보강의 공개일/해당 원문 버전일 판정에만** 적용한다.
  수집·정량·Qlib·일반 temporal fence와 DB 원천 timestamp는 변경하지 않는다.
- 기준일은 실행 cutoff를 `America/New_York`로 변환한 날짜다. 전일 이전 공개/버전 자료는
  **일자만 확인**하며 생성 시각이 없다는 이유로 거부하지 않는다.
- 기준일 당일 자료만 **해당 context cutoff 이전**의 신뢰 가능한 timezone-aware 시각을 요구한다.
  10월28일 이후 새 정규 context는 NY04:30, 이전 실행은 원래 NY05:30이다.
  당일 날짜만 있거나 cutoff 정각/이후이면 거부한다. 명시 cutoff가 더 이르면 그 경계를 유지한다.
  기존 `llm-ny-day-0530-v1` 상한과 저장된 prompt/cache identity는 보존하며
  `llm_cutoff`가 더 이른 04:30 context를 그대로 적용한다. 신규 검색 지시문도 이 경계를 사용한다.
- timestamp가 있으면 뉴욕 날짜로 변환해 전일/당일을 판단한다. 날짜만 있으면 뉴욕 달력일이다.
  DST는 고정 UTC offset이 아니라 IANA timezone으로 계산한다.
- 사건 발생일·회계 대상일이 아니라 **자료 공개일과 해당 원문 버전 공개일** 기준이다.
  전일 기사라도 당일 고정 cutoff 이후 수정본이면 사용할 수 없다. 원문 버전 증명 자체는 생략하지 않는다.
- 날짜 단위 허용의 저장 bound는 해당 NY 날짜의 종료 시각이며 실제 생성 시각을 만든 값이 아니다.
  declared publication·NY local date·DAY/TIMESTAMP precision을 함께 기록한다.
- source 날짜와 version은 Python admission 코드가 검증한다. LLM이 주장한 날짜를
  독립 원천 증명으로 취급하지 않으며 모델 이름/버전도 승인 기준이 아니다.
- 기간 검색 뉴스는 Python이 **인용 URL과 해당 페이지에서 직접 읽은** 게시일/시각으로 판정한다.
  전일 이전은 일자만, 당일은 페이지에서 읽은 timezone 시각이 해당 cutoff 이전일 때만 승인한다.
  날짜·당일 시각을 읽지 못하거나 미래 날짜이면 해당 출처를 거부하며 별도 원문 파일은 요구하지 않는다.

#### 2026-10-21 확인: 최신 거래일 실행의 자료 상한

- 최신 거래일 D를 처리하는 정규 실행과 해당 실행의 명시적 복구는 D+1
  **뉴욕 05:30**을 자료 상한으로 사용한다. D 자정까지만으로 제한하지 않으며,
  위 LLM 당일 자료의 엄격한 05:30 이전 공개 시각 검증은 그대로 유지한다.
- 이는 재실행하는 현재 시각까지의 자료를 허용한다는 뜻이 아니다. 최초 실행의
  context·manifest·cutoff를 고정하고 그 이후 공개·수정된 자료를 추가하지 않는다.
  늦게 수집한 자료도 기존 재현 모드·manifest·공개 시점 검증을 통과해야 한다.
- **명시적 과거일 backfill은 이 확인의 적용 대상이 아니다.** 기존 실행별 고정
  cutoff·재현 모드·시점 검증을 유지하며 최신일 실행으로 위장하지 않는다.
- 최신 일일 실행의 LLM 실패 복구는 성공한 Quant20과 실패 기록을 보존한다.
  같은 고정 context에서 새 LLM 결과와 이를 pin한 새 Fusion 결과를 생성하고
  기존 결과의 시각·상태·근거를 덮어쓰지 않는다.
- 이번 2026-10-20 최신 거래일 복구의 상한은 2026-10-21 05:30 New York
  (09:30 UTC, 18:30 KST)다. 실행 시점인 10/21 저녁의 신규 자료로 바꾸지 않는다.

### 4.3.4 2026-10-18 승인: v6 선택적 검색 보강

- v6는 검색을 먼저 수행하고 Python이 승인한 발췌만 고정 DB packet에 추가한다.
- 출처 검증을 통과한 발췌가 없으면 해당 검색 응답 전체를 평가 입력에서 제외하고,
  DB의 비가격 자료만으로 새 평가 대화를 수행한다. 승인된 발췌가 있으면 함께 평가한다.
- 제외는 보강 성공이 아니다. `llm_search_omission`·사유 코드·content-addressed 감사 파일과
  후보 `EXTERNAL_NEWS_NOT_USED`를 보존한다. 근거 부족 항목은 계속 null로 유지한다.
- v4/v5의 필수 보강 계약은 변경하지 않는다. 새 v6 정책을 명시 선택해야 하며,
  DB manifest·cutoff 위반, 기존 artifact 누락/변조, 인증·설정 오류를 이 예외로 숨기지 않는다.
- 영향은 외부 뉴스 부족으로 독립 DB 평가까지 중단하지 않는 것이다. 검증은 검색→승인/제외→
  격리 평가·원천 인용·제외 감사 재생·기존 필수 정책의 실패 보존을 포함한다.

### 4.4 학습 누수

- 무작위 train/validation/test split을 사용하지 않는다.
- processor는 train segment에서만 fit하고 validation/test/일일 추론에서 refit하지 않는다.
- 라벨 horizon이 split 경계를 넘는 표본은 purge한다.
- embargo는 관습적으로 고정하지 않고 검증 구조·horizon과 함께 version 관리한다.
- walk-forward test window가 겹치면 운영 성과에는 날짜별 당시 모델 예측 하나만 사용한다.

### 4.5 사후 사건

- 후보 선정 시점에 알려지지 않았던 거래정지·상장폐지·정정 정보를 이유로 과거 표본을 제거하지 않는다.
- 미래에 exit 거래가 불가능해진 경우 제거하지 않고 versioned 평가 규칙에 따라 손실, 지연 청산 또는 미평가 상태를 기록한다.

## 5. 전처리·Qlib 하네스

- Qlib export는 adjusted `open`, `high`, `low`, `close`, `volume`, `factor`와 versioned calendar를 포함한다.
- 피처 계산용 가격 이력 범위와 후보 자격 membership 범위를 분리한다.
- 편입 전 이력이 합법적으로 확보되어 있으면 warm-up 계산에 사용하되, 편입 전 날짜에는 후보 자격을 부여하지 않는다.
- warm-up 길이는 고정 60일이 아니라 활성 feature definition의 최대 lookback으로 계산한다.
- 초기 Qlib 모델은 Alpha158 단독으로 검증한다. 추가 특징은 별도 feature definition/version으로 관리한다.
- 기본 label은 `D+5 adjusted close / D+1 adjusted open - 1`의 개별 종목 raw 5거래일 수익률이다.
- SPY는 optional 비교 series이며 label 생성·학습·선정의 필수 입력이 아니다.
- label normalization·횡단면 표준화·rank 변환을 적용하지 않는다. 다른 변환을 실험하면 추론값을 원래 수익률 단위로 복원하고 별도 version으로 기록한다.

## 6. 모델 점수 하네스

- v2 score는 `PREDICTED_5D_RETURN` 회귀값이며 상승 확률이나 신뢰도가 아니다.
- 모델별 raw score, rank, percentile, model version, processor version, feature run을 함께 저장한다.
- 모델 버전 간 raw score 차이를 직접 비교하지 않는다. 필요하면 rank percentile 변화나 별도 calibration을 사용한다.
- calibration 없이 `confidence`나 `probability`라는 이름을 사용하지 않는다.
- 동일 scoring run 안에서 rank는 유일하고 결정적이어야 한다.
- 동점 정렬 기준은 설정에 고정한다. 기본값은 `score DESC, instrument_id ASC`다.

## 7. 후보 선정 하네스

### 7.1 적격성

다음 hard gate는 완화할 수 없다.

- cutoff와 manifest 위반 없음
- 대상 날짜의 universe membership 충족
- 필요한 lookback과 필수 특징 충족
- 기업행위·식별자·가격 품질 통과
- 유효한 model/processor/feature artifact 조합
- blocking 품질 이슈 없음

### 7.1.1 2026-10-18 승인: 과거 재처리의 연구용 종목 적격성

- 2026-09-30~2026-10-14 재처리에서 과거 종목 상태 snapshot이 없는 날짜는,
  사용자가 승인한 별도 versioned `HISTORICAL_RECONSTRUCTION` 연구 경로에서만
  기존 DB의 해당일 S&P500 구성 기록과 해당 거래일의 유효한 비조정 가격·원천 연결로
  대상 종목을 판단할 수 있다. 추가 공급자 수집은 하지 않는다.
- 이는 공식 과거 상장·거래 상태를 확인한 것이 아니다. 현재 상태를 과거 상태로
  소급하거나 `ref.instrument_state`·원본 snapshot·공개/관찰 시각을 바꾸지 않는다.
  실제 재구성 시각, 적격성 정책 version/hash, 사용 자료와 미검증 한계를 보존한다.
- 고정 cutoff·manifest·식별자·가격 품질·필수 lookback·모델/processor/label 무결성은
  그대로 강제한다. 기준일 이후 가격이나 미성숙 학습 라벨을 사용하지 않는다.
  기업행위 근거가 불충분한 issuer의 명시적 품질 제외도 유지한다.
- Quant와 LLM은 같은 연구용 적격성 범위를 사용하되, LLM 평가 입력에 OHLCV·Quant
  점수를 전달하지 않는다. 실제 적격 종목 수·제외 사유·원래 모집단 대비 coverage를 기록한다.
- 이 예외는 새 immutable 연구 context에만 적용한다. 기존 성공 결과, 정규 일일 실행,
  주간 업데이트 기본 동작 및 `OPERATIONAL_REPLAY`의 상태 검증을 완화하지 않는다.
  결과를 당시 실제 운영 성과나 완전히 검증된 point-in-time 백테스트로 표현하지 않는다.

### 7.2 선택 알고리즘

- 상위 10개를 먼저 자른 뒤 제약을 적용하지 않는다.
- 원천 정량 선정은 전체 적격 universe를 결정적 순서로 순회하면서 issuer 중복,
  sector 제한 등 정책을 적용하고 목표 개수를 채운다. Fusion의 승인된 후보 풀 예외는 아래와 같다.
- sector cap처럼 완화 가능한 soft constraint와 데이터·시점 gate 같은 hard constraint를 설정에서 구분한다.
- 레거시 `QUANTITATIVE` 기본 후보 수는 5~10개다. 일일 MEDIUM_20D 경로는 별도
  versioned policy로 정량 분석 후보 20개를 생성한다. 각 정책의 최소 수를 충족하지
  못하면 `SHORTFALL`로 종료하고 성공 모양의 fallback을 만들지 않는다.
- 초기 정량 경로는 `selection_type=QUANTITATIVE`로 기록한다. 추후 이벤트·재평가 경로를 추가할 때 별도 type과 quota를 사용한다.
- `LLM_PRESELECTION`은 별도 schema와 policy version으로 정확히 20개를 선정한다. 20개를
  만들 수 없거나 LLM 호출·검증이 실패하면 `SHORTFALL` 또는 `FAILED`로 종료하며 정량
  후보나 과거 결과를 fallback으로 사용하지 않는다.
- 후보 선정 결과는 분석 예산 또는 매수 수량을 의미하지 않는다.

#### Fusion 후보 풀 예외와 정책

- 적용 대상은 `selection_type=FUSION`, `model_purpose=MEDIUM_20D`뿐이다.
- 입력은 같은 execution context·manifest·universe·session·cutoff·재현 모드의
  성공 Quant Top 20과 신규 이벤트 policy의 성공 LLM Top 20으로 고정한다.
- 예외 이유는 두 독립 Top 20의 합의·보완 효과를 유지·평가하기 위해서다.
  후보 풀은 두 목록의 instrument union으로 제한하고 후순위로 확장하지 않는다.
  중복·품질·섹터 제약에 따라 매일 20개 생성이 보장되지 않는 영향을 명시한다.
- 원천 목록의 연속 position 1~20과 기본 `k=10`을 사용한다.
  동일 instrument에만 두 기여도를 합산한다. 다른 share class는 합산하지 않고
  issuer별 적격 RRF 최고 종목 하나를 남기며 동점은 `instrument_id ASC`다.
- 원천별 instrument·예측값·순위를 보존하고 같은 issuer의 다른 종목 값을 복사하지 않는다.
- 모든 hard gate를 유지하고 섹터당 2개·부족 시 4개까지 한 번 완화한다.
  부족하면 `SHORTFALL`로 저장하며 원천 후순위·과거 결과로 채우지 않는다.
- 검증은 목록 순위·share class·정확한 RRF·동점·섹터 완화·union 밖 후보 미사용·
  SHORTFALL 전달 차단·context 불일치·rollback·멱등성 테스트를 포함한다.

### 7.3 결과 계약

`QUANTITATIVE` 최소 필드:

- `selection_run_id`
- `selection_type`
- `price_session_date`
- `cutoff_at`
- `generated_at`
- `scoring_run_id`
- `model_version_id`
- `policy_version`
- 후보별 `instrument_id`, 당시 symbol, position, raw score, rank, percentile, 품질 상태, reason codes

후보 run은 단일 transaction으로 저장한다. position·instrument 중복, 점수 누락, rank 불일치가 있으면 전체를 rollback한다.

`LLM_PRESELECTION` 결과는 별도 run ID, `execution_context_id`, prompt/deployment/evidence
schema version, source evidence lineage, 구조화 score와 reason code를 저장한다.
LLM score는 예상 수익률·확률·confidence로 표현하지 않는다.

`FUSION`은 원천 Quant selection·scoring run ID, LLM preselection·ranking run ID,
공통 execution context·manifest identity, 양쪽 policy와 Fusion 설정 hash를 고정한다.
최종 instrument·issuer·원천 목록 순위·RRF·position·품질·선정/제외 사유를 보존한다.
run·candidate·필수 audit는 단일 transaction으로 저장하고 입력 불일치와 중복은 fail closed한다.
원천 두 결과·Fusion 결과·외부 전달 상태를 구분하며 전달 실패로 성공 후보를 덮어쓰지 않는다.
설명 투영은 동일 `(evidence_link_id, criterion, is_external)`의 서로 다른 유효 이유를
서버의 결정적 bounded 요약 하나로 결합할 수 있다. 원래 assessment/이유는 보존하며
점수·RRF·순위를 바꾸거나 추가 LLM 호출을 하지 않는다. 완전히 같은 이유의 반복·
provenance 충돌·시점 검증 실패를 결합으로 숨기지 않고 DB/외부 layer는 구분한다.
조회 시 legacy 설명을 새로 만들지 않는다. 전량 ACK는 외부 후보 접수이며 외부 보고서 완료가 아니다.
사용자가 Fusion 보존과 독립 정량 결과 삭제를 함께 요청하면
`selection.quant_result_deletion`에 run 단위 삭제 표시를 남긴다. 정량 공개 조회는 날짜·범위·
명시적 run ID 모두 해당 결과를 제외하며, 삭제 표시의 우회 옵션을 API에 노출하지 않는다.
Fusion의 고정 원천 검증에 필요한 점수·후보·사유는 보존하고 정확한 pinned run의 내부 조회만
허용한다. 이 삭제는 원천의 물리 삭제나 Fusion 결과·근거의 변경을 뜻하지 않는다.
전달 재시도와 수신 확인은 오케스트레이터 control plane에 두고 Candidate schema에
외부 분석 job·report 상태를 추가하지 않는다.

## 8. 평가 하네스

### 8.1 모델·후보 평가

- 일별 IC, Rank IC, coverage, score dispersion을 기록한다.
- 최종 선정 후보의 Top-5/10 raw return, 양의 raw return 비율, 비용 차감 return과 중첩 cohort drawdown을 주요 지표로 평가한다.
- benchmark excess return은 optional 비교 지표로만 유지한다.
- 후보 정책 비교는 같은 날짜, universe, cutoff, label, 거래비용 가정으로 수행한다.
- reconstruction 결과와 operational replay 결과를 합쳐 하나의 실운영 성과로 표현하지 않는다.

### 8.2 포트폴리오 평가

매일 생성한 후보의 성과와 포트폴리오 성과를 구분한다. 연환산 수익률, drawdown, turnover를 주장하려면 다음을 먼저 versioned policy로 정의해야 한다.

- 자금 배분과 현금 처리
- 동시 보유 한도
- 동일 종목 재선정
- 보유 기간과 중첩 position
- 거래 가능성, 거래비용, 청산 실패

Qlib `TopkDropoutStrategy` 결과를 본 프로젝트의 일일 후보 정책과 동일한 전략으로 간주하지 않는다.

## 9. 실패·재실행·운영

- 데이터, export, feature, model, scoring, selection 상태를 분리한다.
- optional 데이터 실패를 성공으로 숨기지 않고 disabled/stale/missing 상태로 기록한다.
- core gate 실패 시 점수·후보 단계를 실행하지 않는다.
- 오늘 실행 실패 시 과거 후보를 오늘 결과처럼 재사용하지 않는다.
- 승인된 fallback이 있다면 별도 policy/version과 `fallback_used=true`를 기록한다.
- 동일 idempotency key와 동일 payload는 재사용하고, 같은 key의 다른 payload는 충돌로 실패한다.
- 로그에 secret, token, password, 원문 payload를 기록하지 않는다.
- SKU 하향, 리소스 중지, replica 축소는 비용 절감 목적이라도 실행 전에 사용자 승인을 받는다.
- **2026-10-18 사용자 지정:** DB SKU·용량은 사용자가 관리한다. 별도 명시적 승인 없이
  PostgreSQL·MySQL SKU를 상향·하향하거나 변경하지 않는다.
- 여러 날짜의 backfill은 기본적으로 bounded 병렬 실행한다(기본 2일).
  날짜별 고정 context·cutoff·manifest와 실패 격리·성공 결과 재사용을 유지한다.
  공유 provider quota를 날짜 수만큼 늘리지 않으며 실패한 날짜만 명시적으로 재시도한다.
  명시적 LLM backfill의 서로 다른 모델 배포는 실제 할당 quota와 다른 소비자의 사용량을
  확인한 뒤 배포별 limiter를 사용할 수 있다. 같은 배포의 날짜·검색·평가는 공유하고,
  날짜별 모델 배정은 부분 재시도에도 고정하며 정규 일일·진행 중 실행을 바꾸지 않는다.
- **2026-10-18 사용자 지정:** Portal `asp-jongmok-prd`와 Candidate
  `asp-sp500-candidate`의 승인 SKU는 **B2**다. B1으로 변경하지 않는다.
  코드·설정·인프라 재배포는 기존 플랜의 SKU와 인스턴스 수를 보존한다.
  배포 전후 두 플랜을 조회해 확인하고, 기본 템플릿이나 비용 최적화로 덮어쓰지 않는다.
  다른 SKU 변경도 별도 사용자 승인 없이는 수행하지 않는다.
- PostgreSQL, MySQL, Candidate App Service, Portal App Service, TradingAgents,
  orchestrator는 항상 실행 상태를 유지하는 운영 리소스다.

## 10. 필수 검증

변경 범위에 따라 최소한 다음을 검증한다.

- 원본·revision·observation 중복 방지
- cutoff 이후 데이터와 manifest 밖 snapshot 차단
- split 전후 가격·거래량 연속성과 factor lineage
- 거래일·결측·instrument span
- processor train-only fit과 feature dimension
- label entry/exit session, purge, benchmark optionality
- scoring rank·percentile 결정성
- 레거시 정량 후보 5~10개, 일일 MEDIUM_20D 정량 분석 후보 20개와 LLM 분석 후보
  20개, hard/soft constraint, `SHORTFALL`, transaction rollback
- 신규 LLM의 이벤트·대조 표본 결정성, 최소 3개 항목 근거·가중치 재정규화·비가격 packet
- Fusion의 승인된 union 예외·동일 instrument 합산·issuer 중복·k=10·섹터 2/4 정책
- 원천 identity 일치, 양쪽 장애 격리, Fusion SHORTFALL·FAILED의 외부 전달 차단
- 성공 Fusion 20개 전량 전달의 versioned 계약·수신 identity 검증·재전달 멱등성
- 재실행 idempotency와 artifact hash

문서만 바꾸는 경우에도 범위·용어·상태 표현이 다른 기준 문서와 충돌하지 않는지 검색한다.

## 11. 변경 규율

- 새 기능은 어느 단계에 속하는지 먼저 밝힌다: 수집, 전처리, 모델 점수, 후보 선정.
- 범위 밖 기능은 이 저장소에 구현하지 않고 외부 의존 계약만 일반화한다.
- schema·모델·processor·label·selection policy 변경은 version을 올린다.
- 데이터나 모델 품질 제한은 숨기지 않고 결과 metadata와 문서에 기록한다.
- 사용자 요청으로 변경한 코드·설정·스키마·문서는 `CHANGELOG.md`에 한 줄씩 기록한다.
