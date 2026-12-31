import type { MetadataRoute } from "next";
import { pages } from "./seo";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return Object.values(pages).map(({ url }) => ({ url }));
}
