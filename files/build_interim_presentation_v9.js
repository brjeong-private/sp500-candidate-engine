const path = require("path");
const pptxgen = require("pptxgenjs");

const pptx = new pptxgen();
pptx.layout = "LAYOUT_WIDE";
pptx.defineLayout({ name: "INTERIM_WIDE", width: 13.333, height: 7.5 });
pptx.layout = "INTERIM_WIDE";
pptx.author = "Graduate AI Project";
pptx.company = "Graduate AI Project";
pptx.subject = "Candidate selection and multi-agent analysis interim presentation";
pptx.title = "S&P 500 Candidate Engine × 종목토론방 중간 발표";
pptx.lang = "ko-KR";
pptx.theme = {
  headFontFace: "Malgun Gothic",
  bodyFontFace: "Malgun Gothic",
  lang: "ko-KR",
};

const C = {
  bg: "F7F7F6",
  paper: "FFFFFF",
  ink: "17191B",
  dark: "2A2D2F",
  slate: "555B60",
  muted: "747A7E",
  line: "D4D6D7",
  soft: "ECEDED",
  pale: "F2F2F1",
  mid: "DDE0E1",
};

const FONT = "Malgun Gothic";
const MATH = "Cambria Math";
const OUT = process.env.PPTX_OUTPUT || path.join(__dirname, "중간발표_v9_20261015.pptx");

function addSlide(title, kicker, number, subtitle = "") {
  const slide = pptx.addSlide();
  slide.background = { color: C.bg };
  slide.addText(kicker.toUpperCase(), {
    x: 0.55, y: 0.23, w: 4.2, h: 0.2,
    fontFace: FONT, fontSize: 7.5, bold: true, color: C.slate,
    charSpacing: 1.4, margin: 0,
  });
  slide.addText(title, {
    x: 0.55, y: 0.5, w: 11.6, h: 0.52,
    fontFace: FONT, fontSize: 23, bold: true, color: C.ink,
    margin: 0, fit: "shrink",
  });
  if (subtitle) {
    slide.addText(subtitle, {
      x: 9.25, y: 0.68, w: 3.5, h: 0.2,
      fontFace: FONT, fontSize: 7.2, color: C.muted,
      margin: 0, align: "right", fit: "shrink",
    });
  }
  slide.addText(String(number).padStart(2, "0"), {
    x: 12.26, y: 0.25, w: 0.5, h: 0.3,
    fontFace: FONT, fontSize: 12, bold: true, color: C.dark,
    margin: 0, align: "right",
  });
  return slide;
}

function footer(slide, text = "candidate engine: 수집 → 전처리 → 모델 점수 → 후보 선정 · 이후 분석은 외부 소비자") {
  slide.addText(text, {
    x: 0.55, y: 7.18, w: 12.2, h: 0.15,
    fontFace: FONT, fontSize: 6.5, color: C.muted,
    margin: 0, align: "right", fit: "shrink",
  });
}

function frame(slide, x = 0.55, y = 1.2, w = 12.2, h = 5.75, fill = C.paper) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x, y, w, h,
    rectRadius: 0.08,
    fill: { color: fill },
    line: { color: C.line, width: 0.8 },
  });
}

function card(slide, x, y, w, h, title, body = "", options = {}) {
  const dark = options.dark || false;
  slide.addShape(pptx.ShapeType.roundRect, {
    x, y, w, h,
    rectRadius: 0.06,
    fill: { color: dark ? C.dark : (options.fill || C.pale) },
    line: { color: options.line || (dark ? C.dark : C.line), width: options.lineWidth || 0.8, dash: options.dash || "solid" },
  });
  slide.addText(title, {
    x: x + 0.15, y: y + 0.13, w: w - 0.3, h: options.titleH || 0.28,
    fontFace: FONT, fontSize: options.titleSize || 10, bold: true,
    color: dark ? C.paper : (options.titleColor || C.ink),
    margin: 0, align: options.align || "left", valign: "mid", fit: "shrink",
  });
  if (body) {
    slide.addText(body, {
      x: x + 0.15, y: y + (options.bodyY || 0.49), w: w - 0.3, h: h - (options.bodyY || 0.49) - 0.13,
      fontFace: FONT, fontSize: options.bodySize || 7.5,
      color: dark ? "E3E4E4" : (options.bodyColor || C.slate),
      margin: 0, align: options.align || "left", valign: options.valign || "top",
      breakLine: false, fit: "shrink",
    });
  }
}

function groupLabel(slide, x, y, w, text, dark = false) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x, y, w, h: 0.33,
    rectRadius: 0.05,
    fill: { color: dark ? C.dark : C.mid },
    line: { color: dark ? C.dark : C.mid, width: 0.5 },
  });
  slide.addText(text, {
    x: x + 0.12, y: y + 0.08, w: w - 0.24, h: 0.15,
    fontFace: FONT, fontSize: 7.4, bold: true,
    color: dark ? C.paper : C.dark, margin: 0, charSpacing: 0.8,
  });
}

function arrow(slide, x, y, w, h = 0, options = {}) {
  const reverse = w < 0 || h < 0;
  slide.addShape(pptx.ShapeType.line, {
    x: w < 0 ? x + w : x,
    y: h < 0 ? y + h : y,
    w: Math.abs(w),
    h: Math.abs(h),
    line: {
      color: options.color || C.slate,
      width: options.width || 1.2,
      dash: options.dashed ? "dash" : "solid",
      beginArrowType: reverse ? "triangle" : "none",
      endArrowType: reverse ? "none" : "triangle",
    },
  });
}

function formulaFraction(slide, x, y, w, numerator, denominator, suffix = "", prefix = "", options = {}) {
  const color = options.color || C.ink;
  if (prefix) {
    slide.addText(prefix, {
      x, y: y + 0.2, w: 1.05, h: 0.35,
      fontFace: MATH, fontSize: 19, italic: true, color,
      margin: 0, align: "right",
    });
  }
  const fx = prefix ? x + 1.12 : x;
  const fw = prefix ? w - 1.12 : w;
  slide.addText(numerator, {
    x: fx, y, w: fw, h: 0.26,
    fontFace: MATH, fontSize: 13, italic: true, color,
    margin: 0, align: "center", fit: "shrink",
  });
  slide.addShape(pptx.ShapeType.line, {
    x: fx + 0.12, y: y + 0.33, w: fw - 0.24, h: 0,
    line: { color, width: 1.1 },
  });
  slide.addText(denominator, {
    x: fx, y: y + 0.39, w: fw, h: 0.26,
    fontFace: MATH, fontSize: 13, italic: true, color,
    margin: 0, align: "center", fit: "shrink",
  });
  if (suffix) {
    slide.addText(suffix, {
      x: x + w - 0.15, y: y + 0.2, w: 0.5, h: 0.35,
      fontFace: MATH, fontSize: 19, color, margin: 0,
    });
  }
}

