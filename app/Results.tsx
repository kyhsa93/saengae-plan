import { Alert, Button, Paper, SegmentedControl } from "@mantine/core";
import { clamp } from "./model";
import {
  type Display,
  amount,
  won,
  big,
  compact,
  ageLabel,
  COLORS,
} from "./shared";
import { Chart } from "./Chart";
import { Annual } from "./Annual";
import { Method } from "./Method";

function Summary({ state, results }: Display) {
  const c = state.common,
    idx = Math.min(10, c.endAge - c.age);
  const values = results.map((r) => amount(r.history[idx], "net", state.real));
  const diff = values[1] - values[0],
    winner = state.plans[diff > 0 ? 1 : 0].name;
  return (
    <>
      <article id="story">
        <strong>
          {c.age + idx}세에는{" "}
          {Math.round(Math.abs(diff))
            ? winner +
              " 계획의 순자산이 " +
              compact(Math.abs(diff)) +
              " 더 많아요."
            : "두 계획의 순자산이 만원 단위에서 같아요."}
        </strong>
        <div className="readout">
          {results.map((r, i) => {
            const h = r.history[idx],
              avg = (h.flow?.surplus ?? 0) / 12 / (state.real ? h.infl : 1);
            return (
              <div key={i}>
                <b style={{ color: COLORS[i] }}>{state.plans[i].name}</b>
                <br />월 {compact(Math.abs(avg))}
                {avg < 0 ? " 적자" : " 여유"} ·{" "}
                {r.firstDeficit === null
                  ? "계산 기간 중 자금 부족 없음"
                  : ageLabel(r.firstDeficit) + "부터 자금 부족"}
              </div>
            );
          })}
        </div>
        <small>
          월 금액은 직전 1년의 평균 소득에서 정기 지출과 대출 상환액을 뺀
          값이에요. 집값이 순자산에 포함돼도 당장 쓸 돈은 부족할 수 있어요.
        </small>
        <a href="#plans">두 계획의 조건 비교·수정하기 →</a>
      </article>
      <div id="metrics" className="metrics">
        {[...values, diff].map((v, i) => (
          <Paper
            key={i}
            className={"panel metric " + (i === 2 ? "metric-diff" : "")}
          >
            <div className="metric-label" style={{ color: COLORS[i] }}>
              {i === 2
                ? "순자산 차이 (두 번째 − 첫 번째)"
                : state.plans[i].name}
            </div>
            <div
              className={
                "metric-value " +
                (v < 0 ? "negative" : i === 2 ? "positive" : "")
              }
            >
              {big(v)}
              <span style={{ fontSize: ".55em" }}>원</span>
            </div>
            <div className="metric-note">
              {i === 2
                ? diff
                  ? winner + " 순자산 우위"
                  : "동일한 순자산"
                : c.age + idx + "세 예상 순자산"}
            </div>
          </Paper>
        ))}
      </div>
    </>
  );
}
function Comparison({ state, age, select, results }: Display) {
  const c = state.common,
    retire = state.plans[state.active].retire;
  const ages: [string, number][] = [
    ["10년 후", c.age + 10],
    ["은퇴 (" + retire + "세)", retire],
    ["종료 시점", c.endAge],
  ];
  return (
    <Paper className="panel comparison-panel">
      <div className="panel-heading">
        <div>
          <h2 id="compare-title">{age}세 자산 및 월 현금흐름</h2>
          <p className="muted small-text">
            해당 시점의 자산과 직전 1년 평균 현금흐름
          </p>
        </div>
      </div>
      <div className="quick-ages">
        {ages.map(([name, n]) => (
          <Button
            size="xs"
            key={name}
            variant={age === Math.min(n, c.endAge) ? "light" : "subtle"}
            onClick={() => select(clamp(n, c.age, c.endAge))}
          >
            {name}
          </Button>
        ))}
      </div>
      <div id="comparison">
        <div className="compare-grid">
          {results.map((r, i) => {
            const x = r.history[age - c.age],
              f = x.flow ?? r.months[0].flow!,
              z = state.real ? x.infl : 1;
            const divisor = (x.flow ? 12 : 1) * z;
            const rows: [string, number][] = [
              ["금융자산", x.liquid / z],
              ["임대 보증금", x.deposit / z],
              ["전세대출 잔액", x.leaseLoan / z],
              ["주택 가치", x.house / z],
              ["남은 주택 대출", x.debt / z],
              ["월 가구 소득", f.income / divisor],
              ["월 기본생활비", f.living / divisor],
              ["월 주거비", f.housing / divisor],
              ["월 양육비", f.child / divisor],
              ["월 전세대출 이자", f.leaseInterest / divisor],
              ["월 주택대출 상환액", f.loan / divisor],
              ["월 잉여자금", (f.surplus ?? f.cashflow ?? 0) / divisor],
            ];
            return (
              <div className="compare-card" key={i}>
                <h3 style={{ color: COLORS[i] }}>{state.plans[i].name}</h3>
                <div className="caption">순자산</div>
                <div className="compare-asset" style={{ color: COLORS[i] }}>
                  {compact(x.net / z)}
                </div>
                <div className="breakdown">
                  {rows.map(([label, v], j) => (
                    <div
                      key={label}
                      className={
                        "data-row " + (j === rows.length - 1 ? "surplus" : "")
                      }
                    >
                      <span>{label}</span>
                      <b className={v < 0 ? "negative" : ""}>{won(v)}</b>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Paper>
  );
}
function Events({ state, results }: Display) {
  return (
    <Paper className="panel timeline-panel">
      <div className="panel-heading">
        <h2>주요 인생 이벤트</h2>
      </div>
      <div id="timeline">
        <div className="timeline-grid">
          {results.map((r, i) => (
            <div key={i} className="timeline-list">
              <h3 style={{ color: COLORS[i] }}>{state.plans[i].name}</h3>
              {r.events
                .filter(
                  (e) =>
                    e.type !== "renew" ||
                    r.events.find((a) => a.type === "renew") === e,
                )
                .map((e, j) => (
                  <div className="event" key={j}>
                    <div className="event-age">{ageLabel(e.age)}</div>
                    <div>
                      <div className="event-title">
                        {e.type === "renew" ? "첫 임대차 갱신" : e.label}
                      </div>
                      <div className="event-detail">
                        {e.amount !== undefined && won(e.amount) + " · "}
                        {e.detail}
                      </div>
                    </div>
                  </div>
                ))}
              {!r.events.length && "설정된 주요 이벤트가 없습니다."}
            </div>
          ))}
        </div>
      </div>
    </Paper>
  );
}
export function Results({
  onReal,
  ...data
}: Display & { onReal: (v: boolean) => void }) {
  const { state, results } = data,
    c = state.common;
  return (
    <section className="results" id="results" aria-label="시뮬레이션 결과">
      <div className="results-head">
        <div>
          <h2>미래 자산 전망</h2>
          <p id="period-label" className="muted">
            {c.age}세부터 {c.endAge}세까지 · {c.endAge - c.age}년
          </p>
        </div>
        <SegmentedControl
          aria-label="금액 기준"
          data={[
            { value: "real", label: "오늘의 가치" },
            { value: "nominal", label: "미래 금액" },
          ]}
          value={state.real ? "real" : "nominal"}
          onChange={(v) => onReal(v === "real")}
        />
      </div>
      <Summary {...data} />
      <Chart {...data} />
      <div id="alerts" className="alerts" aria-live="polite">
        {c.leaseLoan > c.deposit && (
          <Alert color="orange">전세대출 잔액이 보증금보다 큽니다.</Alert>
        )}
        {results.map((r, i) => {
          const p = state.plans[i];
          return (
            <div key={i}>
              {r.firstDeficit !== null && (
                <Alert
                  color="orange"
                  title={
                    p.name +
                    " · " +
                    ageLabel(r.firstDeficit) +
                    "부터 금융자산 부족"
                  }
                >
                  최대 추가 필요 자금 {won(Math.abs(r.minLiquid))} (미래
                  명목금액, {ageLabel(r.minimumCashAge)}).{" "}
                  {(r.purchaseLiquidity ?? 0) < 0 &&
                    "주택 구매 직후 자금이 부족합니다. "}
                  부족액은 자동 대출 없이 누적합니다.
                </Alert>
              )}
              {p.home && p.buyAge >= c.endAge && (
                <Alert color="orange">
                  {p.name} · 주택 구매 시점이 계산 범위 밖입니다.
                </Alert>
              )}
            </div>
          );
        })}
      </div>
      <Comparison {...data} />
      <Events {...data} />
      <Annual {...data} />
      <Method />
    </section>
  );
}
