'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MoreVertical,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  uploadDocumentRequest,
  fetchDocumentsRequest,
  updateDocumentRequest,
  deleteDocumentRequest,
  fetchAuthorizedDocumentBlobUrl,
  triggerAuthenticatedPdfDownload,
  type DocumentRecord,
} from '@/lib/library-api';
import { UploadPdfModal, type UploadPdfMetadata } from './UploadPdfModal';

type Props = {
  dbCategories: string[];
  availablePrograms?: string[];
  isLoadingCategories?: boolean;
  externalSearch?: string;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onDocumentsLoaded?: (docs: DocumentRecord[]) => void;
  openUploadSignal?: number;
};

type TagLike = string | { name: string };
type ProgramLike = string | { name: string };

export type ExtendedDocumentRecord = DocumentRecord & {
  author?: string | null;
  tags?: TagLike[];
  programs?: ProgramLike[];
  description?: string | null;
};

interface RelatedBookMatch {
  doc: ExtendedDocumentRecord;
  score: number;
  sharedPrograms: string[];
  sharedTags: string[];
  isAdjacentProgramMatch: boolean;
  reasonSummary: string;
}

function extractNames(items?: Array<string | { name: string }>): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => (typeof item === 'string' ? item : item?.name || ''))
    .map((v) => v.trim())
    .filter(Boolean);
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getRelatedBooks(
  target: ExtendedDocumentRecord,
  catalog: ExtendedDocumentRecord[]
): RelatedBookMatch[] {
  const targetCat = (target.category || '').trim().toLowerCase();
  const targetPrograms = extractNames(target.programs).map((p) => p.toLowerCase());
  const targetTags = extractNames(target.tags).map((t) => t.toLowerCase());

  const matches: RelatedBookMatch[] = [];

  for (const candidate of catalog) {
    if (candidate.id === target.id) continue;

    const candCat = (candidate.category || '').trim().toLowerCase();
    const candProgramNames = extractNames(candidate.programs);
    const candTagNames = extractNames(candidate.tags);

    const sharedPrograms = candProgramNames.filter((p) =>
      targetPrograms.includes(p.toLowerCase())
    );
    const sharedTags = candTagNames.filter((t) =>
      targetTags.includes(t.toLowerCase())
    );
    const sameCategory = Boolean(targetCat && candCat && targetCat === candCat);
    const isAdjacentProgramMatch =
      sharedPrograms.length > 0 &&
      Boolean(targetCat && candCat && candCat !== targetCat);

    let score = 0;
    if (sharedPrograms.length > 0) {
      score += sharedPrograms.length * (isAdjacentProgramMatch ? 6 : 4);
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
          isAdjacentProgramMatch
            ? `Shared program badge (${sharedPrograms.join(', ')}) in ${candidate.category || 'adjacent category'}`
            : `Shared program badge (${sharedPrograms.join(', ')})`
        );
      }
      if (sharedTags.length > 0) {
        reasons.push(`Tags: ${sharedTags.map((t) => `#${t}`).join(', ')}`);
      }
      if (sameCategory && sharedPrograms.length === 0) {
        reasons.push(`Same category (${candidate.category})`);
      }

      matches.push({
        doc: candidate,
        score,
        sharedPrograms,
        sharedTags,
        isAdjacentProgramMatch,
        reasonSummary: reasons.join(' · '),
      });
    }
  }

  return matches
    .sort((a, b) => b.score - a.score || a.doc.name.localeCompare(b.doc.name))
    .slice(0, 4);
}

