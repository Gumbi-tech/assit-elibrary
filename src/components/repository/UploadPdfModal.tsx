'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, X } from 'lucide-react';

export interface UploadPdfMetadata {
  file: File;
  name?: string;
  author?: string;
  category: string;
  programs: string[];
  tags: string[];
  description?: string;
}

type Props = {
  isOpen: boolean;
  categories: string[];
  availablePrograms?: string[];
  defaultCategory?: string;
  onClose: () => void;
  onSubmitUpload: (
    payload: UploadPdfMetadata
  ) => Promise<{ ok: boolean; error?: string }>;
};

const DEFAULT_PROGRAM_BADGES = [
  'Software Engineering',
  'Cyber Security',
  'Multimedia',
  'Networking',
  'Communication',
  'Foundation Studies',
];

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const UploadPdfModal: React.FC<Props> = ({
  isOpen,
  categories,
  availablePrograms,
  defaultCategory = '',
  onClose,
  onSubmitUpload,
}) => {
  const programChoices =
    Array.isArray(availablePrograms) && availablePrograms.length > 0
      ? availablePrograms
      : DEFAULT_PROGRAM_BADGES;

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState(defaultCategory);
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([]);
  const [customProgramInput, setCustomProgramInput] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setCategory(
        categories.includes(defaultCategory)
          ? defaultCategory
          : categories[0] || ''
      );
      setErrorMsg('');
    }
  }, [isOpen, categories, defaultCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const applySelectedFile = (nextFile: File | null | undefined) => {
    if (!nextFile) return;
    const isPdf =
      nextFile.type === 'application/pdf' ||
      nextFile.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setErrorMsg('Please select a valid PDF file (.pdf).');
      return;
    }
    setErrorMsg('');
    setFile(nextFile);
  };

  const toggleProgramBadge = (prog: string) => {
    setSelectedPrograms((prev) => {
      const exists = prev.some((p) => p.toLowerCase() === prog.toLowerCase());
      if (exists) {
        return prev.filter((p) => p.toLowerCase() !== prog.toLowerCase());
      }
      return [...prev, prog];
    });
  };

  const addCustomPrograms = (raw: string) => {
    const parts = raw
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    setSelectedPrograms((prev) => {
      const seen = new Set(prev.map((p) => p.toLowerCase()));
      const next = [...prev];
      parts.forEach((p) => {
        if (!seen.has(p.toLowerCase())) {
          seen.add(p.toLowerCase());
          next.push(p);
        }
      });
      return next;
    });
  };

  const commitTagsFromText = (raw: string) => {
    const pieces = raw
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (pieces.length === 0) return;

    setTags((prev) => {
      const next = new Set(prev);
      pieces.forEach((p) => next.add(p));
      return Array.from(next);
    });
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commitTagsFromText(tagInput);
      setTagInput('');
    }
  };

  const removeTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!file) {
      setErrorMsg('Please choose a PDF file before uploading.');
      return;
    }

    const finalTags = Array.from(
      new Set([
        ...tags,
        ...tagInput
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
      ])
    );

    const extraPrograms = customProgramInput
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    const seenProg = new Set<string>();
    const finalPrograms: string[] = [];
    for (const p of [...selectedPrograms, ...extraPrograms]) {
      const key = p.toLowerCase();
      if (!seenProg.has(key)) {
        seenProg.add(key);
        finalPrograms.push(p);
      }
    }

    setIsSubmitting(true);
    try {
      const res = await onSubmitUpload({
        file,
        name: title.trim() || undefined,
        author: author.trim() || undefined,
        category,
        programs: finalPrograms,
        tags: finalTags,
        description: description.trim() || undefined,
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to upload PDF document.');
        return;
      }

      setTitle('');
      setAuthor('');
      setSelectedPrograms([]);
      setCustomProgramInput('');
      setTagInput('');
      setTags([]);
      setDescription('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onClose();
    } catch {
      setErrorMsg('A network error occurred while uploading the PDF.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="up-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <section
        className="up-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-pdf-modal-title"
      >
        <header className="up-head">
          <h2 id="upload-pdf-modal-title">Upload PDF resource</h2>
          <button
            type="button"
            className="up-close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close upload modal"
          >
            <X size={16} />
          </button>
        </header>

        <div className="up-body">
          {errorMsg && (
            <div role="alert" className="up-alert">
              {errorMsg}
            </div>
          )}

          <form
            id="upload-pdf-metadata-form"
            onSubmit={handleSubmit}
            className="up-grid"
          >
            <div className="up-col">
              <div className="up-field">
                <span>PDF document *</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={isSubmitting}
                  onChange={(e) => applySelectedFile(e.target.files?.[0])}
                  className="up-sr-input"
                />
                <div className="up-file-row">
                  <button
                    type="button"
                    className="up-choose-btn"
                    disabled={isSubmitting}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FileText size={15} aria-hidden="true" />
                    <span>{file ? 'Replace PDF' : 'Choose PDF'}</span>
                  </button>
                  <div className="up-file-status">
                    {file ? (
                      <>
                        <strong>{file.name}</strong>
                        <span>{formatBytes(file.size)}</span>
                      </>
                    ) : (
                      <span>No PDF chosen yet</span>
                    )}
                  </div>
                </div>
              </div>

              <label className="up-field">
                <span>Book / document title (optional)</span>
                <input
                  className="up-input"
                  type="text"
                  placeholder="Defaults to the PDF filename if left blank"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isSubmitting}
                />
              </label>

              <div className="up-pair">
                <label className="up-field">
                  <span>Author (optional)</span>
                  <input
                    className="up-input"
                    type="text"
                    placeholder="e.g. W. Stallings"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    disabled={isSubmitting}
                  />
                </label>

                <label className="up-field">
                  <span>Category</span>
                  <select
                    className="up-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    disabled={isSubmitting}
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="up-col">
              <div className="up-field">
                <span>Program badges (optional)</span>
                <div className="up-chips">
                  {programChoices.map((prog) => {
                    const active = selectedPrograms.some(
                      (p) => p.toLowerCase() === prog.toLowerCase()
                    );
                    return (
                      <button
                        key={prog}
                        type="button"
                        className={`up-toggle${active ? ' is-active' : ''}`}
                        aria-pressed={active}
                        disabled={isSubmitting}
                        onClick={() => toggleProgramBadge(prog)}
                      >
                        {prog}
                      </button>
                    );
                  })}
                </div>
                <input
                  className="up-input"
                  type="text"
                  placeholder="Additional program badges, comma-separated"
                  value={customProgramInput}
                  onChange={(e) => setCustomProgramInput(e.target.value)}
                  onBlur={() => {
                    addCustomPrograms(customProgramInput);
                    setCustomProgramInput('');
                  }}
                  disabled={isSubmitting}
                />
              </div>

              <div className="up-field">
                <label htmlFor="upload-tags-input">
                  <span>Recommendation tags (press Enter or comma)</span>
                </label>
                <input
                  id="upload-tags-input"
                  className="up-input"
                  type="text"
                  placeholder="e.g. tcp-ip, firewalls, exam-prep"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleTagKeyDown}
                  onBlur={() => {
                    commitTagsFromText(tagInput);
                    setTagInput('');
                  }}
                  disabled={isSubmitting}
                />
                {tags.length > 0 && (
                  <div className="up-chips">
                    {tags.map((tag) => (
                      <span key={tag} className="up-tag">
                        <span>#{tag}</span>
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          disabled={isSubmitting}
                          aria-label={`Remove tag ${tag}`}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <label className="up-field">
                <span>Summary / notes (optional)</span>
                <textarea
                  className="up-textarea"
                  rows={3}
                  placeholder="Short description of what this document covers"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={isSubmitting}
                />
              </label>
            </div>
          </form>
        </div>

        <footer className="up-foot">
          <button
            type="button"
            className="up-btn"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="upload-pdf-metadata-form"
            className="up-btn up-btn-primary"
            disabled={isSubmitting || !file}
          >
            {isSubmitting && (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            )}
            <span>{isSubmitting ? 'Uploading PDF...' : 'Upload PDF'}</span>
          </button>
        </footer>
      </section>

      <style jsx>{`
        .up-backdrop {
          --navy: #0f294a;
          --blue: #2678c8;
          --blue-hover: #1b67ad;
          --text: #26364b;
          --muted: #718096;
          --line: #e1e9f2;
          --field-bg: #edf2f8;

          position: fixed;
          inset: 0;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 28px;
          color: var(--text);
          background: rgba(15, 41, 74, 0.42);
          font-family: Arial, Helvetica, sans-serif;
          -webkit-font-smoothing: antialiased;
        }

        .up-backdrop *,
        .up-backdrop *::before,
        .up-backdrop *::after {
          box-sizing: border-box;
        }

        .up-backdrop button,
        .up-backdrop input,
        .up-backdrop select,
        .up-backdrop textarea {
          font-family: inherit;
        }

        .up-backdrop button:focus-visible,
        .up-backdrop input:focus-visible,
        .up-backdrop select:focus-visible,
        .up-backdrop textarea:focus-visible {
          outline: 3px solid var(--blue);
          outline-offset: 2px;
        }

        .up-sr-input {
          position: absolute;
          width: 1px;
          height: 1px;
          opacity: 0;
          pointer-events: none;
        }

        .up-modal {
          display: flex;
          flex-direction: column;
          width: min(920px, 100%);
          max-height: calc(100vh - 56px);
          overflow: hidden;
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          border: 1px solid #ffffff;
          border-radius: 16px;
          box-shadow: 0 24px 60px rgba(15, 41, 74, 0.24);
        }

        .up-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 18px 28px;
          background: #edf2f8;
          border-bottom: 1px solid var(--line);
        }

        .up-head h2 {
          margin: 0;
          color: var(--navy);
          font-size: 18px;
          font-weight: 700;
          letter-spacing: -0.02em;
          line-height: 1.25;
        }

        .up-close {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          color: var(--navy);
          background: #f7f9fc;
          border: 1px solid var(--line);
          border-radius: 8px;
          cursor: pointer;
        }

        .up-close:hover:not(:disabled) {
          background: #eaf3fc;
          border-color: var(--blue);
        }

        .up-close:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .up-body {
          padding: 28px 32px;
          overflow-y: auto;
        }

        .up-alert {
          margin-bottom: 22px;
          padding: 12px 16px;
          color: #991b1b;
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 10px;
          font-size: 13px;
          font-weight: 600;
        }

        .up-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 32px;
          align-items: start;
        }

        .up-col {
          display: flex;
          flex-direction: column;
          gap: 24px;
          min-width: 0;
        }

        .up-pair {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }

        .up-field {
          display: flex;
          flex-direction: column;
          gap: 9px;
          min-width: 0;
        }

        .up-field > span,
        .up-field > label > span {
          color: var(--navy);
          font-size: 13px;
          font-weight: 700;
        }

        .up-file-row {
          display: flex;
          align-items: center;
          gap: 14px;
          min-height: 50px;
          padding: 7px 14px;
          background: var(--field-bg);
          border: 1px solid var(--line);
          border-radius: 10px;
        }

        .up-choose-btn {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          height: 36px;
          padding: 0 14px;
          color: var(--navy);
          background: #f7f9fc;
          border: 1px solid var(--line);
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .up-choose-btn:hover:not(:disabled) {
          background: #eaf3fc;
          border-color: var(--blue);
        }

        .up-file-status {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 10px;
          flex: 1;
          min-width: 0;
          font-size: 13px;
          color: var(--muted);
        }

        .up-file-status strong {
          overflow: hidden;
          color: var(--navy);
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .up-file-status span {
          flex-shrink: 0;
          font-size: 12px;
        }

        .up-input,
        .up-select,
        .up-textarea {
          width: 100%;
          color: var(--navy);
          background: var(--field-bg);
          border: 1px solid var(--line);
          border-radius: 10px;
          font-size: 14px;
        }

        .up-input,
        .up-select {
          height: 46px;
          padding: 0 14px;
        }

        .up-textarea {
          padding: 12px 14px;
          line-height: 1.55;
          resize: vertical;
        }

        .up-input::placeholder,
        .up-textarea::placeholder {
          color: #64748b;
        }

        .up-input:focus,
        .up-select:focus,
        .up-textarea:focus {
          outline: none;
          background: #f7f9fc;
          border-color: var(--blue);
          box-shadow: 0 0 0 3px rgba(38, 120, 200, 0.16);
        }

        .up-input:disabled,
        .up-select:disabled,
        .up-textarea:disabled {
          color: #64748b;
          background: #e4ebf3;
          cursor: not-allowed;
        }

        .up-select {
          padding-right: 36px;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%2353647a' stroke-width='1.6' stroke-linecap='round'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 14px center;
          cursor: pointer;
          appearance: none;
          -webkit-appearance: none;
        }

        .up-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .up-toggle {
          padding: 7px 14px;
          color: #53647a;
          background: var(--field-bg);
          border: 1px solid var(--line);
          border-radius: 999px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }

        .up-toggle:hover:not(:disabled) {
          color: var(--navy);
          background: #eaf3fc;
        }

        .up-toggle.is-active {
          color: #ffffff;
          background: var(--navy);
          border-color: var(--navy);
        }

        .up-tag {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 10px 5px 12px;
          color: #1b67ad;
          background: #eaf3fc;
          border: 1px solid #d0dff0;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 600;
        }

        .up-tag button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          padding: 0;
          color: #1b67ad;
          background: transparent;
          border: 0;
          border-radius: 50%;
          cursor: pointer;
        }

        .up-foot {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          padding: 16px 32px;
          background: #edf2f8;
          border-top: 1px solid var(--line);
        }

        .up-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          height: 40px;
          padding: 0 20px;
          color: var(--navy);
          background: #f7f9fc;
          border: 1px solid var(--line);
          border-radius: 8px;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .up-btn:hover:not(:disabled) {
          background: #eaf3fc;
          border-color: var(--blue);
        }

        .up-btn:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        .up-btn-primary {
          color: #ffffff;
          background: var(--blue);
          border-color: var(--blue);
        }

        .up-btn-primary:hover:not(:disabled) {
          background: var(--blue-hover);
          border-color: var(--blue-hover);
        }

        @media (max-width: 780px) {
          .up-grid {
            grid-template-columns: 1fr;
            gap: 24px;
          }
        }

        @media (max-width: 560px) {
          .up-head,
          .up-body,
          .up-foot {
            padding-left: 20px;
            padding-right: 20px;
          }

          .up-pair {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};