{
  const slide = pptx.addSlide();
  slide.background = { color: C.dark };
  slide.addText("AI GRADUATE PROJECT · INTERIM PRESENTATION", {
    x: 0.72, y: 0.5, w: 5.9, h: 0.24,
    fontFace: FONT, fontSize: 8, bold: true, color: C.mid,
    charSpacing: 1.6, margin: 0,
  });
  slide.addText("S&P 500 Candidate Engine", {
    x: 0.72, y: 1.32, w: 11.8, h: 0.62,
    fontFace: FONT, fontSize: 31, bold: true, color: C.paper,
    margin: 0, fit: "shrink",
  });
  slide.addText("× 종목토론방", {
    x: 0.72, y: 2.02, w: 11.8, h: 0.62,
    fontFace: FONT, fontSize: 27, bold: true, color: C.paper,
    margin: 0, fit: "shrink",
  });
  slide.addText("정량 후보 선정과 멀티에이전트 투자 분석", {
    x: 0.74, y: 2.9, w: 8.0, h: 0.38,
    fontFace: FONT, fontSize: 15, color: C.soft,
    margin: 0, fit: "shrink",
  });

  const stages = [
    ["DATA", "수집 · 시점 통제"],
    ["FEATURE", "Qlib · Alpha158"],
    ["MODEL", "5D / 20D 후보"],
    ["AGENTS", "분석 · 토론 · 판정"],
  ];
  stages.forEach((stage, index) => {
    const x = 0.74 + index * 3.05;
    slide.addShape(pptx.ShapeType.roundRect, {
      x, y: 3.7, w: 2.7, h: 0.92,
      rectRadius: 0.05,
      fill: { color: index === 3 ? C.soft : C.dark, transparency: index === 3 ? 0 : 100 },
      line: { color: index === 3 ? C.soft : C.slate, width: 0.9 },
    });
    slide.addText(stage[0], {
      x: x + 0.16, y: 3.89, w: 0.78, h: 0.2,
      fontFace: FONT, fontSize: 8, bold: true,
      color: index === 3 ? C.dark : C.paper, margin: 0,
    });
    slide.addText(stage[1], {
      x: x + 0.93, y: 3.87, w: 1.58, h: 0.24,
      fontFace: FONT, fontSize: 7.4,
      color: index === 3 ? C.slate : C.mid, margin: 0,
      align: "right", fit: "shrink",
    });
    if (index < stages.length - 1) {
      slide.addShape(pptx.ShapeType.line, {
        x: x + 2.74, y: 4.16, w: 0.27, h: 0,
        line: { color: C.mid, width: 1.6, endArrowType: "triangle" },
      });
    }
  });

  slide.addText("TEAM", {
    x: 0.74, y: 5.25, w: 0.7, h: 0.22,
    fontFace: FONT, fontSize: 8, bold: true, color: C.mid,
    charSpacing: 1.3, margin: 0,
  });
  const members = [
    ["7기", "김연찬"],
    ["7기", "윤나영"],
    ["8기", "이준엽"],
    ["8기", "정보람"],
  ];
  members.forEach((member, index) => {
    const x = 0.74 + index * 3.05;
    slide.addShape(pptx.ShapeType.roundRect, {
      x, y: 5.62, w: 2.7, h: 0.9,
      rectRadius: 0.05,
      fill: { color: "34383B" },
      line: { color: C.slate, width: 0.8 },
    });
    slide.addText(member[0], {
      x: x + 0.18, y: 5.88, w: 0.45, h: 0.22,
      fontFace: FONT, fontSize: 9, bold: true, color: C.soft,
      margin: 0, align: "center",
    });
    slide.addText(member[1], {
      x: x + 0.74, y: 5.82, w: 1.7, h: 0.3,
      fontFace: FONT, fontSize: 13, bold: true, color: C.paper,
      margin: 0, align: "left",
    });
  });
  slide.addText("2026.10 · 중간 발표", {
    x: 9.7, y: 6.92, w: 2.7, h: 0.18,
    fontFace: FONT, fontSize: 7.5, color: C.mid,
    margin: 0, align: "right",
  });
}

{
  const slide = addSlide(
    "전체 아키텍처 — 후보 엔진과 TradingAgents 연계",
    "01 · Architecture · V7",
    1,
    "실선: 엔진 구현 · 점선: 외부 분석 경계",
  );
  const outline = (x, y, w, h, options = {}) => {
    slide.addShape(pptx.ShapeType.roundRect, {
      x, y, w, h,
      rectRadius: 0.05,
      fill: { color: options.fill || C.paper, transparency: options.transparent ? 100 : 0 },
      line: { color: options.line || C.line, width: options.lineWidth || 0.8, dash: options.dash || "solid" },
    });
  };
  const label = (text, x, y, w, options = {}) => {
    slide.addText(text, {
      x, y, w, h: options.h || 0.25,
      fontFace: FONT, fontSize: options.size || 8.5, bold: options.bold || false,
      color: options.color || C.ink, margin: 0,
      align: options.align || "left", valign: "mid", fit: "shrink",
    });
  };
  const miniNode = (x, y, w, h, title, body = "", options = {}) => {
    outline(x, y, w, h, { fill: options.dark ? C.dark : (options.fill || C.pale), line: options.dark ? C.dark : C.line });
    slide.addText(title, {
      x: x + 0.05, y: y + 0.07, w: w - 0.1, h: body ? 0.13 : h - 0.14,
      fontFace: FONT, fontSize: options.titleSize || 5.8, bold: true,
      color: options.dark ? C.paper : C.ink, margin: 0, align: "center", valign: "mid", fit: "shrink",
    });
    if (body) {
      slide.addText(body, {
        x: x + 0.05, y: y + 0.24, w: w - 0.1, h: h - 0.29,
        fontFace: FONT, fontSize: options.bodySize || 4.2,
        color: options.dark ? C.mid : C.slate, margin: 0, align: "center", valign: "mid", fit: "shrink",
      });
    }
  };

  outline(0.62, 1.55, 7.31, 4.28, { fill: C.paper });
  outline(8.44, 1.55, 4.38, 4.28, { fill: C.paper });
  outline(0.79, 2.0, 11.84, 3.66, { transparent: true, line: C.mid, dash: "dash" });
  label("S&P 500 Candidate Engine", 0.74, 1.66, 2.4, { size: 9.5, bold: true });
  label("종목토론방 / TradingAgents", 8.56, 1.66, 2.6, { size: 9.5, bold: true });
  label("Daily Orchestration", 0.94, 2.12, 1.7, { size: 8.5, bold: true });
  label("05:30 ET · SHORT_5D → MEDIUM_20D · replay-safe activities", 1.08, 2.43, 4.0, { size: 6.9, color: C.slate });

  outline(0.96, 2.67, 6.85, 2.79, { fill: C.pale });
  outline(1.10, 2.83, 1.34, 2.47, { fill: C.paper });
  label("S&P 500 Universe", 1.19, 2.91, 1.16, { size: 7.8, bold: true, align: "center" });
  const sources = [
    ["Universe / Identity", "S&P 500·GICS\nCIK·ticker·exchange"],
    ["Massive", "OHLCV·VWAP·SPY\nactions·news"],
    ["SEC EDGAR", "filing·submissions\nnormalized XBRL"],
    ["Alpha Vantage", "earnings calendar\nestimate·reported EPS"],
  ];
  sources.forEach((source, index) => {
    miniNode(1.18, 3.24 + index * 0.51, 1.18, 0.45, source[0], source[1], {
      titleSize: 5.8, bodySize: 4.4,
    });
  });

  outline(2.53, 2.83, 3.86, 1.35, { fill: C.paper });
  label("Microsoft Qlib · Alpha158", 3.61, 2.91, 1.7, { size: 7.9, bold: true, align: "center" });
  const qlib = [
    ["Qlib export", "adjusted OHLCV\ncalendar·span"],
    ["Alpha158 RAW", "158 features\n≤60 sessions"],
    ["Purged WF", "time split\ntrain-only fit"],
    ["LightGBM", "5D / 20D return\n수치 기반 상위 20"],
  ];
  qlib.forEach((item, index) => {
    card(slide, 2.62 + index * 0.91, 3.27, index === 3 ? 0.96 : 0.82, 0.82, item[0], item[1], {
      dark: index === 3, titleSize: 6.5, bodyY: 0.34, bodySize: 5.3, align: "center",
    });
  });

  card(slide, 2.53, 4.29, 3.86, 1.01, "LLM", "기업·뉴스 기반 평가\n상위 20 종목", {
    titleSize: 9.2, bodySize: 8, align: "center", fill: C.soft,
  });
  card(slide, 6.48, 2.83, 1.22, 2.47, "후보 통합 및 검증", "수치 Top 20\n+ LLM Top 20\n중복 제거\n위험 요인\n섹터 분산", {
    dark: true, titleSize: 7.2, bodySize: 6.1, align: "center", valign: "mid",
  });
  card(slide, 7.78, 3.31, 0.74, 1.47, "최종 투자\n후보", "5–10종목\nCandidate API", {
    titleH: 0.44, titleSize: 5.8, bodyY: 0.66, bodySize: 5.2, align: "center", line: C.dark, lineWidth: 1.1,
  });
  arrow(slide, 7.7, 4.04, 0.08, 0, { color: C.dark, width: 1.4 });

  outline(8.57, 2.67, 3.91, 2.79, { fill: C.pale });
  label("Portal + Analysis API", 9.76, 2.76, 1.55, { size: 7.9, bold: true, align: "center" });
  outline(8.68, 3.03, 3.69, 1.38, { fill: C.paper });
  label("Agents Layer", 10.02, 3.1, 1.03, { size: 7.4, bold: true, align: "center" });
  const agents = [
    ["Analysts", false],
    ["Bull /\nBear", false],
    ["Research\nManager", false],
    ["Trader", false],
    ["Risk /\nPortfolio", true],
  ];
  agents.forEach((agent, index) => {
    miniNode(8.8 + index * 0.69, 3.41, 0.62, 0.86, agent[0], "", {
      dark: agent[1], titleSize: 5.5,
    });
  });
  label("market · fundamental · news · sentiment  →  debate  →  proposal  →  final rating", 8.86, 4.23, 3.4, {
    size: 4.4, color: C.muted, align: "center", h: 0.12,
  });
  outline(8.68, 4.48, 3.69, 0.82, { fill: C.paper });
  label("Data & State Layer", 9.93, 4.53, 1.2, { size: 7.2, bold: true, align: "center" });
  const dataLayer = [
    ["yfinance", "OHLCV·fundamental·news"],
    ["FRED · Polymarket", "macro·prediction"],
    ["MySQL · Blob", "job·decision·report"],
  ];
  dataLayer.forEach((item, index) => {
    miniNode(8.8 + index * 1.13, 4.79, 1.02, 0.44, item[0], item[1], {
      titleSize: 5.6, bodySize: 4.1,
    });
  });
  arrow(slide, 8.52, 4.04, 0.28, 0, { color: C.dark, width: 1.4 });
  label("batch dispatch", 8.49, 3.82, 0.58, { size: 4.4, color: C.muted, align: "center", h: 0.12 });

  card(slide, 0.62, 5.96, 12.2, 0.5, "Portal UI · DailyAnalysis / Job 상태 · private report 조회", "", {
    dark: true, titleSize: 8.4, align: "center",
  });
  footer(slide, "Candidate PostgreSQL = 후보 단일 원본 · Portal MySQL / private Blob = 외부 분석 상태와 리포트");
}

