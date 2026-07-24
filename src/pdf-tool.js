import {
  AnnotationMode,
  PDFWorker,
  getDocument,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import workerSource from "worker-source:pdfjs";
import processorWorkerSource from "worker-source:processor";
import samplePdfData from "sample-pdfs:data";
import { safeOutputName } from "./safe-output-name.js";

let sharedPdfWorker = null;
let sharedPdfWorkerPort = null;
let sharedPdfWorkerFailure = null;
let workerBlobUrl = null;
let processorWorker = null;
let processorBlobUrl = null;
let processorRequestId = 0;
const processorRequests = new Map();
const pendingPreviewTasks = new Set();

function resetPdfWorker() {
  try { sharedPdfWorker?.destroy(); } catch { /* worker may already be unavailable */ }
  try { sharedPdfWorkerPort?.terminate(); } catch { /* worker may already be unavailable */ }
  sharedPdfWorker = null;
  sharedPdfWorkerPort = null;
  sharedPdfWorkerFailure = null;
  if (workerBlobUrl) URL.revokeObjectURL(workerBlobUrl);
  workerBlobUrl = null;
}

function getSharedPdfWorker() {
  if (sharedPdfWorker) return sharedPdfWorker;
  workerBlobUrl = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));
  try {
    sharedPdfWorkerPort = new Worker(workerBlobUrl, { name: "local-pdf-renderer" });
  } catch {
    resetPdfWorker();
    throw new Error("PDF_WORKER_FAILED");
  }
  sharedPdfWorkerFailure = new Promise((_, reject) => {
    const rejectWorker = () => reject(new Error("PDF_WORKER_FAILED"));
    sharedPdfWorkerPort.addEventListener("error", rejectWorker, { once: true });
    sharedPdfWorkerPort.addEventListener("messageerror", rejectWorker, { once: true });
  });
  sharedPdfWorkerFailure.catch(() => {});
  sharedPdfWorker = new PDFWorker({ port: sharedPdfWorkerPort });
  return sharedPdfWorker;
}

function warmPdfWorker() {
  try {
    getSharedPdfWorker().promise.catch(() => {});
  } catch {
    // Loading will surface the error if the worker cannot start.
  }
}

function resetProcessorWorker(reason = new Error("PROCESSOR_RESTARTED")) {
  processorWorker?.terminate();
  processorWorker = null;
  if (processorBlobUrl) URL.revokeObjectURL(processorBlobUrl);
  processorBlobUrl = null;
  for (const { reject, timer } of processorRequests.values()) {
    clearTimeout(timer);
    reject(reason);
  }
  processorRequests.clear();
}

function getProcessorWorker() {
  if (processorWorker) return processorWorker;
  processorBlobUrl = URL.createObjectURL(new Blob([processorWorkerSource], { type: "text/javascript" }));
  processorWorker = new Worker(processorBlobUrl, { name: "local-pdf-processor" });
  processorWorker.addEventListener("message", (event) => {
    const { id, ok, buffer, error } = event.data || {};
    const pending = processorRequests.get(id);
    if (!pending) return;
    clearTimeout(pending.timer);
    processorRequests.delete(id);
    if (ok && buffer instanceof ArrayBuffer) pending.resolve(new Uint8Array(buffer));
    else pending.reject(new Error(String(error || "EXPORT_FAILED")));
  });
  processorWorker.addEventListener("error", () => {
    resetProcessorWorker(new Error("PROCESSOR_CRASHED"));
  });
  return processorWorker;
}

function processPdfExport(sources, pageOrder) {
  const id = ++processorRequestId;
  const transferableSources = sources.map(({ fileId, bytes }) => {
    const buffer = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
      ? bytes.buffer
      : bytes.slice().buffer;
    return { fileId, buffer };
  });
  const transfers = transferableSources.map((source) => source.buffer);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      resetProcessorWorker(new Error("PROCESSOR_TIMEOUT"));
    }, 120_000);
    processorRequests.set(id, { resolve, reject, timer });
    try {
      getProcessorWorker().postMessage({
        id,
        type: "export",
        payload: { sources: transferableSources, pages: pageOrder },
      }, transfers);
    } catch (error) {
      clearTimeout(timer);
      processorRequests.delete(id);
      resetProcessorWorker(error);
      reject(error);
    }
  });
}

const LIMITS = Object.freeze({
  maxFileBytes: 100 * 1024 * 1024,
  maxTotalBytes: 200 * 1024 * 1024,
  maxFiles: 50,
  maxPages: 1000,
  maxPdfImagePixels: 16_000_000,
  maxCanvasBytes: 32 * 1024 * 1024,
  maxPreviewPixels: 12_000_000,
});

