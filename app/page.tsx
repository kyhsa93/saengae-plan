import Runtime from "./runtime";
export default function Page() {
  return (
    <>
      <header className="topbar" id="home">
        <div className="top-inner">
          <a className="brand" href="#" aria-label="생애계 홈">
            <span className="brand-icon">
              <i></i>
              <i></i>
              <i></i>
            </span>
            <span>생애계</span>
            <span className="brand-sub">life plan</span>
          </a>
          <div className="top-actions">
            <a className="btn outline small mobile-settings" href="#settings">
              입력 수정
            </a>
            <span id="save-status" className="save-status">
              이 기기에 저장
            </span>
            <button id="export" className="btn outline small">
              데이터 내보내기
            </button>
            <button id="reset" className="btn text small">
              초기화
            </button>
          </div>
        </div>
      </header>
      <main className="shell">
        <section className="intro">
          <div>
            <div className="eyebrow" id="mode"></div>
            <h1 id="welcome">집을 사면 10년 뒤 자산은 어떻게 달라질까요?</h1>
            <p id="lead">
              우리 가족의 소득과 지출을 입력해 두 계획의 자산과 현금흐름을
              비교해 보세요.
            </p>
            <div className="actions">
              <button className="btn primary" id="start">
                내 정보로 시작하기
              </button>
              <button className="btn outline" id="demo">
                예시로 체험하기
              </button>
              <button className="btn text" id="guide">
                사용 방법
              </button>
            </div>
          </div>
          <div className="intro-note">⌾ 이 브라우저에서 계산하고 저장해요</div>
        </section>
        <dialog id="wizard" aria-labelledby="step-title">
          <form id="setup">
            <div className="steps">
              <strong id="progress"></strong>
              <button type="button" className="btn text" id="close-wizard">
                닫기 ×
              </button>
            </div>
            <h2 tabIndex={-1} id="step-title"></h2>
            <div id="step-body"></div>
            <div className="actions">
              <button type="button" className="btn outline" id="prev">
                이전
              </button>
              <button className="btn primary" id="next">
                다음
              </button>
            </div>
          </form>
        </dialog>
        <div className="workspace">
          <aside className="settings" id="settings">
            <div className="panel settings-panel">
              <div className="panel-heading">
                <h2>현재 우리 가족</h2>
                <span className="muted small-text">두 계획 공통</span>
              </div>
              <div className="sample-note">
                금액은 만원 단위입니다. 값을 바꾸면 두 계획을 바로 다시
                계산해요.
              </div>
              <div id="common-fields"></div>
            </div>
            <div className="panel settings-panel plan-panel" id="plans">
              <div className="panel-heading">
                <h2>앞으로의 계획</h2>
              </div>
              <div className="sample-note">
                탭을 선택해 각 계획을 수정하세요. 한쪽 계획만 바꾸면 선택에 따른
                차이를 볼 수 있어요.
              </div>
              <div
                id="plan-tabs"
                className="plan-tabs"
                aria-label="편집할 계획"
              ></div>
              <div id="plan-fields"></div>
              <div className="plan-footer">
                <button id="copy-plan" className="btn outline full">
                  다른 계획에서 설정 복사
                </button>
              </div>
            </div>
            <a href="#results" className="btn outline mobile-results">
              결과 확인
            </a>
            <div className="panel compact source-buttons">
              <button id="import-btn" className="btn outline full">
                저장한 데이터 불러오기
              </button>
              <input
                type="file"
                accept=".json,application/json"
                id="import-file"
                hidden
              />
            </div>
          </aside>
          <section
            className="results"
            id="results"
            aria-label="시뮬레이션 결과"
          >
            <div className="results-head">
              <div>
                <h2>미래 자산 전망</h2>
                <p id="period-label" className="muted"></p>
              </div>
              <div className="segmented" aria-label="금액 기준">
                <button data-real="true" className="selected">
                  오늘의 가치
                </button>
                <button data-real="false">미래 금액</button>
              </div>
            </div>
            <article id="story"></article>
            <div className="metrics" id="metrics"></div>
            <div className="panel chart-panel" id="trend">
              <div className="panel-heading chart-heading">
                <div>
                  <h2>나이별 순자산 변화</h2>
                  <p id="chart-sub" className="muted small-text">
                    현재 가치 기준 · 금융자산 + 보증금 + 주택 − 대출
                  </p>
                </div>
                <div className="chart-actions">
                  <button id="net-view" className="chip selected">
                    순자산
                  </button>
                  <button id="cash-view" className="chip">
                    금융자산
                  </button>
                </div>
              </div>
              <div id="legend" className="legend"></div>
              <div className="chart-wrap">
                <canvas
                  id="asset-chart"
                  role="img"
                  aria-label="두 계획의 나이별 자산 비교 그래프"
                ></canvas>
                <div id="chart-tooltip" className="chart-tooltip" hidden></div>
              </div>
              <div className="chart-foot">
                <span>
                  아래쪽 색 막대는 보증금·월세가 오른 시점입니다. 그래프에서
                  나이를 선택하세요.
                </span>
                <div className="age-select">
                  <label htmlFor="age-range">나이</label>
                  <input id="age-range" type="range" />
                  <strong id="age-selected"></strong>
                </div>
              </div>
            </div>
            <div id="alerts" className="alerts" aria-live="polite"></div>
            <div className="panel comparison-panel">
              <div className="panel-heading">
                <div>
                  <h2 id="compare-title">선택 연령 비교</h2>
                  <p className="muted small-text">
                    해당 나이에 도달한 시점의 자산과 직전 1년 평균 현금흐름
                  </p>
                </div>
              </div>
              <div id="quick-ages" className="quick-ages"></div>
              <div id="comparison"></div>
            </div>
            <div className="panel timeline-panel">
              <div className="panel-heading">
                <div>
                  <h2>주요 인생 이벤트</h2>
                  <p className="muted small-text">
                    두 계획에서 달라지는 주요 선택
                  </p>
                </div>
              </div>
              <div id="timeline"></div>
            </div>
            <div className="panel table-panel">
              <details id="annual-details">
                <summary>
                  <div>
                    <h2>연도별 상세 데이터</h2>
                    <p className="muted small-text">
                      자산, 대출, 소득 및 지출의 연도별 추이
                    </p>
                  </div>
                  <span className="details-chevron">⌄</span>
                </summary>
                <div className="table-actions">
                  <button id="csv" className="btn outline small">
                    CSV 다운로드
                  </button>
                </div>
                <div className="annual-mobile">
                  <div className="year-picker">
                    <button
                      className="btn outline"
                      id="year-prev"
                      aria-label="이전 나이"
                    >
                      −
                    </button>
                    <select
                      id="year-age"
                      aria-label="상세 데이터 나이"
                    ></select>
                    <button
                      className="btn outline"
                      id="year-next"
                      aria-label="다음 나이"
                    >
                      +
                    </button>
                  </div>
                  <div id="annual-summary"></div>
                </div>
                <div className="table-wrap">
                  <table id="annual-table"></table>
                </div>
              </details>
            </div>
            <details className="method">
              <summary>계산 기준 및 유의사항</summary>
              <div id="method-copy">
                <ul>
                  <li>
                    모든 입력 금액은 현재 기준 만 원입니다. 근로소득은 소득
                    증가율, 생활비·양육비·관리비·은퇴 연금은 물가상승률을
                    적용합니다. 집값은 별도 상승률을 적용합니다.
                  </li>
                  <li>
                    금융자산은 월 환산 수익률을 적용하며, 음수 금융자산은 추가
                    조달이 필요한 누적 현금 부족액으로 표시합니다. 부족액에 대한
                    이자와 신용대출은 반영하지 않습니다.
                  </li>
                  <li>
                    계약 갱신마다 보증금과 월세를 각각 복리로 인상합니다. 보증금
                    증액분은 금융자산에서 옮기며 소비 지출에서 제외합니다. 기존
                    저장값은 월 주거비에 물가상승률을 적용합니다. 월세와
                    관리비를 분리해 입력하고 기존 계산 방식을 해제하면 월세도
                    갱신 주기에 맞춰 오릅니다.
                  </li>
                  <li>
                    전세대출은 임차 중 같은 잔액과 금리로 매월 이자만 내고 주택
                    구매 시 반환 보증금에서 원금을 갚습니다. 매수와 갱신이
                    겹치면 갱신하지 않습니다. 추가 대출은 자동으로 발생하지
                    않습니다.
                  </li>
                  <li>
                    주택 구입 시 임대 보증금을 금융자산으로 돌려받고, 자기자본과
                    부대비용을 지출합니다. 주택 대출은 고정 금리 원리금
                    균등상환입니다. 실제 대출 한도·DSR 등은 검증하지 않습니다.
                  </li>
                  <li>
                    보유 중인 주택·세입자 보증금·기타 대출·세금·투자수익
                    과세·차량 처분가·추가 예상치 못한 지출은 별도로 계산하지
                    않습니다. 입력한 소득은 세후 기준입니다.
                  </li>
                  <li>
                    은퇴 시 두 사람의 근로소득이 동시에 종료되고 입력한
                    연금소득이 시작합니다. 양육비는 현재 자녀 모두 같은 나이로
                    가정하며, 추가 자녀는 선택한 나이에 1명 출생합니다.
                  </li>
                  <li>
                    현재 가치는 미래 금액을 누적 물가상승률로 나눈 값입니다.
                    선택 나이의 현금흐름은 그 시점 직전 12개월 평균이며, 시작
                    나이는 첫 달 예상값입니다.
                  </li>
                  <li>
                    입력 데이터는 브라우저의 로컬 저장소에 남습니다. 같은
                    도메인에 호스팅된 다른 웹페이지의 스크립트가 로컬 저장소에
                    접근할 수도 있으므로 공용 기기에서는 초기화 후 사용하고,
                    계좌번호 등 식별 정보는 입력하지 마세요.
                  </li>
                  <li>
                    단순한 가정 기반 시뮬레이션으로 실제 미래 수익이나 재무
                    결과를 보장하지 않습니다. 중요한 금융 의사결정에는 별도
                    전문가 검토가 필요합니다.
                  </li>
                </ul>
              </div>
            </details>
          </section>
        </div>
      </main>
      <nav className="phone-nav" aria-label="화면 바로가기">
        <a href="#home">
          <svg viewBox="0 0 24 24">
            <path d="M3 10 12 3 21 10V21H15V14H9V21H3Z" />
          </svg>
          홈
        </a>
        <a href="#results">
          <svg viewBox="0 0 24 24">
            <path d="M4 3V21H21M9 16V11M14 16V5M19 16V8" />
          </svg>
          결과
        </a>
        <a href="#trend">
          <svg viewBox="0 0 24 24">
            <path d="M3 18 10 10 14 14 21 5M15 5H21V11" />
          </svg>
          그래프
        </a>
        <a href="#settings">
          <svg viewBox="0 0 24 24">
            <path d="M4 20 5 15 17 3 21 7 9 19ZM14 6 18 10M14 20H21" />
          </svg>
          기본 정보
        </a>
        <a href="#plans">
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
      <div id="toast" role="status" hidden></div>
      <Runtime />
    </>
  );
}