{
  const slide = addSlide("수집 데이터와 스키마 — 원천에서 실행 계보까지", "02 · Collection data & schema", 2);
  frame(slide);
  const sources = [
    ["Massive", "OHLCV · VWAP · volume\nsplit · dividend · news", "market / event"],
    ["SEC EDGAR", "CIK · ticker · exchange\nfiling · XBRL fact", "ref / fundamental"],
    ["Alpha Vantage", "earnings date · estimate\nreported EPS · surprise", "event"],
    ["Wikipedia / XNYS", "S&P 500 · GICS\nsession · membership span", "ref"],
  ];
  sources.forEach((source, index) => {
    const x = 0.77 + index * 2.93;
    card(slide, x, 1.5, 2.63, 1.35, source[0], source[1], {
      dark: index === 0, align: "center", titleSize: 10.2, bodySize: 7.1,
    });
    slide.addText(source[2], {
      x, y: 2.98, w: 2.63, h: 0.2, fontFace: FONT, fontSize: 7.4,
      bold: true, color: C.dark, margin: 0, align: "center",
    });
  });
  groupLabel(slide, 0.77, 3.42, 7.08, "NORMALIZED DOMAIN SCHEMAS", true);
  const schemas = [
    ["ref", "issuer · instrument\nuniverse · membership"],
    ["market", "daily_bar · benchmark\ncorporate_action"],
    ["fundamental", "sec_filing · fact\nobservation"],
    ["event", "event revision\ninstrument link"],
    ["analytics", "export · feature · label\nmodel · score"],
    ["selection", "run · candidate\nreason · policy"],
  ];
  schemas.forEach((schema, index) => {
    const col = index % 3;
    const row = Math.floor(index / 3);
    card(slide, 0.77 + col * 2.37, 3.88 + row * 1.05, 2.1, 0.78, schema[0], schema[1], {
      dark: index >= 4, align: "center", titleSize: 9, bodyY: 0.36, bodySize: 6.2,
    });
  });
  groupLabel(slide, 8.18, 3.42, 3.94, "PROVENANCE SPINE");
  const lineage = [
    ["ingestion_run", "수집 실행"],
    ["source_snapshot", "원문 hash·관측"],
    ["input_manifest", "cutoff 입력 집합"],
    ["execution_context", "session·mode"],
    ["artifact / selection", "결과 lineage"],
  ];
  lineage.forEach((item, index) => {
    card(slide, 8.18, 3.86 + index * 0.47, 3.94, 0.38, `${item[0]}  ·  ${item[1]}`, "", {
      titleSize: 7.1, align: "center",
    });
    if (index < lineage.length - 1) arrow(slide, 10.15, 4.24 + index * 0.47, 0, 0.09);
  });
  card(slide, 0.77, 6.34, 11.35, 0.4, "핵심 구분 · 수집 데이터 ≠ 모델 입력 · Alpha158은 조정 OHLCV·VWAP만 사용 · PostgreSQL은 후보 단일 원본", "", {
    dark: true, titleSize: 7.5, align: "center",
  });
  footer(slide, "logical revision · observation evidence · source_available_at · observed_at · execution_context_id");
}