const byId = (id) => document.getElementById(id);
const fileInput = byId("fileInput");
const chooseButton = byId("chooseButton");
const addButton = byId("addButton");
const compactAddButton = byId("compactAddButton");
const addTileButton = byId("addTileButton");
const clearButton = byId("clearButton");
const dropZone = byId("dropZone");
const editor = byId("editor");
const pageGrid = byId("pageGrid");
const pageCount = byId("pageCount");
const fileSummary = byId("fileSummary");
const downloadButton = byId("downloadButton");
const outputName = byId("outputName");
const status = byId("status");
const previewStage = byId("previewStage");
const previewLoading = byId("previewLoading");
const mainPreview = byId("mainPreview");
const selectedFileName = byId("selectedFileName");
const selectedPageLabel = byId("selectedPageLabel");
const contextMenu = byId("contextMenu");
const contextDelete = byId("contextDelete");
const backgroundBadge = byId("backgroundBadge");
const backgroundText = byId("backgroundText");
const processingOverlay = byId("processingOverlay");
const processingTitle = byId("processingTitle");
const processingDetail = byId("processingDetail");
const processingProgress = byId("processingProgress");
const processingProgressBar = byId("processingProgressBar");
const processingStep = byId("processingStep");
const processingPercent = byId("processingPercent");

let documents = new Map();
let pages = [];
let selectedId = null;
let draggedId = null;
let contextTargetId = null;
let mainRenderTask = null;
let mainRenderNonce = 0;
let resizeTimer = null;
let operationGeneration = 0;
let resourceGeneration = 0;
let addQueue = Promise.resolve();
let lastProcessingProgress = 0;
const thumbnailUrls = new Map();
const thumbnailPending = new Map();
const thumbnailQueue = [];
let thumbnailWorkers = 0;
const pendingFileReaders = new Set();
const thumbnailTargets = new WeakMap();
let visibleThumbnailJobs = 0;
let thumbnailQueuePaused = false;
const thumbnailObserver = typeof IntersectionObserver === "function"
  ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      thumbnailObserver.unobserve(entry.target);
      const target = thumbnailTargets.get(entry.target);
      if (target) applyThumbnail(target.item, target.img, target.placeholder);
    }
  }, { root: pageGrid, rootMargin: "220px 0px", threshold: .01 })
  : null;

function showStatus(message, error = false) {
  status.textContent = message;
  status.classList.toggle("error", error);
  status.hidden = !message;
}

function showProcessing() {
  warmPdfWorker();
  lastProcessingProgress = 0;
  processingOverlay.hidden = false;
  document.body.style.overflow = "hidden";
  updateProcessing("파일 준비 중…", "선택한 PDF를 로컬 작업 공간에 준비하고 있습니다.", 0, "준비 중…");
}

function updateProcessing(title, detail, progress, step) {
  lastProcessingProgress = Math.max(lastProcessingProgress, Math.min(100, Math.max(0, Math.round(progress))));
  processingTitle.textContent = title;
  processingDetail.textContent = detail;
  processingStep.textContent = step;
  processingPercent.textContent = `${lastProcessingProgress}%`;
  processingProgressBar.style.width = `${lastProcessingProgress}%`;
  processingProgress.setAttribute("aria-valuenow", String(lastProcessingProgress));
}

function hideProcessing() {
  processingOverlay.hidden = true;
  document.body.style.overflow = "";
}

