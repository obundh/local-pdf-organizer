import { PDFDocument } from "pdf-lib";
import {
  stripActiveContentFromCatalog,
  stripActiveContentFromPage,
} from "./pdf-security.js";

export async function buildSanitizedPdf(payload, saveOptions = {}) {
  const sources = new Map(
    payload.sources.map(({ fileId, buffer }) => [fileId, new Uint8Array(buffer)]),
  );
  const parsed = new Map();
  const result = await PDFDocument.create();
  result.setProducer("PDF 정리함 (pdf-lib)");
  result.setCreator("PDF 정리함");

  for (const item of payload.pages) {
    if (!parsed.has(item.fileId)) {
      const bytes = sources.get(item.fileId);
      if (!bytes) throw new Error("MISSING_SOURCE");
      parsed.set(item.fileId, await PDFDocument.load(bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
        throwOnInvalidObject: true,
        capNumbers: true,
      }));
    }
    const sourcePdf = parsed.get(item.fileId);
    if (!Number.isSafeInteger(item.pageIndex)
      || item.pageIndex < 0
      || item.pageIndex >= sourcePdf.getPageCount()) {
      throw new Error("INVALID_PAGE_INDEX");
    }
    const sourcePage = sourcePdf.getPage(item.pageIndex);
    stripActiveContentFromPage(sourcePage);
    const [copied] = await result.copyPages(sourcePdf, [item.pageIndex]);
    stripActiveContentFromPage(copied);
    stripActiveContentFromCatalog(result);
    result.addPage(copied);
  }

  return result.save({ addDefaultPage: false, objectsPerTick: 30, ...saveOptions });
}