{
  const slide = addSlide("데이터 파이프라인 — 병렬 수집, 직렬 확정", "03 · Pipeline implementation", 3);
  frame(slide);
  const phases = [
    ["1", "SESSION", "완료된 XNYS\n거래일 결정"],
    ["2", "PREFLIGHT", "DB · key · quota\ncheckpoint"],
    ["3", "COLLECT", "provider별\n독립 lane"],
    ["4", "SNAPSHOT", "atomic write\nSHA-256"],
    ["5", "NORMALIZE", "identity · time\nrevision"],
    ["6", "MANIFEST", "cutoff · lineage\nquality gate"],
    ["7", "ANALYTICS", "Qlib · Alpha158\nscore · selection"],
  ];
  phases.forEach((p, i) => {
    const x = 0.77 + i * 1.7;
    card(slide, x, 1.55, 1.38, 1.15, `${p[0]}  ${p[1]}`, p[2], {
      align: "center", titleSize: 8.4, bodySize: 6.7, dark: i === 5,
    });
    if (i < phases.length - 1) arrow(slide, x + 1.38, 2.12, 0.32);
  });
  groupLabel(slide, 0.77, 3.08, 3.62, "PROVIDER LANES");
  groupLabel(slide, 4.63, 3.08, 3.62, "POINT-IN-TIME READ");
  groupLabel(slide, 8.49, 3.08, 3.62, "FAIL-CLOSED OUTPUT");
  card(slide, 0.77, 3.55, 3.62, 2.3, "독립 실패 경계", "Massive 5 req/min 공유 queue\nSEC JSON + bulk ZIP\nAlpha earnings calendar 1회\nWikipedia revision + XNYS\n\n성공 provider는 보존하고 실패 provider만 재시도", {
    bodySize: 8.1,
  });
  card(slide, 4.63, 3.55, 3.62, 2.3, "manifest 제한 조회", "source_available_at ≤ cutoff_at\nOPERATIONAL_REPLAY: observed_at도 제한\nFULL / DELTA lineage 연속성\nprecedence 모호성은 자동 최신값으로 덮지 않음\n\nexecution_context_id 없는 분석 조회 금지", {
    dark: true, bodySize: 8.1,
  });
  card(slide, 8.49, 3.55, 3.62, 2.3, "품질 gate", "기업행위 충돌 · lineage 누락\nfeature 158차원 불일치 · Infinity\n후보 수 5 미만 SHORTFALL\n외부 분석 부분 실패 PARTIAL_FAILED\n\n결측·실패를 성공 모양으로 반환하지 않음", {
    bodySize: 8.1,
  });
  arrow(slide, 4.39, 4.7, 0.24);
  arrow(slide, 8.25, 4.7, 0.24);
  slide.addText("동일 입력 + 동일 설정 + 동일 코드 = 동일 실행 identity", {
    x: 3.3, y: 6.27, w: 6.75, h: 0.32, fontFace: FONT, fontSize: 12, bold: true, color: C.dark, margin: 0, align: "center",
  });
  footer(slide);
}

{
  const slide = addSlide("Backfill — 지식 경계를 보존한 과거 재구성", "04 · Backfill and holdings", 4);
  frame(slide);
  groupLabel(slide, 0.77, 1.48, 7.35, "RECONSTRUCTION FLOW");
  const flow = [
    ["Range fetch", "가격 grouped daily\n기업행위 31일 chunk\n뉴스 7일 chunk"],
    ["Raw parent", "기간 원문 snapshot\nprovider별 checkpoint"],
    ["Daily child", "각 session cutoff\nFULL + DELTA manifest"],
    ["Qlib export", "calendar · span\nCSV + float32 binary"],
  ];
  flow.forEach((s, i) => {
    const x = 0.77 + i * 1.88;
    card(slide, x, 1.94, 1.58, 1.3, s[0], s[1], { align: "center", titleSize: 9, bodySize: 6.8 });
    if (i < 3) arrow(slide, x + 1.58, 2.59, 0.3);
  });
  card(slide, 0.77, 3.62, 7.35, 1.36, "해석 제한", "과거 원천을 현재 시점에 수집한 HISTORICAL_RECONSTRUCTION\n당시 시스템이 실제 관찰한 snapshot을 재생하는 OPERATIONAL_REPLAY와 구분\n공식 과거 S&P 구성·기업행위 revision이 없으면 그 제한을 metadata에 남김", {
    dark: true, bodySize: 8.1,
  });
  groupLabel(slide, 8.45, 1.48, 3.67, "ACTUAL HOLDINGS");
  const stats = [
    ["500", "XNYS sessions", "2024-10-11 → 2026-10-09"],
    ["251,471", "Qlib rows", "540 instruments · SPY 500/500"],
    ["8,452", "SEC filings", "50,582 normalized facts"],
    ["31,252", "news events", "1,537 corporate actions"],
  ];
  stats.forEach((s, i) => {
    const y = 1.94 + i * 1.0;
    card(slide, 8.45, y, 3.67, 0.78, s[0], `${s[1]}\n${s[2]}`, {
      titleSize: 17, titleColor: C.dark, bodyY: 0.34, bodySize: 6.8, align: "center",
    });
  });
  card(slide, 8.45, 6.02, 3.67, 0.66, "품질", "future 0 · duplicate 0 · blocking 0", {
    dark: true, bodyY: 0.33, bodySize: 7, align: "center",
  });
  slide.addText("보유량은 수집·재구성 범위를 말하며, 당시 운영 관측의 완전성을 의미하지 않는다.", {
    x: 1.05, y: 5.47, w: 6.8, h: 0.32, fontFace: FONT, fontSize: 9.5, bold: true, color: C.dark, margin: 0, align: "center",
  });
  footer(slide, "export_run_id · execution_context_id · artifact SHA-256 · knowledge_mode");
}

{
  const slide = addSlide("모델 아키텍처 — Qlib Alpha158에서 후보 5–10개까지", "05 · Model architecture", 5);
  frame(slide);
  const stages = [
    ["Manifest", "cutoff 입력"],
    ["Adjustment", "SPLIT_ONLY"],
    ["Qlib", "calendar · span"],
    ["Alpha158", "RAW 158차원"],
    ["Purged WF", "시간 순 split"],
    ["LightGBM", "MSE regression"],
    ["Registry", "hash · SHADOW"],
    ["Selection", "issuer · sector"],
  ];
  stages.forEach((s, i) => {
    const x = 0.73 + i * 1.5;
    card(slide, x, 1.54, 1.22, 0.94, s[0], s[1], { align: "center", titleSize: 8.3, bodySize: 6.3, dark: i === 3 || i === 5 });
    if (i < 7) arrow(slide, x + 1.22, 2.01, 0.28);
  });
  groupLabel(slide, 0.77, 2.89, 3.48, "FEATURE CONTRACT");
  card(slide, 0.77, 3.32, 3.48, 2.14, "Alpha158 ≠ score", "캔들 9 + 당일 가격비 4\nrolling 29종 × 5개 기간\n5 · 10 · 20 · 30 · 60 sessions\n\nNaN 보존 · Infinity/중복 index/\n158차원 불일치 blocking", { bodySize: 8.2 });
  groupLabel(slide, 4.52, 2.89, 3.48, "HORIZON-SEPARATED MODELS");
  card(slide, 4.52, 3.32, 1.6, 2.14, "SHORT_5D", "D+1 open → D+5 close\nPREDICTED_5D_RETURN\n\nRank IC −0.0053\nTop-10 net +0.3842%\nSHADOW", { align: "center", bodySize: 7.6 });
  card(slide, 6.4, 3.32, 1.6, 2.14, "MEDIUM_20D", "D+1 open → D+20 close\nPREDICTED_20D_RETURN\n\nRank IC +0.0061\nTop-10 net +3.0515%\nSHADOW", { dark: true, align: "center", bodySize: 7.6 });
  groupLabel(slide, 8.27, 2.89, 3.85, "DETERMINISTIC SELECTION");
  card(slide, 8.27, 3.32, 3.85, 2.14, "전체 universe scan", "score DESC · instrument_id ASC\nissuer당 1개 · sector cap 2\n5개 미만일 때 cap 3만 완화\nhard quality gate는 완화하지 않음\n최종 5개 미만이면 SHORTFALL", { bodySize: 8.2 });
  card(slide, 0.77, 5.84, 11.35, 0.71, "모델 의미", "점수는 향후 수익률 회귀값이다. 상승 확률·confidence·기업 내재가치로 해석하지 않는다.", {
    dark: true, bodyY: 0.36, bodySize: 8.1, align: "center",
  });
  footer(slide, "feature_set_version · label_version_id · model_version_id · selection_policy_version");
}

