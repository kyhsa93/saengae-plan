"use client";
import { InstallButton } from "./Pwa";
import { basePath } from "./seo";
import { useEffect, useMemo, useState } from "react";
import { Button, Notification } from "@mantine/core";
import { type State, defaultState, normalize, simulate, clamp } from "./model";
import { download, STORAGE } from "./shared";
import { Settings } from "./Settings";
import { Wizard } from "./Wizard";
import { Results } from "./Results";
import { Navigation } from "./Navigation";

function Header({
  state,
  status,
  reset,
  demo,
}: {
  state: State;
  status: string;
  reset: () => void;
  demo: boolean;
}) {
  return (
    <header className="topbar" id="home">
      <div className="top-inner">
        <a className="brand" href="#home" aria-label="생애계 홈">
          <span className="brand-icon">
            <i />
            <i />
            <i />
          </span>
          <span>생애계</span>
          <span className="brand-sub">life plan</span>
        </a>
        <div className="top-actions">
          <span className="save-status" id="save-status">
            {demo ? "예시 · 저장 안 함" : status}
          </span>
          <Button
            id="export"
            variant="outline"
            size="xs"
            onClick={() =>
              download(
                "생애계-재무계획.json",
                JSON.stringify(state, null, 2),
                "application/json",
              )
            }
          >
            데이터 내보내기
          </Button>
          <Button id="reset" variant="subtle" size="xs" onClick={reset}>
            {demo ? "예시 초기화" : "초기화"}
          </Button>
        </div>
      </div>
    </header>
  );
}
function jump(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
}
export default function Simulator() {
  const [sample, setSample] = useState(defaultState),
    [personal, setPersonal] = useState<State | null>(null);
  const [demo, setDemo] = useState(true),
    [status, setStatus] = useState("저장된 계획");
  const [dialog, setDialog] = useState<"guide" | "setup" | null>(null),
    [notice, notify] = useState("");
  const [selected, select] = useState(45),
    [revision, remount] = useState(0);
  const state = demo ? sample : personal!,
    { common, plans } = state;
  const results = useMemo(
    () => plans.map((p) => simulate(common, p)),
    [common, plans],
  );
  const age = clamp(selected, common.age, common.endAge);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (!raw) return;
      const saved = normalize(JSON.parse(raw));
      setPersonal(saved);
      setDemo(false);
      select(saved.common.age + 10);
      remount((n) => n + 1);
    } catch {
      notify("저장된 계획을 읽을 수 없습니다.");
    }
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => notify(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);
  function save(next: State) {
    setPersonal(next);
    try {
      localStorage.setItem(STORAGE, JSON.stringify(next));
      setStatus("이 기기에 저장됨");
    } catch {
      setStatus("저장 불가 · 내보내기 권장");
      notify("저장할 수 없어 데이터 내보내기를 권장합니다.");
    }
  }
  function update(next: State) {
    if (demo) setSample(next);
    else save(next);
  }
  function load(next: State, custom = false) {
    save(next);
    setDemo(false);
    select(next.common.age + 10);
    remount((n) => n + 1);
    setDialog(null);
    jump(custom ? "plans" : "results");
  }
  function reset() {
    if (
      !confirm(
        demo
          ? "예시를 처음 상태로 되돌릴까요?"
          : "저장된 내 계획을 삭제하고 예시로 돌아갈까요?",
      )
    )
      return;
    if (!demo) {
      try {
        localStorage.removeItem(STORAGE);
        setPersonal(null);
      } catch {
        notify("저장된 정보를 지울 수 없습니다.");
        return;
      }
    }
    setDemo(true);
    setSample(defaultState());
    select(45);
    remount((n) => n + 1);
    notify("예시 값으로 초기화했습니다.");
  }
  return (
    <>
      <Header state={state} status={status} reset={reset} demo={demo} />
      <main className="shell">
        <section className="intro">
          <div>
            <div className="eyebrow" id="mode">
              {demo
                ? "예시 체험 · 변경 내용은 저장되지 않아요"
                : "내 계획 · 두 가지 선택 비교"}
            </div>
            <h1 id="welcome">
              {demo
                ? "우리 가족의 미래 자산 시뮬레이터"
                : "우리 가족의 두 가지 미래"}
            </h1>
            <p id="lead">
              {demo
                ? "전세·월세를 유지할 때와 집을 살 때, 10년 뒤 순자산은 얼마나 달라질까요? 소득과 지출을 입력해 출산, 외벌이, 은퇴 시점에 따른 월 현금흐름도 비교해 보세요."
                : "같은 자산과 소득에서 출발합니다. 계획별로 조건을 하나씩 바꾸고 결과를 비교해 보세요."}
            </p>
            <a className="guide-link" href={basePath + "/guide/"}>
              전세 유지와 주택 구매 비교 방법 →
            </a>
            <div className="actions">
              <Button
                id="start"
                onClick={() => {
                  if (demo && personal) {
                    setDemo(false);
                    select(personal.common.age + 10);
                    jump("results");
                  } else setDialog("setup");
                }}
              >
                {personal
                  ? demo
                    ? "내 계획으로 돌아가기"
                    : "새 계획 만들기"
                  : "내 정보로 시작하기"}
              </Button>
              <Button
                id="demo"
                variant="outline"
                onClick={() => {
                  if (!demo) {
                    setSample(defaultState());
                    setDemo(true);
                    select(45);
                  }
                  jump("results");
                }}
              >
                {demo ? "예시 결과 보기" : "예시로 체험하기"}
              </Button>
              <Button
                id="guide"
                variant="subtle"
                onClick={() => setDialog("guide")}
              >
                사용 방법
              </Button>
              <InstallButton />
            </div>
          </div>
          <div className="intro-note">⌾ 이 브라우저에서 계산하고 저장해요</div>
        </section>
        {dialog && (
          <Wizard
            guide={dialog === "guide"}
            close={() => setDialog(null)}
            finish={(next, custom) => {
              if (
                !personal ||
                confirm("저장된 내 계획을 새 계획으로 교체할까요?")
              )
                load(next, custom);
            }}
          />
        )}
        <div className="workspace">
          <Settings
            key={String(demo) + revision}
            state={state}
            demo={demo}
            update={update}
            load={load}
            notify={notify}
          />
          <Results
            key={"results" + demo + revision}
            state={state}
            results={results}
            age={age}
            select={select}
            onReal={(real) => update({ ...state, real })}
          />
        </div>
      </main>
      <Navigation key={"nav" + demo + revision} />
      {notice && (
        <Notification role="status" id="toast" onClose={() => notify("")}>
          {notice}
        </Notification>
      )}
    </>
  );
}
