const path = require("path");
const pptxgen = require("pptxgenjs");

const pptx = new pptxgen();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "S&P 500 Candidate Engine";
pptx.subject = "AI graduate research presentation";
pptx.title = "S&P 500 Candidate Engine: Reproducible Candidate Selection and TradingAgents Integration";
pptx.company = "Graduate AI Project";
pptx.lang = "ko-KR";
pptx.theme = {
  headFontFace: "Malgun Gothic",
  bodyFontFace: "Malgun Gothic",
  lang: "ko-KR",
};
pptx.defineLayout({ name: "RESEARCH_WIDE", width: 13.333, height: 7.5 });
pptx.layout = "RESEARCH_WIDE";

const C = {
  bg: "F4F5F6",
  paper: "FFFFFF",
  ink: "20262C",
  navy: "243B53",
  steel: "5F7487",
  line: "C8D0D7",
  soft: "E8ECEF",
  pale: "EEF1F3",
  muted: "66737E",
  status: "476B62",
  warning: "8A6D45",
};

const FONT = "Malgun Gothic";
const OUT = path.join(__dirname, "SP500_Candidate_Engine_Research_Presentation.pptx");

function addSlide(title, kicker, number) {
  const slide = pptx.addSlide();
  slide.background = { color: C.bg };
  slide.addText(kicker.toUpperCase(), {
    x: 0.55, y: 0.25, w: 3.4, h: 0.22,
    fontFace: FONT, fontSize: 7.5, bold: true, color: C.steel,
    charSpacing: 1.4, margin: 0,
  });
  slide.addText(title, {
    x: 0.55, y: 0.53, w: 11.75, h: 0.52,
    fontFace: FONT, fontSize: 23, bold: true, color: C.ink,
    margin: 0, breakLine: false,
  });
  slide.addText(String(number).padStart(2, "0"), {
    x: 12.25, y: 0.34, w: 0.5, h: 0.35,
    fontFace: FONT, fontSize: 13, bold: true, color: C.navy,
    align: "right", margin: 0,
  });
  slide.addShape(pptx.ShapeType.line, {
    x: 0.55, y: 1.14, w: 12.2, h: 0,
    line: { color: C.line, width: 0.8 },
  });
  return slide;
}

function footer(slide, text = "target_session · cutoff_at · manifest_id · model_version · policy_version") {
  slide.addText(text, {
    x: 0.55, y: 7.15, w: 12.2, h: 0.18,
    fontFace: FONT, fontSize: 6.8, color: C.muted,
    margin: 0, align: "right",
  });
}

function box(slide, x, y, w, h, title, body, options = {}) {
  const fill = options.fill || C.paper;
  const line = options.line || C.line;
  slide.addShape(pptx.ShapeType.rect, {
    x, y, w, h,
    fill: { color: fill },
    line: { color: line, width: options.lineWidth || 0.8, dash: options.dash || "solid" },
    radius: 0,
  });
  if (options.index) {
    slide.addText(options.index, {
      x: x + 0.12, y: y + 0.11, w: 0.34, h: 0.28,
      fontFace: FONT, fontSize: 8.5, bold: true, color: options.indexColor || C.navy,
      margin: 0, align: "center", valign: "mid",
    });
  }
  slide.addText(title, {
    x: x + (options.index ? 0.52 : 0.16), y: y + 0.12,
    w: w - (options.index ? 0.65 : 0.32), h: 0.28,
    fontFace: FONT, fontSize: options.titleSize || 10.5, bold: true,
    color: options.titleColor || C.ink, margin: 0,
    align: options.align || "left", valign: "mid",
  });
  if (body) {
    slide.addText(body, {
      x: x + 0.16, y: y + 0.48, w: w - 0.32, h: h - 0.6,
      fontFace: FONT, fontSize: options.bodySize || 7.9,
      color: options.bodyColor || C.muted, margin: 0,
      align: options.align || "left", valign: options.valign || "top",
      breakLine: false, fit: "shrink",
    });
  }
}

