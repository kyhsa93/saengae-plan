"use strict";
const assert = require("node:assert/strict");
import { defaultState, normalize, simulate } from "./app/model";
const approx = (a: number | null | undefined, b: number, t = 1e-6) =>
  assert.ok(a != null && Math.abs(a - b) < t, `${a} ~= ${b}`);
const s = normalize(defaultState());
const zero = {
  ...s.common,
  age: 30,
  endAge: 35,
  liquid: 1000,
  deposit: 1000,
  income1: 100,
  income2: 50,
  living: 100,
  rent: 0,
  management: 0,
  depositGrowth: 0,
  childCount: 0,
  inflation: 0,
  salaryGrowth: 0,
  returnRate: 0,
  houseGrowth: 0,
};
let p = { ...s.plans[0], retire: 80 };
let r = simulate(zero, p);
approx(r.history[1].net, 2600);
approx(r.end.net, 5000);
r = simulate(zero, {
  ...p,
  home: true,
  buyAge: 30,
  housePrice: 3000,
  ltv: 50,
  fee: 0,
  loanRate: 0,
  loanYears: 5,
  maintenance: 0,
});
approx(r.purchaseLiquidity, 500);
approx(r.history[1].debt, 1200);
approx(r.end.debt, 0);
approx(r.end.net, 5000);
r = simulate(zero, { ...p, careerBreak: true, breakAge: 30, breakYears: 1 });
approx(r.history[1].net, 2000);
approx(r.history[2].net, 2600);
r = simulate(
  { ...zero, childCost: 20, childEnd: 1 },
  { ...p, extraChild: true, birthAge: 30 },
);
approx(r.history[1].net, 2360);
approx(r.history[2].net, 2960);
r = simulate(zero, { ...p, car: true, carAge: 30, carPrice: 3000 });
assert.equal(r.firstDeficit, 30);
r = simulate(
  { ...zero, pension: 20, retirementLiving: 40 },
  { ...p, retire: 31 },
);
approx(r.history[2].net, 2360);
r = simulate({ ...zero, inflation: 2 }, p);
approx(r.history[1].realNet, r.history[1].net / 1.02);
r = simulate(s.common, s.plans[1]);
assert.ok(r.history.every((x) => Number.isFinite(x.net)));
assert.ok(r.events.some((x) => x.label === "주택 대출 상환 완료"));
assert.equal(r.end.debt, 0);
assert.equal(
  normalize({ common: { age: 70, endAge: 30 }, plans: [{ retire: 60 }, {}] })
    .common.endAge,
  71,
);
// Renew at the boundary. Deposit transfer is neither income nor consumption.
const lease = {
  ...zero,
  income1: 50,
  deposit: 30000,
  depositGrowth: 5,
  endAge: 40,
};
r = simulate(lease, p);
approx(r.history[1].deposit, 30000);
approx(r.history[2].deposit, 31500);
approx(r.history[2].liquid, -500);
approx(r.history[2].net, r.initial.net);
approx(r.history[2].flow!.depositIncrease, 1500);
approx(r.end.deposit, 30000 * 1.05 ** 5);
assert.equal(r.firstDeficit, 32);
assert.equal(r.events.filter((e) => e.type === "renew").length, 5);
r = simulate(
  { ...lease, nextRenew: 6, rent: 100, rentGrowth: 5, management: 10 },
  p,
);
approx(r.months[5].flow!.housing, 110);
approx(r.months[6].flow!.housing, 115);
approx(r.months[30].flow!.housing, 120.25);
const financed = { ...lease, leaseLoan: 12000, leaseRate: 3 };
r = simulate(financed, p);
approx(r.initial.net, 19000);
approx(r.history[1].flow!.surplus, -360);
approx(r.history[1].net, 18640);
const buy = {
  ...p,
  home: true,
  buyAge: 32,
  housePrice: 15000,
  ltv: 0,
  maintenance: 0,
  fee: 0,
};
r = simulate(financed, buy);
assert(!r.events.some((e) => e.type === "renew"));
approx(r.purchaseLiquidity, 19000 - 720 - 15000);
approx(r.months[24].flow!.leaseInterest, 0);
approx(r.end.leaseLoan, 0);
approx(r.end.net, 18280);
r = simulate(financed, { ...buy, buyAge: 33 });
approx(r.purchaseLiquidity, 19000 - 1080 - 15000);
assert.equal(r.events.filter((e) => e.type === "renew").length, 1);
const old = normalize({ common: { rent: 65, inflation: 2, deposit: 1000 } });
assert.equal(old.common.legacyRent, true);
r = simulate(old.common, p);
approx(r.months[12].flow!.housing, 65 * 1.02);
approx(r.end.deposit, 1000);
console.log(
  "Model checks passed, including renewals, lease interest, purchase and legacy data",
);
