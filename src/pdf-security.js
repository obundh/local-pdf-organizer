import {
  PDFArray,
  PDFDict,
  PDFName,
  PDFRef,
  PDFStream,
} from "pdf-lib";

const UNSAFE_PAGE_KEYS = Object.freeze([
  "AA",
  "AF",
  "Annots",
  "PieceInfo",
  "PresSteps",
  "SeparationInfo",
]);

const UNSAFE_CATALOG_KEYS = Object.freeze([
  "AA",
  "AF",
  "OpenAction",
  "Names",
  "AcroForm",
  "Perms",
  "Collection",
]);

const UNSAFE_NESTED_KEYS = Object.freeze([
  "AA",
  "AF",
  "EmbeddedFiles",
  "JavaScript",
  "JS",
  "OpenAction",
]);

function stripUnsafeNestedObjects(root, context) {
  const stack = [root];
  const seenRefs = new Set();
  const seenObjects = new WeakSet();
  let inspectedObjects = 0;

  while (stack.length) {
    let object = stack.pop();
    if (object instanceof PDFRef) {
      const refKey = object.toString();
      if (seenRefs.has(refKey)) continue;
      seenRefs.add(refKey);
      object = context.lookup(object);
    }
    if (!object || typeof object !== "object" || seenObjects.has(object)) continue;
    seenObjects.add(object);
    inspectedObjects += 1;
    if (inspectedObjects > 200_000) throw new Error("UNSAFE_OBJECT_GRAPH");

    if (object instanceof PDFStream) {
      stack.push(object.dict);
    } else if (object instanceof PDFArray) {
      for (let index = 0; index < object.size(); index += 1) stack.push(object.get(index));
    } else if (object instanceof PDFDict) {
      UNSAFE_NESTED_KEYS.forEach((key) => object.delete(PDFName.of(key)));
      for (const [key, child] of object.entries()) {
        if (key.asString() !== "/Parent") stack.push(child);
      }
    }
  }
}

export function stripActiveContentFromPage(page) {
  UNSAFE_PAGE_KEYS.forEach((key) => page.node.delete(PDFName.of(key)));
  stripUnsafeNestedObjects(page.node, page.node.context);
}

export function stripActiveContentFromCatalog(pdf) {
  UNSAFE_CATALOG_KEYS.forEach((key) => pdf.catalog.delete(PDFName.of(key)));
}
