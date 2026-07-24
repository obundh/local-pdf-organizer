export function safeOutputName(name) {
  let cleaned = String(name)
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\.pdf$/i, "")
    .replace(/^\.+|\.+$/g, "")
    .trim()
    .slice(0, 120);
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(cleaned)) {
    cleaned = `_${cleaned}`;
  }
  return cleaned || "정리된_문서";
}
