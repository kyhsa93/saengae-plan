import "@mantine/core/styles.layer.css";
import { Theme } from "./Theme";
import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "생애계 · 가족의 미래를 설계하는 곳",
  description:
    "주택, 육아, 소득 변화와 은퇴를 한눈에 비교하는 가족 생애 재무 시뮬레이터",
};
export const viewport: Viewport = {
  themeColor: "#f5f7f6",
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-mantine-color-scheme="light">
      <body>
        <Theme>{children}</Theme>
      </body>
    </html>
  );
}
