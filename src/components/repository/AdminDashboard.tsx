'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  FileUp,
  FolderKanban,
  FolderPlus,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import PortalHeader from './PortalHeader';
import {
  AdminCategoriesSection,
  type LibraryCategoryItem,
} from './AdminCategoriesSection';
import { AdminLibrarySection } from './AdminLibrarySection';
import { AdminUsersSection } from './AdminUsersSection';

type Props = {
  onSearch?: (query: string) => void;
  onLogout?: () => void;
  onNavigateHome?: () => void;
};

type AdminTab = 'users' | 'categories' | 'library';

export const AdminDashboard: React.FC<Props> = ({
  onSearch,
  onLogout,
  onNavigateHome,
}) => {
  const { logout } = useAuth();

  // Active workspace view ('users' | 'categories' | 'library')
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [headerSearch, setHeaderSearch] = useState('');
  const [isQuickMenuOpen, setIsQuickMenuOpen] = useState(false);
  const quickMenuRef = useRef<HTMLDivElement>(null);

  // Explicit click-only signals (never incremented on tab switch)
  const [openCategorySignal, setOpenCategorySignal] = useState(0);
  const [openUploadSignal, setOpenUploadSignal] = useState(0);
  const [openUserSignal, setOpenUserSignal] = useState(0);

  // Categories loaded from database API
  const [categories, setCategories] = useState<LibraryCategoryItem[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
  }, []);

  useEffect(() => {
    if (!isQuickMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsQuickMenuOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (quickMenuRef.current && !quickMenuRef.current.contains(e.target as Node)) {
        setIsQuickMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, [isQuickMenuOpen]);

  const loadCategories = useCallback(async () => {
    setIsLoadingCategories(true);
    try {
      const res = await fetch('/api/categories', { cache: 'no-store' });
      if (!res.ok) {
        notify('error', 'Failed to load categories from database.');
        return;
      }
      const data = await res.json();
      const rawList = Array.isArray(data)
        ? data
        : Array.isArray(data?.categories)
        ? data.categories
        : [];

      const normalized: LibraryCategoryItem[] = rawList.map(
        (item: { id?: string; name: string; slug?: string; description?: string | null }, idx: number) => ({
          id: item.id || `cat-${idx}`,
          name: item.name,
          slug: item.slug,
          description: item.description || `Open library resources in ${item.name}.`,
        })
      );
      setCategories(normalized);
    } catch {
      notify('error', 'Network error while loading categories from database.');
    } finally {
      setIsLoadingCategories(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const handleCreateCategory = useCallback(
    async (name: string, description: string): Promise<{ ok: boolean; error?: string }> => {
      if (!name) return { ok: false, error: 'Category name is required.' };
      try {
        const res = await fetch('/api/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            description: description || `Open library resources in ${name}.`,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Failed to save category to database.' };
        }
        await loadCategories();
        notify('success', `Created category "${name}".`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while creating category.' };
      }
    },
    [loadCategories, notify]
  );

  const handleUpdateCategory = useCallback(
    async (
      id: string,
      name: string,
      description: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!name) return { ok: false, error: 'Category name is required.' };
      try {
        const res = await fetch(`/api/categories/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            description: description || `Open library resources in ${name}.`,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Failed to update category.' };
        }
        await loadCategories();
        notify('success', `Updated category to "${name}".`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while updating category.' };
      }
    },
    [loadCategories, notify]
  );

  const handleDeleteCategory = useCallback(
    async (item: LibraryCategoryItem): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch(`/api/categories/${encodeURIComponent(item.id)}`, {
          method: 'DELETE',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Failed to delete category.' };
        }
        await loadCategories();
        notify('success', `Deleted category "${item.name}".`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while deleting category.' };
      }
    },
    [loadCategories, notify]
  );

  const handleBulkDeleteCategories = useCallback(
    async (items: LibraryCategoryItem[]): Promise<{ ok: boolean; error?: string }> => {
      if (items.length === 0) return { ok: false, error: 'No categories selected.' };
      try {
        const bulkRes = await fetch('/api/categories/bulk-delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: items.map((i) => i.id) }),
        });

        if (!bulkRes.ok && bulkRes.status === 404) {
          for (const item of items) {
            const singleRes = await fetch(
              `/api/categories/${encodeURIComponent(item.id)}`,
              { method: 'DELETE' }
            );
            if (!singleRes.ok) {
              const errData = await singleRes.json().catch(() => ({}));
              return {
                ok: false,
                error: errData?.error || `Failed to delete "${item.name}".`,
              };
            }
          }
        } else if (!bulkRes.ok) {
          const errData = await bulkRes.json().catch(() => ({}));
          return { ok: false, error: errData?.error || 'Bulk delete failed.' };
        }

        await loadCategories();
        notify('success', `Deleted ${items.length} selected category(ies).`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while deleting selected categories.' };
      }
    },
    [loadCategories, notify]
  );

  // Switch active view only; never triggers creation modals
  const handleTabSwitch = (tab: AdminTab) => {
    setActiveTab(tab);
  };

  // Trigger creation/upload modal only when explicitly clicked from menu
  const handleQuickAction = (target: AdminTab) => {
    setIsQuickMenuOpen(false);
    setActiveTab(target);
    if (target === 'users') {
      setOpenUserSignal((n) => n + 1);
    } else if (target === 'categories') {
      setOpenCategorySignal((n) => n + 1);
    } else {
      setOpenUploadSignal((n) => n + 1);
    }
  };

  const dbCategoryNames = useMemo(() => categories.map((c) => c.name), [categories]);

  return (
    <div className="repo-page adm-shell">
      <PortalHeader
        appName="Digital Resource Library"
        workspaceName="Open Library Administration"
        version="v1.0"
        systemStatus="Online"
        onSearch={(q) => {
          onSearch?.(q);
          setHeaderSearch(q);
        }}
        onLogout={onLogout || logout}
        onNewItem={() => {
          if (activeTab === 'categories') {
            setOpenCategorySignal((n) => n + 1);
          } else if (activeTab === 'library') {
            setOpenUploadSignal((n) => n + 1);
          } else {
            setOpenUserSignal((n) => n + 1);
          }
        }}
        onSettings={onNavigateHome}
      />

      <main className="repo-main adm-main">
        <div className="repo-content adm-container">
          {/* Unified Workspace Bar */}
          <section className="adm-bar" aria-label="Workspace navigation">
            <div
              role="tablist"
              aria-label="Admin workspace views"
              className="adm-nav"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'users'}
                className={activeTab === 'users' ? 'adm-nav-item is-active' : 'adm-nav-item'}
                onClick={() => handleTabSwitch('users')}
              >
                <Users size={14} aria-hidden="true" />
                <span>Users</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'categories'}
                className={
                  activeTab === 'categories' ? 'adm-nav-item is-active' : 'adm-nav-item'
                }
                onClick={() => handleTabSwitch('categories')}
              >
                <FolderKanban size={14} aria-hidden="true" />
                <span>Categories</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'library'}
                className={activeTab === 'library' ? 'adm-nav-item is-active' : 'adm-nav-item'}
                onClick={() => handleTabSwitch('library')}
              >
                <BookOpen size={14} aria-hidden="true" />
                <span>Library Content</span>
              </button>
            </div>

            <div className="adm-bar-end">
              <div className="adm-menu-wrap" ref={quickMenuRef}>
                <button
                  type="button"
                  className="adm-menu-trigger"
                  aria-haspopup="menu"
                  aria-expanded={isQuickMenuOpen}
                  onClick={() => setIsQuickMenuOpen((prev) => !prev)}
                >
                  <span>Quick actions</span>
                  <ChevronDown size={14} aria-hidden="true" />
                </button>

                {isQuickMenuOpen && (
                  <div role="menu" aria-label="Quick admin actions" className="adm-menu-list">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleQuickAction('users')}
                    >
                      <UserPlus size={14} aria-hidden="true" />
                      <span>Provision user account</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleQuickAction('categories')}
                    >
                      <FolderPlus size={14} aria-hidden="true" />
                      <span>Add category</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isLoadingCategories || categories.length === 0}
                      onClick={() => handleQuickAction('library')}
                    >
                      <FileUp size={14} aria-hidden="true" />
                      <span>Upload PDF document</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Status / Error Banner */}
          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={
                feedback.type === 'error'
                  ? 'adm-notice is-error'
                  : 'adm-notice is-success'
              }
            >
              <div className="adm-notice-left">
                {feedback.type === 'error' ? (
                  <AlertCircle size={15} aria-hidden="true" />
                ) : (
                  <ShieldCheck size={15} aria-hidden="true" />
                )}
                <span>{feedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Dismiss notification"
                className="adm-notice-close"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Active Section */}
          {activeTab === 'users' && (
            <AdminUsersSection
              externalSearch={headerSearch}
              onNotify={notify}
              openCreateSignal={openUserSignal}
            />
          )}

          {activeTab === 'categories' && (
            <AdminCategoriesSection
              categories={categories}
              isLoading={isLoadingCategories}
              onRefreshCategories={loadCategories}
              onCreateCategory={handleCreateCategory}
              onUpdateCategory={handleUpdateCategory}
              onDeleteCategory={handleDeleteCategory}
              onBulkDeleteCategories={handleBulkDeleteCategories}
              openCreateSignal={openCategorySignal}
            />
          )}

          {activeTab === 'library' && (
            <AdminLibrarySection
              dbCategories={dbCategoryNames}
              isLoadingCategories={isLoadingCategories}
              externalSearch={headerSearch}
              onNotify={notify}
              openUploadSignal={openUploadSignal}
            />
          )}
        </div>
      </main>

      <style jsx>{`
        .adm-shell {
          --navy: #0f294a;
          --blue: #2678c8;
          --blue-hover: #1b67ad;
          --text: #26364b;
          --muted: #718096;
          --line: #e1e9f2;

          color: var(--text);
          font-family: Arial, Helvetica, sans-serif;
        }

        .adm-main {
          margin-top: 20px;
        }

        .adm-container {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .adm-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 10px 14px;
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          border: 1px solid var(--line);
          border-radius: 12px;
        }

        .adm-nav {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }

        .adm-nav-item {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          height: 36px;
          padding: 0 14px;
          color: var(--navy);
          background: #edf2f8;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
        }

        .adm-nav-item:hover {
          background: #eaf3fc;
          border-color: var(--blue);
        }

        .adm-bar :global(button.adm-nav-item.is-active) {
          color: #ffffff;
          background: #2678c8;
          border-color: #2678c8;
        }

        .adm-bar :global(button.adm-nav-item.is-active svg),
        .adm-bar :global(button.adm-nav-item.is-active span) {
          color: #ffffff;
        }

        .adm-bar-end {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
        }

        .adm-menu-wrap {
          position: relative;
        }

        .adm-menu-trigger {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 36px;
          padding: 0 14px;
          color: #ffffff;
          background: #2678c8;
          border: 1px solid #2678c8;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: background-color 0.15s ease, border-color 0.15s ease;
        }

        .adm-menu-trigger:hover {
          color: #ffffff;
          background: #1b67ad;
          border-color: #1b67ad;
        }

        .adm-menu-trigger svg,
        .adm-menu-trigger span {
          color: #ffffff;
        }

        .adm-menu-list {
          position: absolute;
          top: calc(100% + 6px);
          right: 0;
          z-index: 40;
          display: flex;
          flex-direction: column;
          min-width: 210px;
          padding: 6px;
          background: #f7f9fc;
          border: 1px solid var(--line);
          border-radius: 10px;
          box-shadow: 0 12px 24px rgba(15, 41, 74, 0.14);
        }

        .adm-menu-list button {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 8px 10px;
          color: var(--navy);
          background: transparent;
          border: 0;
          border-radius: 7px;
          font-size: 12px;
          font-weight: 600;
          text-align: left;
          cursor: pointer;
        }

        .adm-menu-list button:hover:not(:disabled) {
          background: #eaf3fc;
          color: var(--blue-hover);
        }

        .adm-menu-list button:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .adm-notice {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 14px;
          font-size: 12px;
          font-weight: 600;
          border-radius: 10px;
        }

        .adm-notice.is-success {
          background: #f0f8f3;
          border: 1px solid #b7d8c4;
          color: #1e4620;
        }

        .adm-notice.is-error {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #991b1b;
        }

        .adm-notice-left {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .adm-notice-close {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 2px;
          background: transparent;
          border: 0;
          color: inherit;
          cursor: pointer;
        }

        .adm-notice-close:hover {
          color: #b42318;
        }
      `}</style>
    </div>
  );
};