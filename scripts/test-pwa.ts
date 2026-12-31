import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright-core";
import { basePath } from "../app/seo";
import { STORAGE } from "../app/shared";
import { defaultState } from "../app/model";

const root = basePath + "/";
const dir = resolve("out");
const types: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};
let upgrade = false;
const server = createServer(async (req, res) => {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  const file = resolve(
    dir,
    path.slice(root.length) + (path.endsWith("/") ? "index.html" : ""),
  );
  if (!path.startsWith(root) || !file.startsWith(dir + sep)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(file);
    res.setHeader(
      "Content-Type",
      types[extname(file)] ?? "application/octet-stream",
    );
    res.end(
      upgrade && path === root + "sw.js"
        ? body.toString().replace('"version":"', '"version":"test-')
        : body,
    );
  } catch {
    res.writeHead(404).end();
  }
});
async function test() {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  assert(addr && typeof addr !== "string");
  const url = "http://127.0.0.1:" + addr.port + root;
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 820 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    assert.equal(
      await page.evaluate(
        async () => (await navigator.serviceWorker.ready).scope,
      ),
      url,
    );
    const manifest = await page.evaluate(async () =>
      (
        await fetch(
          document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href,
        )
      ).json(),
    );
    assert.equal(manifest.start_url, root);
    assert.equal(manifest.scope, root);
    assert.equal(manifest.display, "standalone");
    const saved = defaultState();
    saved.common.liquid = 4300;
    await page.evaluate(
      async ([key, value]) => {
        localStorage.setItem(key, value);
        await caches.open("unrelated");
      },
      [STORAGE, JSON.stringify(saved)],
    );
    await context.setOffline(true);
    await page.reload();
    const restored = (value: string) =>
      page.waitForFunction(
        (expected) =>
          document.querySelector<HTMLInputElement>("#common-liquid")?.value ===
          expected,
        value,
      );
    await restored("4300");
    await page.fill("#common-liquid", "4500");
    await page.click(".guide-link");
    await page.waitForURL(url + "guide/");
    await page.click(".guide-cta");
    await page.waitForURL(url);
    await restored("4500");
    await page.click("#cash-view");
    assert.match(await page.innerText("#chart-sub"), /금융자산/);
    await context.setOffline(false);
    upgrade = true;
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await Promise.all([page.waitForEvent("load"), page.click("#apply-update")]);
    await restored("4500");
    const keys = await page.evaluate(() => caches.keys());
    assert(keys.includes("unrelated"));
    const own = keys.filter((key) => key.startsWith("saengae-plan:static:"));
    assert.equal(own.length, 1);
    assert(own[0].includes("test-"));
    assert.deepEqual(errors, []);
    console.log(
      "Manifest, offline navigation, local storage and worker update passed",
    );
  } finally {
    await browser.close();
  }
}
test()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => server.close());
