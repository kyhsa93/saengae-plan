import type { MetadataRoute } from "next";
import { basePath, pages } from "./seo";

export const dynamic = "force-static";
export default function manifest(): MetadataRoute.Manifest {
  const root = basePath + "/";
  return {
    id: root,
    start_url: root,
    scope: root,
    name: "생애계 · 가족 재무 시뮬레이터",
    short_name: "생애계",
    description: pages.home.description,
    lang: "ko-KR",
    display: "standalone",
    background_color: "#f5f7f7",
    theme_color: "#087b67",
    categories: ["finance", "productivity"],
    icons: [
      {
        src: root + "icons/app-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: root + "icons/app-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: root + "icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "미래 자산 전망", url: root + "#results" },
      { name: "계획 수정", url: root + "#plans" },
      { name: "전세와 매매 비교 가이드", url: root + "guide/" },
    ],
  };
}
