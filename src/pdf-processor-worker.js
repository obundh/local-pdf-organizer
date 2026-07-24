import { buildSanitizedPdf } from "./pdf-export.js";

self.addEventListener("message", async (event) => {
  const { id, type, payload } = event.data || {};
  if (!Number.isSafeInteger(id) || type !== "export") return;
  try {
    const bytes = await buildSanitizedPdf(payload);
    self.postMessage({ id, ok: true, buffer: bytes.buffer }, [bytes.buffer]);
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: String(error?.message || "EXPORT_FAILED").slice(0, 160),
    });
  }
});
