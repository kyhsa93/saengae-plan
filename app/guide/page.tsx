import { basePath, pageMetadata, pages } from "../seo";
export const metadata = pageMetadata("guide");
const breadcrumbs = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "생애계", item: pages.home.url },
    {
      "@type": "ListItem",
      position: 2,
      name: "전세와 매매 비교 방법",
      item: pages.guide.url,
    },
  ],
};
export default function Guide() {
  return (
    <main className="reading">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />
      <nav aria-label="현재 위치">
        <a href={basePath + "/"}>생애계</a>　/　사용 가이드
      </nav>
      <article>
        <h1>전세를 유지할까, 집을 살까?</h1>
        <p>
          두 선택을 비교하려면 같은 소득과 자산에서 출발해 주거 조건만 바꿔
          보세요. 생애계에서는 집을 샀을 때 10년 뒤 순자산이 얼마나 달라지는지,
          매달 생활비를 내고 얼마가 남는지 함께 볼 수 있습니다.
        </p>
        <h2>1. 보증금과 전세대출을 구분해 입력하세요</h2>
        <p>
          가령 현금 5천만 원과 전세보증금 3억 원이 있고, 보증금 중 1억 원을
          대출로 마련했다고 가정해 볼게요. ‘현재 우리 가족’에 다음과 같이
          입력합니다. 금액 단위는 만 원입니다.
        </p>
        <dl>
          {[
            ["금융자산", "5,000"],
            ["임대 보증금", "30,000"],
            ["전세대출 잔액", "10,000"],
            ["월세", "0"],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p>
          이 가구의 시작 순자산은 현금과 보증금을 더한 3억 5천만 원에서 대출 1억
          원을 뺀 <strong>2억 5천만 원</strong>입니다. 보증금을 금융자산에 한 번
          더 넣거나 대출을 미리 빼면 결과가 달라집니다.
        </p>
        <h2>2. 전세 유지 계획에서 갱신 조건을 설정하세요</h2>
        <p>
          ‘임대차 갱신과 전세대출’에서 다음 갱신까지 남은 개월 수, 갱신 주기,
          갱신당 보증금 상승률을 수정하세요. 3억 원의 보증금이 첫 갱신 때 5%
          오른다고 가정하면 추가로 1,500만 원이 필요합니다.
        </p>
        <p>
          생애계는 이 돈을 금융자산에서 보증금으로 옮깁니다. 옮기는 순간
          순자산은 그대로지만 바로 쓸 수 있는 돈과 투자 수익을 계산하는 기준
          금액은 줄어듭니다. 전세대출 이자는 매월 지출에 따로 반영됩니다.
        </p>
        <h2>3. 두 번째 계획에서 주택 구매를 켜세요</h2>
        <p>
          ‘앞으로의 계획’에서 첫 번째 계획의 주택 구매를 끄고 두 번째 계획에서만
          켜세요. 구매 나이, 현재 시세, 대출 비율, 금리, 상환 기간과 부대비용을
          입력합니다. 주택 가격은 구매 시점까지 설정한 집값 상승률을 반영합니다.
        </p>
        <p>
          구매할 때는 당시 보증금을 돌려받아 전세대출 원금을 먼저 갚습니다. 매수
          후 월 주거비에는 관리비 등을 입력하세요. 주택대출 원리금은 자동
          계산하므로 다시 더할 필요가 없습니다.
        </p>
        <h2>4. 순자산과 생활비를 함께 비교하세요</h2>
        <ul>
          <li>
            <strong>10년 뒤 순자산</strong>은 보증금과 주택 가치를 포함하고 남은
            대출을 차감한 금액입니다.
          </li>
          <li>
            <strong>금융자산 그래프</strong>에서 집을 산 직후와 계약 갱신 전후를
            확인하세요. 음수 구간은 추가로 필요한 자금입니다.
          </li>
          <li>
            <strong>월 잉여자금</strong>은 선택한 나이 직전 1년간 월평균
            소득에서 정기 지출과 대출 상환액을 뺀 값입니다. 시작 나이는 첫 달
            예상값을 사용합니다.
          </li>
        </ul>
        <aside>
          위 숫자는 입력 예시입니다. 현재 임차 가구를 가정하며 실제 대출 가능
          한도, 세금, 기존 보유 주택과 기타 대출은 계산하지 않습니다. 계산
          결과는 입력한 가정에 따라 달라집니다.
        </aside>
        <a className="guide-cta" href={basePath + "/"}>
          생애계에서 두 계획 비교하기 →
        </a>
      </article>
    </main>
  );
}
