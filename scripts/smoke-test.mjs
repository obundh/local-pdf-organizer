import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  PDFDocument,
  PDFName,
  PDFString,
} from "pdf-lib";
import { buildSanitizedPdf } from "../src/pdf-export.js";
import { safeOutputName } from "../src/safe-output-name.js";

const first = await PDFDocument.create();
first.addPage([200, 300]);
const activePage = first.addPage([300, 200]);
const scriptAction = first.context.obj({
  S: PDFName.of("JavaScript"),
  JS: PDFString.of("app.alert('unsafe')"),
});
activePage.node.set(PDFName.of("AA"), first.context.obj({ O: scriptAction }));
activePage.node.set(PDFName.of("Annots"), first.context.obj([
  first.context.obj({
    Type: PDFName.of("Annot"),
    Subtype: PDFName.of("Link"),
    Rect: [0, 0, 100, 100],
    A: scriptAction,
  }),
]));
const embeddedStreamRef = first.context.register(first.context.stream(
  new TextEncoder().encode("private attachment data"),
  { Type: PDFName.of("EmbeddedFile") },
));
const fileSpecRef = first.context.register(first.context.obj({
  Type: PDFName.of("Filespec"),
  F: PDFString.of("secret.txt"),
  EF: first.context.obj({ F: embeddedStreamRef }),
}));
activePage.node.set(PDFName.of("AF"), first.context.obj([fileSpecRef]));
first.catalog.set(PDFName.of("OpenAction"), scriptAction);

const second = await PDFDocument.create();
second.addPage([400, 400]);

const firstBytes = await first.save({ useObjectStreams: false });
const secondBytes = await second.save({ useObjectStreams: false });
const resultBytes = await buildSanitizedPdf({
  sources: [
    { fileId: "first", buffer: firstBytes.buffer },
    { fileId: "second", buffer: secondBytes.buffer },
  ],
  pages: [
    { fileId: "second", pageIndex: 0 },
    { fileId: "first", pageIndex: 1 },
  ],
}, { useObjectStreams: false });
const verified = await PDFDocument.load(resultBytes);
assert.equal(verified.getPageCount(), 2);
assert.deepEqual(verified.getPage(0).getSize(), { width: 400, height: 400 });
assert.deepEqual(verified.getPage(1).getSize(), { width: 300, height: 200 });
assert.equal(verified.getPage(1).node.has(PDFName.of("AA")), false);
assert.equal(verified.getPage(1).node.has(PDFName.of("Annots")), false);
assert.equal(verified.getPage(1).node.has(PDFName.of("AF")), false);
assert.equal(verified.catalog.has(PDFName.of("OpenAction")), false);
const serialized = new TextDecoder("latin1").decode(resultBytes);
assert.equal(serialized.includes("/JavaScript"), false);
assert.equal(serialized.includes("app.alert"), false);
assert.equal(serialized.includes("/EmbeddedFile"), false);
assert.equal(serialized.includes("secret.txt"), false);

assert.equal(safeOutputName("../../evil\u202Efdp.exe.pdf"), "_.._evilfdp.exe");
assert.equal(safeOutputName("CON<>:\"/\\|?*"), "CON_________");
assert.equal(safeOutputName("CON"), "_CON");
assert.equal(safeOutputName("..."), "정리된_문서");

const previewSource = await readFile(new URL("../src/pdf-tool.js", import.meta.url), "utf8");
assert.match(previewSource, /new Worker\(workerBlobUrl, \{ name: "local-pdf-renderer" \}\)/);
assert.doesNotMatch(previewSource, /new Worker\(workerBlobUrl,\s*\{[^}]*type:\s*["']module["']/);
assert.match(previewSource, /PDF_OPEN_TIMEOUT/);
assert.match(previewSource, /enableXfa:\s*false/);
assert.equal(
  [...previewSource.matchAll(/annotationMode:\s*AnnotationMode\.DISABLE/g)].length,
  2,
);
assert.doesNotMatch(previewSource, /PDFScriptingManager|AnnotationLayer/);

console.log("PDF merge/reorder and file:// worker regression tests passed");
