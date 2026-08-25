import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";
import { strFromU8, unzipSync } from "fflate";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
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