export const AdminLibrarySection: React.FC<Props> = ({
  dbCategories,
  availablePrograms,
  isLoadingCategories = false,
  externalSearch = '',
  onNotify,
  onDocumentsLoaded,
  openUploadSignal = 0,
}) => {
  const [documents, setDocuments] = useState<ExtendedDocumentRecord[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [listError, setListError] = useState('');

  const [searchQuery, setSearchQuery] = useState(externalSearch);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [programFilter, setProgramFilter] = useState('ALL');

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkDownloading, setIsBulkDownloading] = useState(false);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
  const [bulkDeleteError, setBulkDeleteError] = useState('');

  const [openActionDocId, setOpenActionDocId] = useState<string | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  const [relatedTargetDoc, setRelatedTargetDoc] =
    useState<ExtendedDocumentRecord | null>(null);

  const [editingDoc, setEditingDoc] = useState<ExtendedDocumentRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editProgramsText, setEditProgramsText] = useState('');
  const [editTagsText, setEditTagsText] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [deletingDoc, setDeletingDoc] = useState<ExtendedDocumentRecord | null>(null);
  const [isDeletingDoc, setIsDeletingDoc] = useState(false);

  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    doc: ExtendedDocumentRecord;
    blobUrl: string;
  } | null>(null);

  useEffect(() => {
    setSearchQuery(externalSearch);
  }, [externalSearch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, programFilter, pageSize]);

  useEffect(() => {
    if (openUploadSignal > 0) {
      setIsUploadModalOpen(true);
    }
  }, [openUploadSignal]);

  useEffect(() => {
    if (!openActionDocId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenActionDocId(null);
    };
    const handleClickOutside = () => setOpenActionDocId(null);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('click', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('click', handleClickOutside);
    };
  }, [openActionDocId]);

  const loadDocuments = useCallback(async () => {
    setIsLoadingDocs(true);
    setListError('');
    try {
      const res = await fetchDocumentsRequest();
      if (!res.ok) {
        setListError(res.error || 'Failed to load library documents.');
        return;
      }
      const list = (res.documents || []) as ExtendedDocumentRecord[];
      setDocuments(list);
      onDocumentsLoaded?.(list);
    } catch {
      setListError('Network error while loading library documents.');
    } finally {
      setIsLoadingDocs(false);
    }
  }, [onDocumentsLoaded]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    return () => {
      if (previewDoc?.blobUrl) {
        URL.revokeObjectURL(previewDoc.blobUrl);
      }
    };
  }, [previewDoc]);

  const programFilterOptions = useMemo(() => {
    const names = new Set<string>(availablePrograms || []);
    documents.forEach((doc) => {
      extractNames(doc.programs).forEach((p) => names.add(p));
    });
    return Array.from(names);
  }, [availablePrograms, documents]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      const docCat = (doc.category || '').trim();
      const docPrograms = extractNames(doc.programs);
      const docTags = extractNames(doc.tags);

      const matchesCategory =
        categoryFilter === 'ALL' ||
        docCat.toLowerCase() === categoryFilter.toLowerCase();

      const matchesProgram =
        programFilter === 'ALL' ||
        docPrograms.some((p) => p.toLowerCase() === programFilter.toLowerCase());

      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchesCategory && matchesProgram;

      const matchesQuery =
        doc.name.toLowerCase().includes(q) ||
        (doc.author || '').toLowerCase().includes(q) ||
        doc.filename.toLowerCase().includes(q) ||
        docCat.toLowerCase().includes(q) ||
        docTags.some((t) => t.toLowerCase().includes(q)) ||
        docPrograms.some((p) => p.toLowerCase().includes(q));

      return matchesCategory && matchesProgram && matchesQuery;
    });
  }, [documents, categoryFilter, programFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredDocuments.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedDocuments = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredDocuments.slice(start, start + pageSize);
  }, [filteredDocuments, safeCurrentPage, pageSize]);

  const rangeStart =
    filteredDocuments.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(safeCurrentPage * pageSize, filteredDocuments.length);

  const relatedMatches = useMemo(() => {
    if (!relatedTargetDoc) return [];
    return getRelatedBooks(relatedTargetDoc, documents);
  }, [relatedTargetDoc, documents]);

  const previewRelatedMatches = useMemo(() => {
    if (!previewDoc?.doc) return [];
    return getRelatedBooks(previewDoc.doc, documents);
  }, [previewDoc, documents]);

  const visibleIds = useMemo(
    () => paginatedDocuments.map((d) => d.id),
    [paginatedDocuments]
  );

  const selectedDocuments = useMemo(
    () => filteredDocuments.filter((d) => selectedIds.has(d.id)),
    [filteredDocuments, selectedIds]
  );

  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someVisibleSelected = visibleIds.some((id) => selectedIds.has(id));

  const toggleOne = (docId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(docId)) next.delete(docId);
      else next.add(docId);
      return next;
    });
  };

  const toggleAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleUploadSubmit = async (
    payload: UploadPdfMetadata
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await uploadDocumentRequest({
        file: payload.file,
        name: payload.name,
        author: payload.author,
        category: payload.category,
        programs: payload.programs,
        tags: payload.tags,
        description: payload.description,
      } as Parameters<typeof uploadDocumentRequest>[0]);

      if (!res.ok || !res.document) {
        return { ok: false, error: res.error || 'Failed to upload PDF document.' };
      }

      onNotify(
        'success',
        `Uploaded "${res.document.name}" with ${payload.programs.length} program badge(s) and ${payload.tags.length} tag(s).`
      );
      await loadDocuments();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while uploading PDF document.' };
    }
  };

  const openEditModal = (doc: ExtendedDocumentRecord) => {
    setOpenActionDocId(null);
    setEditingDoc(doc);
    setEditName(doc.name);
    setEditAuthor(doc.author || '');
    setEditCategory(doc.category || dbCategories[0] || '');
    setEditProgramsText(extractNames(doc.programs).join(', '));
    setEditTagsText(extractNames(doc.tags).join(', '));
    setEditDescription(doc.description || '');
    setEditError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc) return;
    setEditError('');

    const cleanedTitle = editName.trim();
    if (!cleanedTitle) {
      setEditError('Document title is required.');
      return;
    }

    const parsedTags = Array.from(
      new Set(
        editTagsText
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      )
    );

    const parsedPrograms = Array.from(
      new Map(
        editProgramsText
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p) => [p.toLowerCase(), p])
      ).values()
    );

    setIsSavingEdit(true);
    try {
      const res = await updateDocumentRequest(editingDoc.id, {
        name: cleanedTitle,
        author: editAuthor.trim() || undefined,
        category: editCategory,
        programs: parsedPrograms,
        tags: parsedTags,
        description: editDescription.trim() || undefined,
      } as Parameters<typeof updateDocumentRequest>[1]);

      if (!res.ok || !res.document) {
        setEditError(res.error || 'Failed to update document.');
        return;
      }

      setEditingDoc(null);
      onNotify('success', `Updated "${res.document.name}".`);
      await loadDocuments();
    } catch {
      setEditError('Network error while updating document.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDoc) return;
    setIsDeletingDoc(true);
    try {
      const res = await deleteDocumentRequest(deletingDoc.id);
      if (!res.ok) {
        onNotify('error', res.error || 'Failed to delete document.');
        setDeletingDoc(null);
        return;
      }
      const removedId = deletingDoc.id;
      const removedName = deletingDoc.name;
      setDocuments((prev) => prev.filter((item) => item.id !== removedId));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(removedId);
        return next;
      });
      setDeletingDoc(null);
      onNotify('success', `Deleted "${removedName}".`);
    } catch {
      onNotify('error', 'Network error while deleting document.');
      setDeletingDoc(null);
    } finally {
      setIsDeletingDoc(false);
    }
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedDocuments.length === 0) return;
    setBulkDeleteError('');
    setIsBulkDeleting(true);

    let deletedCount = 0;
    const deletedIds = new Set<string>();
    const failedNames: string[] = [];

    try {
      for (const doc of selectedDocuments) {
        const res = await deleteDocumentRequest(doc.id);
        if (res.ok) {
          deletedCount += 1;
          deletedIds.add(doc.id);
        } else {
          failedNames.push(doc.name);
        }
      }

      if (deletedIds.size > 0) {
        setDocuments((prev) => prev.filter((d) => !deletedIds.has(d.id)));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          deletedIds.forEach((id) => next.delete(id));
          return next;
        });
      }

      if (failedNames.length > 0) {
        setBulkDeleteError(
          `Deleted ${deletedCount} file(s), but failed on: ${failedNames.join(', ')}.`
        );
        return;
      }

      setIsBulkDeleteModalOpen(false);
      onNotify('success', `Deleted ${deletedCount} selected document(s).`);
    } catch {
      setBulkDeleteError('Network error during bulk delete.');
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleBulkDownload = async () => {
    if (selectedDocuments.length === 0) return;
    setIsBulkDownloading(true);

    let downloadedCount = 0;
    const skipped: string[] = [];

    try {
      for (const doc of selectedDocuments) {
        if (!doc.signedUrl) {
          skipped.push(doc.name);
          continue;
        }
        const res = await triggerAuthenticatedPdfDownload(
          doc.signedUrl,
          doc.filename || `${doc.name}.pdf`
        );
        if (res.ok) {
          downloadedCount += 1;
        } else {
          skipped.push(doc.name);
        }
      }

      if (skipped.length > 0) {
        onNotify(
          'error',
          `Downloaded ${downloadedCount} file(s); unavailable for: ${skipped.join(', ')}.`
        );
      } else {
        onNotify('success', `Downloaded ${downloadedCount} selected PDF(s).`);
      }
    } finally {
      setIsBulkDownloading(false);
    }
  };

  const handlePreview = async (doc: ExtendedDocumentRecord) => {
    setOpenActionDocId(null);
    if (!doc.signedUrl) {
      onNotify('error', 'Preview URL unavailable. Refresh the catalog first.');
      return;
    }
    setBusyActionId(doc.id);
    try {
      const res = await fetchAuthorizedDocumentBlobUrl(doc.signedUrl);
      if (!res.ok || !res.blobUrl) {
        onNotify('error', res.error || 'Could not load PDF preview.');
        return;
      }
      if (previewDoc?.blobUrl) URL.revokeObjectURL(previewDoc.blobUrl);
      setPreviewDoc({ doc, blobUrl: res.blobUrl });
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDownload = async (doc: ExtendedDocumentRecord) => {
    setOpenActionDocId(null);
    if (!doc.signedUrl) {
      onNotify('error', 'Download URL unavailable. Refresh the catalog first.');
      return;
    }
    setBusyActionId(doc.id);
    try {
      const res = await triggerAuthenticatedPdfDownload(
        doc.signedUrl,
        doc.filename || `${doc.name}.pdf`
      );
      if (!res.ok) {
        onNotify('error', res.error || 'Could not download PDF.');
        return;
      }
      onNotify('success', `Downloaded "${doc.name}".`);
    } finally {
      setBusyActionId(null);
    }
  };

  const isBatchBusy = isBulkDeleting || isBulkDownloading;

  const resetFilters = () => {
    setCategoryFilter('ALL');
    setProgramFilter('ALL');
    setSearchQuery('');
    setCurrentPage(1);
  };

  return (
    <div className="adm">
      {/* Heading and primary actions */}
      <header className="adm-head">
        <div>
          <h2>PDF catalog &amp; recommendations</h2>
        </div>

        <div className="adm-head-actions">
          <button
            type="button"
            className="adm-btn"
            onClick={() => void loadDocuments()}
            disabled={isLoadingDocs}
          >
            {isLoadingDocs && (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            )}
            <span>{isLoadingDocs ? 'Refreshing...' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            className="adm-btn adm-btn-primary"
            onClick={() => setIsUploadModalOpen(true)}
            disabled={isLoadingCategories || dbCategories.length === 0}
          >
            Upload PDF
          </button>
        </div>
      </header>

      {/* Filters */}
      <section className="adm-tray" aria-label="Filter the catalog">
        <label className="adm-field">
          <span>Category</span>
          <select
            className="adm-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            disabled={isLoadingCategories}
          >
            <option value="ALL">All categories</option>
            {dbCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </label>

        <label className="adm-field">
          <span>Program badge</span>
          <select
            className="adm-select"
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
          >
            <option value="ALL">All program badges</option>
            {programFilterOptions.map((prog) => (
              <option key={prog} value={prog}>
                {prog}
              </option>
            ))}
          </select>
        </label>

        <label className="adm-field adm-field-wide">
          <span>Search catalog</span>
          <div className="adm-search">
            <Search size={15} aria-hidden="true" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, author, program badge, tag or category"
            />
          </div>
        </label>

        <button type="button" className="adm-link" onClick={resetFilters}>
          Reset
        </button>
      </section>

      {/* Bulk selection bar */}
      {selectedDocuments.length > 0 && (
        <div className="adm-selection" aria-live="polite">
          <div className="adm-selection-info">
            <strong>{selectedDocuments.length} selected</strong>
            <span>Download or delete selected PDFs.</span>
          </div>
          <div className="adm-selection-actions">
            <button
              type="button"
              className="adm-btn adm-btn-small"
              disabled={isBatchBusy}
              onClick={() => void handleBulkDownload()}
            >
              {isBulkDownloading && <Loader2 size={13} className="animate-spin" />}
              <span>
                {isBulkDownloading
                  ? 'Downloading...'
                  : `Download selected (${selectedDocuments.length})`}
              </span>
            </button>
            <button
              type="button"
              className="adm-btn adm-btn-small adm-btn-bulk-delete"
              disabled={isBatchBusy}
              onClick={() => {
                setBulkDeleteError('');
                setIsBulkDeleteModalOpen(true);
              }}
            >
              {isBulkDeleting ? (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 size={13} aria-hidden="true" />
              )}
              <span>Delete selected ({selectedDocuments.length})</span>
            </button>
          </div>
        </div>
      )}

      {listError && (
        <div role="alert" className="adm-alert">
          {listError}
        </div>
      )}

      {/* Catalog table */}
      <section className="adm-table-card" aria-label="Library catalog">
        <div className="adm-table-head">
          <strong>Library catalog</strong>
          <span>
            {filteredDocuments.length}{' '}
            {filteredDocuments.length === 1 ? 'document' : 'documents'}
          </span>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th className="adm-col-check">
                  <button
                    type="button"
                    className="adm-check-btn"
                    onClick={toggleAllVisible}
                    disabled={paginatedDocuments.length === 0 || isLoadingDocs}
                    aria-label={
                      allVisibleSelected
                        ? 'Deselect all documents on current page'
                        : 'Select all documents on current page'
                    }
                  >
                    <span
                      className={`adm-check${allVisibleSelected ? ' is-checked' : ''}${
                        someVisibleSelected && !allVisibleSelected ? ' is-partial' : ''
                      }`}
                      aria-hidden="true"
                    >
                      {allVisibleSelected ? <Check size={12} /> : null}
                      {someVisibleSelected && !allVisibleSelected ? <i /> : null}
                    </span>
                  </button>
                </th>
                <th>Document</th>
                <th>Author</th>
                <th>Category</th>
                <th>Size</th>
                <th className="adm-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingDocs ? (
                <tr>
                  <td colSpan={6} className="adm-empty">
                    <span className="adm-inline">
                      <Loader2 size={14} className="animate-spin" />
                      Loading library documents...
                    </span>
                  </td>
                </tr>
              ) : paginatedDocuments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="adm-empty">
                    No documents match your filter. Click &ldquo;Upload PDF&rdquo; to publish a resource.
                  </td>
                </tr>
              ) : (
                paginatedDocuments.map((doc) => {
                  const isSelected = selectedIds.has(doc.id);
                  const isBusy = busyActionId === doc.id || isBatchBusy;
                  const isMenuOpen = openActionDocId === doc.id;

                  return (
                    <tr
                      key={doc.id}
                      className={`adm-row${isSelected ? ' is-selected' : ''}`}
                      onClick={() => toggleOne(doc.id)}
                    >
                      <td
                        className="adm-col-check"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="adm-check-btn"
                          onClick={() => toggleOne(doc.id)}
                          aria-label={
                            isSelected ? `Deselect ${doc.name}` : `Select ${doc.name}`
                          }
                          aria-pressed={isSelected}
                        >
                          <span
                            className={`adm-check${isSelected ? ' is-checked' : ''}`}
                            aria-hidden="true"
                          >
                            {isSelected ? <Check size={12} /> : null}
                          </span>
                        </button>
                      </td>

                      <td className="adm-cell-title" title={doc.name}>
                        <strong>{doc.name}</strong>
                      </td>

                      <td className="adm-cell-author" title={doc.author || '—'}>
                        {doc.author || '—'}
                      </td>

                      <td>
                        <span className="adm-chip">
                          {doc.category || 'Uncategorized'}
                        </span>
                      </td>

                      <td className="adm-muted">{formatBytes(doc.size)}</td>

                      <td
                        className="adm-right adm-cell-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className={`adm-dots-btn${isMenuOpen ? ' is-open' : ''}`}
                          disabled={isBusy}
                          aria-haspopup="menu"
                          aria-expanded={isMenuOpen}
                          aria-label={`Open actions for ${doc.name}`}
                          onClick={() =>
                            setOpenActionDocId((prev) =>
                              prev === doc.id ? null : doc.id
                            )
                          }
                        >
                          {busyActionId === doc.id ? (
                            <Loader2
                              size={15}
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <MoreVertical size={16} aria-hidden="true" />
                          )}
                        </button>

                        {isMenuOpen && (
                          <div
                            role="menu"
                            aria-label={`Row actions for ${doc.name}`}
                            className="adm-menu"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              disabled={isBusy}
                              onClick={() => {
                                setOpenActionDocId(null);
                                setRelatedTargetDoc(doc);
                              }}
                            >
                              Related books
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              disabled={isBusy}
                              onClick={() => void handlePreview(doc)}
                            >
                              View
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              disabled={isBusy}
                              onClick={() => void handleDownload(doc)}
                            >
                              Download
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              disabled={isBusy}
                              onClick={() => openEditModal(doc)}
                            >
                              Edit
                            </button>
                            <span className="adm-menu-rule" />
                            <button
                              type="button"
                              role="menuitem"
                              className="is-danger"
                              disabled={isBusy}
                              onClick={() => {
                                setOpenActionDocId(null);
                                setDeletingDoc(doc);
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="adm-pager">
          <span className="adm-muted">
            Showing {rangeStart}–{rangeEnd} of {filteredDocuments.length}
          </span>

          <div className="adm-pager-controls">
            <label className="adm-rows">
              <span>Rows</span>
              <select
                className="adm-select adm-select-small"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                aria-label="Rows per page"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </label>

            <button
              type="button"
              className="adm-btn adm-btn-small"
              disabled={safeCurrentPage <= 1 || isLoadingDocs}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft size={14} aria-hidden="true" />
              <span>Prev</span>
            </button>

            <span className="adm-page-label">
              Page {safeCurrentPage} of {totalPages}
            </span>

            <button
              type="button"
              className="adm-btn adm-btn-small"
              disabled={safeCurrentPage >= totalPages || isLoadingDocs}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
            >
              <span>Next</span>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Related books modal */}
      {relatedTargetDoc && (
        <div
          className="adm-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setRelatedTargetDoc(null);
          }}
        >
          <section
            className="adm-modal"
            style={{ width: 'min(620px, 100%)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="related-books-modal-title"
          >
            <header className="adm-modal-head">
              <div>
                <h2 id="related-books-modal-title">
                  Related to &ldquo;{relatedTargetDoc.name}&rdquo;
                </h2>
                <p>
                  Books sharing program badges across adjacent categories or matching topic tags.
                </p>
              </div>
              <button
                type="button"
                className="adm-close"
                onClick={() => setRelatedTargetDoc(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </header>

            <div className="adm-modal-body">
              {relatedMatches.length === 0 ? (
                <p className="adm-muted">
                  No related books found yet. Add program badges or topic tags to more PDFs to link recommendations.
                </p>
              ) : (
                <ul className="adm-related">
                  {relatedMatches.map(
                    ({ doc: rel, reasonSummary, isAdjacentProgramMatch }) => (
                      <li key={rel.id}>
                        <div>
                          <div className="adm-related-title">
                            <strong>{rel.name}</strong>
                            <span className="adm-chip">
                              {rel.category || 'Uncategorized'}
                            </span>
                            {isAdjacentProgramMatch && (
                              <span className="adm-chip adm-chip-green">
                                Adjacent category match
                              </span>
                            )}
                          </div>
                          <span className="adm-related-reason">
                            {reasonSummary}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="adm-link"
                          onClick={() => {
                            setRelatedTargetDoc(null);
                            void handlePreview(rel);
                          }}
                        >
                          View
                        </button>
                      </li>
                    )
                  )}
                </ul>
              )}
            </div>

            <footer className="adm-modal-foot">
              <button
                type="button"
                className="adm-btn"
                onClick={() => setRelatedTargetDoc(null)}
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Upload PDF Modal */}
      <UploadPdfModal
        isOpen={isUploadModalOpen}
        categories={dbCategories}
        availablePrograms={programFilterOptions}
        defaultCategory={dbCategories[0] || ''}
        onClose={() => setIsUploadModalOpen(false)}
        onSubmitUpload={handleUploadSubmit}
      />

      {/* Edit document modal */}
      {editingDoc && (
        <div
          className="adm-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSavingEdit) {
              setEditingDoc(null);
            }
          }}
        >
          <section
            className="adm-modal"
            style={{ width: 'min(580px, 100%)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-doc-modal-title"
          >
            <header className="adm-modal-head">
              <div>
                <h2 id="edit-doc-modal-title">Edit document</h2>
                <p>Update title, category, informational program badges, or tags.</p>
              </div>
              <button
                type="button"
                className="adm-close"
                onClick={() => setEditingDoc(null)}
                disabled={isSavingEdit}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </header>

            <div className="adm-modal-body">
              {editError && (
                <div role="alert" className="adm-alert">
                  {editError}
                </div>
              )}

              <form
                id="edit-doc-form"
                onSubmit={handleSaveEdit}
                className="adm-form"
              >
                <div className="adm-form-row">
                  <label className="adm-field">
                    <span>Document title</span>
                    <input
                      className="adm-input"
                      type="text"
                      required
                      autoFocus
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      disabled={isSavingEdit}
                    />
                  </label>

                  <label className="adm-field">
                    <span>Author</span>
                    <input
                      className="adm-input"
                      type="text"
                      value={editAuthor}
                      onChange={(e) => setEditAuthor(e.target.value)}
                      disabled={isSavingEdit}
                    />
                  </label>
                </div>

                <label className="adm-field">
                  <span>Category (from database)</span>
                  <select
                    className="adm-select"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    disabled={isSavingEdit}
                  >
                    {dbCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="adm-field">
                  <span>Program badges (comma-separated · informational)</span>
                  <input
                    className="adm-input"
                    type="text"
                    placeholder="e.g. Cyber Security, Networking"
                    value={editProgramsText}
                    onChange={(e) => setEditProgramsText(e.target.value)}
                    disabled={isSavingEdit}
                  />
                </label>

                <label className="adm-field">
                  <span>Tags (comma-separated)</span>
                  <input
                    className="adm-input"
                    type="text"
                    placeholder="e.g. tcp-ip, firewalls, cryptography"
                    value={editTagsText}
                    onChange={(e) => setEditTagsText(e.target.value)}
                    disabled={isSavingEdit}
                  />
                </label>

                <label className="adm-field">
                  <span>Summary / notes</span>
                  <input
                    className="adm-input"
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    disabled={isSavingEdit}
                  />
                </label>
              </form>
            </div>

            <footer className="adm-modal-foot">
              <button
                type="button"
                className="adm-btn"
                onClick={() => setEditingDoc(null)}
                disabled={isSavingEdit}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="edit-doc-form"
                className="adm-btn adm-btn-primary"
                disabled={isSavingEdit || !editName.trim()}
              >
                {isSavingEdit && (
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                )}
                <span>{isSavingEdit ? 'Saving...' : 'Save changes'}</span>
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Single delete confirmation */}
      {deletingDoc && (
        <div
          className="adm-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isDeletingDoc) {
              setDeletingDoc(null);
            }
          }}
        >
          <section
            className="adm-modal"
            style={{ width: 'min(460px, 100%)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-doc-modal-title"
          >
            <header className="adm-modal-head">
              <div>
                <h2 id="delete-doc-modal-title">
                  Delete &ldquo;{deletingDoc.name}&rdquo;?
                </h2>
                <p>
                  Remove <strong>{deletingDoc.filename}</strong> (
                  {formatBytes(deletingDoc.size)}) from the library catalog.
                </p>
              </div>
              <button
                type="button"
                className="adm-close"
                onClick={() => setDeletingDoc(null)}
                disabled={isDeletingDoc}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </header>

            <footer className="adm-modal-foot">
              <button
                type="button"
                className="adm-btn"
                onClick={() => setDeletingDoc(null)}
                disabled={isDeletingDoc}
              >
                Cancel
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-danger"
                disabled={isDeletingDoc}
                onClick={() => void handleConfirmDelete()}
              >
                {isDeletingDoc && (
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                )}
                <span>{isDeletingDoc ? 'Deleting...' : 'Delete document'}</span>
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Bulk delete confirmation */}
      {isBulkDeleteModalOpen && (
        <div
          className="adm-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isBulkDeleting) {
              setIsBulkDeleteModalOpen(false);
            }
          }}
        >
          <section
            className="adm-modal"
            style={{ width: 'min(480px, 100%)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-delete-doc-title"
          >
            <header className="adm-modal-head">
              <div>
                <h2 id="bulk-delete-doc-title">
                  Delete {selectedDocuments.length} documents?
                </h2>
                <p>
                  Permanently remove:{' '}
                  <strong>
                    {selectedDocuments.map((d) => d.name).join(', ')}
                  </strong>
                  .
                </p>
              </div>
              <button
                type="button"
                className="adm-close"
                onClick={() => setIsBulkDeleteModalOpen(false)}
                disabled={isBulkDeleting}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </header>

            {bulkDeleteError && (
              <div className="adm-modal-body">
                <div role="alert" className="adm-alert">
                  {bulkDeleteError}
                </div>
              </div>
            )}

            <footer className="adm-modal-foot">
              <button
                type="button"
                className="adm-btn"
                onClick={() => setIsBulkDeleteModalOpen(false)}
                disabled={isBulkDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-danger"
                disabled={isBulkDeleting}
                onClick={() => void handleBulkDeleteConfirm()}
              >
                {isBulkDeleting && (
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                )}
                <span>
                  {isBulkDeleting
                    ? `Deleting ${selectedDocuments.length}...`
                    : `Delete ${selectedDocuments.length} selected`}
                </span>
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* PDF preview modal */}
      {previewDoc && (
        <div
          className="adm-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPreviewDoc(null);
          }}
        >
          <section
            className="adm-modal adm-modal-preview"
            style={{ width: 'min(1000px, 100%)', height: '86vh' }}
            role="dialog"
            aria-modal="true"
            aria-label={previewDoc.doc.name}
          >
            <header className="adm-modal-head">
              <div>
                <h2>{previewDoc.doc.name}</h2>
              </div>
              <button
                type="button"
                className="adm-close"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close preview"
              >
                <X size={18} />
              </button>
            </header>

            <div className="adm-preview">
              <iframe src={previewDoc.blobUrl} title={previewDoc.doc.name} />
              <aside>
                <strong>Related books ({previewRelatedMatches.length})</strong>
                {previewRelatedMatches.length === 0 ? (
                  <p className="adm-muted">No related books matched yet.</p>
                ) : (
                  <ul>
                    {previewRelatedMatches.map(({ doc: item, reasonSummary }) => (
                      <li key={item.id}>
                        <b>{item.name}</b>
                        <span>{item.category || 'Uncategorized'}</span>
                        <em>{reasonSummary}</em>
                      </li>
                    ))}
                  </ul>
                )}
              </aside>
            </div>

            <footer className="adm-modal-foot">
              <button
                type="button"
                className="adm-btn"
                onClick={() => setPreviewDoc(null)}
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}

      <style jsx>{`
        .adm {
          --navy: #0f294a;
          --blue: #2678c8;
          --blue-hover: #1b67ad;
          --text: #26364b;
          --muted: #718096;
          --line: #e1e9f2;
          --field-bg: #edf2f8;

          display: flex;
          flex-direction: column;
          gap: 18px;
          max-width: 100%;
          color: var(--text);
          font-family: Arial, Helvetica, sans-serif;
          -webkit-font-smoothing: antialiased;
        }

        .adm *,
        .adm *::before,
        .adm *::after {
          box-sizing: border-box;
        }

        .adm button,
        .adm input,
        .adm select {
          font-family: inherit;
        }

        .adm button:focus-visible,
        .adm select:focus-visible,
        .adm input:focus-visible {
          outline: 3px solid rgba(38, 120, 200, 0.45);
          outline-offset: 2px;
        }

        /* Heading */

        .adm-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
        }

        .adm-head h2 {
          margin: 0;
          color: var(--navy);
          font-size: 24px;
          font-weight: 700;
          letter-spacing: -0.025em;
          line-height: 1.2;
        }

        .adm-head-actions,
        .adm-selection-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          flex-shrink: 0;
        }

        /* Buttons */

        .adm-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          height: 38px;
          padding: 0 16px;
          color: var(--navy);
          background: #f7f9fc;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.01em;
          white-space: nowrap;
          cursor: pointer;
        }

        .adm-btn:hover:not(:disabled) {
          background: #eaf3fc;
          border-color: var(--blue);
        }

        .adm-btn:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        .adm-btn-small {
          height: 34px;
          padding: 0 13px;
          font-size: 12px;
        }

        .adm-btn-primary {
          color: #ffffff;
          background: var(--blue);
          border-color: var(--blue);
        }

        .adm-btn-primary:hover:not(:disabled) {
          background: var(--blue-hover);
          border-color: var(--blue-hover);
        }

        .adm-btn-bulk-delete {
          color: #ffffff;
          background: #991b1b;
          border-color: #7f1d1d;
          box-shadow: 0 2px 6px rgba(127, 29, 29, 0.25);
        }

        .adm-btn-bulk-delete:hover:not(:disabled) {
          color: #ffffff;
          background: #7f1d1d;
          border-color: #450a0a;
        }

        .adm-btn-danger {
          color: #ffffff;
          background: #dc2626;
          border-color: #b91c1c;
        }

        .adm-btn-danger:hover:not(:disabled) {
          background: #b91c1c;
          border-color: #991b1b;
        }

        .adm-link {
          align-self: center;
          padding: 4px 2px;
          color: var(--navy);
          background: transparent;
          border: 0;
          border-bottom: 1px solid currentColor;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
        }

        .adm-link:hover {
          color: var(--blue);
        }

        .adm-inline {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }

        /* Filter bar */

        .adm-tray {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          gap: 12px;
          padding: 16px 18px;
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          border: 1px solid var(--line);
          border-radius: 12px;
        }

        .adm-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
        }

        .adm-field > span {
          color: var(--navy);
          font-size: 12px;
          font-weight: 700;
        }

        .adm-field-wide {
          flex: 1 1 260px;
        }

        .adm-select,
        .adm-input {
          height: 38px;
          padding: 0 12px;
          color: var(--navy);
          background: #edf2f8;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 13px;
        }

        .adm-input:focus,
        .adm-select:focus {
          outline: none;
          background: #f7f9fc;
          border-color: var(--blue);
          box-shadow: 0 0 0 3px rgba(38, 120, 200, 0.16);
        }

        .adm-select {
          padding-right: 32px;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%2353647a' stroke-width='1.6' stroke-linecap='round'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 11px center;
          cursor: pointer;
          appearance: none;
          -webkit-appearance: none;
        }

        .adm-select:disabled,
        .adm-input:disabled {
          background: #e4ebf3;
          color: #64748b;
          cursor: not-allowed;
        }

        .adm-select-small {
          height: 34px;
          padding-left: 10px;
          font-size: 12px;
        }

        .adm-search {
          display: flex;
          align-items: center;
          gap: 8px;
          height: 38px;
          padding: 0 12px;
          color: #53647a;
          background: #edf2f8;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
        }

        .adm-search:focus-within {
          background: #f7f9fc;
          border-color: var(--blue);
          box-shadow: 0 0 0 3px rgba(38, 120, 200, 0.16);
        }

        .adm-search input {
          flex: 1;
          min-width: 0;
          color: var(--navy);
          background: transparent;
          border: 0;
          outline: 0;
          font-size: 13px;
        }

        .adm-search input::placeholder {
          color: #64748b;
        }

        /* Selection bar */

        .adm-selection {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 12px 18px;
          background: #eaf3fc;
          border: 1px solid #c5daf0;
          border-radius: 10px;
        }

        .adm-selection-info {
          display: flex;
          align-items: baseline;
          flex-wrap: wrap;
          gap: 8px;
        }

        .adm-selection strong {
          color: var(--navy);
          font-size: 13px;
        }

        .adm-selection span {
          color: #53647a;
          font-size: 12px;
        }

        .adm-alert {
          padding: 12px 16px;
          color: #991b1b;
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 10px;
          font-size: 12px;
          font-weight: 600;
          line-height: 1.5;
        }

        /* Table */

        .adm-table-card {
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          border: 1px solid var(--line);
          border-radius: 12px;
          overflow: visible;
        }

        .adm-table-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          padding: 14px 20px;
          background: #edf2f8;
          border-bottom: 1px solid var(--line);
          border-radius: 12px 12px 0 0;
        }

        .adm-table-head strong {
          color: var(--navy);
          font-size: 14px;
        }

        .adm-table-head span {
          color: var(--muted);
          font-size: 12px;
        }

        .adm-table-wrap {
          width: 100%;
        }

        .adm-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }

        .adm-table th {
          padding: 11px 16px;
          color: #53647a;
          background: #f2f6fb;
          border-bottom: 1px solid var(--line);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-align: left;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .adm-table td {
          padding: 12px 16px;
          border-bottom: 1px solid var(--line);
          white-space: nowrap;
          vertical-align: middle;
        }

        .adm-right {
          text-align: right !important;
        }

        .adm-col-check {
          width: 46px;
          padding-right: 0 !important;
        }

        .adm-row {
          cursor: pointer;
        }

        .adm-row:hover {
          background: #edf2f8;
        }

        .adm-row.is-selected {
          background: #e4effb;
        }

        .adm-cell-title {
          max-width: 320px;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .adm-cell-title strong {
          color: var(--navy);
        }

        .adm-cell-author {
          max-width: 180px;
          overflow: hidden;
          color: var(--text);
          text-overflow: ellipsis;
        }

        .adm-cell-actions {
          position: relative;
        }

        .adm-muted {
          color: var(--muted);
          font-size: 12px;
        }

        .adm-empty {
          padding: 40px 16px !important;
          color: var(--muted);
          text-align: center;
          white-space: normal !important;
        }

        .adm-chip {
          display: inline-block;
          padding: 4px 11px;
          color: var(--navy);
          background: #edf2f8;
          border: 1px solid #cbd5e1;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 600;
        }

        .adm-chip-green {
          color: #065f46;
          background: #ecfdf5;
          border-color: #a7f3d0;
        }

        /* Checkbox */

        .adm-check-btn {
          display: inline-flex;
          padding: 4px;
          background: transparent;
          border: 0;
          cursor: pointer;
        }

        .adm-check {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          color: #ffffff;
          background: #f7f9fc;
          border: 1.5px solid #94a3b8;
          border-radius: 4px;
        }

        .adm-check.is-checked,
        .adm-check.is-partial {
          background: var(--blue);
          border-color: var(--blue);
        }

        .adm-check i {
          width: 9px;
          height: 2px;
          background: #ffffff;
          border-radius: 1px;
        }

        /* Vertical 3-dots trigger + menu */

        .adm-dots-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          padding: 0;
          color: var(--navy);
          background: transparent;
          border: 1px solid transparent;
          border-radius: 8px;
          cursor: pointer;
        }

        .adm-dots-btn:hover:not(:disabled),
        .adm-dots-btn.is-open {
          background: #edf2f8;
          border-color: #cbd5e1;
        }

        .adm-dots-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .adm-menu {
          position: absolute;
          top: calc(100% + 2px);
          right: 16px;
          z-index: 30;
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 168px;
          padding: 6px;
          text-align: left;
          background: #f7f9fc;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          box-shadow: 0 12px 26px rgba(15, 41, 74, 0.16);
        }

        .adm-menu button {
          width: 100%;
          padding: 8px 12px;
          color: var(--navy);
          background: transparent;
          border: 0;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          text-align: left;
          cursor: pointer;
        }

        .adm-menu button:hover:not(:disabled) {
          background: #eaf3fc;
        }

        .adm-menu button.is-danger {
          color: #b91c1c;
        }

        .adm-menu button.is-danger:hover:not(:disabled) {
          background: #fef2f2;
        }

        .adm-menu-rule {
          height: 1px;
          margin: 4px 0;
          background: var(--line);
        }

        /* Pagination */

        .adm-pager {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 12px 20px;
          background: #edf2f8;
          border-radius: 0 0 12px 12px;
        }

        .adm-pager-controls {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }

        .adm-rows {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          color: var(--muted);
          font-size: 12px;
        }

        .adm-page-label {
          padding: 0 4px;
          color: var(--navy);
          font-size: 12px;
          font-weight: 700;
        }

        /* Modals */

        .adm-backdrop {
          position: fixed;
          inset: 0;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(15, 35, 59, 0.48);
        }

        .adm-modal {
          display: flex;
          flex-direction: column;
          max-height: calc(100vh - 40px);
          overflow: hidden;
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          border: 1px solid #ffffff;
          border-radius: 16px;
          box-shadow: 0 24px 60px rgba(15, 41, 74, 0.24);
        }

        .adm-modal-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          padding: 18px 24px;
          background: #edf2f8;
          border-bottom: 1px solid var(--line);
        }

        .adm-modal-head h2 {
          margin: 0;
          color: var(--navy);
          font-size: 18px;
          font-weight: 700;
          line-height: 1.25;
          overflow-wrap: anywhere;
        }

        .adm-modal-head p {
          margin: 6px 0 0;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .adm-close {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          color: #53647a;
          background: linear-gradient(145deg, #ffffff 0%, #eef3f9 100%);
          border: 1px solid #ffffff;
          border-radius: 10px;
          box-shadow: 3px 4px 9px rgba(15, 41, 74, 0.1), -2px -2px 6px #ffffff;
          cursor: pointer;
          transition: color 0.18s ease, transform 0.18s ease;
        }

        .adm-close:hover:not(:disabled) {
          color: #b42318;
          transform: translateY(-1px);
        }

        .adm-close:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .adm-modal-body {
          padding: 20px 24px;
          overflow-y: auto;
        }

        .adm-modal-foot {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          padding: 14px 24px;
          background: #edf2f8;
          border-top: 1px solid var(--line);
        }

        .adm-form {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .adm-form-row {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
          gap: 14px;
        }

        .adm-related {
          margin: 0;
          padding: 0;
          list-style: none;
        }

        .adm-related li {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding: 12px 0;
          border-top: 1px solid var(--line);
        }

        .adm-related li:first-child {
          border-top: 0;
          padding-top: 0;
        }

        .adm-related-title {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }

        .adm-related-title strong {
          color: var(--navy);
          font-size: 13px;
        }

        .adm-related-reason {
          display: block;
          margin-top: 4px;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.5;
        }

        /* Preview */

        .adm-modal-preview {
          max-height: calc(100vh - 40px);
        }

        .adm-preview {
          flex: 1;
          display: grid;
          grid-template-columns: minmax(0, 1fr) 270px;
          min-height: 0;
        }

        .adm-preview iframe {
          width: 100%;
          height: 100%;
          border: 0;
          background: #ffffff;
        }

        .adm-preview aside {
          padding: 16px;
          overflow-y: auto;
          background: #edf2f8;
          border-left: 1px solid var(--line);
        }

        .adm-preview aside > strong {
          display: block;
          margin-bottom: 10px;
          color: var(--navy);
          font-size: 13px;
        }

        .adm-preview aside ul {
          margin: 0;
          padding: 0;
          list-style: none;
        }

        .adm-preview aside li {
          padding: 10px 0;
          border-top: 1px solid var(--line);
        }

        .adm-preview aside b {
          display: block;
          color: var(--navy);
          font-size: 12px;
        }

        .adm-preview aside span {
          display: block;
          margin-top: 2px;
          color: var(--muted);
          font-size: 11px;
        }

        .adm-preview aside em {
          display: block;
          margin-top: 4px;
          color: var(--text);
          font-size: 11px;
          font-style: normal;
          line-height: 1.45;
        }

        /* Responsive */

        @media (max-width: 960px) {
          .adm-table-wrap {
            overflow-x: auto;
          }
        }

        @media (max-width: 720px) {
          .adm-modal-head,
          .adm-modal-body,
          .adm-modal-foot {
            padding-left: 16px;
            padding-right: 16px;
          }

          .adm-preview {
            grid-template-columns: 1fr;
            grid-template-rows: minmax(0, 1fr) 160px;
          }

          .adm-preview aside {
            border-left: 0;
            border-top: 1px solid var(--line);
          }
        }
      `}</style>
    </div>
  );
};