function setBackgroundActivity(busy, message) {
  backgroundBadge.classList.toggle("busy", busy);
  backgroundText.textContent = message;
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))}MB`;
  return `${Math.round(bytes / 1024)}KB`;
}

function currentTotalBytes() {
  let total = 0;
  documents.forEach((item) => { total += item.size; });
  return total;
}

function hasPdfSignature(bytes) {
  const header = bytes.subarray(0, Math.min(bytes.length, 1024));
  let text = "";
  for (const byte of header) text += String.fromCharCode(byte);
  return text.includes("%PDF-");
}

function readFileBytes(file, onProgress) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    pendingFileReaders.add(reader);
    const cleanup = () => pendingFileReaders.delete(reader);
    reader.addEventListener("progress", (event) => {
      const total = event.lengthComputable && event.total > 0 ? event.total : file.size;
      onProgress(total > 0 ? Math.min(1, event.loaded / total) : 0);
    });
    reader.addEventListener("load", () => {
      cleanup();
      onProgress(1);
      resolve(new Uint8Array(reader.result));
    });
    reader.addEventListener("error", () => {
      cleanup();
      reject(reader.error || new Error("FILE_READ_FAILED"));
    });
    reader.addEventListener("abort", () => {
      cleanup();
      reject(new Error("FILE_READ_ABORTED"));
    });
    reader.readAsArrayBuffer(file);
  });
}

function thumbnailKey(item) {
  return `${item.fileId}:${item.pageIndex}`;
}

function releaseThumbnailForFile(fileId) {
  for (const [key, url] of thumbnailUrls) {
    if (key.startsWith(`${fileId}:`)) {
      URL.revokeObjectURL(url);
      thumbnailUrls.delete(key);
    }
  }
}

function enqueueThumbnail(item) {
  const key = thumbnailKey(item);
  if (thumbnailUrls.has(key)) return Promise.resolve(thumbnailUrls.get(key));
  if (thumbnailPending.has(key)) return thumbnailPending.get(key);

  const promise = new Promise((resolve, reject) => {
    thumbnailQueue.push({ item: { ...item }, key, generation: resourceGeneration, resolve, reject });
    runThumbnailQueue();
  }).finally(() => thumbnailPending.delete(key));
  thumbnailPending.set(key, promise);
  return promise;
}

function runThumbnailQueue() {
  if (thumbnailQueuePaused) return;
  while (thumbnailWorkers < 2 && thumbnailQueue.length) {
    const task = thumbnailQueue.shift();
    if (task.generation !== resourceGeneration || !documents.has(task.item.fileId)) {
      task.resolve(null);
      continue;
    }
    thumbnailWorkers += 1;
    createThumbnail(task.item)
      .then((url) => {
        const stale = task.generation !== resourceGeneration || !documents.has(task.item.fileId);
        if (url && stale) URL.revokeObjectURL(url);
        else if (url) thumbnailUrls.set(task.key, url);
        task.resolve(stale ? null : url);
      })
      .catch(task.reject)
      .finally(() => {
        thumbnailWorkers -= 1;
        runThumbnailQueue();
      });
  }
}

async function createThumbnail(item) {
  const source = documents.get(item.fileId);
  if (!source) return null;
  const pdfPage = await source.preview.getPage(item.pageIndex + 1);
  try {
    const base = pdfPage.getViewport({ scale: 1 });
    if (!Number.isFinite(base.width) || !Number.isFinite(base.height) || base.width <= 0 || base.height <= 0) {
      throw new Error("INVALID_PAGE_SIZE");
    }
    const scale = Math.min(150 / base.width, 170 / base.height, 1);
    const viewport = pdfPage.getViewport({ scale });
    if (!Number.isFinite(viewport.width) || !Number.isFinite(viewport.height)
      || viewport.width <= 0 || viewport.height <= 0
      || viewport.width > 151 || viewport.height > 171) {
      throw new Error("UNSAFE_THUMBNAIL_SIZE");
    }
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width * ratio));
    canvas.height = Math.max(1, Math.floor(viewport.height * ratio));
    const context = canvas.getContext("2d", { alpha: false });
    await pdfPage.render({
      canvasContext: context,
      viewport,
      transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0],
      annotationMode: AnnotationMode.DISABLE,
      intent: "display",
    }).promise;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
    if (!blob) return null;
    return URL.createObjectURL(blob);
  } finally {
    pdfPage.cleanup();
  }
}

function applyThumbnail(item, img, placeholder) {
  visibleThumbnailJobs += 1;
  setBackgroundActivity(true, `보이는 미리보기 생성 중 · ${visibleThumbnailJobs}`);
  enqueueThumbnail(item).then((url) => {
    if (!url || !img.isConnected || img.dataset.key !== thumbnailKey(item)) return;
    img.src = url;
    placeholder.hidden = true;
  }).catch(() => {
    if (placeholder.isConnected) placeholder.textContent = "미리보기 실패";
  }).finally(() => {
    visibleThumbnailJobs = Math.max(0, visibleThumbnailJobs - 1);
    if (visibleThumbnailJobs === 0) {
      setBackgroundActivity(false, "편집 가능 · 스크롤할 때 추가 생성");
    } else {
      setBackgroundActivity(true, `보이는 미리보기 생성 중 · ${visibleThumbnailJobs}`);
    }
  });
}

function observeThumbnail(card, item, img, placeholder, index) {
  if (thumbnailObserver) {
    thumbnailTargets.set(card, { item, img, placeholder });
    thumbnailObserver.observe(card);
  } else if (index < 10) {
    applyThumbnail(item, img, placeholder);
  } else {
    placeholder.textContent = "선택하면 생성";
  }
}

function hideContextMenu() {
  contextMenu.hidden = true;
  contextTargetId = null;
}

function openContextMenu(event, pageId) {
  event.preventDefault();
  selectPage(pageId);
  contextTargetId = pageId;
  contextMenu.hidden = false;
  const width = 180;
  const height = 48;
  contextMenu.style.left = `${Math.min(event.clientX, window.innerWidth - width - 8)}px`;
  contextMenu.style.top = `${Math.min(event.clientY, window.innerHeight - height - 8)}px`;
  contextDelete.focus();
}

function createPageCard(item, index) {
  const card = document.createElement("article");
  card.className = `pageCard${item.id === selectedId ? " selected" : ""}`;
  card.draggable = true;
  card.tabIndex = 0;
  card.dataset.id = item.id;
  card.setAttribute("role", "listitem");
  card.setAttribute("aria-label", `${item.fileName}, 원본 ${item.pageIndex + 1}페이지, 현재 ${index + 1}번째`);

  const thumbWrap = document.createElement("div");
  thumbWrap.className = "thumbWrap";
  const img = document.createElement("img");
  img.className = "thumbCanvas";
  img.alt = "";
  img.draggable = false;
  img.dataset.key = thumbnailKey(item);
  const placeholder = document.createElement("span");
  placeholder.className = "thumbPlaceholder";
  placeholder.textContent = "렌더링 중";
  thumbWrap.append(img, placeholder);

  const meta = document.createElement("div");
  meta.className = "cardMeta";
  const order = document.createElement("span");
  order.className = "orderBadge";
  order.textContent = String(index + 1);
  const title = document.createElement("strong");
  title.textContent = item.fileName;
  const detail = document.createElement("span");
  detail.textContent = `원본 ${item.pageIndex + 1}페이지`;
  meta.append(order, title, detail);

  const remove = document.createElement("button");
  remove.className = "deletePage";
  remove.type = "button";
  remove.title = "이 페이지 삭제";
  remove.setAttribute("aria-label", `${index + 1}번째 페이지 삭제`);
  const icon = document.createElement("span");
  icon.className = "trashIcon";
  icon.setAttribute("aria-hidden", "true");
  remove.append(icon);
  remove.addEventListener("click", (event) => {
    event.stopPropagation();
    deletePage(item.id);
  });

  card.addEventListener("click", () => selectPage(item.id));
  card.addEventListener("contextmenu", (event) => openContextMenu(event, item.id));
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectPage(item.id);
    } else if (event.key === "Delete") {
      event.preventDefault();
      deletePage(item.id);
    } else if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      movePage(item.id, event.key === "ArrowUp" ? index - 1 : index + 1);
    }
  });
  card.addEventListener("dragstart", (event) => {
    draggedId = item.id;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", item.id);
    requestAnimationFrame(() => card.classList.add("dragging"));
  });
  card.addEventListener("dragend", () => {
    draggedId = null;
    document.querySelectorAll(".pageCard").forEach((node) => node.classList.remove("dragging", "dragTarget"));
  });
  card.addEventListener("dragover", (event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (draggedId !== item.id) card.classList.add("dragTarget");
  });
  card.addEventListener("dragleave", () => card.classList.remove("dragTarget"));
  card.addEventListener("drop", (event) => {
    event.preventDefault();
    card.classList.remove("dragTarget");
    movePage(draggedId, index);
  });

  card.append(thumbWrap, meta, remove);
  observeThumbnail(card, item, img, placeholder, index);
  return card;
}

function renderPageList() {
  thumbnailObserver?.disconnect();
  pageGrid.replaceChildren();
  pageCount.textContent = String(pages.length);
  const filesInUse = new Set(pages.map((item) => item.fileId));
  fileSummary.textContent = `파일 ${filesInUse.size}개 · ${pages.length}페이지`;
  editor.hidden = pages.length === 0;
  dropZone.hidden = pages.length > 0;
  if (pages.length === 0) setBackgroundActivity(false, "보이는 미리보기부터 생성");
  pages.forEach((item, index) => pageGrid.append(createPageCard(item, index)));
}

function movePage(pageId, requestedIndex) {
  const from = pages.findIndex((item) => item.id === pageId);
  if (from < 0) return;
  const to = Math.max(0, Math.min(requestedIndex, pages.length - 1));
  if (from === to) return;
  const [moved] = pages.splice(from, 1);
  pages.splice(to, 0, moved);
  hideContextMenu();
  renderPageList();
  if (selectedId) selectPage(selectedId);
  const selectedCard = pageGrid.querySelector(`[data-id="${CSS.escape(selectedId)}"]`);
  selectedCard?.scrollIntoView({ block: "nearest" });
}

async function cleanupUnusedDocuments() {
  const activeIds = new Set(pages.map((item) => item.fileId));
  for (const [fileId, source] of documents) {
    if (!activeIds.has(fileId)) {
      releaseThumbnailForFile(fileId);
      documents.delete(fileId);
      try { await destroyPreviewDocument(source.preview); } catch { /* already released */ }
    }
  }
}

function deletePage(pageId) {
  const index = pages.findIndex((item) => item.id === pageId);
  if (index < 0) return;
  const deletingSelected = selectedId === pageId;
  pages.splice(index, 1);
  if (deletingSelected) {
    selectedId = pages[Math.min(index, pages.length - 1)]?.id || null;
  }
  hideContextMenu();
  renderPageList();
  cleanupUnusedDocuments();
  if (selectedId) selectPage(selectedId, true);
  else clearMainPreview();
}

function clearMainPreview() {
  mainRenderNonce += 1;
  if (mainRenderTask) {
    try { mainRenderTask.cancel(); } catch { /* render already finished */ }
  }
  mainRenderTask = null;
  const context = mainPreview.getContext("2d");
  context?.clearRect(0, 0, mainPreview.width, mainPreview.height);
  mainPreview.width = 0;
  mainPreview.height = 0;
  selectedFileName.textContent = "페이지를 선택하세요";
  selectedPageLabel.textContent = "미리보기";
  previewLoading.hidden = true;
}

async function renderMainPreview(item) {
  const nonce = ++mainRenderNonce;
  let pdfPage = null;
  if (mainRenderTask) {
    try { mainRenderTask.cancel(); } catch { /* render already finished */ }
  }
  previewLoading.hidden = false;
  const source = documents.get(item.fileId);
  if (!source) return;
  try {
    pdfPage = await source.preview.getPage(item.pageIndex + 1);
    if (nonce !== mainRenderNonce) return;
    const base = pdfPage.getViewport({ scale: 1 });
    if (!Number.isFinite(base.width) || !Number.isFinite(base.height) || base.width <= 0 || base.height <= 0) {
      throw new Error("INVALID_PAGE_SIZE");
    }
    const availableWidth = Math.max(250, previewStage.clientWidth - 56);
    const availableHeight = Math.max(320, previewStage.clientHeight - 56);
    let scale = Math.min(availableWidth / base.width, availableHeight / base.height, 2.25);
    let viewport = pdfPage.getViewport({ scale });
    if (!Number.isFinite(viewport.width) || !Number.isFinite(viewport.height)
      || viewport.width <= 0 || viewport.height <= 0
      || viewport.width > availableWidth + 1 || viewport.height > availableHeight + 1) {
      throw new Error("UNSAFE_PREVIEW_SIZE");
    }
    let ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixels = viewport.width * viewport.height * ratio * ratio;
    if (pixels > LIMITS.maxPreviewPixels) {
      ratio *= Math.sqrt(LIMITS.maxPreviewPixels / pixels);
    }
    mainPreview.width = Math.max(1, Math.floor(viewport.width * ratio));
    mainPreview.height = Math.max(1, Math.floor(viewport.height * ratio));
    mainPreview.style.width = `${Math.floor(viewport.width)}px`;
    mainPreview.style.height = `${Math.floor(viewport.height)}px`;
    const context = mainPreview.getContext("2d", { alpha: false });
    context.save();
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, mainPreview.width, mainPreview.height);
    context.restore();
    mainRenderTask = pdfPage.render({
      canvasContext: context,
      viewport,
      transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0],
      annotationMode: AnnotationMode.DISABLE,
      intent: "display",
    });
    await mainRenderTask.promise;
  } catch (error) {
    if (String(error?.name) !== "RenderingCancelledException") {
      showStatus("이 페이지의 미리보기를 만들 수 없습니다.", true);
    }
  } finally {
    try { pdfPage?.cleanup(); } catch { /* document may have been destroyed */ }
    if (nonce === mainRenderNonce) previewLoading.hidden = true;
  }
}

function selectPage(pageId, force = false) {
  const item = pages.find((page) => page.id === pageId);
  if (!item) return Promise.resolve();
  const changed = selectedId !== pageId;
  selectedId = pageId;
  document.querySelectorAll(".pageCard").forEach((card) => {
    card.classList.toggle("selected", card.dataset.id === selectedId);
  });
  selectedFileName.textContent = item.fileName;
  selectedPageLabel.textContent = `원본 ${item.pageIndex + 1}페이지 · 현재 ${pages.indexOf(item) + 1}번째`;
  if (changed || force) return renderMainPreview(item);
  return Promise.resolve();
}

async function loadPreviewDocument(bytes, onProgress) {
  let passwordRequired = false;
  const pdfWorker = getSharedPdfWorker();
  const workerFailure = sharedPdfWorkerFailure;
  const task = getDocument({
    data: bytes,
    worker: pdfWorker,
    enableXfa: false,
    stopAtErrors: true,
    maxImageSize: LIMITS.maxPdfImagePixels,
    canvasMaxAreaInBytes: LIMITS.maxCanvasBytes,
    useWorkerFetch: false,
    disableAutoFetch: true,
    disableStream: true,
    useSystemFonts: false,
  });
  pendingPreviewTasks.add(task);
  task.onProgress = ({ loaded, total }) => {
    if (total > 0) onProgress(Math.min(1, loaded / total));
  };
  task.onPassword = () => {
    passwordRequired = true;
    task.destroy().catch(() => {});
  };
  let timeoutId;
  const openTimeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("PDF_OPEN_TIMEOUT")), 20_000);
  });
  try {
    return await Promise.race([task.promise, workerFailure, openTimeout]);
  } catch (error) {
    if (passwordRequired) throw new Error("PASSWORD_REQUIRED");
    const code = String(error?.message || error).toUpperCase();
    const workerFailed = code.includes("PDF_WORKER_FAILED");
    const openTimedOut = code.includes("PDF_OPEN_TIMEOUT");
    if (workerFailed || openTimedOut) {
      task.destroy().catch(() => {});
    }
    if (workerFailed || (openTimedOut && documents.size === 0)) {
      resetPdfWorker();
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    pendingPreviewTasks.delete(task);
  }
}

async function destroyPreviewDocument(preview) {
  const loadingTask = preview?.loadingTask;
  if (typeof loadingTask?.destroy === "function") {
    await loadingTask.destroy();
    return;
  }
  await preview?.cleanup?.();
}

async function addFiles(candidates, expectedGeneration) {
  if (expectedGeneration !== operationGeneration) return;
  const pdfFiles = candidates.filter((file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
  if (!pdfFiles.length) {
    showStatus("PDF 파일만 선택할 수 있습니다.", true);
    return;
  }
  if (documents.size + pdfFiles.length > LIMITS.maxFiles) {
    showStatus(`한 번에 최대 ${LIMITS.maxFiles}개 파일까지 처리할 수 있습니다.`, true);
    return;
  }

  const newBytes = pdfFiles.reduce((sum, file) => sum + file.size, 0);
  if (currentTotalBytes() + newBytes > LIMITS.maxTotalBytes) {
    showStatus(`전체 파일 크기는 ${formatBytes(LIMITS.maxTotalBytes)}를 넘을 수 없습니다.`, true);
    return;
  }

  showStatus("");
  showProcessing();
  thumbnailQueuePaused = true;
  let addedFiles = 0;
  let firstAddedId = null;
  const addedPageIds = [];
  const errors = [];

  try {
    for (let fileIndex = 0; fileIndex < pdfFiles.length; fileIndex += 1) {
      const file = pdfFiles[fileIndex];
      const fileBase = (fileIndex / pdfFiles.length) * 86;
      const fileSpan = 86 / pdfFiles.length;
      const fileStep = `파일 ${fileIndex + 1}/${pdfFiles.length}`;
      let preview = null;
      try {
        if (expectedGeneration !== operationGeneration) break;
        updateProcessing("파일 확인 중…", file.name, fileBase + 1, fileStep);
        if (file.size === 0 || file.size > LIMITS.maxFileBytes) {
          throw new Error(file.size === 0 ? "EMPTY" : "TOO_LARGE");
        }

        updateProcessing("파일 읽는 중…", `${file.name} · ${formatBytes(file.size)}`, fileBase + fileSpan * .06, fileStep);
        const bytes = await readFileBytes(file, (progress) => {
          updateProcessing("파일 읽는 중…", `${file.name} · 브라우저 메모리로 불러오는 중…`, fileBase + fileSpan * (.06 + progress * .36), fileStep);
        });
        if (expectedGeneration !== operationGeneration) break;
        if (!hasPdfSignature(bytes)) throw new Error("NOT_PDF");

        updateProcessing("PDF 여는 중…", `${file.name} · 페이지 수와 순서를 읽는 중…`, fileBase + fileSpan * .46, fileStep);
        const structureStartedAt = performance.now();
        let structureProgress = 0;
        const structureTimer = setInterval(() => {
          const elapsedSeconds = Math.max(1, Math.floor((performance.now() - structureStartedAt) / 1000));
          updateProcessing(
            "페이지 정보 읽는 중…",
            `${file.name} · ${elapsedSeconds}초 경과 · 페이지 수와 순서를 불러오는 중…`,
            fileBase + fileSpan * (.48 + structureProgress * .4),
            fileStep,
          );
        }, 1000);
        try {
          preview = await loadPreviewDocument(bytes, (progress) => {
            structureProgress = progress;
            updateProcessing(
              "페이지 정보 읽는 중…",
              `${file.name} · 페이지 순서와 개수를 읽는 중…`,
              fileBase + fileSpan * (.48 + progress * .4),
              fileStep,
            );
          });
        } finally {
          clearInterval(structureTimer);
        }
        if (expectedGeneration !== operationGeneration) {
          await destroyPreviewDocument(preview);
          preview = null;
          break;
        }
        const numPages = preview.numPages;
        updateProcessing("페이지 목록 만드는 중…", `${file.name} · ${numPages.toLocaleString()}페이지를 찾았습니다.`, fileBase + fileSpan * .92, `${fileStep} · ${numPages}페이지`);
        if (!numPages) throw new Error("NO_PAGES");
        if (pages.length + numPages > LIMITS.maxPages) throw new Error("TOO_MANY_PAGES");
        const fileId = crypto.randomUUID();
        const displayName = file.name.slice(0, 255);
        documents.set(fileId, {
          file,
          size: file.size,
          preview,
          name: displayName,
        });
        for (let pageIndex = 0; pageIndex < numPages; pageIndex += 1) {
          const id = crypto.randomUUID();
          if (!firstAddedId) firstAddedId = id;
          addedPageIds.push(id);
          pages.push({ id, fileId, fileName: displayName, pageIndex });
        }
        addedFiles += 1;
        updateProcessing("파일 분석 완료", `${file.name} · ${numPages.toLocaleString()}페이지`, fileBase + fileSpan, fileStep);
      } catch (error) {
        try { await destroyPreviewDocument(preview); } catch { /* incomplete document */ }
        if (expectedGeneration !== operationGeneration) break;
        const code = String(error?.message || error).toUpperCase();
        if (code.includes("PASSWORD") || code.includes("ENCRYPT")) errors.push(`${file.name}: 암호가 필요한 PDF는 지원하지 않습니다.`);
        else if (code.includes("PDF_WORKER_FAILED")) errors.push(`${file.name}: 이 브라우저에서 PDF 작업을 시작하지 못했습니다.`);
        else if (code.includes("PDF_OPEN_TIMEOUT")) errors.push(`${file.name}: 20초 동안 페이지 정보를 읽지 못해 중단했습니다.`);
        else if (code.includes("TOO_LARGE")) errors.push(`${file.name}: 파일당 100MB 제한을 초과했습니다.`);
        else if (code.includes("TOO_MANY_PAGES")) errors.push(`${file.name}: 전체 1,000페이지 제한을 초과합니다.`);
        else if (code.includes("EMPTY")) errors.push(`${file.name}: 빈 파일입니다.`);
        else errors.push(`${file.name}: 손상되었거나 지원하지 않는 PDF입니다.`);
        updateProcessing("이 파일은 건너뛰었습니다", errors[errors.length - 1], fileBase + fileSpan, fileStep);
      }
    }

    if (expectedGeneration !== operationGeneration) return;
    renderPageList();
    if (firstAddedId) {
      updateProcessing("편집 화면 여는 중…", "페이지 목록이 준비되었습니다. 큰 미리보기는 뒤에서 생성합니다.", 100, "편집 가능");
      const firstPreview = selectPage(firstAddedId, true);
      hideProcessing();
      await firstPreview;
      updateProcessing("준비 완료", `${addedFiles}개 파일 · ${addedPageIds.length.toLocaleString()}페이지`, 100, "완료");
    } else {
      updateProcessing("처리 완료", "불러올 수 있는 PDF가 없습니다.", 100, "완료");
    }

    if (errors.length) showStatus(errors.slice(0, 3).join(" · "), true);
    else if (addedFiles) showStatus(`${addedFiles}개 파일을 불러왔습니다. 실제 페이지 미리보기를 확인하세요.`);
  } finally {
    thumbnailQueuePaused = false;
    runThumbnailQueue();
    fileInput.value = "";
    hideProcessing();
  }
}

function queueFiles(fileList) {
  const files = [...fileList];
  const expectedGeneration = operationGeneration;
  addQueue = addQueue
    .then(() => addFiles(files, expectedGeneration))
    .catch(() => {
      if (expectedGeneration === operationGeneration) {
        showStatus("PDF를 처리하는 중 예기치 않은 문제가 발생했습니다.", true);
      }
    });
}

function createSampleFile(sampleKey) {
  const sample = samplePdfData[sampleKey];
  if (!sample) throw new Error("SAMPLE_NOT_FOUND");
  const binary = atob(sample.base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new File([bytes], sample.name, { type: "application/pdf", lastModified: 0 });
}

async function exportPdf() {
  if (!pages.length) return;
  downloadButton.disabled = true;
  showStatus("현재 순서대로 새 PDF를 만드는 중…");
  clearButton.disabled = true;
  [addButton, compactAddButton, addTileButton].forEach((button) => { button.disabled = true; });
  try {
    const usedFileIds = new Set(pages.map((item) => item.fileId));
    const sources = [];
    let sourceIndex = 0;
    for (const fileId of usedFileIds) {
      const source = documents.get(fileId);
      sourceIndex += 1;
      showStatus(`저장을 위해 원본 PDF를 다시 읽는 중… ${sourceIndex}/${usedFileIds.size}`);
      const bytes = new Uint8Array(await source.file.arrayBuffer());
      if (!hasPdfSignature(bytes)) throw new Error("SOURCE_NOT_PDF");
      sources.push({ fileId, bytes });
    }
    showStatus("현재 순서대로 새 PDF를 만드는 중…");
    const pageOrder = pages.map(({ fileId, pageIndex }) => ({ fileId, pageIndex }));
    const bytes = await processPdfExport(sources, pageOrder);
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeOutputName(outputName.value)}.pdf`;
    link.rel = "noopener";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showStatus("완료되었습니다. 현재 페이지 순서대로 새 PDF를 저장했습니다.");
  } catch {
    showStatus("PDF를 만드는 중 문제가 발생했습니다. 파일 크기나 손상 여부를 확인해 주세요.", true);
  } finally {
    downloadButton.disabled = false;
    clearButton.disabled = false;
    [addButton, compactAddButton, addTileButton].forEach((button) => { button.disabled = false; });
  }
}