function arrow(slide, x, y, w, h = 0, dashed = false) {
  slide.addShape(pptx.ShapeType.line, {
    x, y, w, h,
    line: {
      color: C.steel, width: 1.2,
      dash: dashed ? "dash" : "solid",
      beginArrowType: "none", endArrowType: "triangle",
    },
  });
}

function sectionBand(slide, x, y, w, text, external = false) {
  slide.addShape(pptx.ShapeType.rect, {
    x, y, w, h: 0.34,
    fill: { color: external ? C.soft : C.navy },
    line: { color: external ? C.steel : C.navy, width: 0.7, dash: external ? "dash" : "solid" },
  });
  slide.addText(text, {
    x: x + 0.12, y: y + 0.08, w: w - 0.24, h: 0.16,
    fontFace: FONT, fontSize: 7.8, bold: true,
    color: external ? C.navy : C.paper, margin: 0,
  });
}

function stat(slide, x, y, w, value, label, note = "") {
  slide.addText(value, {
    x, y, w, h: 0.45, fontFace: FONT, fontSize: 20,
    bold: true, color: C.navy, margin: 0, align: "center",
  });
  slide.addText(label, {
    x, y: y + 0.52, w, h: 0.24, fontFace: FONT, fontSize: 8.2,
    bold: true, color: C.ink, margin: 0, align: "center",
  });
  if (note) {
    slide.addText(note, {
      x, y: y + 0.82, w, h: 0.23, fontFace: FONT, fontSize: 6.8,
      color: C.muted, margin: 0, align: "center",
    });
  }
}

// Slide 1: end-to-end architecture
{
  const slide = addSlide("정량 후보 생성에서 TradingAgents 분석까지", "01 · End-to-end architecture", 1);
  sectionBand(slide, 0.55, 1.34, 2.15, "DATA SOURCES");
  sectionBand(slide, 2.95, 1.34, 6.15, "CANDIDATE ENGINE · IMPLEMENTED");
  sectionBand(slide, 9.35, 1.34, 3.4, "TRADINGAGENTS · EXTERNAL", true);

  const sources = [
    ["Massive", "OHLCV · actions · news"],
    ["SEC EDGAR", "filings · company facts"],
    ["Alpha Vantage", "earnings calendar"],
    ["Reference", "universe · XNYS calendar"],
  ];
  sources.forEach((s, i) => box(slide, 0.55, 1.85 + i * 0.88, 2.15, 0.68, s[0], s[1], { bodySize: 7.2 }));

  const stages = [
    ["Collect", "quota · retry · checkpoint"],
    ["Raw", "immutable payload · SHA-256"],
    ["Normalize", "identity · adjustment · time"],
    ["Manifest", "cutoff · lineage · quality"],
    ["PostgreSQL", "7 schemas · provenance"],
    ["Qlib", "adjusted OHLCV · Alpha158"],
    ["LightGBM", "SHORT_5D · MEDIUM_20D"],
    ["Selection API", "5–10 symbols · scores · IDs"],
  ];
  stages.forEach((s, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 2.95 + col * 1.57;
    const y = 1.86 + row * 1.46;
    box(slide, x, y, 1.35, 0.88, s[0], s[1], { align: "center", titleSize: 9.2, bodySize: 6.7 });
    if (col < 3) arrow(slide, x + 1.35, y + 0.44, 0.22, 0);
  });
  slide.addShape(pptx.ShapeType.line, {
    x: 8.19, y: 2.74, w: 0, h: 0.28,
    line: { color: C.steel, width: 1.2 },
  });
  arrow(slide, 8.19, 3.02, -4.56, 0.29);

  const agents = [
    ["Orchestrator", "versioned candidate JSON"],
    ["Analyst Team", "fundamental · market · news · social"],
    ["Debate & Risk", "bull/bear · risk review"],
    ["Research Report", "decision support · no order execution"],
  ];
  agents.forEach((s, i) => {
    box(slide, 9.35, 1.85 + i * 0.88, 3.4, 0.68, s[0], s[1], {
      fill: C.pale, line: C.steel, dash: "dash", bodySize: 7.1,
    });
    if (i < agents.length - 1) arrow(slide, 11.05, 2.53 + i * 0.88, 0, 0.2, true);
  });
  arrow(slide, 9.1, 4.18, 0.25, -1.99, true);

  slide.addShape(pptx.ShapeType.rect, {
    x: 2.95, y: 5.16, w: 9.8, h: 1.15,
    fill: { color: C.soft }, line: { color: C.line, width: 0.8 },
  });
  slide.addText("RESEARCH OBSERVABILITY", {
    x: 3.15, y: 5.36, w: 2.0, h: 0.2, fontFace: FONT, fontSize: 7.5,
    bold: true, color: C.navy, margin: 0,
  });
  slide.addText("run status  ·  quality issues  ·  artifact hash  ·  model & policy version  ·  reproducible identity", {
    x: 5.2, y: 5.31, w: 7.2, h: 0.28, fontFace: FONT, fontSize: 9.2,
    color: C.ink, margin: 0,
  });
  slide.addText("정량 모델은 분석 대상을 축소하고, 다중 에이전트는 후보별 정성 근거를 확장한다.", {
    x: 3.15, y: 5.79, w: 9.2, h: 0.24, fontFace: FONT, fontSize: 9.5,
    bold: true, color: C.navy, margin: 0,
  });
  slide.addText("실선: 구현 범위    점선: 외부 소비자 계약", {
    x: 0.55, y: 6.62, w: 3.0, h: 0.2, fontFace: FONT, fontSize: 7,
    color: C.muted, margin: 0,
  });
  footer(slide);
}

