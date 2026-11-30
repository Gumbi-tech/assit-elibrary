'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  FolderKanban,
  Loader2,
  MoreVertical,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';

export interface LibraryCategoryItem {
  id: string;
  name: string;
  slug?: string;
  description: string;
}

type Props = {
  categories: LibraryCategoryItem[];
  isLoading?: boolean;
  onRefreshCategories: () => Promise<void>;
  onCreateCategory: (
    name: string,
    description: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateCategory: (
    id: string,
    name: string,
    description: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteCategory: (
    item: LibraryCategoryItem
  ) => Promise<{ ok: boolean; error?: string }>;
  onBulkDeleteCategories: (
    items: LibraryCategoryItem[]
  ) => Promise<{ ok: boolean; error?: string }>;
  openCreateSignal?: number;
};

// Manage stored topic categories and bulk or individual category actions
export const AdminCategoriesSection: React.FC<Props> = ({
  categories,
  isLoading = false,
  onRefreshCategories,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onBulkDeleteCategories,
  openCreateSignal = 0,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
  const [bulkDeleteError, setBulkDeleteError] = useState('');

  // Active row dropdown menu ID
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  // Create modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Edit modal state
  const [editingItem, setEditingItem] = useState<LibraryCategoryItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editError, setEditError] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Single delete modal state
  const [deletingItem, setDeletingItem] = useState<LibraryCategoryItem | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (openCreateSignal > 0) {
      setNewName('');
      setNewDesc('');
      setCreateError('');
      setIsCreateOpen(true);
    }
  }, [openCreateSignal]);

  // Clean up any selected IDs that no longer exist in DB categories
  useEffect(() => {
    const validIds = new Set(categories.map((c) => c.id));
    setSelectedIds((prev) => {
      const next = new Set(Array.from(prev).filter((id) => validIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [categories]);

  // Close row dropdown menu on Escape or outside click
  useEffect(() => {
    if (!openMenuId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, [openMenuId]);

  const selectedCategories = useMemo(
    () => categories.filter((c) => selectedIds.has(c.id)),
    [categories, selectedIds]
  );

  const allSelected =
    categories.length > 0 && categories.every((c) => selectedIds.has(c.id));
  const someSelected = categories.some((c) => selectedIds.has(c.id));

  const toggleOne = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(categories.map((c) => c.id)));
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setIsCreating(true);
    try {
      const res = await onCreateCategory(newName.trim(), newDesc.trim());
      if (!res.ok) {
        setCreateError(res.error || 'Unable to create category.');
        return;
      }
      setIsCreateOpen(false);
      setNewName('');
      setNewDesc('');
    } finally {
      setIsCreating(false);
    }
  };

  const openEditModal = (item: LibraryCategoryItem) => {
    setOpenMenuId(null);
    setEditingItem(item);
    setEditName(item.name);
    setEditDesc(item.description);
    setEditError('');
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setEditError('');
    setIsUpdating(true);
    try {
      const res = await onUpdateCategory(editingItem.id, editName.trim(), editDesc.trim());
      if (!res.ok) {
        setEditError(res.error || 'Unable to update category.');
        return;
      }
      setEditingItem(null);
    } finally {
      setIsUpdating(false);
    }
  };

  const openDeleteModal = (item: LibraryCategoryItem) => {
    setOpenMenuId(null);
    setDeletingItem(item);
    setDeleteError('');
  };

  const handleDeleteConfirm = async () => {
    if (!deletingItem) return;
    setDeleteError('');
    setIsDeleting(true);
    try {
      const res = await onDeleteCategory(deletingItem);
      if (!res.ok) {
        setDeleteError(res.error || 'Unable to delete category.');
        return;
      }
      setDeletingItem(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedCategories.length === 0) return;
    setBulkDeleteError('');
    setIsBulkDeleting(true);
    try {
      const res = await onBulkDeleteCategories(selectedCategories);
      if (!res.ok) {
        setBulkDeleteError(res.error || 'Bulk delete failed.');
        return;
      }
      setSelectedIds(new Set());
      setIsBulkDeleteModalOpen(false);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  return (
    <div className="adm-cats" ref={menuContainerRef}>
      {/* Section header and actions */}
      <header className="adm-cats-head">
        <h2>Database topic categories</h2>
        <div className="adm-cats-actions">
          <button
            type="button"
            className="adm-c-btn"
            disabled={isLoading}
            onClick={() => void onRefreshCategories()}
          >
            {isLoading ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={14} aria-hidden="true" />
            )}
            <span>{isLoading ? 'Syncing...' : 'Sync DB'}</span>
          </button>
          <button
            type="button"
            className="adm-c-btn adm-c-btn-blue"
            onClick={() => {
              setNewName('');
              setNewDesc('');
              setCreateError('');
              setIsCreateOpen(true);
            }}
          >
            <Plus size={14} aria-hidden="true" />
            <span>New category</span>
          </button>
        </div>
      </header>

      {/* Bulk selection bar */}
      {selectedCategories.length > 0 && (
        <div className="adm-c-selection" aria-live="polite">
          <div className="adm-c-selection-info">
            <strong>{selectedCategories.length} selected</strong>
            <span>Remove selected categories from the database.</span>
          </div>
          <button
            type="button"
            className="adm-c-btn adm-c-btn-small adm-c-btn-blue"
            disabled={isBulkDeleting}
            onClick={() => {
              setBulkDeleteError('');
              setIsBulkDeleteModalOpen(true);
            }}
          >
            {isBulkDeleting ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Trash2 size={13} aria-hidden="true" />
            )}
            <span>Delete selected ({selectedCategories.length})</span>
          </button>
        </div>
      )}

      {/* Categories directory card */}
      <section className="adm-c-card" aria-label="Stored categories">
        <div className="adm-c-card-head">
          <strong>
            <FolderKanban size={15} aria-hidden="true" /> Stored categories
          </strong>
          <span>
            {categories.length}{' '}
            {categories.length === 1 ? 'category' : 'categories'}
          </span>
        </div>

        <div className="adm-c-table-wrap">
          <table className="adm-c-table">
            <thead>
              <tr>
                <th className="adm-c-col-check">
                  <button
                    type="button"
                    className="adm-c-check-btn"
                    onClick={toggleAll}
                    disabled={categories.length === 0 || isLoading}
                    aria-label={allSelected ? 'Deselect all categories' : 'Select all categories'}
                  >
                    <span
                      className={`adm-c-check${allSelected ? ' is-checked' : ''}${
                        someSelected && !allSelected ? ' is-partial' : ''
                      }`}
                      aria-hidden="true"
                    >
                      {allSelected ? <Check size={12} /> : null}
                      {someSelected && !allSelected ? <i /> : null}
                    </span>
                  </button>
                </th>
                <th>Category</th>
                <th>Description</th>
                <th className="adm-c-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="adm-c-empty">
                    <span className="adm-c-inline-loader">
                      <Loader2 size={14} className="animate-spin" />
                      <span>Loading categories from database...</span>
                    </span>
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={4} className="adm-c-empty">
                    No categories found in the database. Click &ldquo;New category&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => {
                  const isSelected = selectedIds.has(cat.id);
                  const isMenuOpen = openMenuId === cat.id;

                  return (
                    <tr
                      key={cat.id}
                      className={`adm-c-row${isSelected ? ' is-selected' : ''}`}
                      onClick={() => toggleOne(cat.id)}
                    >
                      <td
                        className="adm-c-col-check"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="adm-c-check-btn"
                          onClick={() => toggleOne(cat.id)}
                          aria-label={isSelected ? `Deselect ${cat.name}` : `Select ${cat.name}`}
                          aria-pressed={isSelected}
                        >
                          <span
                            className={`adm-c-check${isSelected ? ' is-checked' : ''}`}
                            aria-hidden="true"
                          >
                            {isSelected ? <Check size={12} /> : null}
                          </span>
                        </button>
                      </td>

                      <td>
                        <strong>{cat.name}</strong>
                      </td>

                      <td>
                        <span className="adm-c-desc">{cat.description}</span>
                      </td>

                      <td
                        className="adm-c-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="adm-c-menu-wrap">
                          <button
                            type="button"
                            className="adm-c-more-btn"
                            aria-label={`Actions for ${cat.name}`}
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            onClick={() =>
                              setOpenMenuId((prev) => (prev === cat.id ? null : cat.id))
                            }
                          >
                            <MoreVertical size={15} aria-hidden="true" />
                          </button>

                          {isMenuOpen && (
                            <div
                              role="menu"
                              aria-label={`Category actions for ${cat.name}`}
                              className="adm-c-menu"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => openEditModal(cat)}
                              >
                                <Edit3 size={13} aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => openDeleteModal(cat)}
                              >
                                <Trash2 size={13} aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="adm-c-foot">
          <span>
            {categories.length}{' '}
            {categories.length === 1 ? 'category' : 'categories'} stored
          </span>
          <span>
            {selectedCategories.length > 0
              ? `${selectedCategories.length} selected`
              : 'Select rows for batch actions'}
          </span>
        </div>
      </section>

      {/* Create Category Modal */}
      {isCreateOpen && (
        <div
          className="adm-c-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isCreating) setIsCreateOpen(false);
          }}
        >
          <section
            className="adm-c-modal"
            style={{ width: 'min(480px, 100%)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-category-title"
          >
            <header className="adm-c-modal-head">
              <h2 id="create-category-title">Create category</h2>
              <button
                type="button"
                className="adm-c-close"
                onClick={() => setIsCreateOpen(false)}
                disabled={isCreating}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </header>

            <div className="adm-c-modal-body">
              <p className="adm-c-modal-desc">
                Saved directly to the database for library classification.
              </p>

              {createError && (
                <div role="alert" className="adm-c-alert">
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{createError}</span>
                </div>
              )}

              <form id="create-category-form" onSubmit={handleCreateSubmit} className="adm-c-form">
                <label className="adm-c-field">
                  <span>Category name</span>
                  <input
                    className="adm-c-input"
                    type="text"
                    required
                    autoFocus
                    placeholder="Enter category name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    disabled={isCreating}
                  />
                </label>

                <label className="adm-c-field">
                  <span>Description (optional)</span>
                  <input
                    className="adm-c-input"
                    type="text"
                    placeholder="Short description of resources in this category"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    disabled={isCreating}
                  />
                </label>
              </form>
            </div>

            <footer className="adm-c-modal-foot">
              <button
                type="button"
                className="adm-c-btn"
                onClick={() => setIsCreateOpen(false)}
                disabled={isCreating}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="create-category-form"
                className="adm-c-btn adm-c-btn-blue"
                disabled={isCreating || !newName.trim()}
              >
                {isCreating ? (
                  <>
                    <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Plus size={13} aria-hidden="true" />
                    <span>Create category</span>
                  </>
                )}
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Edit Category Modal */}
      {editingItem && (
        <div
          className="adm-c-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isUpdating) setEditingItem(null);
          }}
        >
          <section
            className="adm-c-modal"
            style={{ width: 'min(480px, 100%)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-category-title"
          >
            <header className="adm-c-modal-head">
              <h2 id="edit-category-title">Edit category</h2>
              <button
                type="button"
                className="adm-c-close"
                onClick={() => setEditingItem(null)}
                disabled={isUpdating}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </header>

            <div className="adm-c-modal-body">
              <p className="adm-c-modal-desc">
                Update this category in the database.
              </p>

              {editError && (
                <div role="alert" className="adm-c-alert">
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{editError}</span>
                </div>
              )}

              <form id="edit-category-form" onSubmit={handleEditSubmit} className="adm-c-form">
                <label className="adm-c-field">
                  <span>Category name</span>
                  <input
                    className="adm-c-input"
                    type="text"
                    required
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    disabled={isUpdating}
                  />
                </label>

                <label className="adm-c-field">
                  <span>Description</span>
                  <input
                    className="adm-c-input"
                    type="text"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    disabled={isUpdating}
                  />
                </label>
              </form>
            </div>

            <footer className="adm-c-modal-foot">
              <button
                type="button"
                className="adm-c-btn"
                onClick={() => setEditingItem(null)}
                disabled={isUpdating}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="edit-category-form"
                className="adm-c-btn adm-c-btn-blue"
                disabled={isUpdating || !editName.trim()}
              >
                {isUpdating ? (
                  <>
                    <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check size={13} aria-hidden="true" />
                    <span>Save changes</span>
                  </>
                )}
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Single Delete Category Modal */}
      {deletingItem && (
        <div
          className="adm-c-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isDeleting) setDeletingItem(null);
          }}
        >
          <section
            className="adm-c-modal"
            style={{ width: 'min(440px, 100%)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-category-title"
          >
            <header className="adm-c-modal-head">
              <h2 id="delete-category-title">Delete category</h2>
              <button
                type="button"
                className="adm-c-close"
                onClick={() => setDeletingItem(null)}
                disabled={isDeleting}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </header>

            <div className="adm-c-modal-body">
              <p className="adm-c-modal-desc">
                Remove <strong>{deletingItem.name}</strong> from the database.
              </p>

              {deleteError && (
                <div role="alert" className="adm-c-alert">
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{deleteError}</span>
                </div>
              )}
            </div>

            <footer className="adm-c-modal-foot">
              <button
                type="button"
                className="adm-c-btn"
                onClick={() => setDeletingItem(null)}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="adm-c-btn adm-c-btn-blue"
                disabled={isDeleting}
                onClick={() => void handleDeleteConfirm()}
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={13} aria-hidden="true" />
                    <span>Delete category</span>
                  </>
                )}
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Bulk Delete Categories Modal */}
      {isBulkDeleteModalOpen && (
        <div
          className="adm-c-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isBulkDeleting) {
              setIsBulkDeleteModalOpen(false);
            }
          }}
        >
          <section
            className="adm-c-modal"
            style={{ width: 'min(480px, 100%)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-delete-cat-title"
          >
            <header className="adm-c-modal-head">
              <h2 id="bulk-delete-cat-title">Delete selected categories</h2>
              <button
                type="button"
                className="adm-c-close"
                onClick={() => setIsBulkDeleteModalOpen(false)}
                disabled={isBulkDeleting}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </header>

            <div className="adm-c-modal-body">
              <p className="adm-c-modal-desc">
                The following {selectedCategories.length} categories will be removed from the database:{' '}
                <strong>{selectedCategories.map((c) => c.name).join(', ')}</strong>.
              </p>

              {bulkDeleteError && (
                <div role="alert" className="adm-c-alert">
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{bulkDeleteError}</span>
                </div>
              )}
            </div>

            <footer className="adm-c-modal-foot">
              <button
                type="button"
                className="adm-c-btn"
                onClick={() => setIsBulkDeleteModalOpen(false)}
                disabled={isBulkDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="adm-c-btn adm-c-btn-blue"
                disabled={isBulkDeleting}
                onClick={() => void handleBulkDeleteConfirm()}
              >
                {isBulkDeleting ? (
                  <>
                    <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                    <span>Deleting {selectedCategories.length}...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={13} aria-hidden="true" />
                    <span>Delete {selectedCategories.length} selected</span>
                  </>
                )}
              </button>
            </footer>
          </section>
        </div>
      )}

      <style jsx>{`
        .adm-cats {
          --navy: #0f294a;
          --blue: #2678c8;
          --blue-hover: #1b67ad;
          --text: #26364b;
          --muted: #718096;
          --line: #e1e9f2;

          display: flex;
          flex-direction: column;
          gap: 16px;
          max-width: 100%;
          color: var(--text);
          font-family: Arial, Helvetica, sans-serif;
          -webkit-font-smoothing: antialiased;
        }

        .adm-cats *,
        .adm-cats *::before,
        .adm-cats *::after {
          box-sizing: border-box;
        }

        .adm-cats-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
        }

        .adm-cats-head h2 {
          margin: 0;
          color: var(--navy);
          font-size: 20px;
          font-weight: 700;
          letter-spacing: -0.02em;
        }

        .adm-cats-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }

        .adm-c-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          height: 36px;
          padding: 0 14px;
          color: var(--navy);
          background: #f7f9fc;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
        }

        .adm-c-btn:hover:not(:disabled) {
          background: #eaf3fc;
          border-color: var(--blue);
        }

        .adm-c-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .adm-c-btn-small {
          height: 30px;
          padding: 0 11px;
          font-size: 11px;
        }

        .adm-cats :global(button.adm-c-btn-blue),
        .adm-c-modal :global(button.adm-c-btn-blue) {
          color: #ffffff;
          background: #2678c8;
          border-color: #2678c8;
        }

        .adm-cats :global(button.adm-c-btn-blue:hover:not(:disabled)),
        .adm-c-modal :global(button.adm-c-btn-blue:hover:not(:disabled)) {
          color: #ffffff;
          background: #1b67ad;
          border-color: #1b67ad;
        }

        .adm-cats :global(button.adm-c-btn-blue svg),
        .adm-c-modal :global(button.adm-c-btn-blue svg),
        .adm-cats :global(button.adm-c-btn-blue span),
        .adm-c-modal :global(button.adm-c-btn-blue span) {
          color: #ffffff;
        }

        .adm-c-selection {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 12px 16px;
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
        }

        .adm-c-selection-info {
          display: flex;
          align-items: baseline;
          flex-wrap: wrap;
          gap: 8px;
        }

        .adm-c-selection strong {
          color: var(--navy);
          font-size: 13px;
        }

        .adm-c-selection span {
          color: var(--muted);
          font-size: 12px;
        }

        .adm-c-card {
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          border: 1px solid var(--line);
          border-radius: 12px;
          overflow: visible;
        }

        .adm-c-card-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 18px;
          background: #edf2f8;
          border-bottom: 1px solid var(--line);
          border-radius: 12px 12px 0 0;
        }

        .adm-c-card-head strong {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: var(--navy);
          font-size: 13px;
        }

        .adm-c-card-head > span {
          color: var(--muted);
          font-size: 12px;
        }

        .adm-c-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .adm-c-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
        }

        .adm-c-table th {
          padding: 10px 16px;
          color: #53647a;
          background: #f2f6fb;
          border-bottom: 1px solid var(--line);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-align: left;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .adm-c-table td {
          padding: 11px 16px;
          border-bottom: 1px solid var(--line);
          vertical-align: middle;
        }

        .adm-c-table td strong {
          color: var(--navy);
          font-size: 12px;
        }

        .adm-c-desc {
          color: var(--muted);
          font-size: 12px;
        }

        .adm-c-right {
          text-align: right !important;
          white-space: nowrap;
        }

        .adm-c-col-check {
          width: 44px;
          padding-right: 0 !important;
          white-space: nowrap;
        }

        .adm-c-row {
          cursor: pointer;
        }

        .adm-c-row:hover {
          background: #edf2f8;
        }

        .adm-c-row.is-selected {
          background: #e4effb;
        }

        .adm-c-check-btn {
          display: inline-flex;
          padding: 4px;
          background: transparent;
          border: 0;
          cursor: pointer;
        }

        .adm-c-check {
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

        .adm-c-check.is-checked,
        .adm-c-check.is-partial {
          background: var(--blue);
          border-color: var(--blue);
        }

        .adm-c-check i {
          width: 9px;
          height: 2px;
          background: #ffffff;
          border-radius: 1px;
        }

        .adm-c-menu-wrap {
          position: relative;
          display: inline-flex;
          justify-content: flex-end;
        }

        .adm-c-more-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 30px;
          height: 30px;
          color: var(--navy);
          background: transparent;
          border: 1px solid transparent;
          border-radius: 7px;
          cursor: pointer;
          transition: background-color 0.15s ease, border-color 0.15s ease;
        }

        .adm-c-more-btn:hover,
        .adm-c-more-btn[aria-expanded='true'] {
          background: #e2e8f0;
          border-color: #cbd5e1;
        }

        .adm-c-menu {
          position: absolute;
          top: calc(100% + 4px);
          right: 0;
          z-index: 30;
          display: flex;
          flex-direction: column;
          min-width: 132px;
          padding: 5px;
          background: #f7f9fc;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          box-shadow: 0 10px 22px rgba(15, 41, 74, 0.14);
        }

        .adm-c-menu button {
          display: flex;
          align-items: center;
          gap: 7px;
          width: 100%;
          padding: 7px 10px;
          color: var(--navy);
          background: transparent;
          border: 0;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          text-align: left;
          cursor: pointer;
        }

        .adm-c-menu button:hover {
          background: #eaf3fc;
          color: var(--blue-hover);
        }

        .adm-c-empty {
          padding: 32px 16px !important;
          color: var(--muted);
          text-align: center;
        }

        .adm-c-inline-loader {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }

        .adm-c-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 11px 18px;
          color: var(--muted);
          background: #edf2f8;
          font-size: 11px;
          border-radius: 0 0 12px 12px;
        }

        .adm-c-backdrop {
          position: fixed;
          inset: 0;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(15, 35, 59, 0.48);
        }

        .adm-c-modal {
          display: flex;
          flex-direction: column;
          max-height: calc(100vh - 40px);
          overflow: hidden;
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          border: 1px solid #ffffff;
          border-radius: 16px;
          box-shadow: 0 24px 60px rgba(15, 41, 74, 0.24);
        }

        .adm-c-modal-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px 22px;
          background: #edf2f8;
          border-bottom: 1px solid var(--line);
        }

        .adm-c-modal-head h2 {
          margin: 0;
          color: var(--navy);
          font-size: 17px;
          font-weight: 700;
        }

        .adm-c-close {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          color: #53647a;
          background: linear-gradient(145deg, #ffffff 0%, #eef3f9 100%);
          border: 1px solid #ffffff;
          border-radius: 10px;
          box-shadow: 3px 4px 9px rgba(15, 41, 74, 0.1), -2px -2px 6px #ffffff;
          cursor: pointer;
          transition: color 0.18s ease, transform 0.18s ease;
        }

        .adm-c-close:hover:not(:disabled) {
          color: #b42318;
          transform: translateY(-1px);
        }

        .adm-c-modal-body {
          padding: 18px 22px;
          overflow-y: auto;
        }

        .adm-c-modal-desc {
          margin: 0 0 14px;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.5;
        }

        .adm-c-form {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .adm-c-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .adm-c-field > span {
          color: var(--navy);
          font-size: 12px;
          font-weight: 700;
        }

        .adm-c-input {
          height: 36px;
          padding: 0 12px;
          color: var(--navy);
          background: #edf2f8;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 12px;
        }

        .adm-c-input:focus {
          outline: none;
          background: #ffffff;
          border-color: var(--blue);
          box-shadow: 0 0 0 3px rgba(38, 120, 200, 0.16);
        }

        .adm-c-alert {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
          padding: 10px 14px;
          color: #991b1b;
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 600;
        }

        .adm-c-modal-foot {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          padding: 14px 22px;
          background: #edf2f8;
          border-top: 1px solid var(--line);
        }
      `}</style>
    </div>
  );
};