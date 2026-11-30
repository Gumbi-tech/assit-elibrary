'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  LogOut,
  MoreHorizontal,
  Search,
  Settings2,
  User,
  X,
} from 'lucide-react';

export type PortalHeaderProps = {
  appName?: string;
  workspaceName?: string;
  version?: string;
  systemStatus?: 'Online' | 'Maintenance' | 'Offline';
  userLabel?: string;
  onSettings?: () => void;
  onSearch?: (query: string) => void;
  onLogout?: () => void;
};

export default function PortalHeader({
  appName = 'Digital Resource Library',
  workspaceName = 'Open Library Administration',
  version = 'v1.0',
  systemStatus = 'Online',
  userLabel,
  onSettings,
  onSearch,
  onLogout,
}: PortalHeaderProps) {
  const { currentUser, logout } = useAuth();

  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const moreWrapRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const displayUser =
    userLabel?.trim() ||
    currentUser?.name?.trim() ||
    currentUser?.email?.trim() ||
    'Signed in account';

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (moreWrapRef.current && !moreWrapRef.current.contains(target)) {
        setMoreOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreOpen(false);
        setSearchOpen(false);
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setMoreOpen(false);
        setSearchOpen(true);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const submitSearch = () => {
    const query = searchQuery.trim();
    if (!query) return;
    onSearch?.(query);
  };

  const handleSignOut = async () => {
    setMoreOpen(false);
    if (onLogout) {
      onLogout();
      return;
    }
    await logout();
  };

  const statusColor =
    systemStatus === 'Online'
      ? '#16a34a'
      : systemStatus === 'Maintenance'
      ? '#d97706'
      : '#dc2626';

  return (
    <header className="ph-header">
      <div className="ph-inner">
        <div className="ph-identity">
          <span className="ph-app">{appName}</span>
          <span className="ph-sep" aria-hidden="true">/</span>
          <span className="ph-workspace">{workspaceName}</span>
          <span className="ph-status" title={`System status: ${systemStatus}`}>
            <i style={{ backgroundColor: statusColor }} />
            <span>{systemStatus}</span>
          </span>
        </div>

        <div className="ph-actions">
          <div
            className="ph-user"
            title={currentUser?.email || displayUser}
          >
            <User size={13} aria-hidden="true" />
            <span>{displayUser}</span>
          </div>

          {searchOpen ? (
            <form
              className="ph-search-form"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                submitSearch();
              }}
            >
              <Search size={14} aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search resources..."
                aria-label="Search resources"
              />
              <button type="submit" className="ph-search-submit">
                Search
              </button>
              <button
                type="button"
                className="ph-search-close"
                aria-label="Close search"
                onClick={() => setSearchOpen(false)}
              >
                <X size={14} />
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="ph-icon-btn"
              aria-label="Search resources"
              title="Search resources (Ctrl + K)"
              onClick={() => {
                setMoreOpen(false);
                setSearchOpen(true);
              }}
            >
              <Search size={15} />
            </button>
          )}

          <div className="ph-more-wrap" ref={moreWrapRef}>
            <button
              type="button"
              className="ph-icon-btn"
              aria-label="Account options"
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              title="Account options"
              onClick={() => setMoreOpen((prev) => !prev)}
            >
              <MoreHorizontal size={16} />
            </button>

            {moreOpen && (
              <div className="ph-menu" role="menu">
                <div className="ph-menu-user">
                  <strong>{displayUser}</strong>
                  {currentUser?.email && currentUser.email !== displayUser && (
                    <span>{currentUser.email}</span>
                  )}
                </div>

                <div className="ph-menu-divider" />

                <button
                  type="button"
                  className="ph-menu-item"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onSettings?.();
                  }}
                >
                  <Settings2 size={14} aria-hidden="true" />
                  <span>Account settings</span>
                </button>

                <button
                  type="button"
                  className="ph-menu-item"
                  role="menuitem"
                  onClick={() => void handleSignOut()}
                >
                  <LogOut size={14} aria-hidden="true" />
                  <span>Sign out</span>
                </button>

                <div className="ph-menu-divider" />
                <div className="ph-menu-meta">VERSION {version}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      <style jsx>{`
        .ph-header {
          --navy: #0f294a;
          --blue: #2678c8;
          --blue-hover: #1b67ad;
          --text: #26364b;
          --muted: #718096;
          --line: #e1e9f2;

          width: 100%;
          background: linear-gradient(180deg, #f7f9fc 0%, #edf2f8 100%);
          border-bottom: 1px solid #cbd5e1;
          color: var(--text);
          font-family: Arial, Helvetica, sans-serif;
          -webkit-font-smoothing: antialiased;
        }

        .ph-header *,
        .ph-header *::before,
        .ph-header *::after {
          box-sizing: border-box;
        }

        .ph-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 10px 20px;
        }

        .ph-identity {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          min-width: 0;
        }

        .ph-app {
          color: var(--navy);
          font-size: 14px;
          font-weight: 700;
          letter-spacing: -0.01em;
        }

        .ph-sep {
          color: #94a3b8;
          font-size: 13px;
        }

        .ph-workspace {
          color: var(--muted);
          font-size: 12px;
          font-weight: 600;
        }

        .ph-status {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 2px 8px;
          background: #f7f9fc;
          border: 1px solid #cbd5e1;
          border-radius: 999px;
          color: var(--navy);
          font-size: 11px;
          font-weight: 700;
        }

        .ph-status i {
          width: 6px;
          height: 6px;
          border-radius: 999px;
          display: inline-block;
        }

        .ph-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }

        .ph-user {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          max-width: 240px;
          height: 32px;
          padding: 0 11px;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          color: var(--navy);
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .ph-user span {
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .ph-icon-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          color: var(--navy);
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          cursor: pointer;
          transition: background-color 0.15s ease, border-color 0.15s ease;
        }

        .ph-icon-btn:hover {
          background: #eaf3fc;
          border-color: var(--blue);
        }

        .ph-search-form {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 32px;
          padding: 0 6px 0 10px;
          background: #ffffff;
          border: 1px solid var(--blue);
          border-radius: 8px;
          box-shadow: 0 0 0 3px rgba(38, 120, 200, 0.14);
          color: #53647a;
        }

        .ph-search-form input {
          width: 180px;
          min-width: 120px;
          border: 0;
          outline: 0;
          background: transparent;
          color: var(--navy);
          font-size: 12px;
        }

        .ph-search-submit {
          height: 24px;
          padding: 0 10px;
          background: #2678c8;
          color: #ffffff;
          border: 1px solid #2678c8;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }

        .ph-search-submit:hover {
          background: #1b67ad;
          border-color: #1b67ad;
        }

        .ph-search-close {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          background: transparent;
          border: 0;
          border-radius: 6px;
          color: #53647a;
          cursor: pointer;
        }

        .ph-search-close:hover {
          background: #edf2f8;
          color: #b42318;
        }

        .ph-more-wrap {
          position: relative;
        }

        .ph-menu {
          position: absolute;
          top: calc(100% + 6px);
          right: 0;
          z-index: 50;
          display: flex;
          flex-direction: column;
          min-width: 210px;
          padding: 6px;
          background: #f7f9fc;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          box-shadow: 0 12px 24px rgba(15, 41, 74, 0.15);
        }

        .ph-menu-user {
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding: 6px 10px;
        }

        .ph-menu-user strong {
          color: var(--navy);
          font-size: 12px;
        }

        .ph-menu-user span {
          color: var(--muted);
          font-size: 11px;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .ph-menu-divider {
          height: 1px;
          margin: 4px 0;
          background: var(--line);
        }

        .ph-menu-item {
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

        .ph-menu-item:hover {
          background: #eaf3fc;
          color: var(--blue-hover);
        }

        .ph-menu-meta {
          padding: 6px 10px 4px;
          color: var(--muted);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.05em;
        }
      `}</style>
    </header>
  );
}