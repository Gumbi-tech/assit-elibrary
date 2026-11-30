"use client";

import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import type { RepositoryDocument } from "@/types/repository";

type Props = {
  document: (RepositoryDocument & { previewUrl?: string }) | null;
  onClose: () => void;
  onSummarizeWithGemini?: (doc: RepositoryDocument) => void | Promise<void>;
  geminiSummary?: string;
  isSummarizing?: boolean;
  isLoading?: boolean;
};

type ZoomMode = "auto" | "page-width" | "custom";

const DEFAULT_MODAL_SIZE = { width: 1240, height: 860 };
const MIN_MODAL_SIZE = { width: 480, height: 380 };

let clientPdfjsPromise: Promise<any> | null = null;

async function getClientPdfJs(): Promise<any> {
  if (!clientPdfjsPromise) {
    clientPdfjsPromise = (async () => {
      const runtimeImport = new Function("specifier", "return import(specifier);") as (
        specifier: string
      ) => Promise<any>;

      const pdfjs = await runtimeImport("/pdfjs/pdf.min.mjs");
      if (pdfjs?.GlobalWorkerOptions) {
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
      }
      return pdfjs;
    })().catch((err) => {
      clientPdfjsPromise = null;
      throw err;
    });
  }
  return clientPdfjsPromise;
}

function getClientUserHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem("elibrary_current_user");
    if (!raw) return {};
    return { "x-elibrary-user": encodeURIComponent(raw) };
  } catch {
    return {};
  }
}