{
  const slide = addSlide("Alpha158 한 개의 샘플 — MA20이 압축하는 정보", "06 · Alpha158 sample", 6);
  frame(slide);
  groupLabel(slide, 0.77, 1.48, 7.45, "20개 거래 세션 → 1개 상대 특징값");
  const vals = [55, 59, 52, 64, 68, 61, 72, 74, 69, 77, 81, 75, 84, 87, 82, 91, 95, 89, 98, 94];
  vals.forEach((v, i) => {
    const x = 0.9 + i * 0.32;
    const h = 0.25 + (v - 50) * 0.018;
    slide.addShape(pptx.ShapeType.rect, {
      x, y: 3.78 - h, w: 0.19, h,
      fill: { color: i === 19 ? C.dark : C.mid },
      line: { color: i === 19 ? C.dark : C.mid, width: 0.3 },
    });
  });
  slide.addText("t−19", { x: 0.83, y: 3.9, w: 0.7, h: 0.18, fontFace: FONT, fontSize: 7, color: C.muted, margin: 0 });
  slide.addText("t", { x: 6.94, y: 3.9, w: 0.25, h: 0.18, fontFace: FONT, fontSize: 7, color: C.muted, margin: 0 });
  slide.addText("조정 종가 C", {
    x: 0.9, y: 2.02, w: 1.4, h: 0.25, fontFace: FONT, fontSize: 10, bold: true, color: C.dark, margin: 0,
  });
  arrow(slide, 7.14, 3.08, 0.7, 0, { color: C.dark, width: 1.8 });
  card(slide, 8.03, 2.26, 3.7, 1.72, "MA20(t)", "", { dark: true, align: "center", titleSize: 14 });
  formulaFraction(slide, 8.42, 2.78, 2.9, "Mean(Cₜ₋₁₉ … Cₜ)", "Cₜ", "", "", { color: C.paper });
  slide.addText("예:  MA20 = 1.04", {
    x: 8.35, y: 4.22, w: 3.05, h: 0.35, fontFace: MATH, fontSize: 17, bold: true, color: C.dark, margin: 0, align: "center",
  });
  card(slide, 0.77, 4.55, 3.45, 1.47, "무엇을 축약하는가", "최근 20개 조정 종가의 수준을 평균 한 개로 요약하고, 오늘 종가로 나눠 종목별 가격 단위를 제거한다.", { bodySize: 8.2 });
  card(slide, 4.47, 4.55, 3.45, 1.47, "값의 의미", "1보다 크면 오늘 종가가 20일 평균보다 낮다.\n1보다 작으면 오늘 종가가 20일 평균보다 높다.", { bodySize: 8.2 });
  card(slide, 8.17, 4.55, 3.95, 1.47, "주의", "이 값 하나가 매수/매도 점수는 아니다.\nAlpha158의 다른 157개 특징과 함께 LightGBM이 비선형 조합을 학습한다.", { bodySize: 8.2 });
  slide.addText("Alpha158 = 캔들 9 + 가격비 4 + rolling 29종 × {5, 10, 20, 30, 60}", {
    x: 2.08, y: 6.36, w: 9.0, h: 0.3, fontFace: FONT, fontSize: 10.5, bold: true, color: C.dark, margin: 0, align: "center",
  });
  footer(slide, "RAW = 원시 OHLCV가 아니라 별도 processor를 적용하지 않은 Alpha158 계산 결과");
}

{
  const slide = addSlide("모델 구현 — 수익률 회귀와 시간 순서 검증", "07 · Beautified equations", 7);
  frame(slide);
  groupLabel(slide, 0.77, 1.47, 7.05, "OBJECTIVE");
  card(slide, 0.77, 1.91, 3.34, 1.42, "분할 조정", "", { titleSize: 8.8 });
  slide.addText([
    { text: "P", options: { italic: true } },
    { text: "adj", options: { superscript: true } },
    { text: "ₜ  =  " },
    { text: "P", options: { italic: true } },
    { text: "raw", options: { superscript: true } },
    { text: "ₜ  ×  " },
    { text: "F", options: { italic: true } },
    { text: "split", options: { superscript: true } },
    { text: "ₜ" },
  ], {
    x: 1.05, y: 2.42, w: 2.78, h: 0.38, fontFace: MATH, fontSize: 20, color: C.ink, margin: 0, align: "center",
  });
  card(slide, 4.34, 1.91, 3.48, 1.42, "20-session forward return", "", { dark: true, titleSize: 8.8 });
  formulaFraction(slide, 4.56, 2.3, 2.8, "Cᵃᵈʲᵢ,ᴰ₊₂₀", "Oᵃᵈʲᵢ,ᴰ₊₁", "− 1", "y⁽²⁰⁾ᵢ,ᴰ =", { color: C.paper });

  card(slide, 0.77, 3.57, 7.05, 1.48, "LightGBM regression", "", { titleSize: 8.8 });
  slide.addText("θ̂  =  arg min", {
    x: 1.0, y: 4.01, w: 1.65, h: 0.36, fontFace: MATH, fontSize: 19, italic: true, color: C.ink, margin: 0, align: "center",
  });
  slide.addText("θ", {
    x: 2.13, y: 4.35, w: 0.25, h: 0.18, fontFace: MATH, fontSize: 9, italic: true, color: C.ink, margin: 0,
  });
  slide.addText("1", {
    x: 2.75, y: 3.82, w: 0.75, h: 0.2, fontFace: MATH, fontSize: 12, color: C.ink, margin: 0, align: "center",
  });
  slide.addShape(pptx.ShapeType.line, { x: 2.87, y: 4.08, w: 0.5, h: 0, line: { color: C.ink, width: 1 } });
  slide.addText("N", {
    x: 2.75, y: 4.13, w: 0.75, h: 0.2, fontFace: MATH, fontSize: 12, italic: true, color: C.ink, margin: 0, align: "center",
  });
  slide.addText("Σ  ( yᵢ − fθ(xᵢ) )²  +  Ω(θ)", {
    x: 3.45, y: 3.94, w: 3.85, h: 0.48, fontFace: MATH, fontSize: 19, italic: true, color: C.ink, margin: 0, align: "center",
  });
  card(slide, 0.77, 5.31, 7.05, 1.19, "해석", "xᵢ ∈ ℝ¹⁵⁸ · score = 예측 수익률 · probability/confidence 아님\nlearning rate 0.03 · leaves 31 · depth 6 · 300 rounds · early stopping 30 · seed 42", {
    bodySize: 7.9,
  });

  groupLabel(slide, 8.12, 1.47, 4.0, "PURGED WALK-FORWARD", true);
  const timeline = [
    ["TRAIN", 2.08, C.dark, C.paper],
    ["PURGE", 0.48, C.mid, C.dark],
    ["VALID", 0.95, C.slate, C.paper],
  ];
  let tx = 8.37;
  timeline.forEach((t) => {
    slide.addShape(pptx.ShapeType.roundRect, {
      x: tx, y: 2.05, w: t[1], h: 0.82,
      rectRadius: 0.04, fill: { color: t[2] }, line: { color: t[2], width: 0.5 },
    });
    slide.addText(t[0], {
      x: tx, y: 2.31, w: t[1], h: 0.2, fontFace: FONT, fontSize: 8, bold: true, color: t[3], margin: 0, align: "center",
    });
    tx += t[1] + 0.05;
  });
  card(slide, 8.12, 3.2, 4.0, 1.38, "누수 방지", "label exit가 split 경계를 넘는 표본 제거\nprocessor는 TRAIN에서만 fit\n겹치는 test window는 날짜별 최초 예측 하나만 사용", { bodySize: 8.2 });
  card(slide, 8.12, 4.84, 4.0, 1.66, "평가", "IC · Rank IC\nTop-5 / Top-10 · 10 bps cost\npositive ratio · coverage\noverlapping cohort MDD", {
    dark: true, align: "center", bodySize: 8.5,
  });
  footer(slide, "time-ordered split · label-exit purge · train-only fit · out-of-sample metrics");
}

