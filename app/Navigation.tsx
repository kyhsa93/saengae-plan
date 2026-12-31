import { useEffect, useState } from "react";
export function Navigation() {
  const [current, setCurrent] = useState("home");
  useEffect(() => {
    const sections = ["home", "results", "trend", "settings", "plans"].map(
      (id) => document.getElementById(id)!,
    );
    function update() {
      setCurrent(
        sections
          .filter(
            (el) =>
              el.getBoundingClientRect().top <= Math.min(150, innerHeight / 4),
          )
          .at(-1)?.id ?? "home",
      );
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return (
    <>
      <nav className="phone-nav" aria-label="화면 바로가기">
        <a
          href="#home"
          aria-current={current === "home" ? "location" : undefined}
        >
          <svg viewBox="0 0 24 24">
            <path d="M3 10 12 3 21 10V21H15V14H9V21H3Z" />
          </svg>
          홈
        </a>
        <a
          href="#results"
          aria-current={current === "results" ? "location" : undefined}
        >
          <svg viewBox="0 0 24 24">
            <path d="M4 3V21H21M9 16V11M14 16V5M19 16V8" />
          </svg>
          결과
        </a>
        <a
          href="#trend"
          aria-current={current === "trend" ? "location" : undefined}
        >
          <svg viewBox="0 0 24 24">
            <path d="M3 18 10 10 14 14 21 5M15 5H21V11" />
          </svg>
          그래프
        </a>
        <a
          href="#settings"
          aria-current={current === "settings" ? "location" : undefined}
        >
          <svg viewBox="0 0 24 24">
            <path d="M4 20 5 15 17 3 21 7 9 19ZM14 6 18 10M14 20H21" />
          </svg>
          기본 정보
        </a>
        <a
          href="#plans"
          aria-current={current === "plans" ? "location" : undefined}
        >
          <svg viewBox="0 0 24 24">
            <path d="M12 21V15L5 8V3M2 6 5 3 8 6M12 15 19 8V3M16 6 19 3 22 6" />
          </svg>
          계획 수정
        </a>
      </nav>
      <footer>
        <span className="footer-brand">생애계</span>
        <span>상시 실행 서버 없이, 브라우저에서 계산합니다.</span>
      </footer>
    </>
  );
}
