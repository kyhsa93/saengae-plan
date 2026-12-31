import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { pages, preview, siteURL } from "../app/seo";

const live = process.argv.includes("--live");
async function read(file: string) {
  if (!live)
    return readFileSync(
      "out/" + (file.endsWith("/") || file === "" ? file + "index.html" : file),
    );
  const response = await fetch(siteURL + file);
  assert.equal(response.status, 200, file);
  return Buffer.from(await response.arrayBuffer());
}
const value = (tag: string, key: string) =>
  tag.match(new RegExp(key + '="([^"]*)"'))?.[1];
async function check() {
  const sitemap = (await read("sitemap.xml")).toString();
  const image = await read("share.png");
  assert.equal(image.readUInt32BE(16), 1200);
  assert.equal(image.readUInt32BE(20), 630);
  for (const [key, page] of Object.entries(pages)) {
    const html = (await read(page.url.slice(siteURL.length))).toString();
    assert(sitemap.includes("<loc>" + page.url + "</loc>"));
    assert.match(html, /<html[^>]*lang="ko"/);
    assert(html.includes("<title>" + page.title + "</title>"));
    assert.equal(html.match(/<h1[ >]/g)?.length, 1);
    const links = html.match(/<link [^>]+>/g) ?? [];
    assert.deepEqual(
      links
        .filter((l) => value(l, "rel") === "canonical")
        .map((l) => value(l, "href")),
      [page.url],
    );
    const tags = html.match(/<meta [^>]+>/g) ?? [];
    const meta = Object.fromEntries(
      tags.map((t) => [
        value(t, "name") ?? value(t, "property"),
        value(t, "content"),
      ]),
    );
    assert.equal(meta.description, page.description);
    assert.equal(meta["og:url"], page.url);
    assert.equal(meta["og:image"], preview);
    assert.equal(meta["twitter:card"], "summary_large_image");
    assert(!meta.robots?.includes("noindex"));
    const data = JSON.parse(
      html.match(
        /<script type="application\/ld\+json">([^<]+)<\/script>/,
      )?.[1] ?? "null",
    );
    assert.equal(
      data?.["@type"],
      key === "home" ? "WebApplication" : "BreadcrumbList",
    );
    console.log("Verified", page.url);
  }
}
check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