// Slide 2: pipeline implementation
{
  const slide = addSlide("데이터 파이프라인: 병렬 수집, 직렬 확정", "02 · Pipeline implementation", 2);
  const phases = [
    ["1", "SESSION", "직전 완료 XNYS session"],
    ["2", "PREFLIGHT", "keys · DB · quota · checkpoint"],
    ["3", "COLLECT", "provider별 독립 lane"],
    ["4", "RAW", "atomic snapshot · hash"],
    ["5", "NORMALIZE", "dataset별 병렬 worker"],
    ["6", "GATE", "temporal · schema · quality"],
    ["7", "COMMIT", "transaction · checkpoint"],
    ["8", "MANIFEST", "FULL/DELTA lineage 확정"],
  ];
  phases.forEach((p, i) => {
    const x = 0.55 + i * 1.55;
    box(slide, x, 1.48, 1.32, 0.92, p[1], p[2], {
      index: p[0], align: "center", titleSize: 8.2, bodySize: 6.2,
    });
    if (i < phases.length - 1) arrow(slide, x + 1.32, 1.94, 0.23, 0);
  });

  sectionBand(slide, 0.55, 2.75, 12.2, "PHASE 3 · PROVIDER-LEVEL CONCURRENCY");
  const lanes = [
    ["MASSIVE", "shared limiter 5 req/min", "grouped price → actions → news"],
    ["SEC", "independent quota", "ticker JSON · submissions · company facts"],
    ["ALPHA VANTAGE", "1 global request/day", "earnings calendar snapshot"],
    ["REFERENCE", "independent lane", "universe revision · XNYS calendar"],
  ];
  lanes.forEach((l, i) => {
    const x = 0.55 + i * 3.08;
    box(slide, x, 3.26, 2.8, 1.18, l[0], `${l[1]}\n${l[2]}`, { titleSize: 9, bodySize: 7.2 });
  });
  lanes.forEach((_, i) => arrow(slide, 1.95 + i * 3.08, 4.44, 0, 0.42));

  box(slide, 0.55, 4.95, 8.25, 1.15, "SUCCESS PATH", "raw 저장 → 병렬 정규화 → cutoff/manifest 검사 → dataset transaction → checkpoint 전진 → final manifest", {
    fill: C.paper, line: C.status, titleColor: C.status, bodySize: 9.1,
  });
  box(slide, 9.1, 4.95, 3.65, 1.15, "FAIL-CLOSED PATH", "core gate 실패 시 feature·score·selection 차단\n실패 원인과 evidence만 영속화", {
    fill: C.pale, line: C.warning, titleColor: C.warning, bodySize: 8.2,
  });
  slide.addText("핵심 구현 선택", {
    x: 0.55, y: 6.42, w: 1.15, h: 0.2, fontFace: FONT, fontSize: 8,
    bold: true, color: C.navy, margin: 0,
  });
  slide.addText("네트워크 quota와 CPU/I/O 병렬성을 분리하고, 입력 집합 확정만 직렬화한다.", {
    x: 1.65, y: 6.39, w: 8.2, h: 0.24, fontFace: FONT, fontSize: 9.5,
    color: C.ink, margin: 0,
  });
  footer(slide);
}

