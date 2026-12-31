"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Button, Modal } from "@mantine/core";
import { basePath } from "./seo";

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
const OpenInstall = createContext<null | (() => void)>(null);

export function InstallButton() {
  const open = useContext(OpenInstall);
  return open ? (
    <Button
      id="install-app"
      variant="light"
      onClick={open}
      leftSection={
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
        </svg>
      }
    >
      앱 설치
    </Button>
  ) : null;
}

export function Pwa({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState(true);
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [help, setHelp] = useState(false);
  const [offline, setOffline] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [apple, setApple] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [later, setLater] = useState(false);

  useEffect(() => {
    const display = window.matchMedia("(display-mode: standalone)");
    const nav = navigator as Navigator & { standalone?: boolean };
    const sync = () => setInstalled(display.matches || Boolean(nav.standalone));
    sync();
    setApple(
      /iPad|iPhone|iPod/.test(nav.userAgent) ||
        (nav.platform === "MacIntel" && nav.maxTouchPoints > 1),
    );
    const controller = new AbortController();
    const { signal } = controller;
    let registration: ServiceWorkerRegistration | undefined;
    const connection = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine) registration?.update().catch(() => {});
    };
    connection();
    window.addEventListener("offline", connection, { signal });
    window.addEventListener("online", connection, { signal });
    display.addEventListener("change", sync, { signal });
    window.addEventListener(
      "beforeinstallprompt",
      (event) => {
        event.preventDefault();
        setPrompt(event as InstallEvent);
      },
      { signal },
    );
    window.addEventListener(
      "appinstalled",
      () => {
        setInstalled(true);
        setPrompt(null);
        setHelp(false);
      },
      { signal },
    );
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const sw = navigator.serviceWorker;
      sw.ready.then((reg) => {
        if (!signal.aborted && reg.scope === location.origin + basePath + "/")
          setReady(true);
      });
      sw.register(basePath + "/sw.js", {
        scope: basePath + "/",
        updateViaCache: "none",
      })
        .then((reg) => {
          if (signal.aborted) return;
          registration = reg;
          function inspect() {
            const next = reg.installing;
            if (reg.waiting && reg.active) setWaiting(reg.waiting);
            next?.addEventListener(
              "statechange",
              () => {
                if (next.state === "installed" && reg.active) setWaiting(next);
                if (next.state === "redundant" && !reg.active) setFailed(true);
              },
              { signal },
            );
          }
          inspect();
          reg.addEventListener("updatefound", inspect, { signal });
          let lastCheck = Date.now();
          document.addEventListener(
            "visibilitychange",
            () => {
              if (
                !document.hidden &&
                navigator.onLine &&
                Date.now() - lastCheck > 3600000
              ) {
                lastCheck = Date.now();
                reg.update().catch(() => {});
              }
            },
            { signal },
          );
        })
        .catch(() => {
          if (!signal.aborted) setFailed(true);
        });
    } else setFailed(true);
    return () => controller.abort();
  }, []);

  async function install() {
    if (!prompt) {
      setHelp(true);
      return;
    }
    setPrompt(null);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
    } catch {
      setHelp(true);
    }
  }
  function apply() {
    if (!waiting) return;
    if (waiting.state === "activated") {
      location.reload();
      return;
    }
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => location.reload(),
      { once: true },
    );
    waiting.postMessage("APPLY_UPDATE");
  }
  return (
    <OpenInstall.Provider value={installed ? null : install}>
      {children}
      <Modal
        opened={help}
        onClose={() => setHelp(false)}
        title="생애계 앱 설치"
        centered
        closeButtonProps={{ "aria-label": "닫기" }}
      >
        <div className="install-help">
          {apple ? (
            <p>
              Safari에서 이 페이지를 열고 공유 메뉴에서{" "}
              <strong>홈 화면에 추가</strong>를 선택하세요. ‘웹 앱으로 열기’
              옵션이 보이면 켜고 추가하세요.
            </p>
          ) : (
            <p>
              브라우저의 주소창이나 메뉴에서 <strong>앱 설치</strong> 또는{" "}
              <strong>홈 화면에 추가</strong>를 선택하세요. 설치 항목이 없다면
              Chrome이나 Edge에서 열어 보세요.
            </p>
          )}
          <p>
            {ready
              ? "오프라인 준비 완료 · 인터넷 없이 계산기와 비교 가이드를 열 수 있어요."
              : failed
                ? "오프라인 준비를 완료하지 못했어요. 연결과 브라우저 저장 설정을 확인한 뒤 다시 열어 주세요."
                : "오프라인 사용을 위해 파일을 저장하고 있어요. 준비가 끝날 때까지 연결을 유지하세요."}
          </p>
          <p>
            계획은 기기와 브라우저별로 저장됩니다. 설치 전 ‘데이터 내보내기’로
            백업하면 앱에서도 불러올 수 있어요.
          </p>
        </div>
      </Modal>
      {((waiting && !later) || offline) && (
        <aside className="pwa-notice" role="status">
          {offline && <span>오프라인 · 이 기기에서 계산 중</span>}
          {waiting && !later && (
            <>
              <span>
                새 버전이 준비됐어요. 지금 적용하면 화면을 다시 열어요.
              </span>
              <Button size="xs" variant="subtle" onClick={() => setLater(true)}>
                나중에
              </Button>
              <Button size="xs" id="apply-update" onClick={apply}>
                지금 적용
              </Button>
            </>
          )}
        </aside>
      )}
    </OpenInstall.Provider>
  );
}