{
  const slide = addSlide("프로젝트 하네스 — 경계·재현성·판정 안전성", "08 · Three-layer harness", 8);
  frame(slide);
  const harnesses = [
    {
      x: 0.77,
      label: "전체 프로젝트 하네스",
      purpose: "두 시스템의 책임과 전달 계약을 고정",
      items: [
        ["Scope boundary", "Candidate: 수집→후보 선정\n종목토론방: 분석→리포트"],
        ["Stable contract", "selection_run_id · model_purpose\ncandidate lineage 전달"],
        ["Failure semantics", "실패·부분 성공을 분리\n성공 모양 fallback 금지"],
        ["Security", "비밀 비노출 · 최소 권한\nprivate DB / Blob"],
      ],
    },
    {
      x: 4.61,
      label: "후보 선정 엔진 하네스",
      purpose: "시점·데이터·모델 재현성을 강제",
      items: [
        ["Point-in-time", "immutable raw · manifest-only read\ncutoff·관측 시각 분리"],
        ["Entity integrity", "instrument_id · membership\n기업행위 lineage"],
        ["Model safety", "purged walk-forward\nprocessor train-only fit"],
        ["Selection", "versioned artifact · deterministic rank\nhard gate는 완화 금지"],
      ],
    },
    {
      x: 8.45,
      label: "종목토론방 하네스",
      purpose: "에이전트 판정의 시점·형식·운영 안전",
      items: [
        ["Lookahead guard", "trade_date 이후 봉·공시·뉴스\n미래 memory 노출 금지"],
        ["Provider contract", "명시 vendor만 사용\n조용한 fallback 금지"],
        ["Decision integrity", "structured rating · append-only memory\ncheckpoint 호환성"],
        ["Execution boundary", "승인·멱등 dispatch\nMySQL 상태 + Blob report"],
      ],
    },
  ];
  harnesses.forEach((harness, harnessIndex) => {
    groupLabel(slide, harness.x, 1.5, 3.54, harness.label, harnessIndex === 1);
    card(slide, harness.x, 1.98, 3.54, 0.74, "목적", harness.purpose, {
      dark: harnessIndex === 1, bodyY: 0.36, titleSize: 8.4, bodySize: 6.8, align: "center",
    });
    harness.items.forEach((item, itemIndex) => {
      card(slide, harness.x, 2.98 + itemIndex * 0.84, 3.54, 0.66, item[0], item[1], {
        bodyY: 0.33, titleSize: 8.2, bodySize: 6.25,
      });
    });
  });
  card(slide, 1.9, 6.47, 9.5, 0.38, "공통 원칙 · 미래 정보·불명확한 입력·권한 우회를 막고 재현 가능한 ID와 증거를 남긴다.", "", {
    dark: true, titleSize: 7.2, align: "center",
  });
  footer(slide, "PROJECT-HARNESS.md · Candidate Engine invariants · jongmok-toronbang AGENTS.md");
}

{
  const slide = addSlide("종목토론방 — 후보 검증에서 다중 에이전트 리포트까지", "09 · Portal and TradingAgents", 9);
  frame(slide);
  groupLabel(slide, 0.77, 1.47, 3.18, "CONTROL & DISPATCH");
  groupLabel(slide, 4.2, 1.47, 5.18, "TRADINGAGENTS GRAPH", true);
  groupLabel(slide, 9.63, 1.47, 2.49, "PERSIST & SERVE");

  const dispatch = [
    ["Candidate API", "selection_run · model_purpose\n5–10 candidates"],
    ["Portal automation", "동일 run 재조회·검증\nDailyAnalysis + Jobs"],
    ["Analysis API", "승인 권한 · idempotency\n202 dispatch"],
    ["MySQL queue", "analysis_dispatches\nsingle worker claim"],
  ];
  dispatch.forEach((s, i) => {
    card(slide, 0.77, 1.93 + i * 1.05, 3.18, 0.79, s[0], s[1], { bodyY: 0.4, bodySize: 6.9, titleSize: 8.8 });
    if (i < 3) arrow(slide, 2.36, 2.72 + i * 1.05, 0, 0.26);
  });

  card(slide, 4.2, 1.93, 5.18, 0.72, "Analyst team", "Market · Fundamentals · News · Sentiment", { dark: true, align: "center", bodyY: 0.37, bodySize: 7.2 });
  const debate = [
    ["Bull researcher", "상승 근거"],
    ["Bear researcher", "반대 근거"],
  ];
  debate.forEach((s, i) => card(slide, 4.2 + i * 2.72, 3.03, 2.46, 0.9, s[0], s[1], { align: "center", bodySize: 7.4 }));
  card(slide, 4.2, 4.31, 5.18, 0.72, "Research manager → Trader", "토론 요약 · 투자 계획 초안", { dark: true, align: "center", bodyY: 0.37, bodySize: 7.2 });
  const risk = [
    ["Aggressive", "기회·상방"],
    ["Neutral", "균형 검토"],
    ["Conservative", "손실·제약"],
  ];
  risk.forEach((s, i) => card(slide, 4.2 + i * 1.79, 5.42, 1.61, 0.84, s[0], s[1], { align: "center", titleSize: 8.2, bodySize: 6.6 }));
  card(slide, 5.49, 6.46, 2.6, 0.42, "Portfolio manager · final decision", "", { dark: true, align: "center", titleSize: 7.8 });
  arrow(slide, 6.79, 2.65, 0, 0.38);
  arrow(slide, 6.79, 3.93, 0, 0.38);
  arrow(slide, 6.79, 5.03, 0, 0.39);
  arrow(slide, 6.79, 6.26, 0, 0.2);
  arrow(slide, 3.95, 4.62, 0.25);

  card(slide, 9.63, 1.93, 2.49, 1.02, "MySQL", "job 상태 · decision\ncandidate lineage", { align: "center", bodySize: 7.1 });
  card(slide, 9.63, 3.29, 2.49, 1.02, "Private Blob", "Markdown report\njob_{id}.md", { align: "center", bodySize: 7.1 });
  card(slide, 9.63, 4.65, 2.49, 1.02, "Portal UI", "일 분석 · 종목별 상태\n관리자 다운로드", { align: "center", bodySize: 7.1 });
  card(slide, 9.63, 6.01, 2.49, 0.68, "집계", "SUCCESS · PARTIAL_FAILED", { dark: true, align: "center", bodyY: 0.35, bodySize: 6.5 });
  arrow(slide, 9.38, 4.62, 0.25);
  footer(slide, "포털은 운영 분석을 직접 실행하지 않으며, API → queue → worker 경로로 격리");
}

