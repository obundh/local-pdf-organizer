import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test, { after, before } from "node:test";
import { fileURLToPath } from "node:url";
import { strFromU8, unzipSync } from "fflate";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

let miniflare;

before(async () => {
  const serverRoot = fileURLToPath(new URL("../dist/server/", import.meta.url));
  const files = await readdir(serverRoot, { recursive: true });
  const modules = [
    "index.js",
    ...files.filter((file) => file !== "index.js" && /\.(m?js|wasm)$/.test(file)),
  ].map((file) => ({
    path: path.join(serverRoot, file),
    type: file.endsWith(".wasm") ? "CompiledWasm" : "ESModule",
  }));

  miniflare = new Miniflare(convertV4MiniflareOptions({
    modules,
    modulesRoot: serverRoot,
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      directory: fileURLToPath(new URL("../dist/client/", import.meta.url)),
      binding: "ASSETS",
    },
    outboundService: () => {
      throw new Error("Rendered HTML tests must not make external requests");
    },
  }));
});

after(async () => {
  await miniflare?.dispose();
});

async function render() {
  const worker = await miniflare.getWorker();
  return worker.fetch("http://localhost/", { headers: { accept: "text/html" } });
}

test("server-renders the PDF organizer shell with local-only headers", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  assert.match(
    response.headers.get("content-security-policy") ?? "",
    /connect-src 'none'/,
  );

  const html = await response.text();
  assert.match(html, /<title>PDF 정리함<\/title>/i);
  assert.match(html, /로컬 전용 · 외부 전송 없음/);
  assert.match(html, /id="dropZone"/);
  assert.match(html, /id="pageGrid"/);
  assert.match(html, /id="downloadButton"/);
  assert.doesNotMatch(html, /Your site is taking shape|Building your site/);
});

test("offline bundle keeps a strict CSP and current security dependency", async () => {
  const [html, packageJsonText, notices] = await Promise.all([
    readFile(new URL("../offline/index.html", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../offline/THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"),
  ]);
  const packageJson = JSON.parse(packageJsonText);

  assert.match(html, /default-src 'none'/);
  assert.match(html, /script-src 'self'/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /unsafe-inline|unsafe-eval/);
  assert.match(html, /<script src="\.\/pdf-tool\.js"><\/script>/);
  assert.equal(packageJson.dependencies["pdfjs-dist"], "6.2.108");
  assert.match(notices, /pdfjs-dist`\) 6\.2\.108/);
  assert.doesNotMatch(notices, /6\.1\.200/);

  await Promise.all([
    access(new URL("../offline/docs/assets/pdf-organizer-home.png", import.meta.url)),
    access(new URL("../offline/docs/assets/pdf-organizer-editor.png", import.meta.url)),
    access(new URL("../offline/examples/sample-project-brief.pdf", import.meta.url)),
  ]);
});

test("release ZIP is reproducible and its packaged links resolve", async () => {
  const [trackedZip, releaseZip, packageJsonText] = await Promise.all([
    readFile(new URL("../PDF-정리함-offline.zip", import.meta.url)),
    readFile(new URL("../PDF-organizer-offline-v0.1.3.zip", import.meta.url)),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);
  const packageJson = JSON.parse(packageJsonText);
  assert.equal(packageJson.version, "0.1.3");
  assert.deepEqual(trackedZip, releaseZip);

  const entries = unzipSync(trackedZip);
  assert.ok(entries["offline/index.html"]);
  assert.ok(entries["offline/LICENSE.txt"]);
  assert.equal(entries["offline/LICENSE"], undefined);
  assert.ok(entries["offline/README.md"]);
  const readme = strFromU8(entries["offline/README.md"]);
  assert.match(readme, /href="LICENSE\.txt"/);
  assert.doesNotMatch(readme, /href="LICENSE"/);
});
