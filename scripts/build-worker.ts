import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basePath } from "../app/seo";

// Cache only the public build output, never URLs visited by the user.
const root = basePath + "/";
const files = [
  "index.html",
  "guide/index.html",
  "manifest.webmanifest",
  "icon.svg",
  ...["icons", "_next/static"].flatMap((folder) =>
    readdirSync("out/" + folder, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.(png|css|js|svg|woff2)$/.test(f))
      .map((f) => folder + "/" + f.replaceAll("\\", "/")),
  ),
].sort();
const worker = readFileSync("scripts/worker.js", "utf8");
const hash = createHash("sha256").update(worker).update(root);
const paths = files.map((file) => {
  hash.update(file).update(readFileSync("out/" + file));
  return root + file.replace(/index\.html$/, "");
});
const config = { paths, version: hash.digest("hex").slice(0, 20) };
writeFileSync(
  "out/sw.js",
  "const build = " + JSON.stringify(config) + ";\n" + worker,
);
console.log("PWA", config.version, paths.length, "static resources");
