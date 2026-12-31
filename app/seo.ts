import type { Metadata } from "next";
export const basePath = "/saengae-plan";
export const siteURL = "https://kyhsa93.github.io" + basePath + "/";
export const pages = {
  home: {
    url: siteURL,
    title: "생애계 | 가족 재무 시뮬레이터 · 전세와 매매, 은퇴 자산 비교",
    description:
      "전세·월세 유지와 내 집 마련, 외벌이, 추가 출산, 자동차 구매, 은퇴 시점을 두 계획으로 비교하세요. 생애계에서 나이별 순자산과 월 현금흐름, 자금 부족 시점을 무료로 계산할 수 있습니다.",
  },
  guide: {
    url: siteURL + "guide/",
    title: "전세 유지와 주택 매매 비교 방법 | 생애계 사용 가이드",
    description:
      "전세보증금 증액, 전세대출 이자, 주택담보대출 상환액을 어디에 입력하는지 예시로 알아보세요. 10년 뒤 순자산과 매달 남는 돈을 함께 비교하는 방법을 설명합니다.",
  },
};
export const preview = siteURL + "share.png";
export function pageMetadata(key: keyof typeof pages): Metadata {
  const { url, title, description } = pages[key];
  const alt = "생애계 가족 재무 시뮬레이터 · 두 계획의 미래 자산 비교";
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: {
      type: key === "home" ? "website" : "article",
      siteName: "생애계",
      locale: "ko_KR",
      title,
      description,
      url,
      images: [
        { url: preview, width: 1200, height: 630, type: "image/png", alt },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: preview, alt }],
    },
  };
}
