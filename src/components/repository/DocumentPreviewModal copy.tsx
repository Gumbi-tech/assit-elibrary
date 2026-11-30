"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Info,
  Loader2,
  Maximize2,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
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

let clientPdfjsPromise: Promise<any> | null = null;

// Mirrors lib/pdf-cover.ts: legacy build + preloaded globalThis.pdfjsWorker
async function getClientPdfJs(): Promise<any> {
  if (!clientPdfjsPromise) {
    clientPdfjsPromise = (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const worker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
      (globalThis as any).pdfjsWorker = worker;
      return pdfjs;
    })().catch((err) => {
      clientPdfjsPromise = null;
      throw err;
    });
  }
  return clientPdfjsPromise;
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
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string>("");
  const [localSummary, setLocalSummary] = useState<string>("");
  const [localSummarizing, setLocalSummarizing] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<any>(null);
  const renderTaskRef = useRef<any>(null);

  const activeSummary = geminiSummary || localSummary;
  const busySummary = isSummarizing || localSummarizing;

  useEffect(() => {
    setCurrentPage(1);
    setTotalPages(document?.pages || 1);
    setZoomLevel(100);
    setPdfError("");
    setLocalSummary("");
    pdfDocRef.current = null;
  }, [document?.docId, document?.previewUrl]);

  useEffect(() => {
    if (!document) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && (key === "p" || key === "s")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
    };
  }, [document]);

  // Load PDF document
  useEffect(() => {
    let cancelled = false;

    async function loadPdf() {
      if (!document?.previewUrl || isLoading) return;

      setRenderingPage(true);
      setPdfError("");

      try {
        const pdfjs = await getClientPdfJs();

        const response = await fetch(document.previewUrl, {
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} while loading PDF`);
        }

        const arrayBuffer = await response.arrayBuffer();
        if (arrayBuffer.byteLength === 0) {
          throw new Error("Empty PDF response");
        }

        const loadingTask = pdfjs.getDocument({
          data: new Uint8Array(arrayBuffer),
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
      } catch (err) {
        if (!cancelled) {
          console.error("[DocumentPreviewModal][loadPdf] Error:", err);
          setPdfError(
            err instanceof Error ? err.message : "Unable to load PDF document."
          );
        }
      } finally {
        if (!cancelled) {
          setRenderingPage(false);
        }
      }
    }

    void loadPdf();
    return () => {
      cancelled = true;
    };
  }, [document?.previewUrl, isLoading]);

  // Render active page onto <canvas>
  useEffect(() => {
    let cancelled = false;

    async function renderCanvasPage() {
      const pdf = pdfDocRef.current;
      const canvas = canvasRef.current;

      if (!pdf || !canvas || activeTab !== "reader" || isLoading) return;

      if (renderTaskRef.current?.cancel) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
      }

      setRenderingPage(true);

      try {
        const pageNumber = Math.min(Math.max(1, currentPage), pdf.numPages || 1);
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const scale = (zoomLevel / 100) * 1.25;
        const viewport = page.getViewport({ scale });
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas 2D context unavailable");

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);

        const task = page.render({
          canvas,
          canvasContext: context,
          viewport,
        });
        renderTaskRef.current = task;
        await task.promise;

        page.cleanup?.();
        if (!cancelled) setPdfError("");
      } catch (err: any) {
        if (!cancelled && err?.name !== "RenderingCancelledException") {
          console.error("[DocumentPreviewModal][renderPage] Error:", err);
          setPdfError(
            err instanceof Error ? err.message : "Unable to render PDF page."
          );
        }
      } finally {
        if (!cancelled) {
          setRenderingPage(false);
        }
      }
    }

    void renderCanvasPage();

    return () => {
      cancelled = true;
      try {
        renderTaskRef.current?.cancel();
      } catch {}
    };
  }, [currentPage, zoomLevel, activeTab, isLoading, totalPages]);

  const effectiveTotalPages = useMemo(
    () => Math.max(1, totalPages || document?.pages || 1),
    [totalPages, document?.pages]
  );

  if (!document) return null;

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

  return (
    <div
      className="modal-backdrop protected-reader-backdrop"
      onContextMenu={(event) => event.preventDefault()}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <style>{`
        .protected-reader-content,
        .protected-reader-content * {
          user-select: none;
          -webkit-user-select: none;
        }

        .pdf-custom-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 8px 12px;
          margin-bottom: 10px;
          background: #F8FAFC;
          border: 1px solid #CBD5E1;
          border-radius: 2px;
          color: #0F294A;
          font-size: 12px;
        }

        .pdf-toolbar-group {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }

        .pdf-toolbar-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          padding: 5px 9px;
          border-radius: 2px;
          border: 1px solid #CBD5E1;
          background: #FFFFFF;
          color: #0F294A;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
        }

        .pdf-toolbar-btn:hover:not(:disabled) {
          background: #EAF3FC;
          border-color: #2678C8;
        }

        .pdf-toolbar-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .pdf-gemini-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 11px;
          border-radius: 2px;
          border: 1px solid #1E5F9A;
          background: #1E5F9A;
          color: #FFFFFF;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }

        .pdf-gemini-btn:hover:not(:disabled) {
          background: #003060;
        }

        .pdf-gemini-panel {
          margin-bottom: 12px;
          padding: 12px 14px;
          border-radius: 2px;
          border: 1px solid #BFDBFE;
          background: #F0F7FF;
          color: #0F294A;
          font-size: 12px;
          line-height: 1.65;
        }

        @media print {
          .protected-reader-backdrop,
          .repo-reader-modal {
            display: none !important;
            visibility: hidden !important;
          }
        }
      `}</style>

      <section
        className="repo-modal repo-reader-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        aria-busy={isLoading || renderingPage || busySummary}
      >
        <header className="repo-modal-header">
          <div className="repo-modal-header-left">
            <strong>
              <FileText size={15} /> {document.docId} · {document.courseCode}
            </strong>
          </div>

          <div className="repo-modal-tabs" role="group" aria-label="Preview mode">
            <button
              type="button"
              className={activeTab === "reader" ? "active" : ""}
              onClick={() => setActiveTab("reader")}
            >
              <BookOpen size={13} /> Reader View
            </button>
            <button
              type="button"
              className={activeTab === "info" ? "active" : ""}
              onClick={() => setActiveTab("info")}
            >
              <Info size={13} /> Metadata &amp; Details
            </button>
          </div>

          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              className="pdf-gemini-btn"
              onClick={() => void handleSummarizeWithGemini()}
              disabled={busySummary}
            >
              {busySummary ? (
                <>
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                  Summarizing...
                </>
              ) : (
                <>
                  <Sparkles size={13} aria-hidden="true" />
                  Summarize with Gemini
                </>
              )}
            </button>

            <button
              type="button"
              className="repo-modal-close"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="modal-body repo-modal-scrollable protected-reader-content">
          <div className="pdf-custom-toolbar" role="toolbar" aria-label="PDF reader controls">
            <div className="pdf-toolbar-group">
              <button
                type="button"
                className="pdf-toolbar-btn"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1 || renderingPage}
                aria-label="Previous page"
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <span style={{ fontWeight: 600, padding: "0 4px" }}>
                Page {currentPage} of {effectiveTotalPages}
              </span>
              <button
                type="button"
                className="pdf-toolbar-btn"
                onClick={() =>
                  setCurrentPage((p) => Math.min(effectiveTotalPages, p + 1))
                }
                disabled={currentPage >= effectiveTotalPages || renderingPage}
                aria-label="Next page"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>

            <div className="pdf-toolbar-group">
              <button
                type="button"
                className="pdf-toolbar-btn"
                onClick={() => setZoomLevel((z) => Math.max(70, z - 15))}
                aria-label="Zoom out"
              >
                <ZoomOut size={14} />
              </button>
              <span style={{ minWidth: "42px", textAlign: "center", fontWeight: 600 }}>
                {zoomLevel}%
              </span>
              <button
                type="button"
                className="pdf-toolbar-btn"
                onClick={() => setZoomLevel((z) => Math.min(180, z + 15))}
                aria-label="Zoom in"
              >
                <ZoomIn size={14} />
              </button>
              <button
                type="button"
                className="pdf-toolbar-btn"
                onClick={() => setZoomLevel(100)}
                title="Reset to 100%"
              >
                <Maximize2 size={13} /> Reset
              </button>
            </div>
          </div>

          {activeSummary && (
            <div className="pdf-gemini-panel" role="region" aria-label="Gemini Summary">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "6px",
                }}
              >
                <strong style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                  <Sparkles size={13} /> Gemini Summary
                </strong>
                <button
                  type="button"
                  onClick={() => setLocalSummary("")}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#1E5F9A",
                    fontSize: "11px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Hide
                </button>
              </div>
              <p style={{ margin: 0 }}>{activeSummary}</p>
            </div>
          )}

          {activeTab === "reader" ? (
            <div className="pdf-reader-container">
              {isLoading ? (
                <div
                  style={{
                    height: "68vh",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "10px",
                    border: "1px solid #CBD5E1",
                    borderRadius: "2px",
                    background: "#F8FAFC",
                    color: "#334155",
                    fontSize: "12px",
                  }}
                  role="status"
                  aria-live="polite"
                >
                  <Loader2 size={24} className="animate-spin" aria-hidden="true" />
                  <span>Loading document...</span>
                </div>
              ) : document.previewUrl && !pdfError ? (
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    height: "68vh",
                    overflow: "auto",
                    border: "1px solid #CBD5E1",
                    borderRadius: "2px",
                    background: "#E2E8F0",
                    display: "flex",
                    justifyContent: "center",
                    padding: "16px",
                  }}
                >
                  {renderingPage && (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "8px",
                        background: "rgba(248, 250, 252, 0.78)",
                        color: "#0F294A",
                        fontSize: "12px",
                        zIndex: 2,
                      }}
                    >
                      <Loader2 size={20} className="animate-spin" aria-hidden="true" />
                      <span>Rendering page {currentPage}...</span>
                    </div>
                  )}
                  <canvas
                    ref={canvasRef}
                    style={{
                      background: "#FFFFFF",
                      boxShadow: "0 4px 14px rgba(15, 41, 74, 0.14)",
                      maxWidth: "100%",
                      height: "auto",
                    }}
                  />
                </div>
              ) : (
                <div className="pdf-page-sheet">
                  <div className="pdf-page-header-stamp">
                    <span>
                      {document.courseCode} — {document.department}
                    </span>
                    <span>{document.category}</span>
                  </div>
                  <h1 className="pdf-document-title">{document.title}</h1>
                  <p className="pdf-document-author">
                    <b>Author:</b> {document.author} | <b>Uploaded:</b>{" "}
                    {document.uploadDate} | <b>Size:</b> {document.size}
                  </p>
                  <div className="pdf-content-divider" />
                  <div className="pdf-section-heading">Executive Summary &amp; Overview</div>
                  <p className="pdf-body-text">{document.summary}</p>
                  <div className="pdf-section-heading">Topics &amp; Syllabus Coverage</div>
                  <div className="pdf-topics-box">
                    <p>{document.topics}</p>
                  </div>
                  {pdfError && (
                    <p className="pdf-body-text" style={{ marginTop: "12px", color: "#991B1B" }}>
                      {pdfError}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="pdf-meta-container">
              <small>
                {document.docId} · {document.courseCode}
              </small>
              <h2 id="modal-title">{document.title}</h2>
              <p>{document.summary}</p>
              <dl>
                {(
                  [
                    ["Course", document.courseTitle],
                    ["Department", document.department],
                    ["Category", document.category],
                    ["Author", document.author],
                    ["File size", document.size],
                    ["Pages", String(document.pages)],
                    ["Uploaded", document.uploadDate],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="topics">
                <b>TOPICS COVERED</b>
                <p>{document.topics}</p>
              </div>
            </div>
          )}
        </div>

        <footer>
          <span style={{ marginRight: "auto", fontSize: "11px", color: "#64748B" }}>
            Read-only view · Printing &amp; downloading disabled
          </span>
          <button type="button" className="secondary" onClick={onClose}>
            Close
          </button>
        </footer>
      </section>
    </div>
  );
}