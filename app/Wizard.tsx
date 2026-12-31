import { useState, useRef, useEffect } from "react";
import { Button, Progress, Radio, Alert } from "@mantine/core";
import { defaultState, normalize, type State } from "./model";
import { choices, planGroups, won, type Values } from "./shared";
import { Fields } from "./Settings";
const titles = [
  "우리 가족의 출발점",
  "한 달에 얼마가 남나요?",
  "어떤 선택을 비교할까요?",
  "두 계획의 차이를 확인하세요",
];
function Guide() {
  return (
    <ol>
      <li>
        <b>출발점 입력</b>
        <br />두 계획에 같은 자산과 소득을 적용해요. 금액은 만원 단위이며
        전세·월세 가구를 가정해요.
      </li>
      <li>
        <b>선택 하나 바꾸기</b>
        <br />
        ‘앞으로의 계획’에서 두 번째 탭을 선택하고 주택 구매를 켜거나 꺼 보세요.
        임대차 갱신과 전세대출은 ‘현재 우리 가족’에서 조정하세요.
      </li>
      <li>
        <b>결과 읽기</b>
        <br />
        순자산은 금융자산과 보증금, 집값을 더하고 대출을 뺀 값이에요. 그래프에서
        나이를 선택해 월 지출을 비교하세요. ‘오늘의 가치’는 물가 상승을 반영한
        지금의 구매력이에요.
      </li>
      <li>
        <b>저장과 삭제</b>
        <br />
        예시는 저장되지 않아요. 내 계획은 현재 브라우저에 남아요. 공용
        기기에서는 내 계획에서 초기화하세요. 기기를 옮길 때는 내보낸 JSON을
        불러오세요.
      </li>
    </ol>
  );
}
export function Wizard({
  guide,
  close,
  finish,
}: {
  guide: boolean;
  close: () => void;
  finish: (s: State, custom: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(guide ? -1 : 0),
    [choice, setChoice] = useState("home"),
    [error, setError] = useState("");
  const [draft, setDraft] = useState(() => {
    const d = defaultState();
    Object.assign(d.common, {
      childCount: 0,
      childAge: 0,
      income2: 0,
      management: 0,
    });
    return d;
  });
  const [empty, setEmpty] = useState(
    new Set(["age", "liquid", "deposit", "income1", "living", "rent"]),
  );
  const [suggested, setSuggested] = useState(
    () =>
      new Set([
        "childCost",
        "childEnd",
        "renewYears",
        "nextRenew",
        "leaseRate",
        "depositGrowth",
        "rentGrowth",
        "pension",
        "retirementLiving",
        "endAge",
        "inflation",
        "salaryGrowth",
        "returnRate",
        "houseGrowth",
        ...planGroups.flatMap((g) => g.fields.map((f) => f.k)),
      ]),
  );
  const c = draft.common,
    p = draft.plans[1];
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    ref.current!.scrollTop = 0;
    ref
      .current!.querySelector<HTMLElement>("h2")
      ?.focus({ preventScroll: true });
  }, [step]);
  function change(k: string, v: number | "") {
    setError("");
    const blank = new Set(empty);
    if (v === "") blank.add(k);
    else blank.delete(k);
    setEmpty(blank);
    const touched = new Set(suggested);
    touched.delete(k);
    setSuggested(touched);
    const next = structuredClone(draft);
    const target: Values = k in c ? next.common : next.plans[1];
    target[k] = Number(v);
    setDraft(next);
  }
  function inputs(keys: string[]) {
    const values: Values = { ...p, ...c };
    for (const key of empty) values[key] = "";
    return (
      <div className="fields">
        <Fields
          names={keys}
          age={c.age}
          values={values}
          scope="draft"
          change={change}
          suggested={suggested}
        />
      </div>
    );
  }
  function next() {
    if (guide) return close();
    setError("");
    if (step === 2) {
      if (choice === "careerBreak" && !c.income2)
        return setError(
          "외벌이를 비교하려면 이전 단계에서 두 번째 소득을 입력하세요.",
        );
      const next = normalize(draft),
        [base, other] = next.plans;
      base.retire = Math.max(65, c.age + 5);
      Object.assign(other, {
        home: choice === "home",
        extraChild: choice === "extraChild",
        careerBreak: choice === "careerBreak",
        car: choice === "car",
        name: choices.find((row) => row[0] === choice)![1],
        retire:
          choice === "retire"
            ? suggested.has("retire")
              ? Math.max(55, c.age + 1)
              : other.retire
            : base.retire,
      });
      setDraft(next);
    }
    if (step === 3) {
      const when: Record<string, number> = {
        home: p.buyAge,
        extraChild: p.birthAge,
        car: p.carAge,
        careerBreak: p.breakAge,
        retire: p.retire,
      };
      if (
        when[choice] >= c.endAge ||
        (choice === "careerBreak" && p.breakAge >= p.retire)
      )
        return setError("계산 종료 또는 은퇴 전에 설정하세요.");
      return finish(normalize(draft), choice === "custom");
    }
    setStep(step + 1);
  }
  const income = c.income1 + c.income2,
    interest = (c.leaseLoan * c.leaseRate) / 1200;
  const costs =
    c.living +
    c.rent +
    c.management +
    interest +
    (c.childAge < c.childEnd ? c.childCount * c.childCost : 0);
  return (
    <dialog ref={ref} id="wizard" aria-labelledby="step-title" onCancel={close}>
      <form
        id="setup"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <div className="steps">
          <strong>
            {guide
              ? "생애계 사용 방법"
              : step +
                1 +
                " / 4 · " +
                ["가족과 자산", "월 수입과 지출", "계획 선택", "조건 확인"][
                  step
                ]}
          </strong>
          <Button
            variant="subtle"
            id="close-wizard"
            type="button"
            onClick={close}
          >
            닫기 ×
          </Button>
        </div>
        {!guide && (
          <Progress
            value={25 * (step + 1)}
            size="sm"
            mb="md"
            aria-label="설정 진행률"
          />
        )}
        <h2 tabIndex={-1} id="step-title">
          {titles[step] ?? "두 계획을 비교하는 방법"}
        </h2>
        <div id="step-body" key={step}>
          {guide && <Guide />}
          {step === 0 && (
            <>
              <p>
                전세·월세 가구를 기준으로 계산해요. 보유 주택과 전세대출 외 기존
                대출은 제외합니다. 금액은 만원 단위로, 없다면 0을 입력하세요.
              </p>
              {inputs([
                "age",
                "childCount",
                ...(c.childCount ? ["childAge"] : []),
                "liquid",
                "deposit",
              ])}
            </>
          )}
          {step === 1 && (
            <>
              <p>
                세후 월 소득과 지출을 만원 단위로 입력하세요. 기본생활비에서
                주거비와 양육비는 빼 주세요. 전세는 월세에 0을 입력하세요.
              </p>
              {inputs([
                "income1",
                "income2",
                "living",
                "rent",
                "management",
                "leaseLoan",
                ...(c.childCount ? ["childCost", "childEnd"] : []),
              ])}
              <details id="lease-settings">
                <summary>임대차 갱신과 대출 금리</summary>
                <p>
                  변동이 없으면 상승률을 0%로 설정하세요. 관리비는 물가에 따라
                  오릅니다.
                </p>
                {inputs([
                  "nextRenew",
                  "renewYears",
                  "depositGrowth",
                  "rentGrowth",
                  "leaseRate",
                ])}
              </details>
              <div id="renewal">
                {c.nextRenew}개월 뒤부터 {c.renewYears}년마다 갱신 · 첫 추가
                보증금 {won((c.deposit * c.depositGrowth) / 100)} · 갱신 후 월세{" "}
                {won(c.rent * (1 + c.rentGrowth / 100))} · 현재 월 이자{" "}
                {won(interest)}
              </div>
              <div id="balance" aria-live="polite">
                {["income1", "living", "rent"].some((k) => empty.has(k))
                  ? "입력하면 월 수지를 계산해요."
                  : "월 소득 " +
                    won(income) +
                    " − 지출 " +
                    won(costs) +
                    " = " +
                    won(income - costs) +
                    " · 연간 " +
                    won((income - costs) * 12)}
              </div>
            </>
          )}
          {step === 2 && (
            <>
              <p>
                첫 번째 계획은 현재 생활을 유지해요. 두 번째 계획에서 바꿀
                조건을 선택하세요.
              </p>
              <div className="templates">
                {choices.map(([k, title, description]) => (
                  <Radio
                    key={k}
                    value={k}
                    name="choice"
                    label={title}
                    description={description}
                    checked={choice === k}
                    onChange={() => {
                      setChoice(k);
                      setError("");
                    }}
                  />
                ))}
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <p>
                ① 현상 유지 · {draft.plans[0].retire}세 은퇴
                <br />② {p.name} ·{" "}
                {choice === "custom"
                  ? "결과 화면에서 계획별로 직접 수정하세요."
                  : "예시 조건을 원하는 값으로 바꾸세요."}
              </p>
              {inputs(
                choice === "retire"
                  ? ["retire"]
                  : (planGroups
                      .find((g) => g.toggle === choice)
                      ?.fields.map((f) => f.k) ?? []),
              )}
              {choice === "extraChild" &&
                !c.childCount &&
                inputs(["childCost", "childEnd"])}
              <details className="assumptions">
                <summary>공통 가정 확인 및 수정 · {c.endAge}세까지</summary>
                {inputs([
                  "endAge",
                  "pension",
                  "retirementLiving",
                  "inflation",
                  "salaryGrowth",
                  "returnRate",
                  "houseGrowth",
                ])}
              </details>
              <p>
                은퇴 후 생활비·연금과 경제 전망은 예시 가정입니다. 결과를 열면
                이 브라우저에 저장됩니다.
              </p>
            </>
          )}
          {error && <Alert color="orange">{error}</Alert>}
        </div>
        <div className="actions">
          {step > 0 && (
            <Button
              type="button"
              variant="outline"
              id="prev"
              onClick={() => {
                setError("");
                setStep(step - 1);
              }}
            >
              이전
            </Button>
          )}
          <Button id="next" type="submit">
            {guide ? "알겠어요" : step === 3 ? "결과 비교하기" : "다음 →"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
