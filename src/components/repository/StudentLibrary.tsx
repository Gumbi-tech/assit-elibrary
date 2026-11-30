'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  fetchAuthorizedDocumentBlobUrl,
  fetchDocumentsRequest,
  type DocumentRecord,
} from '@/lib/library-api';
import type { RepositoryDocument } from '@/types/repository';
import { Download, Eye, Search, X } from 'lucide-react';
import { AsitBookLoader } from '@/components/AsitBookLoader';
import PortalHeader from './PortalHeader';
import DocumentPreviewModal from './DocumentPreviewModal';
import PdfThumbnail from './PdfThumbnail';
import UserSettings from './UserSettings';

type Props = {
  onSearch?: (query: string) => void;
  onLogout?: () => void;
  onNavigateHome?: () => void;
};

type TagLike = string | { name: string };
type ProgramLike = string | { name: string };

type OpenLibraryDocumentRecord = DocumentRecord & {
  author?: string | null;
  coverUrl?: string | null;
  description?: string | null;
  tags?: TagLike[];
  programs?: ProgramLike[];
  signedUrl?: string;
  uploadedBy?: { id: string; fullName: string; email: string } | null;
};

type PreviewableRepositoryDocument = RepositoryDocument & {
  previewUrl?: string;
};

interface RelatedBookMatch {
  doc: OpenLibraryDocumentRecord;
  score: number;
  sharedPrograms: string[];
  sharedTags: string[];
  isAdjacentCategoryMatch: boolean;
  reason: string;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function extractNames(items?: Array<string | { name: string }>): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => (typeof item === 'string' ? item : item?.name || ''))
    .map((val) => val.trim())
    .filter(Boolean);
}

