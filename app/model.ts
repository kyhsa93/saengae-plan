"use strict";
export const defaultState = () => ({
  version: 1,
  common: {
    age: 35,
    endAge: 90,
    liquid: 10000,
    deposit: 10000,
    income1: 420,
    income2: 270,
    living: 300,
    rent: 55,
    management: 10,
    renewYears: 2,
    nextRenew: 24,
    depositGrowth: 5,
    rentGrowth: 5,
    leaseLoan: 0,
    leaseRate: 3.5,
    legacyRent: false,
    childCount: 1,
    childAge: 3,
    childCost: 70,
    childEnd: 22,
    pension: 180,
    retirementLiving: 240,
    inflation: 2,
    salaryGrowth: 3,
    returnRate: 3,
    houseGrowth: 2,
  },
  plans: [
    {
      name: "현상 유지",
      home: false,
      buyAge: 38,
      housePrice: 60000,
      ltv: 60,
      loanRate: 4,
      loanYears: 30,
      fee: 3,
      maintenance: 45,
      careerBreak: false,
      breakAge: 37,
      breakYears: 3,
      extraChild: false,
      birthAge: 36,
      car: false,
      carAge: 35,
      carPrice: 3500,
      retire: 65,
    },
    {
      name: "내 집 마련",
      home: true,
      buyAge: 38,
      housePrice: 60000,
      ltv: 60,
      loanRate: 4,
      loanYears: 30,
      fee: 3,
      maintenance: 45,
      careerBreak: false,
      breakAge: 37,
      breakYears: 3,
      extraChild: false,
      birthAge: 36,
      car: false,
      carAge: 35,
      carPrice: 3500,
      retire: 65,
    },
  ],
  active: 1,
  real: true,
});
export const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
function number(v: unknown, fallback: number, min = 0, max = 1e7) {
  return clamp(
    typeof v === "number" && Number.isFinite(v) ? v : fallback,
    min,
    max,
  );
}
export type State = ReturnType<typeof defaultState>;
export type Common = State["common"];
export type Plan = State["plans"][number];
type EventEntry = {
  age: number;
  type: string;
  label: string;
  detail: string;
  amount?: number;
};
type Flow = {
  income: number;
  living: number;
  housing: number;
  child: number;
  loan: number;
  oneoff: number;
  investment: number;
  interest: number;
  leaseInterest: number;
  depositIncrease: number;
  surplus?: number;
  cashflow?: number;
};
export function normalize(raw: unknown) {
  const d = defaultState(),
    r = (raw && typeof raw === "object" ? raw : {}) as Partial<State>,
    c = (
      r.common && typeof r.common === "object" ? r.common : {}
    ) as Partial<Common>;
  const ranges = {
    age: [18, 80],
    endAge: [19, 100],
    liquid: [0, 1e7],
    deposit: [0, 1e7],
    income1: [0, 100000],
    income2: [0, 100000],
    living: [0, 100000],
    rent: [0, 100000],
    management: [0, 100000],
    renewYears: [1, 10],
    nextRenew: [1, 120],
    depositGrowth: [0, 30],
    rentGrowth: [0, 30],
    leaseLoan: [0, 1e7],
    leaseRate: [0, 25],
    childCount: [0, 10],
    childAge: [0, 25],
    childCost: [0, 100000],
    childEnd: [1, 30],
    pension: [0, 100000],
    retirementLiving: [0, 100000],
    inflation: [-5, 20],
    salaryGrowth: [-20, 30],
    returnRate: [-20, 30],
    houseGrowth: [-20, 30],
  };
  for (const k of Object.keys(ranges) as (keyof typeof ranges)[]) {
    d.common[k] = number(c[k], d.common[k], ranges[k][0], ranges[k][1]);
  }
  // Earlier backups stored one inflation-linked housing expense.
  d.common.legacyRent = c.legacyRent === true || !("renewYears" in c);
  if (!("renewYears" in c))
    Object.assign(d.common, { management: 0, depositGrowth: 0, rentGrowth: 0 });
  for (const k of [
    "renewYears",
    "nextRenew",
    "age",
    "endAge",
    "childCount",
    "childAge",
    "childEnd",
  ] as const)
    d.common[k] = Math.round(d.common[k]);
  d.common.endAge = Math.max(d.common.age + 1, d.common.endAge);
  const pr = {
    buyAge: [18, 100],
    housePrice: [0, 1e7],
    ltv: [0, 100],
    loanRate: [0, 25],
    loanYears: [1, 50],
    fee: [0, 20],
    maintenance: [0, 100000],
    breakAge: [18, 100],
    breakYears: [1, 40],
    birthAge: [18, 100],
    carAge: [18, 100],
    carPrice: [0, 1e7],
    retire: [18, 100],
  };
  for (let i = 0; i < 2; i++) {
    const p: Partial<Plan> = r.plans?.[i] || {},
      a = d.plans[i];
    for (const k of Object.keys(a) as (keyof Plan)[]) {
      if (
        k === "home" ||
        k === "careerBreak" ||
        k === "extraChild" ||
        k === "car"
      )
        a[k] = typeof p[k] === "boolean" ? p[k] : a[k];
      else if (k !== "name") a[k] = number(p[k], a[k], pr[k][0], pr[k][1]);
      else if (typeof p[k] === "string")
        a[k] = p[k].trim().slice(0, 32) || a[k];
    }
    for (const k of [
      "buyAge",
      "breakAge",
      "birthAge",
      "carAge",
      "retire",
      "breakYears",
      "loanYears",
    ] as const)
      a[k] = Math.round(a[k]);
    if (a.buyAge < d.common.age) a.buyAge = d.common.age;
    if (a.breakAge < d.common.age) a.breakAge = d.common.age;
    if (a.birthAge < d.common.age) a.birthAge = d.common.age;
    if (a.carAge < d.common.age) a.carAge = d.common.age;
    if (a.retire < d.common.age) a.retire = d.common.age;
  }
  d.active = r.active === 0 ? 0 : 1;
  d.real = r.real !== false;
  return d;
}
export function simulate(common: Common, plan: Plan) {
  const c = common,
    p = plan,
    total = (c.endAge - c.age) * 12,
    buyAt = (p.buyAge - c.age) * 12,
    breakAt = (p.breakAge - c.age) * 12,
    birthAt = (p.birthAge - c.age) * 12,
    carAt = (p.carAge - c.age) * 12,
    retireAt = (p.retire - c.age) * 12;
  const infl = (t: number) => Math.pow(1 + c.inflation / 100, t / 12),
    wage = (t: number) => Math.pow(1 + c.salaryGrowth / 100, t / 12);
  const growth = (t: number) => Math.pow(1 + c.houseGrowth / 100, t / 12),
    monthlyReturn = Math.pow(1 + c.returnRate / 100, 1 / 12) - 1;
  let liquid = c.liquid,
    deposit = c.deposit,
    house = 0,
    debt = 0,
    payment = 0,
    owned = false,
    purchaseLiquidity: number | null = null,
    firstDeficit: number | null = null,
    minLiquid = liquid,
    minimumCashAge = c.age,
    loanPaidAge: number | null = null;
  let rent = c.rent,
    leaseLoan = c.leaseLoan;
  const money = (v: number) => Math.round(v).toLocaleString("ko-KR") + "만원";
  let aggregates = {
    income: 0,
    living: 0,
    housing: 0,
    child: 0,
    loan: 0,
    oneoff: 0,
    investment: 0,
    interest: 0,
    leaseInterest: 0,
    depositIncrease: 0,
  };
  const history = [],
    events: EventEntry[] = [],
    months = [];
  const snapshot = (t: number, flow: Flow | null) => {
    const nominal = liquid + deposit + house - debt - leaseLoan;
    return {
      t,
      age: c.age + t / 12,
      net: nominal,
      liquid,
      deposit,
      leaseLoan,
      house,
      debt,
      realNet: nominal / infl(t),
      realLiquid: liquid / infl(t),
      infl: infl(t),
      flow,
    };
  };
  history.push(snapshot(0, null));
  for (let t = 0; t < total; t++) {
    const age = c.age + t / 12,
      i = infl(t),
      retired = t >= retireAt;
    let oneoff = 0;
    if (p.home && t === buyAt) {
      house = p.housePrice * growth(t);
      debt = (house * p.ltv) / 100;
      const rate = p.loanRate / 1200,
        n = p.loanYears * 12;
      payment =
        debt === 0
          ? 0
          : rate === 0
            ? debt / n
            : (debt * rate) / (1 - Math.pow(1 + rate, -n));
      oneoff = house - debt + (house * p.fee) / 100;
      if (leaseLoan)
        events.push({
          age,
          type: "lease",
          label: "전세대출 상환",
          amount: leaseLoan,
          detail: "보증금 반환 후 남는 금액 " + money(deposit - leaseLoan),
        });
      liquid += deposit - leaseLoan - oneoff;
      leaseLoan = 0;
      deposit = 0;
      owned = true;
      purchaseLiquidity = liquid;
      events.push({
        age,
        type: "home",
        label: "주택 매수",
        amount: house,
        detail:
          "대출 " +
          Math.round(debt).toLocaleString() +
          "만원 · 취득 부대비용 " +
          Math.round((house * p.fee) / 100).toLocaleString() +
          "만원",
      });
      if (liquid < 0 && firstDeficit === null) firstDeficit = age;
      if (liquid < minLiquid) {
        minLiquid = liquid;
        minimumCashAge = age;
      }
    }
    if (p.careerBreak && t === breakAt && t < retireAt)
      events.push({
        age,
        type: "work",
        label: "외벌이 전환",
        detail: p.breakYears + "년간 소득 2 중단",
      });
    if (p.careerBreak && t === breakAt + p.breakYears * 12 && t < retireAt)
      events.push({
        age,
        type: "work",
        label: "맞벌이 복귀",
        detail: "소득 2 재개",
      });
    if (p.extraChild && t === birthAt)
      events.push({
        age,
        type: "child",
        label: "추가 자녀 출생",
        detail: "양육 기간 지출 증가",
      });
    if (t === retireAt)
      events.push({
        age,
        type: "retire",
        label: "은퇴",
        detail: "근로소득 종료 · 연금소득 시작",
      });
    if (p.car && t === carAt) {
      const cost = p.carPrice * i;
      liquid -= cost;
      oneoff += cost;
      events.push({
        age,
        type: "car",
        label: "자동차 구매",
        amount: cost,
        detail: "일회성 지출 (잔존가치 제외)",
      });
    }
    const onBreak =
      p.careerBreak && t >= breakAt && t < breakAt + p.breakYears * 12;
    if (liquid < 0 && firstDeficit === null) firstDeficit = age;
    if (liquid < minLiquid) {
      minLiquid = liquid;
      minimumCashAge = age;
    }
    const income = retired
      ? c.pension * i
      : (c.income1 + (onBreak ? 0 : c.income2)) * wage(t);
    const living = (retired ? c.retirementLiving : c.living) * i;
    const existing = c.childAge + t / 12 < c.childEnd ? c.childCount : 0;
    const additional =
      p.extraChild && t >= birthAt && (t - birthAt) / 12 < c.childEnd ? 1 : 0;
    const child = (existing + additional) * c.childCost * i;
    const housing = owned
      ? p.maintenance * i
      : rent * (c.legacyRent ? i : 1) + c.management * i;
    const leaseInterest = (leaseLoan * c.leaseRate) / 1200;
    const interest = (debt * p.loanRate) / 1200;
    const loan = Math.min(payment, debt + interest),
      principal = Math.max(0, loan - interest);
    if (debt > 0) {
      debt = Math.max(0, debt - principal);
      if (debt < 1e-6) {
        debt = 0;
        loanPaidAge = age + 1 / 12;
        events.push({
          age: loanPaidAge,
          type: "home",
          label: "주택 대출 상환 완료",
          detail: "원리금 납입 종료",
        });
      }
    }
    const investment = Math.max(0, liquid) * monthlyReturn;
    const cashflow = income - living - housing - child - loan - leaseInterest;
    liquid += cashflow + investment;
    if (owned) house *= Math.pow(1 + c.houseGrowth / 100, 1 / 12);
    if (liquid < 0 && firstDeficit === null) firstDeficit = age + 1 / 12;
    if (liquid < minLiquid) {
      minLiquid = liquid;
      minimumCashAge = age + 1 / 12;
    }
    // Transfer the deposit at the contract boundary, before the next month's rent.
    const boundary = t + 1;
    let depositIncrease = 0;
    if (
      !owned &&
      !(p.home && boundary === buyAt && buyAt < total) &&
      boundary >= c.nextRenew &&
      (boundary - c.nextRenew) % (12 * c.renewYears) === 0
    ) {
      depositIncrease = (deposit * c.depositGrowth) / 100;
      deposit += depositIncrease;
      liquid -= depositIncrease;
      const increase = c.legacyRent ? 0 : (rent * c.rentGrowth) / 100;
      rent += increase;
      if (depositIncrease || increase) {
        events.push({
          age: c.age + boundary / 12,
          type: "renew",
          label: "임대차 갱신",
          detail:
            "보증금 " +
            money(deposit) +
            " (추가 " +
            money(depositIncrease) +
            ")" +
            (increase ? " · 월세 " + money(rent) : ""),
        });
        if (liquid < 0 && firstDeficit === null)
          firstDeficit = c.age + boundary / 12;
        if (liquid < minLiquid) {
          minLiquid = liquid;
          minimumCashAge = c.age + boundary / 12;
        }
      }
    }
    const flow = {
      leaseInterest,
      depositIncrease,
      income,
      living,
      housing,
      child,
      loan,
      oneoff,
      investment,
      interest,
      cashflow,
    };
    months.push({ ...snapshot(t + 1, flow), ageStart: age });
    for (const k of Object.keys(aggregates) as (keyof typeof aggregates)[])
      aggregates[k] += flow[k] || 0;
    if ((t + 1) % 12 === 0) {
      history.push(
        snapshot(t + 1, {
          ...aggregates,
          surplus:
            aggregates.income -
            aggregates.living -
            aggregates.housing -
            aggregates.child -
            aggregates.loan -
            aggregates.leaseInterest,
        }),
      );
      aggregates = {
        income: 0,
        living: 0,
        housing: 0,
        child: 0,
        loan: 0,
        oneoff: 0,
        investment: 0,
        interest: 0,
        leaseInterest: 0,
        depositIncrease: 0,
      };
    }
  }
  return {
    history,
    months,
    events,
    firstDeficit,
    purchaseLiquidity,
    minLiquid,
    minimumCashAge,
    loanPaidAge,
    initial: history[0],
    end: history[history.length - 1],
    retirement: history[clamp(p.retire - c.age, 0, history.length - 1)],
  };
}
