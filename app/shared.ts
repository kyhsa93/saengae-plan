import type { State, Plan, simulate } from "./model";
export type Result = ReturnType<typeof simulate>;
export type Snapshot = Result["initial"];
export type Asset =
  "net" | "liquid" | "deposit" | "house" | "debt" | "leaseLoan";
export type Section = {
  title: string;
  toggle?: keyof Plan;
  toggleLabel?: string;
  fields: ReturnType<typeof field>[];
  open: boolean;
  help: string;
};
export type Values = Record<string, string | number | boolean>;
export const field = (
  k: string,
  label: string,
  unit: string,
  min: number,
  max: number,
  step = 1,
  full = false,
) => ({ k, label, unit, min, max, step, full });
export const COLORS = ["#087b67", "#596fd1"];
export const STORAGE = "saengae-plan-v1";
export const fmt = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
export const fmt1 = new Intl.NumberFormat("ko-KR", {
  maximumFractionDigits: 1,
});
export function won(v: number) {
  return fmt.format(Math.round(v)) + "만원";
}
export function compact(v: number) {
  if (!Number.isFinite(v)) return "–";
  const sign = v < 0 ? "−" : "";
  v = Math.abs(v);
  if (v >= 10000) {
    const n = Math.round(v),
      a = Math.floor(n / 10000),
      b = n % 10000;
    return (
      sign + fmt.format(a) + "억" + (b ? " " + fmt.format(b) + "만" : "") + "원"
    );
  }
  return sign + fmt.format(v) + "만원";
}
export function big(v: number) {
  if (!Number.isFinite(v)) return "–";
  if (Math.abs(v) >= 10000)
    return (v < 0 ? "−" : "") + fmt1.format(Math.abs(v) / 10000) + "억";
  return (v < 0 ? "−" : "") + fmt.format(Math.abs(v)) + "만";
}
export function ageLabel(a: number) {
  const m = Math.round(a * 12),
    y = Math.floor(m / 12),
    r = m % 12;
  return y + "세" + (r ? " " + r + "개월" : "");
}
export const commonGroups: Section[] = [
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
      field("retirementLiving", "은퇴 후 월 기본생활비", "만원", 0, 100000, 10),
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
export const planGroups: Section[] = [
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
export function download(filename: string, contents: string, type: string) {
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
export const tips: Record<string, string> = {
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
export const choices = [
  ["home", "내 집 마련", "임차 유지 ↔ 주택 구매"],
  ["extraChild", "자녀 한 명 추가", "현재 가족 ↔ 추가 출산"],
  ["careerBreak", "일시적 외벌이", "두 번째 소득 유지 ↔ 중단"],
  ["car", "자동차 구매", "구매 보류 ↔ 차량 구입"],
  ["retire", "은퇴 시점", "기준 은퇴 ↔ 다른 나이에 은퇴"],
  ["custom", "직접 설정", "같은 조건에서 두 계획 편집"],
];
export const fields = commonGroups.concat(planGroups).flatMap((g) => g.fields);
export function amount(x: Snapshot, key: Asset, real: boolean) {
  return x[key] / (real ? x.infl : 1);
}
export type Display = {
  state: State;
  results: Result[];
  age: number;
  select: (age: number) => void;
};