// Slide 3: data schema
{
  const slide = addSlide("데이터 스키마: 논리 값과 관측 시점의 분리", "03 · Data schema & collectors", 3);
  const collectors = [
    ["Massive", "OHLCV · actions · news", "500 sessions · 31,252 news"],
    ["SEC EDGAR", "filings · company facts", "8,452 filings · 50,582 facts"],
    ["Alpha Vantage", "earnings calendar", "467 events"],
    ["Wikipedia + XNYS", "universe · sector · sessions", "503 instruments · 500 sessions"],
  ];
  sectionBand(slide, 0.55, 1.34, 3.2, "COLLECTORS & OBSERVED DATA");
  collectors.forEach((c, i) => box(slide, 0.55, 1.83 + i * 1.05, 3.2, 0.82, c[0], `${c[1]}\n${c[2]}`, { bodySize: 7.2 }));

  sectionBand(slide, 4.05, 1.34, 8.7, "POSTGRESQL 16 · SCHEMA OWNERSHIP & LINEAGE");
  const schemas = [
    ["ops", "run · snapshot · manifest · context · quality"],
    ["ref", "issuer · instrument · identifier · membership"],
    ["market", "daily bar · observation · split · dividend"],
    ["fundamental", "filing · fact · accepted_at · observation"],
    ["event", "earnings · news · revision · instrument"],
    ["analytics", "feature · label · model · score"],
    ["selection", "selection run · candidate · reason"],
  ];
  schemas.forEach((s, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 4.05 + col * 4.42;
    const y = 1.84 + row * 0.94;
    box(slide, x, y, 4.16, 0.7, s[0], s[1], { titleSize: 9.5, bodySize: 7.3 });
  });

  box(slide, 8.47, 4.66, 4.16, 0.7, "execution_context_id", "manifest → feature → model → score → selection", {
    fill: C.soft, line: C.navy, titleColor: C.navy, titleSize: 9.5, bodySize: 7.3,
  });
  arrow(slide, 3.75, 3.12, 0.3, 0);
  slide.addShape(pptx.ShapeType.rect, {
    x: 4.05, y: 5.73, w: 8.7, h: 0.73,
    fill: { color: C.pale }, line: { color: C.line, width: 0.7 },
  });
  slide.addText("논리 revision ≠ observation", {
    x: 4.25, y: 5.93, w: 2.1, h: 0.22, fontFace: FONT, fontSize: 10,
    bold: true, color: C.navy, margin: 0,
  });
  slide.addText("같은 값의 재수집은 revision을 늘리지 않고 관측 증거만 추가한다. SEC fact는 period_end가 아니라 accepted_at 이후 사용한다.", {
    x: 6.25, y: 5.87, w: 6.2, h: 0.34, fontFace: FONT, fontSize: 9.1,
    color: C.ink, margin: 0,
  });
  footer(slide);
}