export default function DocumentPreviewModal({
  document,
  onClose,
  onSummarizeWithGemini,
  geminiSummary,
  isSummarizing = false,
  isLoading = false,
}: Props) {
  const [activeTab, setActiveTab] = useState<"reader" | "info">("reader");
  const [zoomMode, setZoomMode] = useState<ZoomMode>("auto");
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [stageWidth, setStageWidth] = useState<number>(960);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>("1");
  const [totalPages, setTotalPages] = useState<number>(1);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string>("");
  const [localSummary, setLocalSummary] = useState<string>("");
  const [localSummarizing, setLocalSummarizing] = useState<boolean>(false);
  const [renderPassTick, setRenderPassTick] = useState<number>(0);

  const [modalSize, setModalSize] = useState<{ width: number; height: number }>(
    DEFAULT_MODAL_SIZE
  );
  const [isMaximized, setIsMaximized] = useState<boolean>(true);

  const modalRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pageContainerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const pdfDocRef = useRef<any>(null);
  const renderedKeysRef = useRef<Set<string>>(new Set());
  const slotRenderRef = useRef<
    Array<{ task: any; promise: Promise<void> } | null>
  >([]);
  const resizeStateRef = useRef<{
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  } | null>(null);

  const activeSummary = geminiSummary || localSummary;
  const busySummary = isSummarizing || localSummarizing;

  const effectiveTotalPages = useMemo(
    () => Math.max(1, totalPages || document?.pages || 1),
    [totalPages, document?.pages]
  );

  const effectiveScale = useMemo(() => {
    const standardPdfWidth = 612;
    const usableWidth = Math.max(260, stageWidth - 40);

    if (zoomMode === "page-width") {
      return Math.max(0.5, Math.min(2.5, usableWidth / standardPdfWidth));
    }
    if (zoomMode === "auto") {
      return Math.max(0.65, Math.min(1.75, (usableWidth / standardPdfWidth) * 0.96));
    }
    return Math.max(0.5, Math.min(2.5, (zoomPercent / 100) * 1.25));
  }, [zoomMode, zoomPercent, stageWidth]);

  async function cancelAllSlotRenders() {
    const pending = slotRenderRef.current.filter(Boolean) as Array<{
      task: any;
      promise: Promise<void>;
    }>;
    slotRenderRef.current = [];

    for (const entry of pending) {
      try {
        entry.task?.cancel?.();
      } catch {}
    }

    await Promise.allSettled(pending.map((entry) => entry.promise));
  }

  useEffect(() => {
    void cancelAllSlotRenders();
    setCurrentPage(1);
    setPageInput("1");
    setTotalPages(document?.pages || 1);
    setZoomMode("auto");
    setZoomPercent(100);
    setPdfError("");
    setLocalSummary("");
    setActiveTab("reader");
    setIsMaximized(true);
    renderedKeysRef.current.clear();
    pageContainerRefs.current = [];
    canvasRefs.current = [];
    pdfDocRef.current = null;
  }, [document?.docId, document?.previewUrl]);

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  useEffect(() => {
    if (!document) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [document, onClose]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const updateWidth = () => setStageWidth(stage.clientWidth || 960);
    updateWidth();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => updateWidth());
      observer.observe(stage);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, [document, activeTab, isMaximized, modalSize.width]);

  useEffect(() => {
    function handleMouseMove(e: MouseEvent) {
      const st = resizeStateRef.current;
      if (!st) return;

      const maxW = Math.max(MIN_MODAL_SIZE.width, window.innerWidth - 12);
      const maxH = Math.max(MIN_MODAL_SIZE.height, window.innerHeight - 12);

      setIsMaximized(false);
      setModalSize({
        width: Math.min(maxW, Math.max(MIN_MODAL_SIZE.width, st.startW + (e.clientX - st.startX))),
        height: Math.min(maxH, Math.max(MIN_MODAL_SIZE.height, st.startH + (e.clientY - st.startY))),
      });
    }

    function handleMouseUp() {
      resizeStateRef.current = null;
    }

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadPdf() {
      if (!document?.previewUrl || isLoading) return;

      await cancelAllSlotRenders();
      if (cancelled) return;

      setRenderingPage(true);
      setPdfError("");
      renderedKeysRef.current.clear();

      try {
        const pdfjs = await getClientPdfJs();
        const url = document.previewUrl;

        let pdfSource: { url: string } | { data: Uint8Array };
        if (url.startsWith("blob:") || url.startsWith("data:")) {
          pdfSource = { url };
        } else {
          const response = await fetch(url, {
            credentials: "include",
            cache: "no-store",
            headers: { ...getClientUserHeaders() },
          });
          if (!response.ok) {
            throw new Error(`HTTP ${response.status} while loading PDF`);
          }
          const arrayBuffer = await response.arrayBuffer();
          if (!arrayBuffer.byteLength) {
            throw new Error("Empty PDF response");
          }
          pdfSource = { data: new Uint8Array(arrayBuffer) };
        }

        const loadingTask = pdfjs.getDocument({
          ...pdfSource,
          isEvalSupported: false,
          useSystemFonts: false,
          verbosity: 0,
        });

        const loadedPdf = await loadingTask.promise;
        if (cancelled) {
          await loadedPdf.destroy?.();
          return;
        }

        pdfDocRef.current = loadedPdf;
        setTotalPages(loadedPdf.numPages || 1);
        setCurrentPage(1);
        setPageInput("1");
        setRenderPassTick((t) => t + 1);
      } catch (err) {
        if (!cancelled) {
          console.error("[DocumentPreviewModal][loadPdf] Error:", err);
          setPdfError(err instanceof Error ? err.message : "Unable to load PDF.");
        }
      } finally {
        if (!cancelled) setRenderingPage(false);
      }
    }

    void loadPdf();
    return () => {
      cancelled = true;
    };
  }, [document?.previewUrl, isLoading]);

  async function renderPageSafely(
    pageNumber: number,
    scale: number,
    isCancelled: () => boolean
  ) {
    const pdf = pdfDocRef.current;
    const slotIdx = pageNumber - 1;
    const canvas = canvasRefs.current[slotIdx];
    if (!pdf || !canvas || isCancelled()) return;

    const renderKey = `${pageNumber}@${scale.toFixed(2)}`;
    if (renderedKeysRef.current.has(renderKey)) return;

    const existing = slotRenderRef.current[slotIdx];
    if (existing) {
      try {
        existing.task?.cancel?.();
      } catch {}
      await Promise.allSettled([existing.promise]);
    }

    if (isCancelled()) return;

    const page = await pdf.getPage(pageNumber);
    if (isCancelled()) {
      page.cleanup?.();
      return;
    }

    const viewport = page.getViewport({ scale });
    const context = canvas.getContext("2d");
    if (!context) {
      page.cleanup?.();
      return;
    }

    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);

    const renderTask = page.render({
      canvas,
      canvasContext: context,
      viewport,
    });

    const guardedPromise = (async () => {
      try {
        await renderTask.promise;
        if (!isCancelled()) {
          renderedKeysRef.current.add(renderKey);
        }
      } catch (err: any) {
        if (err?.name !== "RenderingCancelledException") {
          throw err;
        }
      } finally {
        page.cleanup?.();
        if (slotRenderRef.current[slotIdx]?.task === renderTask) {
          slotRenderRef.current[slotIdx] = null;
        }
      }
    })();

    slotRenderRef.current[slotIdx] = { task: renderTask, promise: guardedPromise };
    await guardedPromise;
  }

  useEffect(() => {
    let cancelled = false;
    const pdf = pdfDocRef.current;
    if (!pdf || activeTab !== "reader" || isLoading || pdfError) return;

    const docPageCount = pdf.numPages || effectiveTotalPages;
    const startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(docPageCount, currentPage + 4);

    async function runBatch() {
      setRenderingPage(true);
      try {
        for (let p = startPage; p <= endPage; p += 1) {
          if (cancelled) return;
          await renderPageSafely(p, effectiveScale, () => cancelled);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("[DocumentPreviewModal][runBatch] Error:", err);
          setPdfError(err instanceof Error ? err.message : "Unable to render pages.");
        }
      } finally {
        if (!cancelled) setRenderingPage(false);
      }
    }

    void runBatch();
    return () => {
      cancelled = true;
    };
  }, [
    currentPage,
    effectiveScale,
    activeTab,
    isLoading,
    pdfError,
    effectiveTotalPages,
    renderPassTick,
  ]);

  useEffect(
    () => () => {
      void cancelAllSlotRenders();
      try {
        pdfDocRef.current?.destroy?.();
      } catch {}
    },
    [document?.docId, document?.previewUrl]
  );

  if (!document) return null;

  function handleResizeStart(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    const rect = modalRef.current?.getBoundingClientRect();
    resizeStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startW: rect?.width ?? modalSize.width,
      startH: rect?.height ?? modalSize.height,
    };
  }

  function goToPage(targetRaw: number) {
    const clamped = Math.min(
      Math.max(1, Math.floor(targetRaw)),
      effectiveTotalPages
    );
    setCurrentPage(clamped);
    setPageInput(String(clamped));
    setRenderPassTick((t) => t + 1);

    window.requestAnimationFrame(() => {
      const el = pageContainerRefs.current[clamped - 1];
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  function handleStageScroll() {
    const stage = stageRef.current;
    if (!stage) return;

    const stageTop = stage.getBoundingClientRect().top;
    let closestPage = currentPage;
    let closestDistance = Number.POSITIVE_INFINITY;

    for (let i = 0; i < effectiveTotalPages; i += 1) {
      const el = pageContainerRefs.current[i];
      if (!el) continue;
      const dist = Math.abs(el.getBoundingClientRect().top - stageTop - 12);
      if (dist < closestDistance) {
        closestDistance = dist;
        closestPage = i + 1;
      }
    }

    if (closestPage !== currentPage) {
      setCurrentPage(closestPage);
    }
  }

  function handlePageInputSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number(pageInput);
    if (Number.isFinite(parsed) && parsed >= 1) {
      goToPage(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  }

  function stepZoom(deltaPercent: number) {
    const currentApprox =
      zoomMode === "custom"
        ? zoomPercent
        : Math.round((effectiveScale / 1.25) * 100);
    const next = Math.min(180, Math.max(60, currentApprox + deltaPercent));
    renderedKeysRef.current.clear();
    setZoomMode("custom");
    setZoomPercent(next);
  }

  async function handleSummarizeWithGemini() {
    if (!document || busySummary) return;
    if (onSummarizeWithGemini) {
      setLocalSummarizing(true);
      try {
        await onSummarizeWithGemini(document);
      } finally {
        setLocalSummarizing(false);
      }
      return;
    }

    setLocalSummarizing(true);
    try {
      const res = await fetch("/api/gemini/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docId: document.docId,
          title: document.title,
          courseCode: document.courseCode,
          summary: document.summary,
          topics: document.topics,
          currentPage,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setLocalSummary(
          data.summary ||
            `${document.title} (${document.courseCode}) covers: ${document.topics}`
        );
      } else {
        setLocalSummary(
          `${document.title} (${document.courseCode}) — Key focus: ${document.topics}`
        );
      }
    } catch {
      setLocalSummary(
        `${document.title} (${document.courseCode}) — Key focus: ${document.topics}`
      );
    } finally {
      setLocalSummarizing(false);
    }
  }

  const isBlankOrLoading = Boolean(isLoading || !document.previewUrl);

  const modalStyle: React.CSSProperties = isMaximized
    ? {
        width: "100vw",
        height: "100vh",
        maxWidth: "100vw",
        maxHeight: "100vh",
        borderRadius: 0,
      }
    : {
        width: `${modalSize.width}px`,
        maxWidth: "calc(100vw - 12px)",
        height: `${modalSize.height}px`,
        maxHeight: "calc(100vh - 12px)",
        borderRadius: "8px",
      };

  return (
    <div
      className="compact-viewer-backdrop"
      style={{ padding: isMaximized ? 0 : "6px" }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <style>{`
        .compact-viewer-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(15, 18, 22, 0.72);
          backdrop-filter: blur(8px);
          font-family: Arial, Helvetica, sans-serif;
        }
        .compact-viewer-backdrop *,
        .compact-viewer-backdrop *:before,
        .compact-viewer-backdrop *:after {
          box-sizing: border-box;
        }
        .compact-modal {
          position: relative;
          display: flex;
          flex-direction: column;
          min-width: ${MIN_MODAL_SIZE.width}px;
          min-height: ${MIN_MODAL_SIZE.height}px;
          overflow: hidden;
          background: #38383d;
          color: #f1f3f4;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
        }
        /* Slim single-row icon bar to maximize reading space */
        .slim-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          height: 38px;
          padding: 0 10px;
          background: #282a2e;
          border-bottom: 1px solid #1a1c1f;
          flex-shrink: 0;
          font-size: 11px;
        }
        .slim-left {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }
        .slim-title {
          margin: 0 6px 0 2px;
          font-size: 12px;
          font-weight: 700;
          color: #ffffff;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 240px;
        }
        .slim-group {
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .icon-ctl {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 26px;
          height: 26px;
          border-radius: 4px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: #383b40;
          color: #e8eaed;
          cursor: pointer;
        }
        .icon-ctl:hover:not(:disabled) {
          background: #494d54;
        }
        .icon-ctl:disabled {
          opacity: 0.35;
          cursor: not-allowed;
        }
        .icon-ctl.active {
          background: #2678c8;
          border-color: #3b8ee0;
          color: #ffffff;
        }
        .icon-ctl.gemini {
          background: #1e5f9a;
          border-color: #2f7ac0;
          color: #ffffff;
        }
        .page-mini-form {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          color: #d0d5dd;
          font-size: 11px;
        }
        .page-mini-input {
          width: 36px;
          height: 24px;
          text-align: center;
          border-radius: 3px;
          border: 1px solid #1d1f22;
          background: #1e2024;
          color: #ffffff;
          font-size: 11px;
          font-weight: 700;
        }
        .zoom-mini-select {
          height: 24px;
          padding: 0 6px;
          border-radius: 3px;
          border: 1px solid #1d1f22;
          background: #1e2024;
          color: #ffffff;
          font-size: 11px;
        }
        .slim-sep {
          width: 1px;
          height: 16px;
          background: rgba(255, 255, 255, 0.14);
          margin: 0 2px;
        }
        .summary-banner {
          padding: 8px 14px;
          background: #1f242c;
          border-bottom: 1px solid #333b48;
          font-size: 11.5px;
          line-height: 1.5;
          color: #e2e8f0;
          flex-shrink: 0;
        }
        .reader-viewport {
          flex: 1;
          min-height: 0;
          width: 100%;
          height: 100%;
          overflow: auto;
          background: #525659;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 12px 16px 24px;
          gap: 12px;
        }
        .sheet-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
        }
        .sheet-num {
          font-size: 10px;
          color: #cbd5e1;
        }
        .sheet-canvas {
          max-width: 100%;
          height: auto;
          background: #ffffff;
          box-shadow: 0 6px 22px rgba(0, 0, 0, 0.45);
        }
        .blur-overlay {
          position: relative;
          flex: 1;
          width: 100%;
          min-height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          background:
            radial-gradient(circle at 25% 25%, rgba(148, 163, 184, 0.25), transparent 50%),
            radial-gradient(circle at 75% 75%, rgba(56, 189, 248, 0.18), transparent 52%),
            linear-gradient(135deg, rgba(60, 64, 72, 0.88), rgba(40, 43, 49, 0.94));
        }
        .blur-card {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          padding: 22px 28px;
          border-radius: 12px;
          background: rgba(30, 33, 38, 0.62);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(255, 255, 255, 0.16);
          color: #f8fafc;
          text-align: center;
        }
        .meta-box {
          width: min(820px, 100%);
          background: #282a2e;
          padding: 20px;
          border-radius: 8px;
          border: 1px solid rgba(255, 255, 255, 0.12);
        }
        .meta-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          margin-top: 12px;
        }
        .meta-item {
          padding: 10px;
          border-radius: 6px;
          background: #1b1d21;
        }
        .meta-item dt {
          font-size: 9.5px;
          text-transform: uppercase;
          color: #9aa2ad;
          margin-bottom: 3px;
        }
        .meta-item dd {
          margin: 0;
          font-size: 12px;
          font-weight: 600;
        }
        .resize-corner {
          position: absolute;
          right: 0;
          bottom: 0;
          width: 18px;
          height: 18px;
          cursor: nwse-resize;
          z-index: 10;
          background: linear-gradient(135deg, transparent 50%, rgba(255, 255, 255, 0.28) 50%);
        }
      `}</style>

      <section
        ref={modalRef}
        className="compact-modal"
        style={modalStyle}
        role="dialog"
        aria-modal="true"
        aria-labelledby="compact-viewer-title"
        aria-busy={isLoading || renderingPage || busySummary}
      >
        <header className="slim-bar">
          <div className="slim-left">
            <FileText size={14} color="#60a5fa" />
            <h2 id="compact-viewer-title" className="slim-title" title={document.title}>
              {document.title}
            </h2>

            {activeTab === "reader" && (
              <>
                <span className="slim-sep" />
                <div className="slim-group">
                  <button
                    type="button"
                    className="icon-ctl"
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage <= 1}
                    title="Previous page"
                    aria-label="Previous page"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-ctl"
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage >= effectiveTotalPages}
                    title="Next page"
                    aria-label="Next page"
                  >
                    <ChevronDown size={14} />
                  </button>
                  <form className="page-mini-form" onSubmit={handlePageInputSubmit}>
                    <input
                      type="number"
                      min={1}
                      max={effectiveTotalPages}
                      value={pageInput}
                      onChange={(e) => setPageInput(e.target.value)}
                      className="page-mini-input"
                      aria-label="Page number"
                    />
                    <span>/ {effectiveTotalPages}</span>
                  </form>
                </div>

                <span className="slim-sep" />
                <div className="slim-group">
                  <button
                    type="button"
                    className="icon-ctl"
                    onClick={() => stepZoom(-15)}
                    title="Zoom out"
                    aria-label="Zoom out"
                  >
                    <Minus size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-ctl"
                    onClick={() => stepZoom(15)}
                    title="Zoom in"
                    aria-label="Zoom in"
                  >
                    <Plus size={13} />
                  </button>
                  <select
                    aria-label="Zoom level"
                    className="zoom-mini-select"
                    value={zoomMode === "custom" ? String(zoomPercent) : zoomMode}
                    onChange={(e) => {
                      const val = e.target.value;
                      renderedKeysRef.current.clear();
                      if (val === "auto" || val === "page-width") {
                        setZoomMode(val);
                      } else {
                        setZoomMode("custom");
                        setZoomPercent(Number(val) || 100);
                      }
                    }}
                  >
                    <option value="auto">Auto</option>
                    <option value="page-width">Fit Width</option>
                    <option value="75">75%</option>
                    <option value="100">100%</option>
                    <option value="125">125%</option>
                    <option value="150">150%</option>
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="slim-group">
            <button
              type="button"
              className={`icon-ctl ${activeTab === "reader" ? "active" : ""}`}
              onClick={() => setActiveTab("reader")}
              title="Reader view"
              aria-label="Reader view"
            >
              <BookOpen size={13} />
            </button>
            <button
              type="button"
              className={`icon-ctl ${activeTab === "info" ? "active" : ""}`}
              onClick={() => setActiveTab("info")}
              title="Document details"
              aria-label="Document details"
            >
              <Info size={13} />
            </button>
            <button
              type="button"
              className="icon-ctl gemini"
              onClick={() => void handleSummarizeWithGemini()}
              disabled={busySummary}
              title="Summarize with Gemini"
              aria-label="Summarize with Gemini"
            >
              {busySummary ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            </button>
            {document.previewUrl && (
              <a
                href={document.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="icon-ctl"
                title="Open in new tab"
                aria-label="Open in new tab"
              >
                <ExternalLink size={13} />
              </a>
            )}
            <button
              type="button"
              className="icon-ctl"
              onClick={() => setIsMaximized((prev) => !prev)}
              title={isMaximized ? "Restore window" : "Full screen"}
              aria-label={isMaximized ? "Restore window" : "Full screen"}
            >
              {isMaximized ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
            <button
              type="button"
              className="icon-ctl"
              onClick={onClose}
              title="Close"
              aria-label="Close"
            >
              <X size={14} />
            </button>
          </div>
        </header>

        {activeSummary && (
          <div className="summary-banner" role="region" aria-label="Gemini Summary">
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
              <strong style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Sparkles size={12} color="#60a5fa" /> Summary
              </strong>
              <button
                type="button"
                onClick={() => setLocalSummary("")}
                style={{
                  background: "transparent",
                  border: 0,
                  color: "#93c5fd",
                  fontSize: 10.5,
                  cursor: "pointer",
                  textDecoration: "underline",
                }}
              >
                Hide
              </button>
            </div>
            <div>{activeSummary}</div>
          </div>
        )}

        {activeTab === "reader" ? (
          isBlankOrLoading ? (
            <div className="blur-overlay" role="status" aria-live="polite">
              <div className="blur-card">
                <Loader2 size={22} className="animate-spin" />
                <strong style={{ fontSize: 12 }}>Loading document...</strong>
              </div>
            </div>
          ) : !pdfError ? (
            <div
              ref={stageRef}
              className="reader-viewport"
              onScroll={handleStageScroll}
            >
              {Array.from({ length: effectiveTotalPages }, (_, index) => {
                const pageNum = index + 1;
                return (
                  <div
                    key={pageNum}
                    ref={(el) => {
                      pageContainerRefs.current[index] = el;
                    }}
                    className="sheet-wrap"
                  >
                    <span className="sheet-num">Page {pageNum}</span>
                    <canvas
                      ref={(el) => {
                        canvasRefs.current[index] = el;
                      }}
                      className="sheet-canvas"
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="reader-viewport">
              <div className="meta-box">
                <h3 style={{ marginTop: 0, fontSize: 15 }}>{document.title}</h3>
                <p style={{ fontSize: 12, color: "#fca5a5" }}>{pdfError}</p>
                <p style={{ fontSize: 12, color: "#cbd5e1" }}>{document.summary}</p>
              </div>
            </div>
          )
        ) : (
          <div className="reader-viewport">
            <div className="meta-box">
              <h3 style={{ marginTop: 0, fontSize: 15 }}>{document.title}</h3>
              <p style={{ fontSize: 12, color: "#cbd5e1", lineHeight: 1.55 }}>
                {document.summary}
              </p>
              <dl className="meta-grid">
                {(
                  [
                    ["Course", document.courseTitle],
                    ["Department", document.department],
                    ["Category", document.category],
                    ["Author", document.author],
                    ["File Size", document.size],
                    ["Pages", String(effectiveTotalPages)],
                    ["Uploaded", document.uploadDate],
                  ] as const
                ).map(([label, value]) => (
                  <div className="meta-item" key={label}>
                    <dt>{label}</dt>
                    <dd>{value || "Not provided"}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        )}

        {!isMaximized && (
          <div
            className="resize-corner"
            onMouseDown={handleResizeStart}
            title="Drag to resize"
            aria-label="Drag to resize"
          />
        )}
      </section>
    </div>
  );
}