import { Pwa } from "./Pwa";
import "@mantine/core/styles.layer.css";
import { Theme } from "./Theme";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { basePath, siteURL } from "./seo";
export const metadata: Metadata = {
  metadataBase: new URL(siteURL),
  applicationName: "생애계",
  icons: {
    apple: [
      {
        url: basePath + "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  appleWebApp: { capable: true, title: "생애계", statusBarStyle: "default" },
};
export const viewport: Viewport = {
  themeColor: "#087b67",
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-mantine-color-scheme="light">
      <body>
        <Theme>
          <Pwa>{children}</Pwa>
        </Theme>
      </body>
    </html>
  );
}
