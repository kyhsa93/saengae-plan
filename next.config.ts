import { basePath } from "./app/seo";
import type { NextConfig } from "next";
const config: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  devIndicators: false,
};
export default config;
