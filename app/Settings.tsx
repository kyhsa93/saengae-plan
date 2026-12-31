import { useRef, useState } from "react";
import { Button, Checkbox, Paper, Switch, TextInput } from "@mantine/core";
import { type State, normalize } from "./model";
import {
  type Values,
  commonGroups,
  planGroups,
  tips,
  fields,
  won,
  compact,
  COLORS,
} from "./shared";

type FormFields = {
  scope: "draft" | "common" | "plan";
  values: Values;
  age: number;
  change: (key: string, value: number | "") => void;
  suggested?: Set<string>;
};
function MoneyField({
  scope,
  values,
  change,
  age,
  suggested,
  name,
}: FormFields & { name: string }) {
  const f = fields.find((x) => x.k === name)!;
  const [editing, setEditing] = useState<string | null>(null);
  const id = scope + "-" + name;
  const min = ["buyAge", "birthAge", "carAge", "breakAge", "retire"].includes(
    name,
  )
    ? age
    : name === "endAge"
      ? age + 1
      : f.min;
  const max =
    scope === "draft" && name === "leaseLoan" ? Number(values.deposit) : f.max;
  const label =
    name === "rent" && values.legacyRent ? "기존 월 주거비" : f.label;
  return (
    <div
      className={
        "field " +
        (f.full ? "full " : "") +
        (suggested?.has(name) ? "suggested" : "")
      }
    >
      <TextInput
        id={id}
        type="number"
        label={label}
        min={min}
        max={max}
        step={f.step >= 5 ? "any" : f.step}
        required={scope === "draft"}
        withAsterisk={false}
        inputMode="decimal"
        rightSection={f.unit}
        rightSectionWidth={42}
        rightSectionPointerEvents="none"
        disabled={name === "rentGrowth" && Boolean(values.legacyRent)}
        value={editing ?? String(values[name])}
        onChange={(e) => {
          const text = e.currentTarget.value;
          setEditing(text);
          if (text === "") {
            if (scope === "draft") change(name, "");
            return;
          }
          const n = Number(text);
          if (
            Number.isFinite(n) &&
            (scope === "draft" || e.currentTarget.validity.valid)
          )
            change(name, n);
        }}
        onBlur={(e) => {
          if (scope !== "draft" && editing && !e.currentTarget.validity.valid)
            change(name, +editing);
          setEditing(null);
        }}
        onInvalid={(e) => {
          const parent = e.currentTarget.closest("details");
          if (parent) parent.open = true;
        }}
      />
      {tips[name] && (
        <details className="tip">
          <summary>입력 도움말</summary>
          {tips[name]}
          {name === "inflation" && (
            <div>
              10년 뒤 월 생활비{" "}
              {compact(
                Number(values.living) *
                  (1 + Number(values.inflation) / 100) ** 10,
              )}
            </div>
          )}
          {name === "ltv" && (
            <div>
              현재 시세 기준 대출{" "}
              {compact((Number(values.housePrice) * Number(values.ltv)) / 100)}
            </div>
          )}
        </details>
      )}
    </div>
  );
}
export function Fields({ names, ...props }: FormFields & { names: string[] }) {
  return (
    <>
      {names.map((name) => (
        <MoneyField {...props} key={name} name={name} />
      ))}
    </>
  );
}
type Props = {
  state: State;
  demo: boolean;
  update: (s: State) => void;
  load: (s: State) => void;
  notify: (s: string) => void;
};
export function Settings({ state, demo, update, load, notify }: Props) {
  const c = state.common,
    index = state.active,
    p = state.plans[index];
  const file = useRef<HTMLInputElement>(null);
  function common(key: string, value: number | boolean | "") {
    update(normalize({ ...state, common: { ...c, [key]: value } }));
  }
  function plan(key: string, value: number | boolean | string) {
    update(
      normalize({
        ...state,
        plans: state.plans.map((v, i) =>
          i === index ? { ...p, [key]: value } : v,
        ),
      }),
    );
  }
  function copy() {
    if (!confirm("현재 계획을 다른 계획의 설정으로 교체할까요?")) return;
    const plans = state.plans.slice();
    plans[index] = { ...plans[1 - index], name: p.name };
    update({ ...state, plans });
    notify("계획 설정을 복사했습니다.");
  }
  async function restore(f: File) {
    try {
      if (f.size > 1e6) throw Error();
      const data = JSON.parse(await f.text());
      if (
        data?.version !== 1 ||
        !data.common ||
        !Array.isArray(data.plans) ||
        data.plans.length !== 2
      )
        throw Error();
      if (confirm("저장한 계획으로 기존 내 계획을 교체할까요?"))
        load(normalize(data));
    } catch {
      notify("올바른 생애계 JSON 파일을 선택해 주세요.");
    }
  }
  return (
    <aside className="settings" id="settings">
      <Paper className="panel settings-panel">
        <div className="panel-heading">
          <h2>현재 우리 가족</h2>
          <span className="muted small-text">두 계획 공통</span>
        </div>
        <div className="sample-note">
          {demo ? "예시 체험 중 · 저장 안 함" : "내 계획"} / 만원 단위로
          입력하면 두 계획을 다시 계산해요.
        </div>
        <div id="common-fields">
          {commonGroups.map((group, i) => (
            <details
              className="form-section"
              key={group.title}
              open={group.open || (i === 2 && c.childCount > 0)}
            >
              <summary id={i === 3 ? "lease-summary" : undefined}>
                {group.title}
                {i === 3 && (
                  <small>
                    보증금{" "}
                    {c.depositGrowth
                      ? c.renewYears + "년마다 +" + c.depositGrowth + "%"
                      : "고정"}{" "}
                    · 월세{" "}
                    {c.legacyRent
                      ? "물가 연동"
                      : c.rentGrowth
                        ? "갱신당 +" + c.rentGrowth + "%"
                        : "고정"}
                  </small>
                )}
              </summary>
              <div className="fields">
                <Fields
                  scope="common"
                  names={group.fields.map((f) => f.k)}
                  values={c}
                  age={c.age}
                  change={common}
                />
                {i === 3 && (
                  <>
                    <Checkbox
                      className="field-help"
                      id="legacy-rent"
                      label="월세에 물가상승률 적용 (기존 계산 방식)"
                      checked={c.legacyRent}
                      onChange={(e) =>
                        common("legacyRent", e.currentTarget.checked)
                      }
                    />
                    <div id="lease-preview" className="field-help">
                      {c.nextRenew}개월 뒤 추가 보증금{" "}
                      {won((c.deposit * c.depositGrowth) / 100)} · 월 전세대출
                      이자 {won((c.leaseLoan * c.leaseRate) / 1200)}
                      {c.legacyRent &&
                        " · 월세와 관리비를 분리하고 체크를 해제하면 갱신당 월세 상승률이 적용됩니다."}
                    </div>
                  </>
                )}
                <div className="field-help">{group.help}</div>
              </div>
            </details>
          ))}
        </div>
      </Paper>
      <Paper className="panel settings-panel plan-panel" id="plans">
        <div className="panel-heading">
          <h2>앞으로의 계획</h2>
        </div>
        <div className="sample-note">
          수정할 계획을 선택하세요. 한쪽 조건만 바꾸면 선택에 따른 차이를 볼 수
          있어요.
        </div>
        <div className="plan-tabs" id="plan-tabs">
          {state.plans.map((v, i) => (
            <button
              key={i}
              data-plan={i}
              aria-pressed={i === index}
              className={i === index ? "active" : ""}
              onClick={() => update({ ...state, active: i })}
            >
              <i className="plan-dot" style={{ background: COLORS[i] }} />
              {v.name}
            </button>
          ))}
        </div>
        <div key={index} id="plan-fields">
          <TextInput
            className="plan-name"
            id="plan-name"
            label="계획 이름"
            maxLength={32}
            defaultValue={p.name}
            onChange={(e) => {
              if (e.target.value.trim()) plan("name", e.target.value);
            }}
            onBlur={(e) => (e.target.value = p.name)}
          />
          {planGroups.map((g) => {
            const toggle = g.toggle,
              enabled = !toggle || Boolean(p[toggle]);
            return (
              <details
                className="form-section"
                key={g.title}
                open={g.open || enabled}
              >
                <summary>{g.title}</summary>
                <div className="fields">
                  {toggle && (
                    <Switch
                      className="toggle-row"
                      id={"plan-" + toggle}
                      label={g.toggleLabel}
                      labelPosition="left"
                      checked={enabled}
                      onChange={(e) => plan(toggle, e.currentTarget.checked)}
                    />
                  )}
                  {enabled && (
                    <>
                      <Fields
                        scope="plan"
                        names={g.fields.map((f) => f.k)}
                        values={p}
                        age={c.age}
                        change={plan}
                      />
                      <div className="field-help">{g.help}</div>
                    </>
                  )}
                </div>
              </details>
            );
          })}
        </div>
        <div className="plan-footer">
          <Button fullWidth id="copy-plan" variant="outline" onClick={copy}>
            다른 계획에서 설정 복사
          </Button>
        </div>
      </Paper>
      <Paper className="panel compact source-buttons">
        <Button
          fullWidth
          variant="light"
          id="import-btn"
          onClick={() => file.current?.click()}
        >
          저장한 데이터 불러오기
        </Button>
        <input
          hidden
          type="file"
          ref={file}
          id="import-file"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) restore(f);
            e.target.value = "";
          }}
        />
      </Paper>
    </aside>
  );
}
