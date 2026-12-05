import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const pdfLibRequire = createRequire(import.meta.resolve("pdf-lib"));

function normalizeText(value) {
  return value.replace(/\r\n?/g, "\n");
}

async function copyText(source, destination) {
  const contents = await readFile(source, "utf8");
  await writeFile(destination, normalizeText(contents), "utf8");
}

await mkdir("public", { recursive: true });
await rm("public/pdf.worker.min.mjs", { force: true });
await rm("public/examples", { recursive: true, force: true });
await rm("offline", { recursive: true, force: true });
await mkdir("offline", { recursive: true });

const sampleDefinitions = {
  project: { name: "sample-project-brief.pdf", path: "output/pdf/sample-project-brief.pdf" },
  meeting: { name: "sample-meeting-notes.pdf", path: "output/pdf/sample-meeting-notes.pdf" },
  catalog: { name: "sample-mini-catalog.pdf", path: "output/pdf/sample-mini-catalog.pdf" },
};
const embeddedSamples = {};
for (const [key, sample] of Object.entries(sampleDefinitions)) {
  const bytes = await readFile(sample.path);
  embeddedSamples[key] = { name: sample.name, base64: bytes.toString("base64") };
}

const processorBuild = await build({
  entryPoints: ["src/pdf-processor-worker.js"],
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  write: false,
});
const processorWorkerSource = processorBuild.outputFiles[0].text;
const pdfJsWorkerBuild = await build({
  entryPoints: ["node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs"],
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  write: false,
});
const pdfJsWorkerSource = pdfJsWorkerBuild.outputFiles[0].text;
if (
  pdfJsWorkerSource.includes("import.meta")
  || /\bexport\s*[{*]/.test(pdfJsWorkerSource)
  || !pdfJsWorkerSource.includes("WorkerMessageHandler")
) {
  throw new Error("PDF.js worker must be a self-contained classic worker");
}

await build({
  entryPoints: ["src/pdf-tool.js"],
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  outfile: "public/pdf-tool.js",
  plugins: [{
    name: "pdfjs-worker-source",
    setup(esbuild) {
      esbuild.onResolve({ filter: /^worker-source:pdfjs$/ }, () => ({
        path: "pdfjs-worker",
        namespace: "worker-source",
      }));
      esbuild.onResolve({ filter: /^worker-source:processor$/ }, () => ({
        path: "processor-worker",
        namespace: "worker-source",
      }));
      esbuild.onResolve({ filter: /^sample-pdfs:data$/ }, () => ({
        path: "sample-pdfs",
        namespace: "sample-data",
      }));
      esbuild.onLoad({ filter: /.*/, namespace: "worker-source" }, (args) => {
        const source = args.path === "processor-worker"
          ? processorWorkerSource
          : pdfJsWorkerSource;
        return { contents: `export default ${JSON.stringify(source)};`, loader: "js" };
      });
      esbuild.onLoad({ filter: /.*/, namespace: "sample-data" }, () => ({
        contents: `export default ${JSON.stringify(embeddedSamples)};`,
        loader: "js",
      }));
    },
  }],
});
await cp("public/pdf-tool.js", "offline/pdf-tool.js");
await copyText("app/globals.css", "offline/style.css");
await copyText("offline-src/index.html", "offline/index.html");
await copyText("offline-src/사용방법.txt", "offline/사용방법.txt");
const offlineReadme = (await readFile("README.md", "utf8"))
  .replaceAll("(offline/index.html)", "(index.html)")
  .replaceAll("(offline/examples)", "(examples)")
  .replaceAll("(LICENSE)", "(LICENSE.txt)")
  .replaceAll('href="LICENSE"', 'href="LICENSE.txt"');
await writeFile("offline/README.md", normalizeText(offlineReadme), "utf8");
await cp("docs", "offline/docs", { recursive: true });
await copyText("LICENSE", "offline/LICENSE.txt");
await copyText("THIRD_PARTY_NOTICES.md", "offline/THIRD_PARTY_NOTICES.md");
await mkdir("public/examples", { recursive: true });
await mkdir("offline/examples", { recursive: true });
for (const sample of Object.values(sampleDefinitions)) {
  await cp(sample.path, `public/examples/${sample.name}`);
  await cp(sample.path, `offline/examples/${sample.name}`);
}
await mkdir("offline/third-party-licenses", { recursive: true });
await copyText("node_modules/pdf-lib/LICENSE.md", "offline/third-party-licenses/pdf-lib-MIT.txt");
await copyText("node_modules/@pdf-lib/standard-fonts/LICENSE.md", "offline/third-party-licenses/standard-fonts-MIT.txt");
await copyText("node_modules/@pdf-lib/upng/LICENSE", "offline/third-party-licenses/upng-MIT.txt");
await copyText(join(dirname(pdfLibRequire.resolve("pako")), "LICENSE"), "offline/third-party-licenses/pako-1.0.11-license.txt");
await copyText("third-party/pako-zlib-NOTICE.txt", "offline/third-party-licenses/pako-zlib-NOTICE.txt");
await copyText(join(dirname(pdfLibRequire.resolve("tslib")), "LICENSE.txt"), "offline/third-party-licenses/tslib-1.14.1-0BSD.txt");
await copyText("node_modules/pdfjs-dist/LICENSE", "offline/third-party-licenses/pdfjs-Apache-2.0.txt");
