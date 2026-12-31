import {
  clamp,
  defaultState,
  normalize,
  simulate,
  type State,
  type Common,
  type Plan,
} from "./model";
type Result = ReturnType<typeof simulate>;
type Snapshot = Result["initial"];
type Asset = "net" | "liquid" | "deposit" | "house" | "debt" | "leaseLoan";
type Section = {
  title: string;
  toggle?: keyof Plan;
  toggleLabel?: string;
  fields: ReturnType<typeof field>[];
  open: boolean;
  help: string;
};
type Values = Record<string, string | number | boolean>;
type Controls = {
  wizard: HTMLDialogElement;
  "asset-chart": HTMLCanvasElement;
  "year-age": HTMLSelectElement;
};
type Control<K extends string> = K extends keyof Controls
  ? Controls[K]
  : K extends
        | `draft-${string}`
        | `common-${string}`
        | "legacy-rent"
        | "age-range"
        | "import-file"
    ? HTMLInputElement
    : K extends "year-prev" | "year-next"
      ? HTMLButtonElement
      : HTMLElement;
function $<T extends string>(id: T) {
  return document.getElementById(id) as Control<T>;
}
const field = (
  k: string,
  label: string,
  unit: string,
  min: number,
  max: number,
  step = 1,
  full = false,
) => ({ k, label, unit, min, max, step, full });
export function mountSimulator() {
  const controller = new AbortController();
  const { signal } = controller;
  let toastTimer: number | undefined;

  const COLORS = ["#087b67", "#596fd1"];
  const STORAGE = "saengae-plan-v1";
  const fmt = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
  const fmt1 = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 });
  const esc = (s: unknown) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c]!,
    );
  function won(v: number) {
    return fmt.format(Math.round(v)) + "만원";
  }
  function compact(v: number) {
    if (!Number.isFinite(v)) return "–";
    const sign = v < 0 ? "−" : "";
    v = Math.abs(v);
    if (v >= 10000) {
      const n = Math.round(v),
        a = Math.floor(n / 10000),
        b = n % 10000;
      return (
        sign +
        fmt.format(a) +
        "억" +
        (b ? " " + fmt.format(b) + "만" : "") +
        "원"
      );
    }
    return sign + fmt.format(v) + "만원";
  }
  function big(v: number) {
    if (!Number.isFinite(v)) return "–";
    if (Math.abs(v) >= 10000)
      return (v < 0 ? "−" : "") + fmt1.format(Math.abs(v) / 10000) + "억";
    return (v < 0 ? "−" : "") + fmt.format(Math.abs(v)) + "만";
  }
  function ageLabel(a: number) {
    const m = Math.round(a * 12),
      y = Math.floor(m / 12),
      r = m % 12;
    return y + "세" + (r ? " " + r + "개월" : "");
  }
  function setToast(msg: string) {
    $("toast").textContent = msg;
    $("toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => ($("toast").hidden = true), 3500);
  }
  let state = defaultState(),
    demo = true,
    hasPlan = false;
  try {
    const saved = localStorage.getItem(STORAGE);
    if (saved) {
      state = normalize(JSON.parse(saved));
      demo = false;
      hasPlan = true;
    }
  } catch {}
  let selectedAge = Math.min(state.common.age + 10, state.common.endAge),
    view: Asset = "net",
    results: Result[] = [],
    drawFrame = 0;
  function save() {
    if (demo) {
      $("save-status").textContent = "예시 · 저장 안 함";
      return;
    }
    try {
      localStorage.setItem(STORAGE, JSON.stringify(state));
      hasPlan = true;
      $("save-status").textContent = "이 기기에 저장됨";
    } catch {
      $("save-status").textContent = "저장 불가 · 내보내기 권장";
    }
  }

  const commonGroups: Section[] = [
    {
      title: "가족 및 현재 자산",
      open: true,
      fields: [
        field("age", "현재 나이", "세", 18, 80),
        field("endAge", "계산 종료 나이", "세", 19, 100),
        field("liquid", "금융자산", "만원", 0, 1e7, 100),
        field("deposit", "임대 보증금", "만원", 0, 1e7, 100),
      ],
      help: "금융자산은 현금·예금·투자자산 합계 (임대 보증금 제외). 현재 임대 거주 가정.",
    },
    {
      title: "월 소득 및 생활비",
      open: true,
      fields: [
        field("income1", "월 소득 1 (세후)", "만원", 0, 100000, 10),
        field("income2", "월 소득 2 (세후)", "만원", 0, 100000, 10),
        field("living", "월 기본생활비", "만원", 0, 100000, 10),
        field("rent", "월세 (관리비 제외)", "만원", 0, 100000, 5),
        field("management", "월 관리비", "만원", 0, 100000, 1),
      ],
      help: "기본생활비는 주거비·양육비 제외. 전세는 월세에 0을 입력하세요.",
    },
    {
      title: "육아 및 자녀",
      open: false,
      fields: [
        field("childCount", "현재 자녀 수", "명", 0, 10),
        field("childAge", "현재 자녀 나이", "세", 0, 25),
        field("childCost", "월 양육비 / 자녀 1명", "만원", 0, 100000, 5, true),
        field("childEnd", "양육비 지출 종료 나이", "세", 1, 30, 1, true),
      ],
      help: "현재 자녀들이 같은 나이라고 단순화합니다.",
    },
    {
      title: "임대차 갱신과 전세대출",
      open: false,
      fields: [
        field("renewYears", "갱신 주기", "년", 1, 10),
        field("nextRenew", "다음 갱신까지", "개월", 1, 120),
        field("depositGrowth", "갱신당 보증금 상승률", "%", 0, 30, 0.1),
        field("rentGrowth", "갱신당 월세 상승률", "%", 0, 30, 0.1),
        field("leaseLoan", "전세대출 잔액", "만원", 0, 1e7, 100),
        field("leaseRate", "전세대출 연 금리", "%", 0, 25, 0.1),
      ],
      help: "갱신 시 추가 보증금은 금융자산에서 옮깁니다. 대출은 매월 이자만 내고 매수 시 원금을 갚아요. 상승률은 직접 조정하는 가정입니다.",
    },
    {
      title: "은퇴 이후 생활",
      open: false,
      fields: [
        field("pension", "가구 월 연금 (세후)", "만원", 0, 100000, 10),
        field(
          "retirementLiving",
          "은퇴 후 월 기본생활비",
          "만원",
          0,
          100000,
          10,
        ),
      ],
      help: "은퇴 시 양쪽 근로소득이 모두 종료되고 연금이 시작됩니다.",
    },
    {
      title: "경제 전망 가정",
      open: false,
      fields: [
        field("inflation", "연 물가 상승률", "%", -5, 20, 0.1),
        field("salaryGrowth", "연 소득 증가율", "%", -20, 30, 0.1),
        field("returnRate", "연 투자 수익률", "%", -20, 30, 0.1),
        field("houseGrowth", "연 주택가격 상승률", "%", -20, 30, 0.1),
      ],
      help: "직접 입력하는 가정이며 예측값이 아닙니다. 투자 수익률은 양수 금융자산에 적용됩니다.",
    },
  ];
  const planGroups: Section[] = [
    {
      title: "주택 구매",
      toggle: "home",
      toggleLabel: "주택 구매 계획",
      open: true,
      fields: [
        field("buyAge", "구매 시 나이", "세", 18, 100),
        field("housePrice", "주택 가격 (현재 시세)", "만원", 0, 1e7, 1000),
        field("ltv", "대출 비율", "%", 0, 100, 1),
        field("loanRate", "대출 연 금리", "%", 0, 25, 0.1),
        field("loanYears", "대출 기간", "년", 1, 50),
        field("fee", "구매 부대비용 비율", "%", 0, 20, 0.1),
        field("maintenance", "매수 후 월 주거비", "만원", 0, 100000, 5, true),
      ],
      help: "구매 시점까지 집값 상승률 반영. 보증금 반환, 대출 원리금 균등상환.",
    },
    {
      title: "외벌이 / 소득 중단",
      toggle: "careerBreak",
      toggleLabel: "일시적 외벌이 전환",
      open: false,
      fields: [
        field("breakAge", "시작 시 나이", "세", 18, 100),
        field("breakYears", "소득 중단 기간", "년", 1, 40),
      ],
      help: "해당 기간 소득 2만 중단하고 종료 후 복귀합니다.",
    },
    {
      title: "추가 자녀 계획",
      toggle: "extraChild",
      toggleLabel: "자녀 1명 추가",
      open: false,
      fields: [field("birthAge", "출생 시 나이", "세", 18, 100, 1, true)],
      help: "기본 양육비와 동일한 금액을 자녀 1명분 더 적용합니다.",
    },
    {
      title: "자동차 구매",
      toggle: "car",
      toggleLabel: "자동차 구매 계획",
      open: false,
      fields: [
        field("carAge", "구매 시 나이", "세", 18, 100),
        field("carPrice", "차량 가격 (현재 기준)", "만원", 0, 1e7, 100),
      ],
      help: "일회성 구매 지출로 계산. 잔존가치·유지비는 제외합니다.",
    },
    {
      title: "은퇴 시점",
      open: true,
      fields: [field("retire", "은퇴 시 나이", "세", 18, 100, 1, true)],
      help: "이 시점부터 근로소득 대신 가구 연금 적용.",
    },
  ];
  function fieldMarkup(
    f: ReturnType<typeof field>,
    group: string,
    values: Values,
  ) {
    const id = group + "-" + f.k;
    let min = f.min;
    if (
      group === "plan" &&
      ["buyAge", "breakAge", "birthAge", "carAge", "retire"].includes(f.k)
    )
      min = state.common.age;
    return (
      '<div class="field ' +
      (f.full ? "full" : "") +
      '"><label for="' +
      id +
      '">' +
      esc(f.label) +
      '</label><div class="input-wrap"><input id="' +
      id +
      '" type="number" inputmode="decimal" data-group="' +
      group +
      '" data-key="' +
      f.k +
      '" min="' +
      min +
      '" max="' +
      f.max +
      '" step="' +
      f.step +
      '" value="' +
      values[f.k] +
      '"><span class="unit">' +
      f.unit +
      "</span></div>" +
      hint(f.k) +
      "</div>"
    );
  }
  function sectionMarkup(
    group: string,
    section: Section,
    values: Values,
    open: boolean,
  ) {
    const toggle = section.toggle;
    return (
      '<details class="form-section" data-section="' +
      esc(section.title) +
      '" ' +
      (open ? "open" : "") +
      "><summary>" +
      esc(section.title) +
      '</summary><div class="fields">' +
      (toggle
        ? '<label class="toggle-row" for="plan-' +
          toggle +
          '">' +
          esc(section.toggleLabel) +
          '<input class="switch" id="plan-' +
          toggle +
          '" data-group="plan" data-key="' +
          toggle +
          '" type="checkbox" ' +
          (values[toggle] ? "checked" : "") +
          '></label><div class="conditional ' +
          (values[toggle] ? "" : "off") +
          '">'
        : "") +
      section.fields.map((f) => fieldMarkup(f, group, values)).join("") +
      (section.help
        ? '<div class="field-help">' + esc(section.help) + "</div>"
        : "") +
      (toggle ? "</div>" : "") +
      "</div></details>"
    );
  }
  function renderCommon(preserve = true) {
    const opened = new Map(
      [...$("common-fields").querySelectorAll("details")].map((el) => [
        el.dataset.section,
        el.open,
      ]),
    );
    $("common-fields").innerHTML = commonGroups
      .map(
        (g, i) =>
          (i === 3
            ? '<div class="advanced">상세 설정 · 주거와 은퇴, 경제 가정</div>'
            : "") +
          sectionMarkup(
            "common",
            g,
            state.common,
            preserve && opened.has(g.title)
              ? opened.get(g.title)!
              : g.open || (i === 2 && state.common.childCount > 0),
          ),
      )
      .join("");
    const mode = document.createElement("label");
    mode.className = "field-help";
    mode.innerHTML =
      '<input type="checkbox" id="legacy-rent"> 월세에 물가상승률 적용 (기존 계산 방식)';
    $("common-rentGrowth").closest(".field")!.after(mode);
    $("legacy-rent").checked = state.common.legacyRent;
    $("legacy-rent").onchange = (e) => {
      state.common.legacyRent = $("legacy-rent").checked;
      renderCommon();
      save();
      renderResults();
    };
    $("common-rentGrowth").disabled = state.common.legacyRent;
    if (state.common.legacyRent)
      $("common-rent").labels![0].textContent = "기존 월 주거비";
    const preview = document.createElement("div");
    preview.id = "lease-preview";
    preview.className = "field-help";
    mode.after(preview);
    const summary = preview.closest("details")!.querySelector("summary")!;
    summary.id = "lease-summary";
    summary.setAttribute("aria-label", "임대차 갱신과 전세대출");
  }
  function renderPlan(preserve = true) {
    const opened = new Map(
      [...$("plan-fields").querySelectorAll("details")].map((el) => [
        el.dataset.section,
        el.open,
      ]),
    );
    const p = state.plans[state.active];
    renderTabs();
    $("plan-fields").innerHTML =
      '<div class="plan-name"><div class="field"><label for="plan-name">계획 이름</label><div class="input-wrap"><input type="text" id="plan-name" maxlength="32" data-group="plan" data-key="name" value="' +
      esc(p.name) +
      '"></div></div></div>' +
      planGroups
        .map((g) =>
          sectionMarkup(
            "plan",
            g,
            p,
            preserve && opened.has(g.title)
              ? opened.get(g.title)!
              : g.open || !!(g.toggle && p[g.toggle]),
          ),
        )
        .join("");
  }
  function renderTabs() {
    $("plan-tabs").innerHTML = state.plans
      .map(
        (p, i) =>
          '<button class="' +
          (state.active === i ? "active" : "") +
          '" aria-pressed="' +
          (state.active === i) +
          '" data-plan="' +
          i +
          '"><i class="plan-dot" style="--color:' +
          COLORS[i] +
          '"></i>' +
          esc(p.name) +
          "</button>",
      )
      .join("");
  }
  function updateInput(eventTarget: EventTarget | null, final: boolean) {
    if (!(eventTarget instanceof HTMLInputElement)) return;
    const el = eventTarget;
    const { group, key } = el.dataset;
    if (!group || !key || !(el instanceof HTMLInputElement)) return;
    const target: Values =
      group === "common" ? state.common : state.plans[state.active];
    if (el.type === "checkbox") {
      target[key] = el.checked;
      el.closest(".fields")!
        .querySelector(".conditional")!
        .classList.toggle("off", !el.checked);
    } else if (el.type === "text") {
      if (el.value.trim()) target[key] = el.value.trim().slice(0, 32);
      if (final) el.value = String(target[key]);
      renderTabs();
    } else {
      if (el.value === "" || !Number.isFinite(el.valueAsNumber)) {
        if (final) el.value = String(target[key]);
        return;
      }
      let val = clamp(el.valueAsNumber, Number(el.min), Number(el.max));
      if (
        [
          "renewYears",
          "nextRenew",
          "age",
          "endAge",
          "childCount",
          "childAge",
          "childEnd",
          "buyAge",
          "breakAge",
          "birthAge",
          "carAge",
          "retire",
          "loanYears",
          "breakYears",
        ].includes(key)
      )
        val = Math.round(val);
      target[key] = val;
      if (group === "common" && key === "age") {
        state.common.endAge = Math.max(val + 1, state.common.endAge);
        for (const p of state.plans)
          for (const k of [
            "buyAge",
            "breakAge",
            "birthAge",
            "carAge",
            "retire",
          ] as const)
            p[k] = Math.max(val, p[k]);
        selectedAge = Math.max(val, selectedAge);
      }
      if (group === "common" && key === "endAge")
        target[key] = Math.max(state.common.age + 1, target[key]);
      if (final) {
        el.value = String(target[key]);
        if (group === "common" && key === "age") {
          renderCommon();
          renderPlan();
        }
      }
    }
    state = normalize(state);
    save();
    renderResults();
  }
  $("common-fields").addEventListener(
    "input",
    (e) => updateInput(e.target, false),
    { signal },
  );
  $("plan-fields").addEventListener(
    "input",
    (e) => updateInput(e.target, false),
    { signal },
  );
  $("common-fields").addEventListener(
    "change",
    (e) => updateInput(e.target, true),
    { signal },
  );
  $("plan-fields").addEventListener(
    "change",
    (e) => updateInput(e.target, true),
    { signal },
  );
  $("plan-tabs").addEventListener(
    "click",
    (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>(
        "button[data-plan]",
      );
      if (!b) return;
      state.active = Number(b.dataset.plan);
      renderPlan();
      save();
      renderResults();
    },
    { signal },
  );
  $("copy-plan").addEventListener(
    "click",
    () => {
      const i = state.active;
      if (!confirm("현재 계획의 설정을 다른 계획과 동일하게 변경할까요?"))
        return;
      state.plans[i] = { ...state.plans[1 - i], name: state.plans[i].name };
      renderPlan();
      save();
      renderResults();
      setToast("계획 설정을 복사했습니다.");
    },
    { signal },
  );
  $("reset").addEventListener(
    "click",
    () => {
      if (
        !confirm(
          "현재 계획을 초기화할까요? 내 계획 모드에서는 저장된 정보도 삭제됩니다.",
        )
      )
        return;
      if (!demo) {
        try {
          localStorage.removeItem(STORAGE);
          personal = null;
          hasPlan = false;
        } catch {
          setToast("저장된 정보를 지울 수 없습니다.");
          return;
        }
      }
      demo = true;
      state = defaultState();
      selectedAge = state.common.age + 10;
      view = "net";
      renderCommon(false);
      renderPlan(false);
      save();
      renderResults();
      setToast("예시 값으로 초기화했습니다.");
    },
    { signal },
  );
  function download(filename: string, contents: string, type: string) {
    const b = new Blob([contents], { type });
    const url = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }
  $("export").addEventListener(
    "click",
    () => {
      download(
        "생애계-재무계획.json",
        JSON.stringify(state, null, 2),
        "application/json",
      );
      setToast("재무계획을 내보냈습니다.");
    },
    { signal },
  );
  $("import-btn").addEventListener("click", () => $("import-file").click(), {
    signal,
  });
  $("import-file").addEventListener(
    "change",
    async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      try {
        if (f.size > 1e6) throw new Error("large");
        const raw = JSON.parse(await f.text());
        if (
          !raw ||
          raw.version !== 1 ||
          !raw.common ||
          !Array.isArray(raw.plans) ||
          raw.plans.length !== 2
        )
          throw new Error("invalid");
        if (confirm("저장한 계획으로 현재 입력값을 교체할까요?")) {
          personal = null;
          demo = false;
          state = normalize(raw);
          selectedAge = Math.min(state.common.age + 10, state.common.endAge);
          renderCommon(false);
          renderPlan(false);
          save();
          renderResults();
          setToast("계획을 불러왔습니다.");
        }
      } catch {
        setToast("올바른 생애계 JSON 파일을 선택해 주세요.");
      }
      (e.target as HTMLInputElement).value = "";
    },
    { signal },
  );
  document.querySelectorAll<HTMLElement>("[data-real]").forEach((b) =>
    b.addEventListener(
      "click",
      () => {
        state.real = b.dataset.real === "true";
        save();
        renderResults();
      },
      { signal },
    ),
  );
  $("net-view").addEventListener(
    "click",
    () => {
      view = "net";
      renderResults();
    },
    { signal },
  );
  $("cash-view").addEventListener(
    "click",
    () => {
      view = "liquid";
      renderResults();
    },
    { signal },
  );
  $("age-range").addEventListener(
    "input",
    (e) => {
      selectedAge = +(e.target as HTMLInputElement).value;
      renderSelected();
      queueDraw();
    },
    { signal },
  );
  $("quick-ages").addEventListener(
    "click",
    (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>(
        "button[data-age]",
      );
      if (!b) return;
      selectedAge = Number(b.dataset.age);
      renderSelected();
      queueDraw();
    },
    { signal },
  );
  function amount(s: Snapshot, key: Asset) {
    return state.real ? s[key] / s.infl : s[key];
  }
  function value(s: Snapshot) {
    return amount(s, view);
  }
  function metric(
    name: string,
    value: number,
    desc: string,
    color: string | null,
    extra = "",
  ) {
    return (
      '<div class="panel metric ' +
      extra +
      '"><div class="metric-label">' +
      (color ? '<i class="plan-dot" style="--color:' + color + '"></i>' : "") +
      esc(name) +
      '</div><div class="metric-value ' +
      (value < 0 ? "negative" : extra ? "positive" : "") +
      '">' +
      big(value) +
      '<span style="font-size:.55em;font-weight:650">원</span></div><div class="metric-note">' +
      esc(desc) +
      "</div></div>"
    );
  }
  function renderResults() {
    const c = state.common;
    results = state.plans.map((p) => simulate(c, p));
    selectedAge = clamp(selectedAge, c.age, c.endAge);
    $("period-label").textContent =
      c.age + "세부터 " + c.endAge + "세까지 · " + (c.endAge - c.age) + "년";
    document.querySelectorAll<HTMLElement>("[data-real]").forEach((b) => {
      const selected = (b.dataset.real === "true") === state.real;
      b.classList.toggle("selected", selected);
      b.setAttribute("aria-pressed", String(selected));
    });
    $("net-view").classList.toggle("selected", view === "net");
    $("cash-view").classList.toggle("selected", view === "liquid");
    $("chart-sub").textContent =
      (state.real ? "현재 가치 기준" : "미래 명목금액 기준") +
      " · " +
      (view === "net"
        ? "금융자산 + 보증금 + 주택 − 대출"
        : "보증금·주택을 제외한 금융자산");
    $("legend").innerHTML = state.plans
      .map(
        (p, i) =>
          '<span><i style="--color:' +
          COLORS[i] +
          '"></i>' +
          esc(p.name) +
          "</span>",
      )
      .join("");
    const target = Math.min(c.age + 10, c.endAge),
      idx = target - c.age,
      a = amount(results[0].history[idx], "net"),
      b = amount(results[1].history[idx], "net"),
      d = b - a;
    $("metrics").innerHTML =
      metric(state.plans[0].name, a, target + "세 예상 순자산", COLORS[0]) +
      metric(state.plans[1].name, b, target + "세 예상 순자산", COLORS[1]) +
      metric(
        "순자산 차이 (두 번째 − 첫 번째)",
        d,
        d === 0
          ? "동일한 순자산"
          : (d > 0 ? state.plans[1].name : state.plans[0].name) +
              " 순자산 우위",
        null,
        "metric-diff",
      );
    const alerts = [];
    const extra = (c.deposit * c.depositGrowth) / 100;
    $("lease-summary").textContent = "임대차 갱신과 전세대출";
    const note = document.createElement("small");
    note.textContent =
      "보증금 " +
      (c.depositGrowth
        ? c.renewYears + "년마다 +" + c.depositGrowth + "%"
        : "고정") +
      " · 월세 " +
      (c.legacyRent
        ? "물가 연동"
        : c.rentGrowth
          ? "갱신당 +" + c.rentGrowth + "%"
          : "고정");
    $("lease-summary").append(note);
    $("lease-preview").textContent =
      c.nextRenew +
      "개월 뒤 추가 보증금 " +
      won(extra) +
      " · 월 전세대출 이자 " +
      won((c.leaseLoan * c.leaseRate) / 1200) +
      (c.legacyRent
        ? " · 월세와 관리비를 분리하고 위 체크를 해제하면 갱신당 월세 상승률을 적용할 수 있어요."
        : "");
    if (c.leaseLoan > c.deposit)
      alerts.push(
        '<div class="alert">전세대출 잔액이 보증금보다 큽니다. 입력값을 확인하세요.</div>',
      );
    results.forEach((r, i) => {
      if (r.firstDeficit !== null)
        alerts.push(
          '<div class="alert"><span class="symbol">!</span><div><strong>' +
            esc(state.plans[i].name) +
            " · " +
            ageLabel(r.firstDeficit) +
            "부터 금융자산 부족</strong><p>시뮬레이션 기간 중 최대 추가 필요 자금 " +
            won(Math.abs(r.minLiquid)) +
            " (미래 명목금액, " +
            ageLabel(r.minimumCashAge) +
            "). " +
            (r.purchaseLiquidity !== null && r.purchaseLiquidity < 0
              ? "주택 구매 직후 자금이 부족합니다. "
              : "") +
            "부족액은 자동 대출 없이 누적합니다.</p></div></div>",
        );
      if (state.plans[i].home && state.plans[i].buyAge >= c.endAge)
        alerts.push(
          '<div class="alert"><span class="symbol">!</span><div><strong>' +
            esc(state.plans[i].name) +
            " · 주택 구매 시점이 계산 범위 밖입니다.</strong><p>계산 종료 나이를 높이거나 구매 나이를 변경하세요.</p></div></div>",
        );
    });
    $("alerts").innerHTML = alerts.join("");
    $("timeline").innerHTML =
      '<div class="timeline-grid">' +
      results
        .map(
          (r, i) =>
            '<div class="timeline-list"><h3><i class="plan-dot" style="--color:' +
            COLORS[i] +
            '"></i>' +
            esc(state.plans[i].name) +
            "</h3>" +
            (r.events.length
              ? r.events
                  .filter(
                    (e) =>
                      e.type !== "renew" ||
                      e === r.events.find((x) => x.type === "renew"),
                  )
                  .map(
                    (e) =>
                      '<div class="event"><div class="event-age">' +
                      ageLabel(e.age) +
                      '</div><div><div class="event-title">' +
                      esc(e.type === "renew" ? "첫 임대차 갱신" : e.label) +
                      '</div><div class="event-detail">' +
                      (e.amount !== undefined ? won(e.amount) + " · " : "") +
                      esc(e.detail || "") +
                      "</div></div></div>",
                  )
                  .join("")
              : '<p class="empty-timeline">설정된 주요 이벤트가 없습니다.</p>') +
            "</div>",
        )
        .join("") +
      "</div>";
    $("age-range").min = String(c.age);
    $("age-range").max = String(c.endAge);
    $("age-range").step = "1";
    explain(target, idx, d);
    renderTable();
    renderSelected();
    queueDraw();
  }
  function row(label: string, v: number) {
    return (
      '<div class="data-row"><span>' +
      label +
      '</span><b class="' +
      (v < 0 ? "negative" : "") +
      '">' +
      won(v) +
      "</b></div>"
    );
  }
  function renderSelected() {
    renderYear();
    const c = state.common,
      idx = selectedAge - c.age;
    let shortcuts = [
      ["10년 후", Math.min(c.age + 10, c.endAge)],
      [
        "은퇴 (" + state.plans[state.active].retire + "세)",
        clamp(state.plans[state.active].retire, c.age, c.endAge),
      ],
      ["종료 시점", c.endAge],
    ];
    $("quick-ages").innerHTML = shortcuts
      .map(
        ([label, age]) =>
          '<button class="chip ' +
          (selectedAge === age ? "selected" : "") +
          '" data-age="' +
          age +
          '">' +
          esc(label) +
          "</button>",
      )
      .join("");
    $("age-range").value = String(selectedAge);
    $("age-selected").textContent = selectedAge + "세";
    $("compare-title").textContent = selectedAge + "세 자산 및 월 현금흐름";
    $("comparison").innerHTML =
      '<div class="compare-grid">' +
      results
        .map((r, i) => {
          const s = r.history[idx],
            factor = state.real ? s.infl : 1;
          let f = s.flow,
            divisor = 12;
          if (!f) {
            f = r.months[0].flow!;
            divisor = 1;
          }
          const month = (k: keyof NonNullable<Snapshot["flow"]>) =>
            (f[k] || 0) / divisor / factor;
          const surplus =
            month("income") -
            month("living") -
            month("housing") -
            month("child") -
            month("loan") -
            month("leaseInterest");
          return (
            '<div class="compare-card"><h3><i class="plan-dot" style="--color:' +
            COLORS[i] +
            '"></i>' +
            esc(state.plans[i].name) +
            '</h3><div class="caption">순자산</div><div class="compare-asset" style="color:' +
            COLORS[i] +
            '">' +
            compact(amount(s, "net")) +
            '</div><div class="breakdown">' +
            row("금융자산", amount(s, "liquid")) +
            row("임대 보증금", amount(s, "deposit")) +
            row("전세대출 잔액", amount(s, "leaseLoan")) +
            row("주택 가치", amount(s, "house")) +
            row("남은 주택 대출", amount(s, "debt")) +
            '<div class="break"></div>' +
            row("월 가구 소득", month("income")) +
            row("월 기본생활비", month("living")) +
            row("월 주거비", month("housing")) +
            row("월 양육비", month("child")) +
            row("월 전세대출 이자", month("leaseInterest")) +
            row("월 주택대출 상환액", month("loan")) +
            '<div class="data-row surplus ' +
            (surplus < 0 ? "negative" : "") +
            '"><strong>월 잉여자금</strong><b>' +
            won(surplus) +
            "</b></div></div></div>"
          );
        })
        .join("") +
      "</div>";
  }
  const annualLabels = [
    "순자산",
    "금융자산",
    "보증금",
    "연 추가 보증금",
    "전세대출",
    "연 전세이자",
    "주택 대출",
    "연 소득",
    "연 생활·주거·양육·상환비",
    "일회성 지출",
  ];
  function annualValues(x: Snapshot) {
    const f = x.flow,
      z = state.real ? x.infl : 1;
    return [
      amount(x, "net"),
      amount(x, "liquid"),
      amount(x, "deposit"),
      f ? f.depositIncrease / z : null,
      amount(x, "leaseLoan"),
      f ? f.leaseInterest / z : null,
      amount(x, "debt"),
      f ? f.income / z : null,
      f
        ? (f.living + f.housing + f.child + f.loan + f.leaseInterest) / z
        : null,
      f ? f.oneoff / z : null,
    ].map((v) => (v === null ? "–" : fmt.format(v)));
  }
  function renderTable() {
    const history = results[0].history;
    const head = state.plans
      .map(
        (p) =>
          '<th colspan="' + annualLabels.length + '">' + esc(p.name) + "</th>",
      )
      .join("");
    const labels = annualLabels
      .map((label) => "<th>" + label + "</th>")
      .join("");
    const rows = history
      .map(
        (s, i) =>
          "<tr><td>" +
          s.age +
          "세</td>" +
          results
            .map((r) =>
              annualValues(r.history[i])
                .map((v) => "<td>" + v + "</td>")
                .join(""),
            )
            .join("") +
          "</tr>",
      )
      .join("");
    $("annual-table").innerHTML =
      '<thead><tr><th rowspan="2">나이</th>' +
      head +
      "</tr><tr>" +
      labels +
      labels +
      "</tr></thead><tbody>" +
      rows +
      "</tbody>";
    $("year-age").innerHTML = history
      .map((s) => '<option value="' + s.age + '">' + s.age + "세</option>")
      .join("");
  }
  function renderYear() {
    const idx = selectedAge - state.common.age;
    $("year-age").value = String(selectedAge);
    $("year-prev").disabled = idx === 0;
    $("year-next").disabled = selectedAge === state.common.endAge;
    const [a, b] = results.map((r) => annualValues(r.history[idx]));
    const names = state.plans
      .map(
        (p, i) =>
          '<th scope="col" style="color:' +
          COLORS[i] +
          '">' +
          esc(p.name) +
          "</th>",
      )
      .join("");
    $("annual-summary").innerHTML =
      '<table><thead><tr><th scope="col">단위 만원</th>' +
      names +
      "</tr></thead><tbody>" +
      annualLabels
        .map(
          (label, i) =>
            '<tr><th scope="row">' +
            label +
            "</th><td>" +
            a[i] +
            "</td><td>" +
            b[i] +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table>";
  }
  function chooseYear(age: number) {
    selectedAge = clamp(age, state.common.age, state.common.endAge);
    renderSelected();
    queueDraw();
  }
  $("year-age").onchange = (e) =>
    chooseYear(Number((e.target as HTMLInputElement).value));
  $("year-prev").onclick = () => chooseYear(selectedAge - 1);
  $("year-next").onclick = () => chooseYear(selectedAge + 1);
  function csvcell(v: unknown) {
    let s = String(v ?? "");
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  $("csv").addEventListener(
    "click",
    () => {
      let rows: (number | string)[][] = [
        [
          "나이",
          "금액 기준",
          "계획",
          "순자산(만원)",
          "금융자산(만원)",
          "보증금(만원)",
          "주택(만원)",
          "주택대출(만원)",
          "전세대출(만원)",
          "연소득(만원)",
          "연생활비(만원)",
          "연주거비(만원)",
          "연양육비(만원)",
          "연주택대출상환(만원)",
          "연전세대출이자(만원)",
          "연추가보증금(만원)",
          "일회성지출(만원)",
        ],
      ];
      for (let i = 0; i < results[0].history.length; i++)
        results.forEach((r, j) => {
          const s = r.history[i],
            f = s.flow,
            fac = state.real ? s.infl : 1;
          rows.push([
            s.age,
            state.real ? "현재 가치" : "미래 금액",
            state.plans[j].name,
            ...(
              [
                "net",
                "liquid",
                "deposit",
                "house",
                "debt",
                "leaseLoan",
              ] as const
            ).map((k) => Math.round(amount(s, k))),
            ...(
              [
                "income",
                "living",
                "housing",
                "child",
                "loan",
                "leaseInterest",
                "depositIncrease",
                "oneoff",
              ] as const
            ).map((k) => (f ? Math.round(f[k] / fac) : "")),
          ]);
        });
      download(
        "생애계-연도별-비교.csv",
        "\uFEFF" + rows.map((r) => r.map(csvcell).join(",")).join("\r\n"),
        "text/csv;charset=utf-8",
      );
    },
    { signal },
  );
  const canvas = $("asset-chart"),
    ctx = canvas.getContext("2d")!;
  let chartGeom: { x: (v: number) => number; l: number; w: number } | null =
    null;
  function niceStep(span: number) {
    let n = Math.max(1, span / 4),
      pow = 10 ** Math.floor(Math.log10(n)),
      base = n / pow;
    return (base <= 1 ? 1 : base <= 2 ? 2 : base <= 5 ? 5 : 10) * pow;
  }
  function axisText(v: number) {
    if (Math.abs(v) >= 10000) return fmt1.format(v / 10000) + "억";
    return fmt.format(v) + "만";
  }
  function queueDraw() {
    cancelAnimationFrame(drawFrame);
    drawFrame = requestAnimationFrame(drawChart);
  }
  function drawChart() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (width < 10 || height < 10 || !results.length) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const c = state.common,
      series = results.map((r) => r.history.map(value)),
      all = series.flat(),
      min = Math.min(0, ...all),
      max = Math.max(0, ...all),
      step = niceStep(max - min),
      lo = Math.floor(min / step) * step,
      hi = Math.max(lo + step, Math.ceil(max / step) * step);
    ctx.font = "12px system-ui, sans-serif";
    const labelW = Math.max(
      ctx.measureText(axisText(lo)).width,
      ctx.measureText(axisText(hi)).width,
    );
    const l = Math.max(47, labelW + 13),
      r = 18,
      t = 15,
      b = 32,
      w = width - l - r,
      h = height - t - b;
    const x = (age: number) => l + ((age - c.age) / (c.endAge - c.age)) * w,
      y = (v: number) => t + ((hi - v) / (hi - lo)) * h;
    chartGeom = { x, l, w };
    ctx.lineWidth = 1;
    ctx.textBaseline = "middle";
    ctx.textAlign = "right";
    for (let n = lo; n <= hi + step / 2; n += step) {
      const yy = y(n);
      ctx.strokeStyle = Math.abs(n) < 1e-6 ? "#aabeb3" : "#e7ede9";
      ctx.beginPath();
      ctx.moveTo(l, yy);
      ctx.lineTo(width - r, yy);
      ctx.stroke();
      ctx.fillStyle = "#74837c";
      ctx.fillText(axisText(n), l - 8, yy);
    }
    const count = width < 430 ? 4 : 6;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let i = 0; i <= count; i++) {
      const age = Math.round(c.age + ((c.endAge - c.age) * i) / count);
      const xx = x(age);
      ctx.fillStyle = "#74837c";
      ctx.fillText(age + "세", xx, height - b + 9);
    }
    // Soft area below the alternative's positive line.
    const s = series[1];
    const gradient = ctx.createLinearGradient(0, t, 0, height - b);
    gradient.addColorStop(0, "rgba(89,111,209,.13)");
    gradient.addColorStop(1, "rgba(89,111,209,0.015)");
    ctx.beginPath();
    ctx.moveTo(x(c.age), y(0));
    s.forEach((v, i) => ctx.lineTo(x(c.age + i), y(v)));
    ctx.lineTo(x(c.endAge), y(0));
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
    series.forEach((s, i) => {
      ctx.beginPath();
      s.forEach((v, j) =>
        j ? ctx.lineTo(x(c.age + j), y(v)) : ctx.moveTo(x(c.age + j), y(v)),
      );
      ctx.strokeStyle = COLORS[i];
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.stroke();
    });
    results.forEach((result, j) => {
      ctx.fillStyle = COLORS[j];
      for (const event of result.events.filter((e) => e.type === "renew")) {
        const xx = x(event.age),
          yy = height - b - 5 - 7 * j;
        ctx.fillRect(xx - 1.5, yy - 2, 3, 5);
      }
    });
    const sx = x(selectedAge);
    ctx.strokeStyle = "#91a59b";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, t);
    ctx.lineTo(sx, height - b);
    ctx.stroke();
    ctx.setLineDash([]);
    series.forEach((s, i) => {
      ctx.beginPath();
      ctx.arc(sx, y(s[selectedAge - c.age]), 4.5, 0, Math.PI * 2);
      ctx.fillStyle = COLORS[i];
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }
  function canvasAge(e: MouseEvent) {
    if (!chartGeom) return selectedAge;
    const rect = canvas.getBoundingClientRect(),
      x = e.clientX - rect.left;
    return (
      Math.round(
        clamp((x - chartGeom.l) / chartGeom.w, 0, 1) *
          (state.common.endAge - state.common.age),
      ) + state.common.age
    );
  }
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") return;
      const age = canvasAge(e),
        idx = age - state.common.age,
        tip = $("chart-tooltip");
      if (!chartGeom) return;
      tip.innerHTML =
        "<b>" +
        age +
        "세 · " +
        (state.real ? "현재 가치" : "미래 금액") +
        "</b>" +
        results
          .map(
            (r, i) =>
              "<div><span>" +
              esc(state.plans[i].name) +
              "</span><strong>" +
              compact(value(r.history[idx])) +
              "</strong></div>",
          )
          .join("");
      tip.hidden = false;
      const x = chartGeom.x(age);
      tip.style.left =
        clamp(x + 9, 0, Math.max(0, canvas.clientWidth - tip.offsetWidth - 2)) +
        "px";
      tip.style.top = "5px";
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerleave",
    () => ($("chart-tooltip").hidden = true),
    { signal },
  );
  canvas.addEventListener(
    "click",
    (e) => {
      selectedAge = canvasAge(e);
      renderSelected();
      queueDraw();
    },
    { signal },
  );
  const observer = new ResizeObserver(queueDraw);
  observer.observe(canvas);

  const phoneLinks = Array.from(
    document.querySelectorAll<HTMLAnchorElement>(".phone-nav a"),
  );
  function markSection() {
    const marker = Math.min(150, window.innerHeight / 4);
    const current =
      phoneLinks
        .filter(
          (link) =>
            document.querySelector(link.hash)!.getBoundingClientRect().top <=
            marker,
        )
        .at(-1) || phoneLinks[0];
    for (const link of phoneLinks) {
      if (link === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  window.addEventListener("scroll", markSection, { passive: true, signal });
  window.addEventListener("resize", markSection, { signal });
  markSection();

  const tips: Record<string, string> = {
    liquid: "현금·예금·투자자산을 합산하고 보증금은 빼세요.",
    deposit:
      "계약이 끝나면 돌려받는 전세·월세 보증금 전체입니다. 전세대출은 다음 단계에 별도 입력하세요.",
    income2: "두 번째 소득이 없으면 0을 입력하세요.",
    living: "주거비와 양육비는 별도로 계산합니다.",
    childEnd: "자녀가 이 나이에 도달하면 양육비 지출이 끝납니다.",
    retire: "이때 두 소득이 모두 끝나고 연금을 받기 시작해요.",
    inflation: "매년 생활비·양육비·관리비와 연금이 오르는 비율입니다.",
    salaryGrowth: "은퇴 전 근로소득의 연간 증가율입니다.",
    returnRate: "보증금을 제외한 양수 금융자산에 적용합니다.",
    houseGrowth: "현재 시세부터 구매 전후에 계속 적용해요.",
    ltv: "구매 가격 중 대출로 조달하는 비율입니다. 실제 대출 가능액과 다를 수 있어요.",
    fee: "취득·중개 등에 드는 비용을 집값 대비 비율로 입력하세요.",
    maintenance: "대출 원리금은 자동 계산하므로 제외하세요.",
    breakYears: "두 번째 소득만 이 기간 동안 중단됩니다.",
  };
  function hint(k: string) {
    return tips[k]
      ? '<details class="tip"><summary>입력 도움말</summary>' +
          tips[k] +
          "</details>"
      : "";
  }
  function explain(target: number, idx: number, d: number) {
    const c = state.common,
      names = state.plans.map((p) => esc(p.name));
    $("mode").textContent = demo
      ? "예시 체험 · 변경 내용은 저장되지 않아요"
      : "내 계획 · 두 가지 선택 비교";
    $("welcome").textContent = demo
      ? "집을 사면 10년 뒤 자산은 어떻게 달라질까요?"
      : "우리 가족의 두 가지 미래";
    $("lead").textContent = demo
      ? "예시 가구의 임차 유지와 주택 구매를 비교해 보세요. 내 정보로 시작하면 출산, 외벌이, 자동차 구매, 은퇴 시점도 비교할 수 있어요."
      : "같은 자산과 소득에서 출발합니다. 계획별로 조건을 하나씩 바꾸고 결과를 비교해 보세요.";
    $("start").textContent =
      hasPlan || personal
        ? demo
          ? "내 계획으로 돌아가기"
          : "새 계획 만들기"
        : "내 정보로 시작하기";
    $("demo").textContent = demo ? "예시 결과 보기" : "예시로 체험하기";
    $("reset").textContent = demo ? "예시 초기화" : "초기화";
    const gap = Math.round(Math.abs(d));
    const summary = gap
      ? names[d > 0 ? 1 : 0] +
        " 계획의 순자산이 " +
        compact(gap) +
        " 더 많아요."
      : "두 계획의 순자산이 만원 단위에서 같아요.";
    const rows = results.map((r, i) => {
      const h = r.history[idx],
        avg = h.flow!.surplus! / 12 / (state.real ? h.infl : 1);
      const risk =
        r.firstDeficit === null
          ? "계산 기간 중 자금 부족 없음"
          : ageLabel(r.firstDeficit) + "부터 자금 부족";
      return (
        '<div><b style="color:' +
        COLORS[i] +
        '">' +
        names[i] +
        "</b><br>월 " +
        compact(Math.abs(avg)) +
        (avg < 0 ? " 적자" : " 여유") +
        " · " +
        risk +
        "</div>"
      );
    });
    $("story").innerHTML =
      "<strong>" +
      target +
      "세에는 " +
      summary +
      '</strong><div class="readout">' +
      rows.join("") +
      '</div><small>월 금액은 직전 1년의 평균 소득에서 정기 지출과 대출 상환액을 뺀 값이에요. 집값이 순자산에 포함돼도 당장 쓸 돈은 부족할 수 있어요.</small><a href="#plan-tabs">두 계획의 조건 비교·수정하기 →</a>';
    document.querySelector(".settings-panel .sample-note")!.textContent =
      (demo ? "예시 체험 중 · 저장 안 함" : "내 계획") +
      " / 만원 단위로 입력하면 두 계획을 다시 계산해요.";
    const extras: [string, string][] = [
      [
        "inflation",
        "지금 월 생활비 " +
          compact(c.living) +
          " → 10년 뒤 " +
          compact(c.living * (1 + c.inflation / 100) ** 10),
      ],
      [
        "ltv",
        "현재 시세 기준 대출 " +
          compact(
            (state.plans[state.active].housePrice *
              state.plans[state.active].ltv) /
              100,
          ) +
          " (부대비용 별도)",
      ],
    ];
    for (const [key, msg] of extras) {
      const tip = $(key === "ltv" ? "plan-ltv" : "common-inflation")
        .closest(".field")!
        .querySelector(".tip")!;
      if (!tip.querySelector("div")) tip.append(document.createElement("div"));
      tip.lastElementChild!.textContent = msg;
    }
  }
  const choices = [
    ["home", "내 집 마련", "임차 유지 ↔ 주택 구매"],
    ["extraChild", "자녀 한 명 추가", "현재 가족 ↔ 추가 출산"],
    ["careerBreak", "일시적 외벌이", "두 번째 소득 유지 ↔ 중단"],
    ["car", "자동차 구매", "구매 보류 ↔ 차량 구입"],
    ["retire", "은퇴 시점", "기준 은퇴 ↔ 다른 나이에 은퇴"],
    ["custom", "직접 설정", "같은 조건에서 두 계획 편집"],
  ];
  const fields = commonGroups.concat(planGroups).flatMap((g) => g.fields);
  let step: number,
    draft: State,
    choice: string,
    personal: State | null = null;
  const touched = new Set<string>();
  function showPlan(data: State, isDemo: boolean) {
    state = normalize(data);
    demo = isDemo;
    view = "net";
    selectedAge = Math.min(state.common.age + 10, state.common.endAge);
    renderCommon(false);
    renderPlan(false);
    save();
    renderResults();
    $("results").scrollIntoView();
  }
  $("demo").onclick = () => {
    if (demo) {
      $("results").scrollIntoView();
      return;
    }
    personal = state;
    showPlan(defaultState(), true);
  };
  $("start").onclick = () => {
    if (demo && personal) {
      showPlan(personal, false);
      personal = null;
      return;
    }
    touched.clear();
    draft = defaultState();
    choice = "home";
    for (const k of [
      "age",
      "liquid",
      "deposit",
      "income1",
      "living",
      "rent",
    ] as const)
      (draft.common as Values)[k] = "";
    Object.assign(draft.common, {
      childCount: 0,
      childAge: 0,
      income2: 0,
      management: 0,
    });
    showStep(0);
  };
  $("guide").onclick = () => showStep(-1);
  $("close-wizard").onclick = () => $("wizard").close();
  $("prev").onclick = () => showStep(step - 1);
  function inputs(keys: string[], values: Values) {
    return (
      '<div class="fields">' +
      keys
        .map((k) => {
          const f = fields.find((x) => x.k === k)!;
          return fieldMarkup(f, "draft", values);
        })
        .join("") +
      "</div>"
    );
  }
  function showStep(n: number) {
    step = n;
    const c = draft?.common,
      p = draft?.plans[1];
    const titles = [
      "우리 가족의 출발점",
      "한 달에 얼마가 남나요?",
      "어떤 선택을 비교할까요?",
      "두 계획의 차이를 확인하세요",
    ];
    $("progress").textContent =
      n < 0
        ? "생애계 사용 방법"
        : n +
          1 +
          " / 4  ·  " +
          ["가족과 자산", "월 수입과 지출", "계획 선택", "조건 확인"][n];
    $("step-title").textContent = titles[n] || "두 계획을 비교하는 방법";
    $("prev").hidden = n <= 0;
    $("next").textContent =
      n < 0 ? "알겠어요" : n === 3 ? "결과 비교하기" : "다음 →";
    let html = "";
    if (n < 0)
      html = `<ol><li><b>출발점 입력</b><br>두 계획에 같은 자산과 소득을 적용해요. 금액은 만원 단위예요. 현재 전세·월세 가구를 가정하며 기존 보유 주택과 기타 대출은 반영하지 않아요.</li>
 <li><b>선택 하나 바꾸기</b><br>‘앞으로의 계획’에서 두 번째 탭을 선택하고 주택 구매를 켜거나 꺼 보세요. 임대차 갱신과 전세대출은 ‘현재 우리 가족’에서 조정하세요. 결과가 바로 바뀝니다.</li>
 <li><b>결과 읽기</b><br>순자산은 금융자산과 보증금, 집값을 더하고 대출을 뺀 값이에요. 그래프에서 나이를 선택해 월 지출도 비교하세요. ‘오늘의 가치’는 물가 상승을 반영해 지금의 구매력으로 환산한 금액이에요.</li>
 <li><b>저장과 삭제</b><br>예시는 저장되지 않아요. 내 계획은 현재 브라우저에 남아요. 공용 기기에서는 내 계획에서 초기화하세요. 기기를 옮길 때는 내보낸 JSON을 불러오세요.</li></ol>`;
    if (n === 0)
      html =
        "<p>전세·월세 거주를 가정해요. 보유 주택과 기존 대출은 계산에 포함되지 않아요. 금액은 만원 단위로, 없다면 0을 입력하세요.</p>" +
        inputs(["age", "childCount", "childAge", "liquid", "deposit"], c);
    if (n === 1)
      html =
        "<p>세후 월 소득과 지출을 만원 단위로 입력하세요. 기본생활비에서 주거비와 양육비는 빼 주세요. 전세는 월세를 0으로 입력하세요.</p>" +
        inputs(
          [
            "income1",
            "income2",
            "living",
            "rent",
            "management",
            "leaseLoan",
            ...(c.childCount ? ["childCost", "childEnd"] : []),
          ],
          c,
        ) +
        '<details id="lease-settings"><summary>임대차 갱신과 대출 금리</summary><p>갱신 시 보증금과 월세에 각각 상승률을 적용합니다. 변동이 없으면 0%로 설정하세요. 관리비는 물가에 따라 오릅니다.</p>' +
        inputs(
          [
            "nextRenew",
            "renewYears",
            "depositGrowth",
            "rentGrowth",
            "leaseRate",
          ],
          c,
        ) +
        '</details><div id="renewal"></div><div id="balance" aria-live="polite"></div>';
    if (n === 2)
      html =
        '<p>첫 번째 계획은 현재 생활을 유지해요. 두 번째 계획에서 바꿀 조건을 선택하세요.</p><div class="choices">' +
        choices
          .map(
            ([k, label, desc]) =>
              `<label><input type="radio" name="choice" value="${k}" ${choice === k ? "checked" : ""}><span><b>${label}</b><br>${desc}</span></label>`,
          )
          .join("") +
        "</div>";
    if (n === 3) {
      const group = planGroups.find((g) => g.toggle === choice);
      const keys = group
        ? group.fields.map((f) => f.k)
        : choice === "retire"
          ? ["retire"]
          : [];
      html =
        "<p>① 현상 유지 · " +
        draft.plans[0].retire +
        "세 은퇴<br>② " +
        p.name +
        " · " +
        (choice === "custom"
          ? "결과 화면의 ‘앞으로의 계획’에서 직접 변경하세요."
          : "아래 예시 조건을 원하는 값으로 바꾸세요.") +
        "</p>" +
        inputs(keys, p);
      if (choice === "extraChild" && !c.childCount)
        html += inputs(["childCost", "childEnd"], c);
      html +=
        '<details class="assumptions"><summary>공통 가정 확인 및 수정 · ' +
        c.endAge +
        "세까지</summary>" +
        inputs(
          [
            "endAge",
            "pension",
            "retirementLiving",
            "inflation",
            "salaryGrowth",
            "returnRate",
            "houseGrowth",
          ],
          c,
        ) +
        "</details><p>은퇴 후 생활비·연금과 경제 전망은 예시 가정입니다. 결과를 열면 이 브라우저에 저장됩니다.</p>";
    }
    $("step-body").innerHTML = html;
    for (const el of $("step-body").querySelectorAll<HTMLInputElement>(
      "input[type=number]",
    )) {
      el.required = true;
      const k = el.dataset.key!;
      if (
        !touched.has(k) &&
        ((n === 3 && el.value !== "") ||
          [
            "childCost",
            "childEnd",
            "renewYears",
            "nextRenew",
            "depositGrowth",
            "rentGrowth",
            "leaseRate",
          ].includes(k))
      )
        el.closest(".field")!.classList.add("suggested");
      if (Number(el.step) >= 5) el.step = "any";
      if (["buyAge", "retire", "birthAge", "breakAge", "carAge"].includes(k))
        el.min = String(c.age);
      if (k === "endAge") el.min = String(c.age + 1);
      el.oninvalid = () => {
        const parent = el.closest("details")!;
        if (parent) parent.open = true;
      };
    }
    if (n >= 0) refreshDraft();
    if (!$("wizard").open) $("wizard").showModal();
    $("wizard").scrollTop = 0;
    $("step-title").focus({ preventScroll: true });
  }
  function refreshDraft() {
    const c = draft.common,
      p = draft.plans[1];
    if (step === 0) {
      $("draft-childAge").disabled = !c.childCount;
      $("draft-childAge").closest<HTMLElement>(".field")!.hidden =
        !c.childCount;
    }
    if (step === 1) {
      const income = c.income1 + c.income2;
      const interest = (c.leaseLoan * c.leaseRate) / 1200;
      $("draft-leaseLoan").max = String(c.deposit);
      $("renewal").textContent =
        c.nextRenew +
        "개월 뒤부터 " +
        c.renewYears +
        "년마다 갱신 · 첫 추가 보증금 " +
        won((c.deposit * c.depositGrowth) / 100) +
        " · 갱신 후 월세 " +
        won(c.rent * (1 + c.rentGrowth / 100)) +
        " · 현재 월 이자 " +
        won(interest);
      const costs =
        c.living +
        c.rent +
        c.management +
        interest +
        (c.childAge < c.childEnd ? c.childCount * c.childCost : 0);
      $("balance").textContent = [
        "income1",
        "living",
        "rent",
        "management",
        "leaseLoan",
        "leaseRate",
      ].some((k) => (c as Values)[k] === "")
        ? "입력하면 월 수지를 계산해요."
        : "월 소득 " +
          won(income) +
          " − 지출 " +
          won(costs) +
          " = " +
          won(income - costs) +
          " · 연간 " +
          won((income - costs) * 12);
    }
    if (step === 3) {
      document.querySelector(".assumptions summary")!.textContent =
        "공통 가정 확인 및 수정 · " + c.endAge + "세까지";
      const ageKey = (
        {
          home: "buyAge",
          extraChild: "birthAge",
          careerBreak: "breakAge",
          car: "carAge",
          retire: "retire",
        } as Record<
          string,
          "buyAge" | "birthAge" | "breakAge" | "carAge" | "retire"
        >
      )[choice];
      if (ageKey) {
        const limit =
          choice === "careerBreak" ? Math.min(c.endAge, p.retire) : c.endAge;
        $(`draft-${ageKey}`).setCustomValidity(
          p[ageKey] >= limit ? "계산 종료 또는 은퇴 전에 설정하세요." : "",
        );
      }
    }
  }
  $("step-body").oninput = (e) => {
    const el = e.target as HTMLInputElement,
      k = el.dataset.key;
    if (el.name === "choice") {
      choice = el.value;
      touched.delete("retire");
      return;
    }
    if (!k) return;
    touched.add(k);
    el.closest(".field")!.classList.remove("suggested");
    const dest: Values = k in draft.common ? draft.common : draft.plans[1];
    dest[k] = el.value === "" ? "" : el.valueAsNumber;
    refreshDraft();
  };
  $("setup").onsubmit = (e) => {
    e.preventDefault();
    if (step < 0) {
      $("wizard").close();
      return;
    }
    const c = draft.common;
    if (step === 0) {
      if (!c.childCount) c.childAge = 0;
      c.endAge = Math.max(c.endAge, c.age + 1);
    }
    if (step === 2) {
      const base = draft.plans[0],
        p = draft.plans[1];
      base.retire = Math.max(65, c.age + 5);
      for (const [k] of choices.slice(0, 4)) (p as Values)[k] = choice === k;
      p.name = choices.find((x) => x[0] === choice)![1];
      if (choice !== "retire" || !touched.has("retire"))
        p.retire = choice === "retire" ? Math.max(55, c.age + 1) : base.retire;
      p.retire = Math.max(c.age, p.retire);
      for (const k of ["buyAge", "birthAge", "breakAge", "carAge"] as const)
        p[k] = Math.max(c.age, p[k]);
      if (choice === "careerBreak" && !c.income2) {
        alert(
          "외벌이 전환을 비교하려면 이전 단계에서 두 번째 월 소득을 입력하세요.",
        );
        return;
      }
    }
    if (step < 3) {
      showStep(step + 1);
      return;
    }
    if (
      hasPlan &&
      !confirm(
        "저장된 계획을 새 계획으로 교체할까요? 기존 계획을 보관하려면 취소한 뒤 데이터를 내보내세요.",
      )
    )
      return;
    $("wizard").close();
    personal = null;
    showPlan(draft, false);
    if (choice === "custom") $("plan-tabs").scrollIntoView();
  };
  renderCommon(false);
  renderPlan(false);
  renderResults();
  if (demo) save();
  else $("save-status").textContent = "저장된 계획";

  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(drawFrame);
    clearTimeout(toastTimer);
  };
}