// Slide 4: backfill
{
  const slide = addSlide("Backfill: 날짜별 지식 경계를 재구성하는 구조", "04 · Backfill & data holdings", 4);
  const flow = [
    ["XNYS plan", "500 sessions"],
    ["Parent raw", "range actions · news · SEC"],
    ["Daily cutoff", "next day 05:30 ET"],
    ["FULL + DELTA", "continuous lineage"],
    ["Manifest", "historical reconstruction"],
    ["Qlib export", "no auto candidate run"],
  ];
  flow.forEach((f, i) => {
    const x = 0.55 + i * 2.05;
    box(slide, x, 1.48, 1.76, 0.92, f[0], f[1], { align: "center", titleSize: 9, bodySize: 6.8 });
    if (i < flow.length - 1) arrow(slide, x + 1.76, 1.94, 0.29, 0);
  });

  slide.addShape(pptx.ShapeType.rect, {
    x: 0.55, y: 2.82, w: 12.2, h: 2.2,
    fill: { color: C.paper }, line: { color: C.line, width: 0.8 },
  });
  stat(slide, 0.82, 3.2, 1.55, "500", "XNYS sessions", "2024-10-11 ~ 2026-10-09");
  stat(slide, 2.5, 3.2, 1.65, "251,973", "logical bars", "latest revisions");
  stat(slide, 4.28, 3.2, 1.55, "559", "instruments", "observed history");
  stat(slide, 5.98, 3.2, 1.75, "251,471", "Qlib rows", "500 benchmark sessions");
  stat(slide, 7.88, 3.2, 1.55, "0", "future violations", "semantic duplicates 0");
  stat(slide, 9.58, 3.2, 1.45, "0", "blocking issues", "warnings 10");
  stat(slide, 11.15, 3.2, 1.25, "248/248", "extra sessions", "failed 0 · retry 0");

  box(slide, 0.55, 5.38, 5.9, 1.18, "무결성 정책", "원본 누락 미보간 · 성공 commit 후 checkpoint 전진\n동일 idempotency key는 같은 결과 재사용", {
    titleColor: C.navy, bodySize: 9.5,
  });
  box(slide, 6.72, 5.38, 6.03, 1.18, "해석 제한", "공식 과거 구성·기업행동 관측 불완전\nHISTORICAL_RECONSTRUCTION · 운영 재현으로 해석하지 않음", {
    fill: C.pale, line: C.warning, titleColor: C.warning, bodySize: 9.5,
  });
  footer(slide, "export_run_id · execution_context_id · artifact SHA-256 · knowledge_mode");
}

// Slide 5: model architecture
{
  const slide = addSlide("모델 아키텍처: Qlib Alpha158에서 후보 선정까지", "05 · Model architecture", 5);
  const stages = [
    ["Manifest", "cutoff-scoped inputs"],
    ["Adjustment", "SPLIT_ONLY OHLCV"],
    ["Qlib", "binary calendar · spans"],
    ["Alpha158 RAW", "158 features · 60-session max"],
    ["Purged WF", "expanding train · valid · test"],
    ["LightGBM", "MSE regression · seed 42"],
    ["Registry", "artifact · config hash · SHADOW"],
    ["Selection", "rank · issuer · sector cap"],
  ];
  stages.forEach((s, i) => {
    const x = 0.55 + i * 1.55;
    box(slide, x, 1.52, 1.3, 1.0, s[0], s[1], { align: "center", titleSize: 8.7, bodySize: 6.5 });
    if (i < stages.length - 1) arrow(slide, x + 1.3, 2.02, 0.25, 0);
  });

  sectionBand(slide, 0.55, 2.96, 4.02, "FEATURE CONTRACT");
  box(slide, 0.55, 3.37, 4.02, 1.55, "Alpha158 is not a score", "candlestick 9 + price ratio 4 + rolling families\nwindows: 5 · 10 · 20 · 30 · 60 sessions\nNaN preserved; duplicate index · Infinity · dimension mismatch block", {
    titleColor: C.navy, bodySize: 8.2,
  });

  sectionBand(slide, 4.86, 2.96, 3.55, "HORIZON-SEPARATED LABELS");
  box(slide, 4.86, 3.37, 1.66, 1.55, "SHORT_5D", "D+1 adjusted open\n→ D+5 adjusted close\nPREDICTED_5D_RETURN", { align: "center", titleSize: 10, bodySize: 7.5 });
  box(slide, 6.75, 3.37, 1.66, 1.55, "MEDIUM_20D", "D+1 adjusted open\n→ D+20 adjusted close\nPREDICTED_20D_RETURN", { align: "center", titleSize: 10, bodySize: 7.5 });

  sectionBand(slide, 8.7, 2.96, 4.05, "SELECTION CONTRACT");
  box(slide, 8.7, 3.37, 4.05, 1.55, "Full-universe deterministic scan", "score DESC, instrument_id ASC\n1 security per issuer · sector cap 2 → 3 only\nhard gates never relax · fewer than 5 = SHORTFALL", {
    titleColor: C.navy, bodySize: 8.2,
  });

  slide.addShape(pptx.ShapeType.rect, {
    x: 0.55, y: 5.34, w: 12.2, h: 1.13,
    fill: { color: C.soft }, line: { color: C.line, width: 0.7 },
  });
  slide.addText("평가", {
    x: 0.78, y: 5.61, w: 0.55, h: 0.22, fontFace: FONT, fontSize: 10,
    bold: true, color: C.navy, margin: 0,
  });
  slide.addText("IC · Rank IC", { x: 1.55, y: 5.58, w: 1.35, h: 0.28, fontFace: FONT, fontSize: 9.5, color: C.ink, margin: 0 });
  slide.addText("Top-5 / Top-10", { x: 3.15, y: 5.58, w: 1.55, h: 0.28, fontFace: FONT, fontSize: 9.5, color: C.ink, margin: 0 });
  slide.addText("10 bps cost", { x: 4.95, y: 5.58, w: 1.3, h: 0.28, fontFace: FONT, fontSize: 9.5, color: C.ink, margin: 0 });
  slide.addText("positive ratio", { x: 6.55, y: 5.58, w: 1.45, h: 0.28, fontFace: FONT, fontSize: 9.5, color: C.ink, margin: 0 });
  slide.addText("overlapping cohort MDD", { x: 8.3, y: 5.58, w: 2.25, h: 0.28, fontFace: FONT, fontSize: 9.5, color: C.ink, margin: 0 });
  slide.addText("coverage", { x: 11.1, y: 5.58, w: 0.95, h: 0.28, fontFace: FONT, fontSize: 9.5, color: C.ink, margin: 0 });
  footer(slide, "feature_set_version · label_version_id · model_version_id · selection_policy_version");
}