function getGroupLetter(title: string): string {
  const first = (title || '').trim().charAt(0).toUpperCase();
  return /^[A-Z]$/.test(first) ? first : '#';
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getRelatedOpenLibraryBooks(
  target: OpenLibraryDocumentRecord,
  catalog: OpenLibraryDocumentRecord[]
): RelatedBookMatch[] {
  const targetCat = (target.category || '').trim().toLowerCase();
  const targetPrograms = extractNames(target.programs).map((p) => p.toLowerCase());
  const targetTags = extractNames(target.tags).map((t) => t.toLowerCase());

  const matches: RelatedBookMatch[] = [];

  for (const candidate of catalog) {
    if (candidate.id === target.id) continue;

    const candCat = (candidate.category || '').trim().toLowerCase();
    const candPrograms = extractNames(candidate.programs);
    const candTags = extractNames(candidate.tags);

    const sharedPrograms = candPrograms.filter((p) =>
      targetPrograms.includes(p.toLowerCase())
    );
    const sharedTags = candTags.filter((t) =>
      targetTags.includes(t.toLowerCase())
    );
    const sameCategory = Boolean(targetCat && candCat && targetCat === candCat);
    const isAdjacentCategoryMatch =
      sharedPrograms.length > 0 &&
      Boolean(targetCat && candCat && targetCat !== candCat);

    let score = 0;
    if (sharedPrograms.length > 0) {
      score += sharedPrograms.length * (isAdjacentCategoryMatch ? 6 : 4);
    }
    if (sharedTags.length > 0) {
      score += sharedTags.length * 3;
    }
    if (sameCategory) {
      score += 2;
    }

    if (score > 0) {
      const reasons: string[] = [];
      if (sharedPrograms.length > 0) {
        reasons.push(
          isAdjacentCategoryMatch
            ? `Program badge (${sharedPrograms.join(', ')}) in ${candidate.category || 'adjacent category'}`
            : `Program badge (${sharedPrograms.join(', ')})`
        );
      }
      if (sharedTags.length > 0) {
        reasons.push(`Tags: ${sharedTags.map((t) => `#${t}`).join(', ')}`);
      }
      if (sameCategory && sharedPrograms.length === 0) {
        reasons.push(`Category: ${candidate.category}`);
      }

      matches.push({
        doc: candidate,
        score,
        sharedPrograms,
        sharedTags,
        isAdjacentCategoryMatch,
        reason: reasons.join(' · '),
      });
    }
  }

  return matches
    .sort((a, b) => b.score - a.score || a.doc.name.localeCompare(b.doc.name))
    .slice(0, 4);
}

export const StudentLibrary: React.FC<Props> = ({
  onSearch,
  onLogout,
  onNavigateHome: _onNavigateHome,
}) => {
  const { currentUser, logout } = useAuth();

  const [dbCategories, setDbCategories] = useState<string[]>([]);
  const [documents, setDocuments] = useState<OpenLibraryDocumentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [programBadgeFilter, setProgramBadgeFilter] = useState<string>('ALL');
  const [activeLetter, setActiveLetter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'title' | 'recent'>('title');

  const [successMsg, setSuccessMsg] = useState('');
  const [pageError, setPageError] = useState('');

  const [relatedTargetDoc, setRelatedTargetDoc] =
    useState<OpenLibraryDocumentRecord | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PreviewableRepositoryDocument | null>(
    null
  );
  const [previewLoadingDocId, setPreviewLoadingDocId] = useState<string | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);

  const closePreviewModal = useCallback(() => {
    setPreviewLoadingDocId(null);
    setPreviewDoc((prev) => {
      if (prev?.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return null;
    });
  }, []);

  const loadOpenLibraryData = useCallback(
    async (opts?: { showSpinner?: boolean }) => {
      const showSpinner = opts?.showSpinner ?? !hasLoadedOnce;
      if (showSpinner) setIsLoading(true);
      setPageError('');

      try {
        const [docRes, catRes] = await Promise.all([
          fetchDocumentsRequest(),
          fetch('/api/categories', { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ]);

        if (docRes.ok && docRes.documents) {
          setDocuments(docRes.documents as OpenLibraryDocumentRecord[]);
        } else if (docRes.error) {
          setPageError(docRes.error);
        }

        if (catRes) {
          const rawCats = Array.isArray(catRes)
            ? catRes
            : Array.isArray(catRes?.categories)
            ? catRes.categories
            : [];
          const names = Array.from(
            new Map(
              rawCats
                .map((c: { name?: string } | string) =>
                  typeof c === 'string' ? c.trim() : (c?.name || '').trim()
                )
                .filter(Boolean)
                .map((n: string) => [n.toLowerCase(), n])
            ).values()
          ) as string[];
          setDbCategories(names);
        }
      } catch (err) {
        setPageError(
          err instanceof Error ? err.message : 'Failed to load open library catalog.'
        );
      } finally {
        setIsLoading(false);
        setHasLoadedOnce(true);
      }
    },
    [hasLoadedOnce]
  );

  useEffect(() => {
    void loadOpenLibraryData({ showSpinner: !hasLoadedOnce });
  }, [currentUser?.id, loadOpenLibraryData, hasLoadedOnce]);

  const categoryOptions = useMemo(() => {
    const merged = new Map<string, string>();
    for (const cat of dbCategories) {
      merged.set(cat.toLowerCase(), cat);
    }
    for (const doc of documents) {
      const docCat = (doc.category || '').trim();
      if (docCat && !merged.has(docCat.toLowerCase())) {
        merged.set(docCat.toLowerCase(), docCat);
      }
    }
    return Array.from(merged.values()).sort((a, b) => a.localeCompare(b));
  }, [dbCategories, documents]);

  const programBadgeOptions = useMemo(() => {
    const merged = new Map<string, string>();
    for (const doc of documents) {
      for (const prog of extractNames(doc.programs)) {
        if (!merged.has(prog.toLowerCase())) {
          merged.set(prog.toLowerCase(), prog);
        }
      }
    }
    return Array.from(merged.values()).sort((a, b) => a.localeCompare(b));
  }, [documents]);

  const handleResetFilters = useCallback(() => {
    setCategoryFilter('ALL');
    setProgramBadgeFilter('ALL');
    setActiveLetter('ALL');
    setSearchQuery('');
  }, []);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = documents.filter((doc) => {
      const isPdf =
        doc.mimeType === 'application/pdf' ||
        doc.filename.toLowerCase().endsWith('.pdf');
      if (!isPdf) return false;

      const docCategory = (doc.category || 'Uncategorized').trim();
      if (
        categoryFilter !== 'ALL' &&
        docCategory.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }

      const docPrograms = extractNames(doc.programs);
      if (
        programBadgeFilter !== 'ALL' &&
        !docPrograms.some(
          (p) => p.toLowerCase() === programBadgeFilter.toLowerCase()
        )
      ) {
        return false;
      }

      if (activeLetter !== 'ALL' && getGroupLetter(doc.name) !== activeLetter) {
        return false;
      }

      if (!q) return true;

      const docTags = extractNames(doc.tags);
      return (
        doc.name.toLowerCase().includes(q) ||
        (doc.author || '').toLowerCase().includes(q) ||
        docCategory.toLowerCase().includes(q) ||
        doc.filename.toLowerCase().includes(q) ||
        docPrograms.some((p) => p.toLowerCase().includes(q)) ||
        docTags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'recent') {
      return [...list].sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
      );
    }

    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [
    documents,
    categoryFilter,
    programBadgeFilter,
    activeLetter,
    searchQuery,
    sortBy,
  ]);

  const shelfSections = useMemo(() => {
    const bucketMap = new Map<string, OpenLibraryDocumentRecord[]>();
    for (const doc of filteredDocuments) {
      const key = getGroupLetter(doc.name);
      const list = bucketMap.get(key) || [];
      list.push(doc);
      bucketMap.set(key, list);
    }

    const sortedLetters = Array.from(bucketMap.keys()).sort((a, b) => {
      if (a === '#') return 1;
      if (b === '#') return -1;
      return a.localeCompare(b);
    });

    return sortedLetters.map((letter) => ({
      letter,
      books: bucketMap.get(letter) || [],
    }));
  }, [filteredDocuments]);

  const relatedMatches = useMemo(() => {
    if (!relatedTargetDoc) return [];
    return getRelatedOpenLibraryBooks(relatedTargetDoc, documents);
  }, [relatedTargetDoc, documents]);

  const mapToRepositoryDocument = (
    doc: OpenLibraryDocumentRecord
  ): RepositoryDocument => {
    const programs = extractNames(doc.programs);
    const tags = extractNames(doc.tags);
    return {
      docId: doc.id,
      courseCode: doc.category || 'OPEN',
      courseTitle: programs[0] || doc.category || 'Open Library',
      department: programs.join(', ') || 'Open Access',
      title: doc.name,
      summary: `${doc.category || 'General'} · ${doc.filename}`,
      category: doc.category || 'General',
      author: doc.author || doc.uploadedBy?.fullName || 'Library Contributor',
      size: formatFileSize(doc.size),
      pages: 1,
      uploadDate: doc.createdAt
        ? doc.createdAt.split('T')[0]
        : new Date().toISOString().split('T')[0],
      topics: tags.map((t) => `#${t}`).join(' '),
    };
  };

  const resolveStreamUrl = (
    doc: OpenLibraryDocumentRecord,
    download = false
  ): string => {
    const base =
      doc.signedUrl || `/api/documents/${encodeURIComponent(doc.id)}/file`;
    if (!download) return base;
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}download=1`;
  };

  const handlePreviewDoc = useCallback(
    async (doc: RepositoryDocument) => {
      setPageError('');
      setPreviewLoadingDocId(doc.docId);
      setPreviewDoc({ ...doc, previewUrl: undefined });

      try {
        const match = documents.find((item) => item.id === doc.docId);
        if (!match) return;

        const streamUrl = resolveStreamUrl(match, false);
        if (streamUrl.startsWith('blob:')) {
          setPreviewDoc({ ...doc, previewUrl: streamUrl });
          return;
        }

        const fetched = await fetchAuthorizedDocumentBlobUrl(streamUrl);
        if (!fetched.ok || !fetched.blobUrl) {
          setPageError(fetched.error || 'Unable to load PDF preview.');
          return;
        }

        setPreviewDoc({
          ...doc,
          previewUrl: fetched.blobUrl,
        });
      } finally {
        setPreviewLoadingDocId(null);
      }
    },
    [documents]
  );

  const handleDownload = useCallback(
    async (doc: RepositoryDocument) => {
      setPageError('');
      setDownloadingDocId(doc.docId);

      try {
        const match = documents.find((item) => item.id === doc.docId);
        if (!match) {
          setPageError('Document record not found.');
          return;
        }

        const downloadUrl = resolveStreamUrl(match, true);
        const fetched = await fetchAuthorizedDocumentBlobUrl(downloadUrl);
        if (!fetched.ok || !fetched.blobUrl) {
          setPageError(fetched.error || 'Failed to download PDF.');
          return;
        }

        const link = document.createElement('a');
        link.href = fetched.blobUrl;
        link.download = match.filename || `${doc.title}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(fetched.blobUrl!), 2000);

        setSuccessMsg(`Downloaded "${doc.title}".`);
        setTimeout(() => setSuccessMsg(''), 4000);
      } finally {
        setDownloadingDocId((prev) => (prev === doc.docId ? null : prev));
      }
    },
    [documents]
  );

  if (showSettings) {
    return (
      <UserSettings
        onBack={() => setShowSettings(false)}
        onLogout={onLogout || logout}
      />
    );
  }

  const hasActiveFilters =
    categoryFilter !== 'ALL' ||
    programBadgeFilter !== 'ALL' ||
    activeLetter !== 'ALL' ||
    searchQuery.trim().length > 0;

  return (
    <div className="repo-page asit-lib-page">
      <PortalHeader
        appName="Digital Resource Library"
        workspaceName="Open Library · Picture Shelf"
        version="v1.0"
        systemStatus="Online"
        onSearch={(q) => {
          setSearchQuery(q);
          onSearch?.(q);
        }}
        onLogout={onLogout || logout}
        onSettings={() => setShowSettings(true)}
      />

      <main className="asit-lib-main">
        {/* Intro */}
        <section className="asit-lib-intro">
          <div>
            
            <h1>Choose a book from the shelf</h1>
            <p>Select any cover to open it. Browse by letter, category or programme.</p>
          </div>
          <span className="asit-lib-count" aria-live="polite">
            <strong>{filteredDocuments.length}</strong>
            {filteredDocuments.length === 1 ? ' book' : ' books'}
          </span>
        </section>

        {/* Soft filter tray */}
        <section className="asit-lib-tray" aria-label="Find books">
          <div className="asit-lib-tray-row">
            <label className="asit-lib-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, author, category, programme or tag"
                aria-label="Search books"
              />
            </label>

            <select
              className="asit-lib-select"
              aria-label="Sort books"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'title' | 'recent')}
            >
              <option value="title">Title (A–Z)</option>
              <option value="recent">Recently added</option>
            </select>

            <select
              className="asit-lib-select"
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="ALL">All categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              className="asit-lib-select"
              aria-label="Filter by program badge"
              value={programBadgeFilter}
              onChange={(e) => setProgramBadgeFilter(e.target.value)}
            >
              <option value="ALL">All programmes</option>
              {programBadgeOptions.map((prog) => (
                <option key={prog} value={prog}>
                  {prog}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button type="button" className="asit-lib-link" onClick={handleResetFilters}>
                Reset
              </button>
            )}
          </div>

          <div className="asit-lib-alpha" role="navigation" aria-label="Alphabetical shelf index">
            <button
              type="button"
              className={`asit-lib-letter asit-lib-letter-all ${activeLetter === 'ALL' ? 'is-active' : ''}`}
              onClick={() => setActiveLetter('ALL')}
            >
              All
            </button>
            {[...ALPHABET, '#'].map((letter) => (
              <button
                key={letter}
                type="button"
                className={`asit-lib-letter ${activeLetter === letter ? 'is-active' : ''}`}
                aria-pressed={activeLetter === letter}
                onClick={() => setActiveLetter((prev) => (prev === letter ? 'ALL' : letter))}
              >
                {letter}
              </button>
            ))}
          </div>
        </section>

        {pageError && (
          <div role="alert" className="asit-lib-note asit-lib-note-error">
            {pageError}
          </div>
        )}

        {successMsg && (
          <div role="status" className="asit-lib-note">
            {successMsg}
          </div>
        )}

        {/* Shelves */}
        {isLoading ? (
          <div role="status" aria-live="polite" className="asit-lib-loading">
            <AsitBookLoader size={84} label="Loading open library shelf..." />
          </div>
        ) : shelfSections.length === 0 ? (
          <section className="asit-lib-shelf asit-lib-empty">
            <h2>{hasActiveFilters ? 'No matching books found' : 'The open library is empty'}</h2>
            <p>
              {hasActiveFilters
                ? 'Try clearing your search, category, programme or letter filter.'
                : 'No books have been published to the open library yet.'}
            </p>
            {hasActiveFilters && (
              <button type="button" className="asit-lib-link" onClick={handleResetFilters}>
                Clear all filters
              </button>
            )}
          </section>
        ) : (
          <div className="asit-lib-shelves">
            {shelfSections.map(({ letter, books }) => (
              <section key={letter} className="asit-lib-shelf" aria-label={`Books starting with ${letter}`}>
                <header className="asit-lib-shelf-head">
                  <span className="asit-lib-badge">{letter}</span>
                  <span className="asit-lib-shelf-count">
                    {books.length} {books.length === 1 ? 'book' : 'books'}
                  </span>
                </header>

                <div className="asit-lib-grid">
                  {books.map((book) => (
                    <button
                      key={book.id}
                      type="button"
                      className="asit-book"
                      onClick={() => setRelatedTargetDoc(book)}
                      aria-label={`Open ${book.name}`}
                    >
                      <span className="asit-cover">
                        <PdfThumbnail
                          coverUrl={book.coverUrl}
                          title={book.name}
                          department={book.category || 'Open Library'}
                        />
                      </span>
                      <span className="asit-book-title" title={book.name}>
                        {book.name}
                      </span>
                      <span className="asit-book-author">
                        {book.author || book.category || 'Open Access'}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Book details & related books */}
      {relatedTargetDoc && (
        <div
          className="asit-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setRelatedTargetDoc(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setRelatedTargetDoc(null);
          }}
        >
          <section
            className="asit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-related-book-title"
          >
            <button
              type="button"
              className="asit-modal-close"
              onClick={() => setRelatedTargetDoc(null)}
              aria-label="Close"
              autoFocus
            >
              <X size={18} />
            </button>

            <div className="asit-modal-grid">
              <div className="asit-modal-cover">
                <span className="asit-cover asit-cover-static">
                  <PdfThumbnail
                    coverUrl={relatedTargetDoc.coverUrl}
                    title={relatedTargetDoc.name}
                    department={relatedTargetDoc.category || 'Open Library'}
                  />
                </span>
              </div>

              <div className="asit-modal-info">
                <span className="asit-lib-kicker">{relatedTargetDoc.category || 'Open Library'}</span>
                <h2 id="student-related-book-title">{relatedTargetDoc.name}</h2>
                <p className="asit-modal-meta">
                  {relatedTargetDoc.author ? `By ${relatedTargetDoc.author} · ` : ''}
                  {formatFileSize(relatedTargetDoc.size)} · Open access
                </p>

                {(extractNames(relatedTargetDoc.programs).length > 0 ||
                  extractNames(relatedTargetDoc.tags).length > 0) && (
                  <div className="asit-chips">
                    {extractNames(relatedTargetDoc.programs).map((prog) => (
                      <span key={prog} className="asit-chip">
                        {prog}
                      </span>
                    ))}
                    {extractNames(relatedTargetDoc.tags).map((tag) => (
                      <span key={tag} className="asit-chip">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                <h3 className="asit-modal-subhead">Related books ({relatedMatches.length})</h3>

                {relatedMatches.length === 0 ? (
                  <p className="asit-modal-empty">
                    No related books matched by programme or topic tags yet.
                  </p>
                ) : (
                  <ul className="asit-related">
                    {relatedMatches.map(({ doc: rel, reason, isAdjacentCategoryMatch }) => (
                      <li key={rel.id}>
                        <div>
                          <strong>{rel.name}</strong>
                          <span>
                            {reason}
                            {isAdjacentCategoryMatch ? ' · Cross-category link' : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="asit-lib-link"
                          onClick={() => setRelatedTargetDoc(rel)}
                        >
                          View
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <footer className="asit-modal-footer">
            
              <button
                type="button"
                className="asit-btn-primary"
                onClick={() => {
                  const target = relatedTargetDoc;
                  setRelatedTargetDoc(null);
                  void handlePreviewDoc(mapToRepositoryDocument(target));
                }}
              >
                <Eye size={14} />
                <span>Open PDF</span>
              </button>
            </footer>
          </section>
        </div>
      )}

      <DocumentPreviewModal
        document={previewDoc}
        onClose={closePreviewModal}
        onDownload={handleDownload}
        isLoading={Boolean(previewLoadingDocId && previewDoc?.docId === previewLoadingDocId)}
        isDownloading={Boolean(downloadingDocId && previewDoc?.docId === downloadingDocId)}
      />

      <style jsx>{`
        .asit-lib-page.repo-page {
          --navy: #0f294a;
          --blue: #2678c8;
          --text: #26364b;
          --muted: #718096;
          --line: #e1e9f2;
          --raised: linear-gradient(145deg, #ffffff 0%, #eef3f9 100%);
          --raised-shadow: 8px 10px 24px rgba(15, 41, 74, 0.08), -6px -6px 16px rgba(255, 255, 255, 0.95);
          --recess-shadow: inset 8px 10px 22px rgba(15, 41, 74, 0.1), inset 2px 3px 6px rgba(15, 41, 74, 0.06),
            inset -8px -8px 18px rgba(255, 255, 255, 0.9);

          min-height: 100vh;
          color: var(--text);
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          font-family: Arial, Helvetica, sans-serif;
          -webkit-font-smoothing: antialiased;
        }

        .asit-lib-page *,
        .asit-lib-page *::before,
        .asit-lib-page *::after {
          box-sizing: border-box;
        }

        .asit-lib-page button,
        .asit-lib-page input,
        .asit-lib-page select {
          font-family: inherit;
        }

        .asit-lib-page button:focus-visible,
        .asit-lib-page input:focus-visible,
        .asit-lib-page select:focus-visible {
          outline: 3px solid var(--blue);
          outline-offset: 2px;
        }

        .asit-lib-main {
          width: min(1240px, calc(100% - 48px));
          margin: 0 auto;
          padding: 40px 0 72px;
        }

        /* Intro */

        .asit-lib-intro {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 28px;
        }

        .asit-lib-kicker {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 12px;
          color: var(--blue);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.14em;
          text-transform: uppercase;
        }

        .asit-lib-kicker::before {
          content: '';
          width: 22px;
          height: 2px;
          background: #e5b900;
        }

        .asit-lib-intro h1 {
          margin: 0;
          color: var(--navy);
          font-size: clamp(28px, 3.4vw, 40px);
          font-weight: 700;
          letter-spacing: -0.045em;
          line-height: 1.1;
        }

        .asit-lib-intro p {
          margin: 12px 0 0;
          color: var(--muted);
          font-size: 14px;
          line-height: 1.8;
        }

        .asit-lib-count {
          flex-shrink: 0;
          padding: 8px 16px;
          color: var(--muted);
          background: #edf2f8;
          border: 1px solid var(--line);
          border-radius: 999px;
          box-shadow: inset 2px 3px 6px rgba(15, 41, 74, 0.1), inset -2px -2px 5px rgba(255, 255, 255, 0.9);
          font-size: 12px;
        }

        .asit-lib-count strong {
          color: var(--navy);
          font-size: 14px;
        }

        /* Filter tray: raised surface, recessed controls */

        .asit-lib-tray {
          padding: 18px;
          background: var(--raised);
          border: 1px solid #ffffff;
          border-radius: 16px;
          box-shadow: var(--raised-shadow);
        }

        .asit-lib-tray-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
        }

        .asit-lib-search {
          display: flex;
          flex: 1 1 280px;
          align-items: center;
          gap: 9px;
          height: 40px;
          padding: 0 14px;
          color: #53647a;
          background: #edf2f8;
          border: 1px solid var(--line);
          border-radius: 10px;
          box-shadow: inset 3px 4px 9px rgba(15, 41, 74, 0.1), inset -3px -3px 8px rgba(255, 255, 255, 0.9);
        }

        .asit-lib-search:focus-within {
          border-color: var(--blue);
        }

        .asit-lib-search input {
          flex: 1;
          min-width: 0;
          color: var(--navy);
          background: transparent;
          border: 0;
          outline: 0;
          font-size: 13px;
        }

        .asit-lib-search input::placeholder {
          color: #8490a0;
        }

        .asit-lib-select {
          height: 40px;
          padding: 0 32px 0 14px;
          color: var(--navy);
          background-color: #ffffff;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23718096' stroke-width='1.6' stroke-linecap='round'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 12px center;
          border: 1px solid var(--line);
          border-radius: 10px;
          box-shadow: 3px 4px 10px rgba(15, 41, 74, 0.06), -2px -2px 6px rgba(255, 255, 255, 0.9);
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          appearance: none;
          -webkit-appearance: none;
        }

        .asit-lib-link {
          padding: 4px 0;
          color: var(--navy);
          background: transparent;
          border: 0;
          border-bottom: 1px solid currentColor;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }

        .asit-lib-link:hover {
          color: var(--blue);
        }

        /* Alphabet */

        .asit-lib-alpha {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 16px;
          padding-top: 16px;
          border-top: 1px solid rgba(15, 41, 74, 0.08);
        }

        .asit-lib-letter {
          min-width: 32px;
          height: 32px;
          padding: 0 8px;
          color: #53647a;
          background: transparent;
          border: 1px solid transparent;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: background-color 0.15s ease, color 0.15s ease;
        }

        .asit-lib-letter:hover {
          color: var(--navy);
          background: #eaf3fc;
        }

        .asit-lib-letter.is-active {
          color: #ffffff;
          background: var(--navy);
          box-shadow: 0 5px 12px rgba(15, 41, 74, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.15);
        }

        .asit-lib-letter-all {
          margin-right: 6px;
        }

        /* Notices */

        .asit-lib-note {
          margin-top: 16px;
          padding: 12px 16px;
          color: #1b67ad;
          background: #eaf3fc;
          border: 1px solid #d0dff0;
          border-radius: 10px;
          font-size: 12px;
        }

        .asit-lib-note-error {
          color: #b91c1c;
          background: #fef2f2;
          border-color: #fecaca;
        }

        .asit-lib-loading {
          position: fixed;
          inset: 0;
          z-index: 40;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          background: rgba(247, 249, 252, 0.78);
          backdrop-filter: blur(3px);
        }

        /* Alphabetical groups: open layout without individual containers */

        .asit-lib-shelves {
          display: flex;
          flex-direction: column;
          gap: 34px;
          margin-top: 28px;
        }

        .asit-lib-shelf {
          padding: 0;
          background: transparent;
          border: 0;
          border-radius: 0;
          box-shadow: none;
        }

        .asit-lib-shelf-head {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 26px;
        }

        .asit-lib-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 44px;
          height: 44px;
          color: var(--navy);
          background: var(--raised);
          border: 1px solid #ffffff;
          border-radius: 50%;
          box-shadow: 4px 5px 12px rgba(15, 41, 74, 0.14), -3px -3px 8px rgba(255, 255, 255, 0.95);
          font-size: 18px;
          font-weight: 700;
        }

        .asit-lib-shelf-count {
          color: var(--muted);
          font-size: 12px;
        }

        .asit-lib-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
          gap: 34px 30px;
          align-items: start;
        }

        .asit-lib-empty {
          margin-top: 28px;
          text-align: center;
        }

        .asit-lib-empty h2 {
          margin: 0 0 8px;
          color: var(--navy);
          font-size: 20px;
          font-weight: 700;
          letter-spacing: -0.02em;
        }

        .asit-lib-empty p {
          max-width: 420px;
          margin: 0 auto 14px;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.8;
        }

        /* The book: a 3D cover with a spine, stacked page edge and soft shadow */

        .asit-book {
          display: flex;
          flex-direction: column;
          gap: 4px;
          width: 100%;
          padding: 0;
          text-align: left;
          background: transparent;
          border: 0;
          cursor: pointer;
          perspective: 900px;
        }

        .asit-cover {
          position: relative;
          display: block;
          width: 100%;
          aspect-ratio: 2 / 3;
          margin-bottom: 10px;
          overflow: hidden;
          background: #ffffff;
          border-radius: 3px 7px 7px 3px;
          box-shadow: 1px 0 0 #ffffff, 2px 0 0 #d4dde8, 3px 0 0 #ffffff, 4px 0 0 #cfd9e5,
            9px 14px 22px rgba(15, 41, 74, 0.24), 2px 3px 5px rgba(15, 41, 74, 0.14);
          transform-origin: left center;
          transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease;
        }

        .asit-cover::before {
          content: '';
          position: absolute;
          inset: 0;
          z-index: 2;
          background: linear-gradient(90deg, rgba(15, 41, 74, 0.34) 0, rgba(255, 255, 255, 0.4) 4px,
            rgba(15, 41, 74, 0.12) 9px, transparent 16px);
          pointer-events: none;
        }

        .asit-cover::after {
          content: '';
          position: absolute;
          inset: 0;
          z-index: 2;
          background: linear-gradient(135deg, rgba(255, 255, 255, 0.3) 0%, transparent 42%);
          pointer-events: none;
        }

        .asit-book:hover .asit-cover,
        .asit-book:focus-visible .asit-cover {
          transform: rotateY(-16deg) translateY(-6px);
          box-shadow: 1px 0 0 #ffffff, 2px 0 0 #d4dde8, 3px 0 0 #ffffff, 4px 0 0 #cfd9e5,
            16px 22px 30px rgba(15, 41, 74, 0.3), 3px 4px 8px rgba(15, 41, 74, 0.16);
        }

        .asit-book:active .asit-cover {
          transform: rotateY(-8deg) translateY(-2px);
        }

        .asit-book-title {
          overflow: hidden;
          color: var(--navy);
          font-size: 13px;
          font-weight: 700;
          line-height: 1.35;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .asit-book-author {
          overflow: hidden;
          color: var(--muted);
          font-size: 12px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        /* Modal */

        .asit-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          background: rgba(15, 41, 74, 0.45);
          backdrop-filter: blur(4px);
        }

        .asit-modal {
          position: relative;
          width: min(760px, 100%);
          max-height: calc(100vh - 48px);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: linear-gradient(180deg, #ffffff 0%, #f3f7fb 100%);
          border: 1px solid #ffffff;
          border-radius: 20px;
          box-shadow: 0 30px 70px rgba(15, 41, 74, 0.35);
        }

        .asit-modal-close {
          position: absolute;
          top: 14px;
          right: 14px;
          z-index: 3;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          color: var(--navy);
          background: var(--raised);
          border: 1px solid #ffffff;
          border-radius: 50%;
          box-shadow: 3px 4px 10px rgba(15, 41, 74, 0.14), -2px -2px 6px rgba(255, 255, 255, 0.95);
          cursor: pointer;
        }

        .asit-modal-grid {
          display: grid;
          grid-template-columns: 200px minmax(0, 1fr);
          gap: 32px;
          padding: 34px 34px 24px;
          overflow-y: auto;
        }

        .asit-modal-cover {
          padding: 6px 12px 0 0;
        }

        .asit-cover-static {
          margin-bottom: 0;
          transform: rotateY(-12deg);
        }

        .asit-modal-cover {
          perspective: 900px;
        }

        .asit-modal-info h2 {
          margin: 0;
          color: var(--navy);
          font-size: 26px;
          font-weight: 700;
          letter-spacing: -0.035em;
          line-height: 1.15;
        }

        .asit-modal-meta {
          margin: 10px 0 0;
          color: var(--muted);
          font-size: 13px;
        }

        .asit-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 14px;
        }

        .asit-chip {
          padding: 4px 11px;
          color: #53647a;
          background: #edf2f8;
          border: 1px solid var(--line);
          border-radius: 999px;
          box-shadow: inset 2px 2px 5px rgba(15, 41, 74, 0.08), inset -2px -2px 4px rgba(255, 255, 255, 0.9);
          font-size: 11px;
          font-weight: 600;
        }

        .asit-modal-subhead {
          margin: 26px 0 10px;
          color: var(--navy);
          font-size: 14px;
          font-weight: 700;
        }

        .asit-modal-empty {
          margin: 0;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.7;
        }

        .asit-related {
          display: flex;
          flex-direction: column;
          margin: 0;
          padding: 0;
          list-style: none;
        }

        .asit-related li {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding: 12px 0;
          border-top: 1px solid rgba(15, 41, 74, 0.08);
        }

        .asit-related strong {
          display: block;
          color: var(--navy);
          font-size: 13px;
        }

        .asit-related span {
          display: block;
          margin-top: 3px;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.5;
        }

        .asit-modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          padding: 16px 34px 22px;
          border-top: 1px solid rgba(15, 41, 74, 0.08);
        }

        .asit-btn-soft,
        .asit-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          height: 42px;
          padding: 0 20px;
          border-radius: 8px;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: transform 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
        }

        .asit-btn-soft {
          color: var(--navy);
          background: var(--raised);
          border: 1px solid #ffffff;
          box-shadow: 4px 5px 12px rgba(15, 41, 74, 0.1), -3px -3px 8px rgba(255, 255, 255, 0.95);
        }

        .asit-btn-primary {
          color: #ffffff;
          background: var(--blue);
          border: 1px solid var(--blue);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 6px 16px rgba(38, 120, 200, 0.24);
        }

        .asit-btn-primary:hover {
          background: #1b67ad;
          border-color: #1b67ad;
          transform: translateY(-1px);
        }

        .asit-btn-soft:hover {
          transform: translateY(-1px);
        }

        /* Responsive */

        @media (max-width: 720px) {
          .asit-lib-main {
            width: calc(100% - 32px);
            padding: 28px 0 56px;
          }

          .asit-lib-intro {
            align-items: flex-start;
            flex-direction: column;
            gap: 14px;
          }

          .asit-lib-shelf {
            padding: 0;
            background: transparent;
            border: 0;
            border-radius: 0;
            box-shadow: none;
          }

          .asit-lib-grid {
            grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
            gap: 28px 18px;
          }

          .asit-modal-grid {
            grid-template-columns: 1fr;
            gap: 22px;
            padding: 28px 20px 18px;
          }

          .asit-modal-cover {
            width: 150px;
          }

          .asit-modal-footer {
            padding: 14px 20px 18px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .asit-lib-page * {
            transition: none !important;
          }

          .asit-book:hover .asit-cover,
          .asit-book:focus-visible .asit-cover {
            transform: none;
          }
        }
      `}</style>
    </div>
  );
};