{
  const slide = addSlide("10월 후보 → TradingAgents 판정 → 실현 수익률", "10 · Signal return evaluation", 10);
  frame(slide);
  card(slide, 0.77, 1.42, 3.45, 0.78, "4 lots", "Hold / Overweight 매수 신호", {
    dark: true, align: "center", titleSize: 15, bodyY: 0.4, bodySize: 7.2,
  });
  card(slide, 4.45, 1.42, 3.45, 0.78, "2 / 4", "10/12 종가 기준 양(+) 수익", {
    align: "center", titleSize: 15, bodyY: 0.4, bodySize: 7.2,
  });
  card(slide, 8.13, 1.42, 3.99, 0.78, "+2.6283%", "신호별 동일금액 포트폴리오", {
    dark: true, align: "center", titleSize: 15, bodyY: 0.4, bodySize: 7.2,
  });
  const rows = [
    ["10/01", "FICO · P · RCL · NEM · APA · META · APP · COIN · ROL · MGM", "APA Overweight\n9 Underweight", "10/02 O $42.40 → 10/12 C $46.84\n+10.4717%"],
    ["10/02", "P · FICO · RCL · APP · NEM · AXON · HOOD · MRNA · MGM · ROL", "10 Underweight", "미매수"],
    ["10/05", "P · ILMN · FICO · MOS · RCL · NEM · BE · APP · RVTY · TSLA", "10 Underweight", "미매수"],
    ["10/06", "P · TER · MOS · RCL · TSLA · BE · NEM · ILMN · HOOD · AXON", "NEM Overweight\n9 Underweight", "10/07 O $112.435 → 10/12 C $117.15\n+4.1935%"],
    ["10/07", "P · AMAT · RCL · MOS · NEM · BE · APP · HOOD · COIN · ILMN", "10 Underweight", "미매수"],
    ["10/08", "P · CDNS · RCL · MOS · NEM · BE · META · ILMN · APP · AXON", "NEM Overweight\nAPP Hold · 8 Underweight", "NEM −0.3657% · APP −3.7865%\nbasket −2.0761%"],
    ["10/09", "P · FICO · RCL · META · MOS · ILMN · HOOD · BE · NKE · GNRC", "1 Sell\n9 Underweight", "미매수"],
    ["10/12", "FICO · CDNS · RCL · HOOD · COIN · MRNA · NKE · META · GNRC · MPC", "10 Underweight", "미매수"],
  ];
  const tableRows = [["기준일", "Candidate Engine 추천 10개 · 순위순", "TradingAgents 판정", "D+1 시가 매수 → 10/12 종가"], ...rows];
  const colX = [0.77, 1.58, 7.68, 9.58];
  const colW = [0.81, 6.1, 1.9, 2.54];
  tableRows.forEach((row, rowIndex) => {
    const y = 2.3 + rowIndex * 0.48;
    const isHeader = rowIndex === 0;
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.77, y, w: 11.35, h: 0.48,
      fill: { color: isHeader ? C.dark : (rowIndex % 2 === 0 ? C.pale : C.paper) },
      line: { color: C.line, width: 0.45 },
    });
    row.forEach((text, colIndex) => {
      slide.addText(text, {
        x: colX[colIndex] + 0.05, y: y + (isHeader ? 0.13 : 0.07), w: colW[colIndex] - 0.1, h: isHeader ? 0.19 : 0.34,
        fontFace: FONT, fontSize: isHeader ? 7.2 : 6.65, bold: isHeader || (colIndex === 0),
        color: isHeader ? C.paper : C.ink, margin: 0,
        align: colIndex === 1 ? "left" : "center",
        valign: "mid",
        fit: "shrink",
      });
    });
  });
  slide.addText("가정: 분석은 다음 거래일 개장 전 완료 · Hold/Overweight만 D+1 시가 매수 · 동일금액/신호 · 비용·배당 제외", {
    x: 0.9, y: 6.7, w: 11.0, h: 0.2, fontFace: FONT, fontSize: 7.3, bold: true, color: C.dark, margin: 0, align: "center",
  });
  footer(slide, "근거: MEDIUM_20D selection 8일×10개 · Portal MySQL decision · Massive daily-bars open/close");
}

{
  const slide = addSlide(
    "단일에이전트와 멀티에이전트 — 역할 분담과 토론을 분리해 비교",
    "11 · Agent comparison · Research",
    11,
    "연구용 비교 하네스 · 고정한 미국 주식 가격과 뉴스",
  );
  frame(slide);
  card(slide, 0.77, 1.43, 11.35, 0.58, "동일 원천 정보 · 동일 모델 · 동일 총 토큰 상한 · 공통 체결 및 비용 규칙", "", {
    dark: true, titleSize: 9.5, align: "center",
  });

  const variants = [
    {
      x: 0.77,
      code: "S",
      title: "단일에이전트",
      subtitle: "전체 자료를 읽고 반복 검토",
      nodes: [
        ["전체 원천 자료 읽기", 0.0, 0.0, 3.35],
        ["한 에이전트가 반복 검토", 0.0, 0.83, 3.35],
        ["최종 투자 판단", 0.0, 1.66, 3.35],
      ],
    },
    {
      x: 4.65,
      code: "I",
      title: "독립 분석 멀티에이전트",
      subtitle: "역할별 독립 분석과 종합",
      nodes: [
        ["역할 A · 독립 분석", 0.0, 0.0, 1.57],
        ["역할 B · 독립 분석", 1.78, 0.0, 1.57],
        ["토론 없이 보고서 종합", 0.0, 0.83, 3.35],
        ["최종 투자 판단", 0.0, 1.66, 3.35],
      ],
    },
    {
      x: 8.53,
      code: "D",
      title: "토론 멀티에이전트",
      subtitle: "독립 분석에 토론과 수정 추가",
      nodes: [
        ["역할 A · 독립 분석", 0.0, 0.0, 1.57],
        ["역할 B · 독립 분석", 1.78, 0.0, 1.57],
        ["반박 · 토론 · 보고서 수정", 0.0, 0.83, 3.35],
        ["공통 종합과 최종 판단", 0.0, 1.66, 3.35],
      ],
    },
  ];
  variants.forEach((variant, variantIndex) => {
    groupLabel(slide, variant.x, 2.3, 3.35, `${variant.code}: ${variant.title}`, variantIndex === 2);
    slide.addText(variant.subtitle, {
      x: variant.x + 0.12, y: 2.77, w: 3.11, h: 0.2,
      fontFace: FONT, fontSize: 8.2, color: C.slate, margin: 0, align: "center",
    });
    variant.nodes.forEach((node, nodeIndex) => {
      const nodeY = 3.16 + node[2];
      card(slide, variant.x + node[1], nodeY, node[3], 0.55, node[0], "", {
        dark: variantIndex === 2 && nodeIndex === variant.nodes.length - 1,
        titleSize: 7.6, align: "center",
      });
    });
    if (variantIndex === 0) {
      arrow(slide, variant.x + 1.68, 3.71, 0, 0.28);
      arrow(slide, variant.x + 1.68, 4.54, 0, 0.28);
    } else {
      arrow(slide, variant.x + 0.79, 3.71, 0, 0.28);
      arrow(slide, variant.x + 2.57, 3.71, 0, 0.28);
      arrow(slide, variant.x + 1.68, 4.54, 0, 0.28);
    }
  });

  card(slide, 0.77, 5.65, 5.48, 0.72, "I − S", "역할 분담과 종합의 효과", {
    titleSize: 12, bodyY: 0.39, bodySize: 8.2, align: "center",
  });
  card(slide, 6.64, 5.65, 5.48, 0.72, "D − I", "토론에 추론 자원을 배분하는 방식의 효과", {
    dark: true, titleSize: 12, bodyY: 0.39, bodySize: 8.2, align: "center",
  });
  slide.addText("총 예산에는 분석·토론·종합·재시도를 포함하고, 실제 사용량은 별도로 기록해 공통 규칙으로 평가한다.", {
    x: 1.0, y: 6.56, w: 10.9, h: 0.24,
    fontFace: FONT, fontSize: 8.7, bold: true, color: C.dark, margin: 0, align: "center",
  });
  footer(slide, "연구 질문: 역할 분담의 효과와 토론 자체의 효과를 분리해 측정");
}