async function clearAll() {
  operationGeneration += 1;
  resourceGeneration += 1;
  mainRenderNonce += 1;
  for (const reader of pendingFileReaders) {
    try { reader.abort(); } catch { /* reader already settled */ }
  }
  pendingFileReaders.clear();
  for (const task of pendingPreviewTasks) {
    try { task.destroy(); } catch { /* task already settled */ }
  }
  pendingPreviewTasks.clear();
  if (mainRenderTask) {
    try { mainRenderTask.cancel(); } catch { /* render already finished */ }
  }
  for (const url of thumbnailUrls.values()) URL.revokeObjectURL(url);
  thumbnailUrls.clear();
  thumbnailObserver?.disconnect();
  visibleThumbnailJobs = 0;
  while (thumbnailQueue.length) thumbnailQueue.shift().resolve(null);
  thumbnailPending.clear();
  const releases = [...documents.values()].map((source) => destroyPreviewDocument(source.preview).catch(() => {}));
  documents = new Map();
  pages = [];
  selectedId = null;
  await Promise.allSettled(releases);
  hideContextMenu();
  hideProcessing();
  clearMainPreview();
  showStatus("");
  renderPageList();
}

[chooseButton, addButton, compactAddButton, addTileButton].forEach((button) => {
  button.addEventListener("click", () => fileInput.click());
});
document.querySelectorAll("[data-sample-pdf]").forEach((button) => {
  button.addEventListener("click", () => {
    try {
      queueFiles([createSampleFile(button.dataset.samplePdf)]);
    } catch {
      showStatus("예시 PDF를 불러올 수 없습니다.", true);
    }
  });
});
fileInput.addEventListener("change", () => queueFiles(fileInput.files));
downloadButton.addEventListener("click", exportPdf);
clearButton.addEventListener("click", clearAll);
contextDelete.addEventListener("click", () => {
  if (contextTargetId) deletePage(contextTargetId);
});

["dragenter", "dragover"].forEach((type) => dropZone.addEventListener(type, (event) => {
  event.preventDefault();
  if ([...event.dataTransfer.types].includes("Files")) dropZone.classList.add("dragover");
}));
["dragleave", "drop"].forEach((type) => dropZone.addEventListener(type, (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragover");
}));
dropZone.addEventListener("drop", (event) => queueFiles(event.dataTransfer.files));
document.addEventListener("pointerdown", (event) => {
  if (!contextMenu.hidden && !contextMenu.contains(event.target)) hideContextMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") hideContextMenu();
});
window.addEventListener("blur", hideContextMenu);
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (selectedId) selectPage(selectedId, true);
  }, 180);
});
window.addEventListener("beforeunload", () => {
  resetPdfWorker();
  resetProcessorWorker();
});

if (typeof requestIdleCallback === "function") {
  requestIdleCallback(warmPdfWorker, { timeout: 800 });
} else {
  setTimeout(warmPdfWorker, 120);
}

renderPageList();