// Slide 6: model math and validation
{
  const slide = addSlide("모델 구현: 목적함수와 시간 순서 검증", "06 · Model implementation", 6);
  sectionBand(slide, 0.55, 1.34, 7.05, "OBJECTIVE & METRICS");
  const formulas = [
    ["Forward return label", "yᵢ,ᴰ⁽ᴴ⁾ = Pᶜˡᵒˢᵉ,ᵃᵈʲᵢ,ᴰ₊ᴴ / Pᵒᵖᵉⁿ,ᵃᵈʲᵢ,ᴰ₊₁ − 1"],
    ["LightGBM regression", "f̂ = arg min_f  Σ(i,t)∈T [ yᵢ,ₜ⁽ᴴ⁾ − f(xᵢ,ₜ) ]² + Ω(f)"],
    ["Cross-sectional Rank IC", "RankICₜ = ρₛ( rank(ŷᵢ,ₜ), rank(yᵢ,ₜ) )"],
    ["Cost-adjusted Top-K", "Rⁿᵉᵗₜ,ₖ = (1/K) Σᵢ∈TopKₜ yᵢ,ₜ⁽ᴴ⁾ − c · turnoverₜ,ₖ"],
  ];
  formulas.forEach((f, i) => {
    box(slide, 0.55, 1.82 + i * 1.1, 7.05, 0.86, f[0], f[1], {
      titleSize: 8.3, bodySize: 13.2, bodyColor: C.navy, valign: "mid",
    });
  });

  sectionBand(slide, 7.9, 1.34, 4.85, "PURGED WALK-FORWARD");
  const timeline = [
    ["TRAIN", "expanding · min 100 sessions", 2.2],
    ["VALID", "30 sessions", 1.05],
    ["TEST", "30 sessions", 1.05],
  ];
  let tx = 8.15;
  timeline.forEach((t, i) => {
    slide.addShape(pptx.ShapeType.rect, {
      x: tx, y: 2.03, w: t[2], h: 0.82,
      fill: { color: i === 0 ? C.navy : (i === 1 ? C.steel : C.soft) },
      line: { color: i === 2 ? C.steel : C.navy, width: 0.8 },
    });
    slide.addText(t[0], {
      x: tx, y: 2.2, w: t[2], h: 0.18, fontFace: FONT, fontSize: 9,
      bold: true, color: i === 2 ? C.navy : C.paper, margin: 0, align: "center",
    });
    slide.addText(t[1], {
      x: tx, y: 2.48, w: t[2], h: 0.17, fontFace: FONT, fontSize: 6.4,
      color: i === 2 ? C.muted : C.paper, margin: 0, align: "center",
    });
    tx += t[2];
  });
  slide.addShape(pptx.ShapeType.line, {
    x: 10.03, y: 1.92, w: 0, h: 1.05,
    line: { color: C.warning, width: 2, dash: "dash" },
  });
  slide.addText("PURGE", {
    x: 9.69, y: 3.03, w: 0.72, h: 0.2, fontFace: FONT, fontSize: 7,
    bold: true, color: C.warning, align: "center", margin: 0,
  });

  box(slide, 7.9, 3.55, 4.85, 1.25, "Leakage control", "label exit가 split 경계를 넘는 표본 제거\nprocessor는 train에서만 fit\n겹치는 test window는 날짜별 최초 fold 예측 하나만 사용", {
    titleColor: C.navy, bodySize: 8.4,
  });
  box(slide, 7.9, 5.12, 4.85, 1.22, "LightGBM configuration", "learning_rate 0.03 · num_leaves 31 · max_depth 6\nfeature_fraction 0.8 · 300 rounds · early stopping 30 · seed 42", {
    fill: C.pale, bodySize: 8.2,
  });
  footer(slide, "time-ordered split · label-exit purge · train-only fit · out-of-sample metrics");
}

