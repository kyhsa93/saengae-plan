import "@mantine/core/styles.layer.css";
import { Theme } from "./Theme";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { siteURL } from "./seo";
export const metadata: Metadata = {
  metadataBase: new URL(siteURL),
  applicationName: "생애계",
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
