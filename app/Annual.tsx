import { useMemo } from "react";
import type { Display, Snapshot } from "./shared";
import { fmt, amount as asset, download } from "./shared";
import { Button, Paper, Table } from "@mantine/core";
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
function csvcell(v: unknown) {
  let s = String(v ?? "");
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
export function Annual({ state, results, age, select }: Display) {
  const amount = (x: Snapshot, key: Parameters<typeof asset>[1]) =>
    asset(x, key, state.real);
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
  function exportCSV() {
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
            ["net", "liquid", "deposit", "house", "debt", "leaseLoan"] as const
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
  }
  const history = results[0].history;
  const desktopTable = useMemo(
    () => (
      <div className="table-wrap">
        <Table id="annual-table" highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th rowSpan={2}>나이</Table.Th>
              {state.plans.map((p, i) => (
                <Table.Th key={i} colSpan={annualLabels.length}>
                  {p.name}
                </Table.Th>
              ))}
            </Table.Tr>
            <Table.Tr>
              {annualLabels.concat(annualLabels).map((label, i) => (
                <Table.Th key={i}>{label}</Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {history.map((x, index) => (
              <Table.Tr key={x.age}>
                <Table.Td>{x.age}세</Table.Td>
                {results
                  .flatMap((r) => annualValues(r.history[index]))
                  .map((n, i) => (
                    <Table.Td key={i}>{n}</Table.Td>
                  ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </div>
    ),
    [results, state.real, state.plans],
  );
  const rows = results.map((r) =>
    annualValues(r.history[age - state.common.age]),
  );
  return (
    <Paper className="panel table-panel">
      <details id="annual-details">
        <summary>
          <div>
            <h2>연도별 상세 데이터</h2>
            <p className="muted small-text">
              자산, 대출, 소득 및 지출의 연도별 추이 · 만원
            </p>
          </div>
          <span className="details-chevron">⌄</span>
        </summary>
        <div className="table-actions">
          <Button id="csv" size="xs" variant="outline" onClick={exportCSV}>
            CSV 다운로드
          </Button>
        </div>
        <div className="annual-mobile">
          <div className="year-picker">
            <Button
              id="year-prev"
              aria-label="이전 나이"
              variant="light"
              disabled={age === state.common.age}
              onClick={() => select(age - 1)}
            >
              −
            </Button>
            <select
              id="year-age"
              aria-label="상세 데이터 나이"
              value={age}
              onChange={(e) => select(+e.target.value)}
            >
              {history.map((x) => (
                <option key={x.age} value={x.age}>
                  {x.age}세
                </option>
              ))}
            </select>
            <Button
              id="year-next"
              aria-label="다음 나이"
              variant="light"
              disabled={age === state.common.endAge}
              onClick={() => select(age + 1)}
            >
              +
            </Button>
          </div>
          <div id="annual-summary">
            <Table
              data={{
                head: ["단위 만원", ...state.plans.map((p) => p.name)],
                body: annualLabels.map((label, k) => [
                  label,
                  ...rows.map((r) => r[k]),
                ]),
              }}
            />
          </div>
        </div>
        {desktopTable}
      </details>
    </Paper>
  );
}