// Slide 7: harness
{
  const slide = addSlide("공통 하네스와 모델 하네스", "07 · Reproducibility harness", 7);
  sectionBand(slide, 0.55, 1.34, 4.55, "DATA & TEMPORAL HARNESS");
  sectionBand(slide, 8.2, 1.34, 4.55, "MODEL & SELECTION HARNESS");
  const left = [
    ["Immutable raw", "payload hash · observation evidence"],
    ["Temporal identity", "available_at · observed_at · cutoff_at"],
    ["Manifest-only read", "FULL/DELTA continuity · fail closed"],
    ["Entity validity", "instrument_id · membership · actions"],
    ["Idempotency", "same key + same payload = reuse"],
  ];
  const right = [
    ["Train-only processor", "purged label boundaries"],
    ["Feature gate", "158 dimensions · index · Infinity"],
    ["Versioned artifact", "config hash · model hash"],
    ["Deterministic rank", "score DESC · instrument_id ASC"],
    ["Constraint policy", "hard never relax · SHORTFALL"],
  ];
  left.forEach((v, i) => box(slide, 0.55, 1.83 + i * 0.88, 4.55, 0.68, v[0], v[1], { bodySize: 7.1 }));
  right.forEach((v, i) => box(slide, 8.2, 1.83 + i * 0.88, 4.55, 0.68, v[0], v[1], { bodySize: 7.1 }));

  slide.addShape(pptx.ShapeType.rect, {
    x: 5.42, y: 2.13, w: 2.46, h: 2.5,
    fill: { color: C.navy }, line: { color: C.navy, width: 1 },
  });
  slide.addText("EXECUTION\nCONTEXT", {
    x: 5.65, y: 2.5, w: 2.0, h: 0.72, fontFace: FONT, fontSize: 17,
    bold: true, color: C.paper, margin: 0, align: "center", valign: "mid",
  });
  slide.addText("target_session\ncutoff_at\nmanifest_id\nknowledge_mode", {
    x: 5.8, y: 3.36, w: 1.7, h: 0.82, fontFace: FONT, fontSize: 8.2,
    color: C.paper, margin: 0, align: "center", breakLine: false,
  });
  arrow(slide, 5.1, 3.35, 0.32, 0);
  arrow(slide, 7.88, 3.35, 0.32, 0);
  box(slide, 4.9, 5.05, 3.5, 1.14, "Candidate artifact", "score · rank · reason · quality\nmodel · policy · input lineage", {
    align: "center", fill: C.soft, line: C.navy, titleColor: C.navy, bodySize: 8.3,
  });
  arrow(slide, 6.65, 4.63, 0, 0.42);
  slide.addText("하네스는 성능 계층이 아니라, 성능 주장을 검증 가능하게 만드는 실험 계층이다.", {
    x: 2.25, y: 6.55, w: 8.8, h: 0.26, fontFace: FONT, fontSize: 11,
    bold: true, color: C.navy, margin: 0, align: "center",
  });
  footer(slide);
}

