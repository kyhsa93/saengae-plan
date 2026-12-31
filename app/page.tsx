import Simulator from "./Simulator";
import { pageMetadata, pages, preview } from "./seo";
export const metadata = pageMetadata("home");
const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "생애계",
  url: pages.home.url,
  description: pages.home.description,
  applicationCategory: "FinanceApplication",
  operatingSystem: "Any",
  inLanguage: "ko-KR",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" },
  image: preview,
  featureList: [
    "전세와 주택 매매 비교",
    "은퇴 시점별 순자산 계산",
    "월 현금흐름 비교",
    "JSON 백업과 CSV 내보내기",
  ],
};
export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <Simulator />
    </>
  );
}
