import { useEffect, useRef, useState, type MouseEvent } from "react";
import {
  type Display,
  type Snapshot,
  amount,
  fmt,
  fmt1,
  compact,
  COLORS,
} from "./shared";
import { clamp } from "./model";
import { Button, Paper } from "@mantine/core";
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

export function Chart({ state, results, age: selectedAge, select }: Display) {
  const [view, setView] = useState<"net" | "liquid">("net");
  const [hover, setHover] = useState<{ age: number; left: number } | null>(
    null,
  );
  const ref = useRef<HTMLCanvasElement>(null);
  const geometry = useRef<{ l: number; w: number } | null>(null);
  const value = (x: Snapshot) => amount(x, view, state.real);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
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
      geometry.current = { l, w };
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

    const observer = new ResizeObserver(drawChart);
    observer.observe(canvas);
    drawChart();
    return () => observer.disconnect();
  }, [state, results, selectedAge, view]);
  function canvasAge(e: MouseEvent<HTMLCanvasElement>) {
    const chartGeom = geometry.current,
      canvas = e.currentTarget;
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
  const c = state.common;
  return (
    <Paper className="panel chart-panel" id="trend">
      <div className="panel-heading chart-heading">
        <div>
          <h2>나이별 {view === "net" ? "순자산" : "금융자산"} 변화</h2>
          <p id="chart-sub" className="muted small-text">
            {state.real ? "현재 가치" : "미래 금액"} 기준 ·{" "}
            {view === "net"
              ? "금융자산 + 보증금 + 주택 − 대출"
              : "보증금·주택을 제외한 금융자산"}
          </p>
        </div>
        <div className="chart-actions">
          {(["net", "liquid"] as const).map((k) => (
            <Button
              key={k}
              id={k === "net" ? "net-view" : "cash-view"}
              size="xs"
              variant={view === k ? "light" : "subtle"}
              aria-pressed={view === k}
              onClick={() => setView(k)}
            >
              {k === "net" ? "순자산" : "금융자산"}
            </Button>
          ))}
        </div>
      </div>
      <div id="legend" className="legend">
        {state.plans.map((p, i) => (
          <span key={i}>
            <i style={{ background: COLORS[i] }} />
            {p.name}
          </span>
        ))}
      </div>
      <div className="chart-wrap">
        <canvas
          id="asset-chart"
          ref={ref}
          role="img"
          aria-label="두 계획의 나이별 자산 비교 그래프"
          onClick={(e) => select(canvasAge(e))}
          onPointerLeave={() => setHover(null)}
          onPointerMove={(e) => {
            if (e.pointerType !== "touch")
              setHover({
                age: canvasAge(e),
                left: Math.max(
                  0,
                  Math.min(
                    e.nativeEvent.offsetX + 10,
                    e.currentTarget.clientWidth - 200,
                  ),
                ),
              });
          }}
        />
        {hover && hover.age >= c.age && hover.age <= c.endAge && (
          <div className="chart-tooltip" style={{ left: hover.left, top: 5 }}>
            <b>
              {hover.age}세 · {state.real ? "현재 가치" : "미래 금액"}
            </b>
            {results.map((r, i) => (
              <div key={i}>
                {state.plans[i].name}
                <strong>{compact(value(r.history[hover.age - c.age]))}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="chart-foot">
        <span>
          아래쪽 색 막대는 보증금·월세가 오른 시점입니다. 그래프에서 나이를
          선택하세요.
        </span>
        <div className="age-select">
          <label htmlFor="age-range">나이</label>
          <input
            id="age-range"
            type="range"
            min={c.age}
            max={c.endAge}
            value={selectedAge}
            onChange={(e) => select(+e.target.value)}
          />
          <strong id="age-selected">{selectedAge}세</strong>
        </div>
      </div>
    </Paper>
  );
}