// Slide 8: actual candidates
{
  const slide = addSlide("2026-10-09 MEDIUM_20D: 상위 10개 후보", "08 · Reconstructed experiment result", 8);
  const rows = [
    ["1", "P", "Everpure", "Information Technology", "8.6061%", "1", "1.0000"],
    ["2", "FICO", "Fair Isaac", "Information Technology", "7.2082%", "2", "0.9980"],
    ["3", "RCL", "Royal Caribbean", "Consumer Discretionary", "5.2216%", "4", "0.9940"],
    ["4", "META", "Meta Platforms", "Communication Services", "3.2991%", "12", "0.9781"],
    ["5", "MOS", "Mosaic", "Materials", "3.1450%", "15", "0.9722"],
    ["6", "ILMN", "Illumina", "Health Care", "2.8868%", "21", "0.9602"],
    ["7", "HOOD", "Robinhood", "Financials", "2.7391%", "25", "0.9523"],
    ["8", "BE", "Bloom Energy", "Industrials", "2.7333%", "26", "0.9503"],
    ["9", "NKE", "Nike", "Consumer Discretionary", "2.5939%", "28", "0.9463"],
    ["10", "GNRC", "Generac", "Industrials", "2.3515%", "32", "0.9384"],
  ];
  const table = [["No.", "Ticker", "Company", "Sector", "Pred. 20D", "Rank", "Percentile"], ...rows];
  slide.addTable(table, {
    x: 0.55, y: 1.38, w: 8.62, h: 4.92,
    colW: [0.48, 0.68, 1.55, 2.35, 1.15, 0.72, 1.05],
    rowH: 0.4,
    border: { pt: 0.55, color: C.line },
    fill: C.paper,
    color: C.ink,
    fontFace: FONT,
    fontSize: 9.3,
    margin: 0.08,
    valign: "mid",
    autoFit: false,
    bold: false,
    breakLine: false,
    fillHeader: C.navy,
    colorHeader: C.paper,
    boldHeader: true,
    alignHeader: "center",
    align: "left",
    columnHeader: true,
  });

  sectionBand(slide, 9.48, 1.38, 3.27, "RUN CONTRACT & METRICS");
  box(slide, 9.48, 1.8, 3.27, 1.32, "Execution", "session  2026-10-09\ncutoff  2026-10-10 09:30 UTC\nMEDIUM_20D · SHADOW\nHISTORICAL_RECONSTRUCTION", { bodySize: 8.7 });
  box(slide, 9.48, 3.35, 3.27, 1.22, "Out-of-sample", "16 test blocks · coverage 100%\nIC 0.026428 · Rank IC 0.006072\nTop-10 raw 3.1515% · net 3.0515%", { bodySize: 8.7 });
  box(slide, 9.48, 4.8, 3.27, 1.1, "Risk view", "positive ratio 57.06%\noverlapping cohort MDD −13.88%", {
    fill: C.pale, line: C.warning, titleColor: C.warning, bodySize: 9,
  });
  slide.addText("Percentile은 확률이 아니라 당일 universe의 상대 순위다.", {
    x: 9.48, y: 6.2, w: 3.27, h: 0.34, fontFace: FONT, fontSize: 9.2,
    bold: true, color: C.navy, margin: 0, align: "center",
  });
  slide.addText("후속 TradingAgents 분석 대상 · 매수 추천 또는 주문 아님", {
    x: 0.55, y: 6.58, w: 8.62, h: 0.24, fontFace: FONT, fontSize: 8.5,
    color: C.muted, margin: 0,
  });
  footer(slide, "model_version 74c367e9… · scoring_run cd46b3d6… · selection_run 52d72987…");
}

async function main() {
  await pptx.writeFile({ fileName: OUT });
  console.log(OUT);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});