{
  const slide = addSlide(
    "협업의 기대 효과 — 성능과 비용을 함께 검증",
    "12 · Expected effects · Research",
    12,
    "멀티에이전트가 항상 우수하다고 가정하지 않음",
  );
  frame(slide);
  card(slide, 0.77, 1.43, 11.35, 0.68, "여러 관점과 토론은 어떤 조건에서 투자 판단을 개선하는가?", "", {
    dark: true, titleSize: 14, align: "center",
  });

  const hypotheses = [
    {
      x: 0.77,
      label: "역할 분담",
      title: "놓친 관점을 보완할까",
      body: "가격과 뉴스를 다른 관점에서 분석하고,\n종합이 판단에 도움이 되는지 확인한다.",
      compare: "I 와 S 비교",
    },
    {
      x: 4.65,
      label: "토론과 수정",
      title: "잘못된 근거를 수정할까",
      body: "상호 반박으로 판단이 개선되는지,\n잘못된 합의로 수렴하는지 확인한다.",
      compare: "D 와 I 비교",
    },
    {
      x: 8.53,
      label: "비용 대비 효용",
      title: "추가 추론이 유용할까",
      body: "거래 성과, LLM 비용과 시간을 함께 보고,\n자원을 늘릴 가치가 있는지 확인한다.",
      compare: "총 토큰 상한 B vs 2B",
    },
  ];
  hypotheses.forEach((hypothesis, index) => {
    groupLabel(slide, hypothesis.x, 2.45, 3.35, hypothesis.label, index === 1);
    card(slide, hypothesis.x, 2.92, 3.35, 2.18, hypothesis.title, hypothesis.body, {
      fill: index === 1 ? C.soft : C.pale,
      titleH: 0.42, titleSize: 12.2, bodyY: 0.82, bodySize: 9.0, align: "left",
    });
    card(slide, hypothesis.x + 0.3, 4.65, 2.75, 0.32, hypothesis.compare, "", {
      dark: index === 1, titleSize: 7.3, align: "center",
    });
  });

  groupLabel(slide, 0.77, 5.31, 11.35, "COMMON EVALUATION CONTRACT", true);
  const metrics = [
    ["성과", "거래비용 차감 수익률 · 최대낙폭"],
    ["자원", "총 토큰 · LLM 비용 · 시간 · 실패율"],
    ["판단 과정", "분석 보고서 · 토론 기록 · 잘못된 합의"],
    ["조건", "뉴스 가용 시점 · 총 예산 · 효과의 방향과 불확실성"],
  ];
  metrics.forEach((metric, index) => {
    const x = 0.77 + index * 2.93;
    card(slide, x, 5.74, 2.63, 0.82, metric[0], metric[1], {
      titleSize: 8.4, bodyY: 0.37, bodySize: 7.0, align: "center",
    });
  });
  footer(slide, "성과만이 아니라 추론 비용·시간·실패율과 판단 근거를 함께 검증");
}

{
  const slide = addSlide(
    "논문 연구 — 선행연구와 실험 계획",
    "13 · Research plan · Research",
    13,
    "문헌 검토와 비교 설계 → 데이터 감사 → 파일럿 → 본 실험",
  );
  frame(slide);
  groupLabel(slide, 0.77, 1.43, 5.48, "선행연구와 관련 쟁점", true);
  slide.addText("기존 기반 · TradingAgents · RICE-Alpha", {
    x: 0.93, y: 1.89, w: 5.15, h: 0.22,
    fontFace: FONT, fontSize: 8.1, bold: true, color: C.slate, margin: 0,
  });
  card(
    slide, 0.77, 2.23, 5.48, 1.34,
    "Demystifying Multi-Agent Debate:\nThe Role of Confidence and Diversity",
    "확신과 불확실성, 문맥의 다양성 관점에서\n협업이 효과적인 조건을 검토할 참고 연구.",
    { titleH: 0.48, titleSize: 9.2, bodyY: 0.73, bodySize: 7.8 },
  );
  card(
    slide, 0.77, 3.8, 5.48, 1.46,
    "Multi-Agent Debate for Explainable Trading:\nReasoning, Consensus, and Performance in Simulated Markets",
    "추론 품질과 거래 판단 품질을 구분하고,\n잘못된 합의로 수렴하는 위험을 검토할 참고 연구.",
    { titleH: 0.58, titleSize: 8.8, bodyY: 0.85, bodySize: 7.8 },
  );

  groupLabel(slide, 6.64, 1.43, 5.48, "현재 상태와 다음 실험 계획");
  card(slide, 6.64, 1.9, 5.48, 1.39, "01 · 현재 — 문헌 검토와 비교 설계 정리", "공개 데이터 FINSABER의 가격과 뉴스로 비교 계획.\n실행 검증·파일럿·본 실험은 미완료.", {
    titleSize: 10.2, bodyY: 0.56, bodySize: 8.4,
  });
  const stages = [
    ["데이터 감사", "시점·결측·label·라이선스"],
    ["파일럿", "실행 안정성·예산·출력 검증"],
    ["본 실험", "고정 규약으로 S / I / D 비교"],
  ];
  stages.forEach((stage, index) => {
    const x = 6.64 + index * 1.88;
    card(slide, x, 3.65, 1.64, 1.15, stage[0], stage[1], {
      dark: index === 2, titleSize: 8.8, bodyY: 0.48, bodySize: 7.0, align: "center",
    });
    if (index < stages.length - 1) arrow(slide, x + 1.64, 4.22, 0.24, 0, { width: 1.5 });
  });
  card(slide, 6.64, 5.08, 5.48, 0.72, "파일럿 이후 동결", "데이터 · 모델 · 표본 · 총 예산 · 평가 규약", {
    dark: true, titleSize: 9, bodyY: 0.38, bodySize: 7.1, align: "center",
  });

  card(slide, 0.77, 6.02, 11.35, 0.72, "연구 목표 · 정보와 예산을 통제한 에이전트 비교와 조건별 성과 분석", "공통 평가 규약과 실행 기록으로 결과를 재현하고 판단 근거를 확인한다.", {
    dark: true, titleSize: 9.1, bodyY: 0.42, bodySize: 7.2, align: "center",
  });
  footer(slide, "현재 단계: 문헌 검토·비교 설계 · 다음 단계: 데이터 감사와 파일럿");
}

async function main() {
  await pptx.writeFile({ fileName: OUT });
  console.log(OUT);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
