"use client";

import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Maximize2,
  Minimize2,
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

const DEFAULT_MODAL_SIZE = { width: 1240, height: 860 };
const MIN_MODAL_SIZE = { width: 480, height: 380 };

export default function DocumentPreviewModal({
  document,
  onClose,
  onSummarizeWithGemini,
  geminiSummary,
  isSummarizing = false,
  isLoading = false,
}: Props) {
  const [activeTab, setActiveTab] = useState<"reader" | "info">("reader");
  const [localSummary, setLocalSummary] = useState<string>("");
  const [localSummarizing, setLocalSummarizing] = useState<boolean>(false);

  const [modalSize, setModalSize] = useState<{ width: number; height: number }>(
    DEFAULT_MODAL_SIZE
  );
  const [isMaximized, setIsMaximized] = useState<boolean>(true);

  const modalRef = useRef<HTMLElement | null>(null);
  const resizeStateRef = useRef<{
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  } | null>(null);

  const activeSummary = geminiSummary || localSummary;
  const busySummary = isSummarizing || localSummarizing;
  const isBlankOrLoading = Boolean(isLoading || !document?.previewUrl);

  const effectiveTotalPages = useMemo(
    () => Math.max(1, document?.pages || 1),
    [document?.pages]
  );

  useEffect(() => {
    setLocalSummary("");
    setActiveTab("reader");
    setIsMaximized(true);
  }, [document?.docId, document?.previewUrl]);

  useEffect(() => {
    if (!document) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [document, onClose]);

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
      className="browser-pdf-backdrop"
      style={{ padding: isMaximized ? 0 : "6px" }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <style>{`
        .browser-pdf-backdrop {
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
        .browser-pdf-backdrop *,
        .browser-pdf-backdrop *:before,
        .browser-pdf-backdrop *:after {
          box-sizing: border-box;
        }
        .browser-pdf-modal {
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
        .slim-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          height: 36px;
          padding: 0 10px;
          background: #282a2e;
          border-bottom: 1px solid #1a1c1f;
          flex-shrink: 0;
        }
        .slim-left {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }
        .slim-title {
          margin: 0;
          font-size: 12px;
          font-weight: 700;
          color: #ffffff;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 360px;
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
          text-decoration: none;
        }
        .icon-ctl:hover:not(:disabled) {
          background: #494d54;
        }
        .icon-ctl:disabled {
          opacity: 0.4;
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
        .summary-banner {
          padding: 8px 14px;
          background: #1f242c;
          border-bottom: 1px solid #333b48;
          font-size: 11.5px;
          line-height: 1.5;
          color: #e2e8f0;
          flex-shrink: 0;
        }
        .reader-stage {
          flex: 1;
          min-height: 0;
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          background: #525659;
        }
        .native-pdf-frame {
          flex: 1;
          width: 100%;
          height: 100%;
          border: 0;
          background: #525659;
        }
        .blur-overlay {
          position: relative;
          flex: 1;
          width: 100%;
          height: 100%;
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
        .meta-stage {
          flex: 1;
          min-height: 0;
          overflow: auto;
          padding: 20px;
          background: #242629;
        }
        .meta-box {
          max-width: 820px;
          margin: 0 auto;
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
        className="browser-pdf-modal"
        style={modalStyle}
        role="dialog"
        aria-modal="true"
        aria-labelledby="browser-pdf-title"
        aria-busy={isLoading || busySummary}
      >
        <header className="slim-bar">
          <div className="slim-left">
            <FileText size={14} color="#60a5fa" />
            <h2 id="browser-pdf-title" className="slim-title" title={document.title}>
              {document.title}
            </h2>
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
                title="Open in new browser tab"
                aria-label="Open in new browser tab"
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
          <div className="reader-stage">
            {isBlankOrLoading ? (
              <div className="blur-overlay" role="status" aria-live="polite">
                <div className="blur-card">
                  <Loader2 size={22} className="animate-spin" />
                  <strong style={{ fontSize: 12 }}>Loading document...</strong>
                </div>
              </div>
            ) : (
              <iframe
                src={document.previewUrl}
                title={document.title}
                className="native-pdf-frame"
              />
            )}
          </div>
        ) : (
          <div className="meta-stage">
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